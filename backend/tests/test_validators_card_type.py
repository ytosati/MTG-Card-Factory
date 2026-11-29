"""Planeswalker and Battle checks (task T143, spec RN-57 last sentence, CA-87).

A card with the Battle type is rejected; a planeswalker that is not legendary
or has no starting loyalty is rejected; a card that is not a planeswalker and
has a starting loyalty is rejected. The starting loyalty is the card's
`starting_loyalty` key (the field of a card version; None or absent means none).
Every card is fictional.
"""

import pytest

from tests.validator_helpers import NO_LEXICON, card, request


def _stored(draft):
    from validators import validate

    return validate(draft, NO_LEXICON, request()).to_dict()


def _walker(**overrides):
    values = {
        "name": "Ysolde, Lanternbound",
        "mana_cost": "{2}{G}{W}",
        "mana_value": 4,
        "type_line": "Legendary Planeswalker — Ysolde",
        "rules_text": "+1: Create a 1/1 green Elf creature token.",
        "power": "",
        "toughness": "",
        "starting_loyalty": 4,
    }
    values.update(overrides)
    return card(**values)


def _assert_rejected(draft):
    stored = _stored(draft)
    assert stored["status"] == "rejected", stored
    assert stored["causes"]
    for cause in stored["causes"]:
        assert cause["check"] in stored["checks_run"]
        assert cause["code"] and cause["message"].strip()


def test_t143_ca87_a_legendary_planeswalker_with_loyalty_is_approved():
    """RN-57: the valid case that the rejections below break."""
    stored = _stored(_walker())

    assert stored["status"] == "approved", stored


@pytest.mark.parametrize("loyalty", [None, "missing"])
def test_t143_ca87_a_planeswalker_with_no_starting_loyalty_is_rejected(loyalty):
    """CA-87 (RN-57): a planeswalker with no starting loyalty is rejected, whether None or absent."""
    draft = _walker()
    if loyalty is None:
        draft["starting_loyalty"] = None
    else:
        del draft["starting_loyalty"]

    _assert_rejected(draft)


def test_t143_ca87_a_non_legendary_planeswalker_is_rejected():
    """CA-87 (RN-57): a planeswalker that is not legendary is rejected."""
    _assert_rejected(_walker(type_line="Planeswalker — Ysolde"))


def test_t143_ca87_a_creature_with_a_starting_loyalty_is_rejected():
    """CA-87 (RN-57): a card that is not a planeswalker and has a starting loyalty is rejected."""
    _assert_rejected(card(starting_loyalty=3))


def test_t143_ca87_a_card_with_the_battle_type_is_rejected():
    """CA-87 (RN-57): a card with the Battle type is rejected."""
    _assert_rejected(card(type_line="Battle — Siege", rules_text="When this battle enters, draw a card.", power="", toughness=""))


def test_t143_rn57_a_card_with_no_loyalty_and_no_planeswalker_type_is_unaffected():
    """RN-57: an ordinary creature, with the key absent or None, is approved."""
    assert _stored(card())["status"] == "approved"
    assert _stored(card(starting_loyalty=None))["status"] == "approved"
