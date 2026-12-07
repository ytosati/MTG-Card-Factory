"""T178 (spec RN-09): each attempt sent to a provider is one usage record, with its seconds.

The usage endpoint returns `seconds` in each record. A repeated attempt and an
attempt that failed with no usage reported (zero tokens) are records too.
"""

import pytest

from providers.base import Usage
from providers.errors import ContentRefused, ProviderUnavailable
from tests.job_helpers import inline_runner
from tests.test_generation_pipeline import (  # noqa: F401 - fixtures and scripted answers of the pipeline suite
    MISMATCH,
    _design,
    _draft,
    _generate,
    _revision,
    _usage,
    catalog,
    fake,
    text_config,
)

pytestmark = pytest.mark.django_db


def _attempts(records):
    return [(record.input_tokens, record.output_tokens, record.seconds, record.outcome) for record in records]


def test_t178_rn09_a_draft_records_its_seconds(fake, catalog):
    fake.add_response(_design(), Usage(812, 143, seconds=1.5))
    fake.add_response(_draft(catalog), Usage(2405, 388, seconds=12.25))

    card = _generate()

    records = _usage()
    assert _attempts(records) == [(812, 143, 1.5, "ok"), (2405, 388, 12.25, "ok")]
    assert all(record.card_id == card.pk for record in records)


def test_t178_rn09_a_revision_records_its_seconds(fake, catalog):
    fake.add_response(_design(), Usage(812, 143, seconds=1.5))
    fake.add_response(_draft(catalog, **MISMATCH), Usage(2405, 388, seconds=12.25))
    fake.add_response(_revision(catalog), Usage(2990, 402, seconds=8.0))

    _generate()

    assert [record.seconds for record in _usage()] == [1.5, 12.25, 8.0]


def test_t178_rn09_a_failed_call_records_its_seconds_with_no_card(fake, catalog):
    fake.add_response(_design(), Usage(812, 143, seconds=1.5))
    refused = ContentRefused("The provider refused the content.", usage=Usage(2405, 12, seconds=4.75))
    fake.add_error(refused)

    with pytest.raises(ContentRefused):
        _generate()

    records = _usage()
    assert _attempts(records) == [(812, 143, 1.5, "ok"), (2405, 12, 4.75, "failed")]
    assert all(record.card_id is None for record in records)


def test_t178_rn09_a_read_timeout_records_zero_tokens_and_its_seconds(fake, catalog):
    fake.add_response(_design(), Usage(812, 143, seconds=1.5))
    timeout = ProviderUnavailable("The provider did not answer.")
    timeout.usage = Usage(0, 0, seconds=180.0)
    fake.add_error(timeout)

    with pytest.raises(ProviderUnavailable):
        _generate()

    assert _attempts(_usage()) == [(812, 143, 1.5, "ok"), (0, 0, 180.0, "failed")]


def test_t178_rn09_a_refused_connection_and_its_repeat_are_two_records(fake, catalog):
    fake.add_response(_design(), Usage(812, 143, seconds=1.5))
    # The repeat also failed: both attempts travel on the error, the failed one last.
    unavailable = ProviderUnavailable("The provider did not answer.")
    unavailable.usage = Usage(0, 0, seconds=0.25, earlier_attempts=(Usage(0, 0, seconds=0.5),))
    fake.add_error(unavailable)

    with pytest.raises(ProviderUnavailable):
        _generate()

    assert _attempts(_usage())[1:] == [(0, 0, 0.5, "failed"), (0, 0, 0.25, "failed")]


def test_t178_rn09_an_answer_after_a_repeated_attempt_records_both(fake, catalog):
    fake.add_response(_design(), Usage(812, 143, seconds=2.0, earlier_attempts=(Usage(0, 0, seconds=0.5),)))
    fake.add_response(_draft(catalog), Usage(2405, 388, seconds=12.0))

    card = _generate()

    records = _usage()
    assert _attempts(records) == [(0, 0, 0.5, "failed"), (812, 143, 2.0, "ok"), (2405, 388, 12.0, "ok")]
    assert all(record.card_id == card.pk for record in records)


def test_t178_rn09_the_usage_response_carries_the_seconds(fake, catalog):
    fake.add_response(_design(), Usage(812, 143, seconds=1.5))
    fake.add_response(_draft(catalog), Usage(2405, 388, seconds=12.25))
    card = _generate()

    from api.serializers import UsageSerializer
    from cards.selectors import usage_for

    from tests.cards_helpers import local_owner

    body = UsageSerializer({"card": card.pk, "text": usage_for(local_owner(), card)}).data

    assert [record["seconds"] for record in body["text"]] == [1.5, 12.25]
