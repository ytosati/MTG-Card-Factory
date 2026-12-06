"""JSON schemas of the generation calls: design intent, the card of the draft and the revision, and
the card of a quick adjustment.

Details: specs/plan.md, sections 9.1 and 9.2. Only the keyword subset every
provider accepts in strict structured output; every property is required.
"""

from cards.models import CardVersion
from catalog.ingest import ROLES

POWER_INDICATORS = list(CardVersion.PowerIndicator.values)

_STRING = {"type": "string"}
_STRING_LIST = {"type": "array", "items": {"type": "string"}}


def _object(properties: dict) -> dict:
    return {"type": "object", "properties": properties, "required": list(properties)}


DESIGN_SCHEMA = _object(
    {
        "design_intent": _STRING,
        "search_plan": _object(
            {
                "keywords": _STRING_LIST,
                # The roles the catalog tags cards with, so the search can filter on them.
                "roles": {"type": "array", "items": {"type": "string", "enum": list(ROLES)}},
                "card_types": _STRING_LIST,
                "mana_value_min": {"type": "integer"},
                "mana_value_max": {"type": "integer"},
            }
        ),
    }
)

# Property order is the order the model writes in: comparables first, so the
# card is built from them, and the justification before the indicator it supports.
# No mana value and no rarity: the application sets both (spec RN-17, Concepts).
_CARD_PROPERTIES = {
    # The alias of a candidate only; the pipeline maps it back to the card (plan section 9.2).
    "comparables": {"type": "array", "items": _object({"alias": _STRING, "role": _STRING})},
    "name": _STRING,
    "mana_cost": _STRING,
    "type_line": _STRING,
    "rules_text": _STRING,
    "power": _STRING,
    "toughness": _STRING,
    # 0 means none: the schema subset has no null.
    "starting_loyalty": {"type": "integer"},
    "rationale": _STRING,
    "power_justification": _STRING,
    "power_indicator": {"type": "string", "enum": POWER_INDICATORS},
}

# The draft and the revision share one schema per effort, so the revision repeats the draft's request.
CARD_SCHEMA = _object(_CARD_PROPERTIES)

# High effort only: the card with its design notes (spec RN-53).
CARD_WITH_NOTES_SCHEMA = _object({**_CARD_PROPERTIES, "design_notes": _STRING})

# A quick adjustment keeps the card's comparables, so its answer is the same card without them (spec RN-24).
_ADJUSTED_PROPERTIES = {name: value for name, value in _CARD_PROPERTIES.items() if name != "comparables"}
ADJUSTED_CARD_SCHEMA = _object(_ADJUSTED_PROPERTIES)

# The adjusted card of a card that has design notes, which are written again (spec RN-23).
ADJUSTED_CARD_WITH_NOTES_SCHEMA = _object({**_ADJUSTED_PROPERTIES, "design_notes": _STRING})
