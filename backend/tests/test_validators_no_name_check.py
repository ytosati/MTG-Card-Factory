"""RN-51 and CA-91 (task T161): no check compares a card's name with existing cards.

A card named after an existing card, or after one face of a two-faced card, is
not rejected for its name. `validate` takes no existing names and runs no check
called "name". Every name is fictional.
"""

import inspect

import pytest

from tests.validator_helpers import NO_LEXICON, card, land, request


def _stored(draft):
    from validators import validate

    return validate(draft, NO_LEXICON, request()).to_dict()


@pytest.mark.parametrize("name", ["Lantern Warden", "lantern  warden", "Ember // Ash", "Ember", "Ash", "Oswin’s Ledger"])
def test_t161_ca91_a_name_of_an_existing_card_or_face_is_approved(name):
    """CA-91 (RN-51): "Lantern Warden", a face such as "Ash" and the full "Ember // Ash" are not rejected for the name."""
    stored = _stored(card(name=name))

    assert stored["status"] == "approved", stored
    assert stored["causes"] == []
    assert land(name=name)["name"] == name


def test_t161_rn51_no_check_is_named_name_and_none_is_skipped():
    """RN-51 (T161): the result lists no name check, run or skipped."""
    stored = _stored(card())

    assert "name" not in stored["checks_run"]
    assert "name" not in stored["skipped"]
    assert stored["skipped"] == []


def test_t161_rn51_validate_has_no_existing_names_parameter():
    """RN-51 (T161): `validate(card, lexicon, request)` no longer takes the existing names."""
    from validators import validate

    assert "existing_names" not in inspect.signature(validate).parameters


def test_t161_rn51_the_catalog_selector_of_existing_names_is_removed():
    """RN-51 (T161): `catalog.selectors.existing_card_names` no longer exists."""
    from catalog import selectors

    assert not hasattr(selectors, "existing_card_names")
