"""The Battle and planeswalker checks: no Battle, and loyalty only on a legendary planeswalker (see spec RN-57)."""

from validators.result import Cause

CHECK = "card_type"

BATTLE_MESSAGE = "The card has the Battle type; Battle cards are not supported."
NOT_LEGENDARY_MESSAGE = "A planeswalker must be legendary."
NO_LOYALTY_MESSAGE = "A planeswalker must have a starting loyalty."
LOYALTY_WITHOUT_PLANESWALKER_MESSAGE = "Only a planeswalker has a starting loyalty."


def _types(type_line):
    """The lower-cased words of the type line before the dash, that is the supertypes and card types."""
    if not isinstance(type_line, str):
        return set()
    # The dash separates the types from the subtypes; a hyphen is not one.
    for dash in ("—", "–"):
        type_line = type_line.split(dash)[0]
    return {word.casefold() for word in type_line.split()}


def check(card, inputs):
    """The causes of a Battle card, of a planeswalker that is not legendary or has no loyalty, and of loyalty on another card."""
    types = _types(card.get("type_line"))
    loyalty = card.get("starting_loyalty")
    causes = []
    if "battle" in types:
        causes.append(Cause(CHECK, "battle", BATTLE_MESSAGE))
    if "planeswalker" in types:
        if "legendary" not in types:
            causes.append(Cause(CHECK, "planeswalker_not_legendary", NOT_LEGENDARY_MESSAGE))
        if loyalty is None:
            causes.append(Cause(CHECK, "planeswalker_no_loyalty", NO_LOYALTY_MESSAGE))
    elif loyalty is not None:
        causes.append(Cause(CHECK, "loyalty_without_planeswalker", LOYALTY_WITHOUT_PLANESWALKER_MESSAGE))
    return causes
