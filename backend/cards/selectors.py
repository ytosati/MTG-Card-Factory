"""Read queries of the cards app.
Details: specs/plan.md, sections 5 and 7.
"""

from cards.models import Card, CardVersion, UsageRecord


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
        "favorite": card.favorite,
        "color_identity": card.requested_color_identity,
        "power_level": card.power_level,
        "generation_effort": card.generation_effort,
        "current_version": card.current_version,
        "usage": {"text": usage_for(owner, card)},
    }


def list_cards(owner, favorite=None):
    """The cards of `owner` with their current version, newest first; `favorite` keeps only that kind (see spec RN-26)."""
    cards = Card.objects.select_related("current_version").filter(owner=owner, current_version__isnull=False)
    if favorite is not None:
        cards = cards.filter(favorite=favorite)
    return cards.order_by("-created_at", "-pk")


def list_versions(owner, card_id):
    """The versions of the card of `owner`, newest first, or None when there is no such card (see spec RN-25)."""
    card = get_card(owner, card_id)
    if card is None:
        return None
    return CardVersion.objects.filter(card_id=card.pk, owner=owner).order_by("-number")
