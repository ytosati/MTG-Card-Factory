"""Read queries of the cards app.
Details: specs/plan.md, sections 5 and 7.
"""

from cards.models import Card, UsageRecord


def get_card(owner, card_id):
    """The card of `owner` with this id, or None; another owner's card is a missing one (see spec RN-65)."""
    return Card.objects.filter(owner=owner, pk=card_id).first()


def usage_for(owner, card):
    """The usage records of `owner` for `card`, oldest first (see spec RN-09)."""
    return UsageRecord.objects.filter(owner=owner, card_id=card.pk).order_by("created_at", "pk")


def card_detail(owner, card_id):
    """The card with this id, its current version and its text usage, or None (see spec RN-26, RN-09)."""
    card = Card.objects.select_related("current_version").filter(owner=owner, pk=card_id).first()
    if card is None:
        return None
    return {
        "id": card.pk,
        "idea": card.idea,
        "color_identity": card.requested_color_identity,
        "power_level": card.power_level,
        "generation_effort": card.generation_effort,
        "current_version": card.current_version,
        "usage": {"text": usage_for(owner, card)},
    }
