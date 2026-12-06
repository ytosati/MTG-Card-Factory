"""Write services of the cards app.
Details: specs/plan.md, sections 5 and 7.
"""

from django.db import transaction
from django.db.models import Max

from cards import selectors
from cards.models import Card, CardVersion, UsageRecord
from core import jobs
from core.errors import (
    CARD_CHANGED_MESSAGE,
    CARD_NOT_FOUND_MESSAGE,
    CODE_CARD_CHANGED,
    CODE_NOT_FOUND,
    VERSION_NOT_FOUND_MESSAGE,
    MappedError,
)
from validators import validate
from validators.mana_cost import mana_value


# Bounds the computed mana value to what a version stores (plan section 4).
MAX_MANA_VALUE = 1_000_000


def _with_mana_value(fields):
    """`fields` with the mana value computed from the mana cost, never taken as stated (see spec RN-17)."""
    if "mana_cost" not in fields:
        return fields
    try:
        computed = mana_value(fields["mana_cost"])
    except ValueError:
        # A cost that is not well formed is rejected by the validators; it counts nothing.
        computed = 0
    return {**fields, "mana_value": min(computed, MAX_MANA_VALUE)}


def save_version(card: Card, *, based_on: int | None = None, **fields) -> CardVersion:
    """Create the next version of `card` and make it the current one, in one transaction (see spec RN-25).

    The mana value is computed from the mana cost. With `based_on`, a card whose current version is
    another number is refused with `card_changed` and nothing is saved.
    """
    fields = _with_mana_value(fields)
    _check_version_fields(fields)
    # The IMMEDIATE transaction holds the write lock from its start, so the
    # number read here cannot be taken by another thread before the insert.
    with transaction.atomic():
        last = CardVersion.objects.filter(card_id=card.pk).aggregate(last=Max("number"))["last"]
        if based_on is not None and last != based_on:
            raise MappedError(CODE_CARD_CHANGED, CARD_CHANGED_MESSAGE)
        version = CardVersion.objects.create(
            card_id=card.pk, owner_id=card.owner_id, number=(last or 0) + 1, **fields
        )
        Card.objects.filter(pk=card.pk).update(current_version=version)
    card.current_version = version
    return version


def create_card(
    owner,
    *,
    idea,
    requested_color_identity,
    power_level,
    generation_effort=Card.GenerationEffort.MEDIUM,
    usage=(),
    **version_fields,
) -> Card:
    """Create a card with the request it came from, its first version and its usage records, in one transaction.

    `usage` holds the keyword arguments of record_usage() for each provider call of the generation; they are
    saved with the card or not at all (see spec RN-09, RN-26).
    """
    version_fields = _with_mana_value(version_fields)
    _check_version_fields(version_fields)
    with transaction.atomic():
        card = Card.objects.create(
            owner=owner,
            idea=idea,
            requested_color_identity=list(requested_color_identity),
            power_level=power_level,
            generation_effort=generation_effort,
        )
        save_version(card, **version_fields)
        for fields in usage:
            record_usage(owner, card=card, direct=True, **fields)
    return card


# What an edit or a restore carries over from the version it starts from.
_COPIED_FIELDS = (
    "name",
    "mana_cost",
    "type_line",
    "rules_text",
    "power",
    "toughness",
    "starting_loyalty",
    "rarity",
    "design_intent",
    "rationale",
    "design_notes",
    "design_notes_outdated",
    "comparables",
    "power_indicator",
    "power_justification",
    "power_outdated",
)
EDITABLE_FIELDS = ("name", "mana_cost", "type_line", "rules_text", "power", "toughness", "starting_loyalty")
_VALIDATED_FIELDS = ("name", "mana_cost", "type_line", "rules_text", "power", "toughness", "starting_loyalty", "rarity")


def _not_found(message=CARD_NOT_FOUND_MESSAGE):
    return MappedError(CODE_NOT_FOUND, message)


def _revalidated(card: Card, fields) -> dict:
    """`fields` with the status and validation of a new check, which calls no provider (see spec RN-23)."""
    request = {"requested_color_identity": list(card.requested_color_identity), "idea": card.idea}
    result = validate({name: fields[name] for name in _VALIDATED_FIELDS}, None, request)
    return dict(fields, status=result.status, validation=result.to_dict())


def edit_fields(owner, card_id, *, based_on: int, **changes) -> Card:
    """Save an edit of the text fields as a new version, revalidated (see spec RN-23, RN-25).

    The power indicator and the design notes are kept and marked as possibly outdated. A cost that is
    not well formed is saved as a rejected version, not refused.
    """
    refused = sorted(set(changes) - set(EDITABLE_FIELDS))
    if refused:
        raise ValueError(f"Fields that cannot be edited: {', '.join(refused)}.")
    card = selectors.get_card(owner, card_id)
    if card is None or card.current_version is None:
        raise _not_found()
    current = card.current_version
    fields = {name: getattr(current, name) for name in _COPIED_FIELDS}
    fields.update(changes)
    fields["power_outdated"] = True
    fields["design_notes_outdated"] = bool(fields["design_notes"])
    fields = _revalidated(card, fields)
    # A failed automatic revision is shown only while its version is current (see spec RN-15).
    save_version(card, based_on=based_on, origin=CardVersion.Origin.EDITED, revision_failure=None, **fields)
    return card


def restore_version(owner, card_id, number: int, *, based_on: int) -> Card:
    """Save a new version with the fields, power indicator, notes and revision failure of version `number` (see spec RN-25).

    The card is revalidated; the possibly-outdated marks come back as they were.
    """
    card = selectors.get_card(owner, card_id)
    if card is None:
        raise _not_found()
    earlier = CardVersion.objects.filter(card_id=card.pk, number=number).first()
    if earlier is None:
        raise _not_found(VERSION_NOT_FOUND_MESSAGE)
    fields = {name: getattr(earlier, name) for name in _COPIED_FIELDS}
    fields = _revalidated(card, fields)
    save_version(
        card,
        based_on=based_on,
        origin=CardVersion.Origin.RESTORED,
        revision_failure=earlier.revision_failure,
        **fields,
    )
    return card


def set_favorite(owner, card_id, favorite: bool) -> Card:
    """Mark or unmark a card as a favorite; it is not a change and makes no version (see spec RN-25)."""
    card = selectors.get_card(owner, card_id)
    if card is None:
        raise _not_found()
    Card.objects.filter(pk=card.pk).update(favorite=favorite)
    card.favorite = favorite
    return card


def delete_card(owner, card_id) -> None:
    """Delete a card with its versions (see spec RN-26)."""
    card = selectors.get_card(owner, card_id)
    if card is None:
        raise _not_found()
    card.delete()


def _check_version_fields(fields):
    """Refuse values outside their choices and a status that disagrees with its validation (see spec RN-14)."""
    # create() does not enforce choices, so an unchecked value would be stored as is.
    status = fields.get("status")
    if status not in CardVersion.Status.values:
        raise ValueError(f"Unknown version status: {status!r}.")
    validation = fields.get("validation")
    if not isinstance(validation, dict) or validation.get("status") != status:
        raise ValueError("The version status does not match its validation status.")
    failure = fields.get("revision_failure")
    if failure is not None and not (isinstance(failure, dict) and set(failure) == {"code", "message"}):
        raise ValueError("revision_failure must be null or {code, message}.")
    if fields.get("origin", CardVersion.Origin.GENERATED) not in CardVersion.Origin.values:
        raise ValueError(f"Unknown version origin: {fields['origin']!r}.")
    if fields.get("power_indicator") not in CardVersion.PowerIndicator.values:
        raise ValueError(f"Unknown power indicator: {fields.get('power_indicator')!r}.")


def record_usage(owner, *, provider, model, input_tokens, output_tokens, outcome, seconds=0.0, card=None, direct=False):
    """Record one attempt sent to a text provider, with its card or none (see spec RN-09).

    `seconds` is how long the attempt took, from sending the request to its end.

    `direct` writes at once, inside the caller's transaction, never through the jobs queue.
    """
    if outcome not in UsageRecord.Outcome.values:
        raise ValueError(f"Unknown usage outcome: {outcome!r}.")
    for name, value in (("input_tokens", input_tokens), ("output_tokens", output_tokens)):
        # bool is an int in Python, but True is never a token count.
        if not isinstance(value, int) or isinstance(value, bool) or value < 0:
            raise ValueError(f"{name} must be a non-negative integer.")

    # bool is an int in Python, but True is never a number of seconds.
    if isinstance(seconds, bool) or not isinstance(seconds, (int, float)) or not 0 <= seconds < float("inf"):
        raise ValueError("seconds must be a non-negative number.")
    # A record of a card belongs to the card's owner, never to another account (plan section 16.2).
    if card is not None and card.owner_id != owner.pk:
        raise ValueError("The usage record of a card must have the card's owner.")

    def write():
        UsageRecord.objects.create(
            owner=owner,
            card=card,
            kind=UsageRecord.Kind.TEXT,
            provider=provider,
            model=model,
            input_tokens=input_tokens,
            output_tokens=output_tokens,
            seconds=seconds,
            outcome=outcome,
        )

    if direct:
        write()
        return
    # Through the jobs queue: a write during a build waits for it to end (plan section 7).
    jobs.enqueue_usage(write)
