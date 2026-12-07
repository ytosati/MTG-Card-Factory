"""Response shapes of the API. Details: specs/plan.md, section 6."""

from rest_framework import serializers

from cards.models import Card, UsageRecord
from cards.services import EDITABLE_FIELDS
from catalog.models import SourceRecord
from core.models import Job
from generation.prompts import ADJUSTMENT_KINDS


class SettingIssueSerializer(serializers.Serializer):
    """A setting to fix or a notice."""

    setting = serializers.CharField()
    code = serializers.CharField()
    message = serializers.CharField()


class SourceSerializer(serializers.ModelSerializer):
    """Origin, publication date and download date of a source (see spec RN-01)."""

    class Meta:
        model = SourceRecord
        fields = ["source", "url", "published_at", "downloaded_at"]


class StatusSerializer(serializers.Serializer):
    """Configuration and database status; keys appear only as booleans (see spec RN-06)."""

    text_provider = serializers.CharField(allow_null=True)
    text_model = serializers.CharField(allow_null=True)
    text_model_fast = serializers.CharField(allow_null=True)
    text_key_configured = serializers.BooleanField()
    image_provider = serializers.CharField(allow_null=True)
    image_model = serializers.CharField(allow_null=True)
    settings = SettingIssueSerializer(many=True)
    next_start_port = serializers.IntegerField(allow_null=True)
    database_ready = serializers.BooleanField()
    sources = SourceSerializer(many=True)


class InstanceSerializer(serializers.Serializer):
    """The instance contract: a newer launcher reads it from an older instance (see spec RN-47)."""

    app = serializers.CharField()
    version = serializers.CharField()
    home = serializers.CharField()


class JobSerializer(serializers.ModelSerializer):
    """A job's progress and outcome; `result` is the job's JSON result and `error` the error envelope, or None."""

    # In memory while the job runs (see core.jobs); null otherwise.
    step = serializers.CharField(allow_null=True, read_only=True)

    class Meta:
        model = Job
        fields = ["id", "kind", "status", "progress", "step", "result", "error"]


class SetupSerializer(serializers.Serializer):
    """The Setup screen: readiness, build job, sizes in bytes, the listing's failure and settings to fix."""

    database_ready = serializers.BooleanField()
    job = JobSerializer(allow_null=True)
    download_size = serializers.IntegerField(allow_null=True)
    space_needed = serializers.IntegerField(allow_null=True)
    free_space = serializers.IntegerField(allow_null=True)
    listing_error = serializers.JSONField(allow_null=True)
    settings = SettingIssueSerializer(many=True)


class ModelConnectionSerializer(serializers.Serializer):
    """The result of trying one text model: fixed messages only, never provider text or a key."""

    setting = serializers.CharField()
    model = serializers.CharField()
    ok = serializers.BooleanField()
    code = serializers.CharField(allow_null=True)
    message = serializers.CharField(allow_null=True)
    setting_to_fix = serializers.CharField(allow_null=True)
    seconds = serializers.FloatField()


class ConnectionTestSerializer(serializers.Serializer):
    """`POST /api/status/connection-test`: one entry per text model tried (see spec RN-08)."""

    text = ModelConnectionSerializer(many=True)


class UsageQuerySerializer(serializers.Serializer):
    """The query of `GET /api/usage`: the card whose usage is shown."""

    card = serializers.UUIDField()


class TextUsageSerializer(serializers.ModelSerializer):
    """One text provider call of a card (see spec RN-09)."""

    class Meta:
        model = UsageRecord
        fields = ["provider", "model", "input_tokens", "output_tokens", "seconds", "outcome", "created_at"]


class UsageSerializer(serializers.Serializer):
    """The usage of a card: its text calls, oldest first."""

    card = serializers.UUIDField()
    text = TextUsageSerializer(many=True)


# Every color letter of an identity; colorless is the empty list (see spec RN-11).
COLOR_LETTERS = ("W", "U", "B", "R", "G")
IDEA_MAX_LENGTH = 1000


class ColorIdentityField(serializers.ListField):
    """A list of color letters; an invalid item is reported on the field itself, not on its index."""

    child = serializers.ChoiceField(choices=COLOR_LETTERS)
    default_error_messages = {"invalid_choice": "This value is not one of the allowed choices."}

    def to_internal_value(self, data):
        try:
            return super().to_internal_value(data)
        except serializers.ValidationError as error:
            # Item errors come keyed by index; a list-level error (not a list) is kept as is.
            if isinstance(error.detail, dict):
                self.fail("invalid_choice")
            raise


class GenerationRequestSerializer(serializers.Serializer):
    """The request of `POST /api/generations` (see spec RN-11, CA-26, CA-80); unknown fields are ignored."""

    # Not trimmed, so the idea is stored as sent; the limit counts Unicode characters.
    idea = serializers.CharField(max_length=IDEA_MAX_LENGTH, trim_whitespace=False)
    # An empty list is a colorless request chosen explicitly; null or a missing value is no choice.
    color_identity = ColorIdentityField(allow_empty=True)
    power_level = serializers.ChoiceField(choices=Card.PowerLevel.choices)
    generation_effort = serializers.ChoiceField(choices=Card.GenerationEffort.choices)

    def validate_idea(self, value):
        if not value.strip():
            self.fields["idea"].fail("blank")
        return value


class CardVersionSerializer(serializers.Serializer):
    """The fields of a card version shown by the Result screen (see spec RN-12, RN-13, RN-14, RN-22)."""

    number = serializers.IntegerField()
    created_at = serializers.DateTimeField()
    name = serializers.CharField()
    mana_cost = serializers.CharField()
    mana_value = serializers.IntegerField()
    type_line = serializers.CharField()
    rules_text = serializers.CharField()
    power = serializers.CharField()
    toughness = serializers.CharField()
    starting_loyalty = serializers.IntegerField(allow_null=True)
    rarity = serializers.CharField()
    design_intent = serializers.CharField()
    rationale = serializers.CharField()
    design_notes = serializers.CharField()
    design_notes_outdated = serializers.BooleanField()
    comparables = serializers.JSONField()
    power_indicator = serializers.CharField()
    power_justification = serializers.CharField()
    power_outdated = serializers.BooleanField()
    origin = serializers.CharField()
    status = serializers.CharField()
    validation = serializers.JSONField()
    revision_failure = serializers.JSONField(allow_null=True)


class CardUsageSerializer(serializers.Serializer):
    """The usage shown with a card: its text calls, oldest first."""

    text = TextUsageSerializer(many=True)


class CardSerializer(serializers.Serializer):
    """A card with its current version and its usage (see spec RN-26, RN-09)."""

    id = serializers.UUIDField()
    favorite = serializers.BooleanField()
    idea = serializers.CharField()
    color_identity = serializers.ListField(child=serializers.CharField())
    power_level = serializers.CharField()
    generation_effort = serializers.CharField()
    current_version = CardVersionSerializer(allow_null=True)
    usage = CardUsageSerializer()


class CardListItemSerializer(serializers.Serializer):
    """One card of the library: what its row needs (see spec RN-26)."""

    id = serializers.UUIDField()
    name = serializers.CharField(source="current_version.name")
    mana_cost = serializers.CharField(source="current_version.mana_cost")
    type_line = serializers.CharField(source="current_version.type_line")
    rarity = serializers.CharField(source="current_version.rarity")
    status = serializers.CharField(source="current_version.status")
    favorite = serializers.BooleanField()
    power_level = serializers.CharField()
    version = serializers.IntegerField(source="current_version.number")
    created_at = serializers.DateTimeField()
    updated_at = serializers.DateTimeField(source="current_version.created_at")


class CardListSerializer(serializers.Serializer):
    """`GET /api/cards`: the cards of the library."""

    cards = CardListItemSerializer(many=True)


class CardListQuerySerializer(serializers.Serializer):
    """The query of `GET /api/cards`: `favorite` keeps only favorites (true) or only the others (false)."""

    favorite = serializers.BooleanField(required=False, default=None, allow_null=True)


class CardVersionListSerializer(serializers.Serializer):
    """`GET /api/cards/{id}/versions`: every version of a card, newest first."""

    versions = CardVersionSerializer(many=True)


# Longest values a version stores (plan section 4); a longer one is a field error, never a rejected card.
FIELD_LIMITS = {"name": 200, "mana_cost": 100, "type_line": 200, "power": 16, "toughness": 16, "rules_text": 4000}
MAX_STARTING_LOYALTY = 1_000_000


class CardPatchSerializer(serializers.Serializer):
    """The body of `PATCH /api/cards/{id}`: a favorite change alone, or edited text fields with `based_on`.

    Not trimmed and not checked for rules here: a malformed cost is saved as a rejected version (spec RN-23).
    """

    favorite = serializers.BooleanField(required=False)
    based_on = serializers.IntegerField(required=False, min_value=1)
    name = serializers.CharField(required=False, max_length=FIELD_LIMITS["name"], trim_whitespace=False)
    mana_cost = serializers.CharField(
        required=False, allow_blank=True, max_length=FIELD_LIMITS["mana_cost"], trim_whitespace=False
    )
    type_line = serializers.CharField(required=False, max_length=FIELD_LIMITS["type_line"], trim_whitespace=False)
    rules_text = serializers.CharField(
        required=False, allow_blank=True, max_length=FIELD_LIMITS["rules_text"], trim_whitespace=False
    )
    power = serializers.CharField(
        required=False, allow_blank=True, max_length=FIELD_LIMITS["power"], trim_whitespace=False
    )
    toughness = serializers.CharField(
        required=False, allow_blank=True, max_length=FIELD_LIMITS["toughness"], trim_whitespace=False
    )
    starting_loyalty = serializers.IntegerField(
        required=False, allow_null=True, min_value=0, max_value=MAX_STARTING_LOYALTY
    )

    def validate(self, attrs):
        refused = {name: "Not editable." for name in self.initial_data if name not in self.fields}
        if refused:
            raise serializers.ValidationError(refused, code="invalid")
        edited = [name for name in attrs if name in EDITABLE_FIELDS]
        if "favorite" in attrs:
            if edited or "based_on" in attrs:
                raise serializers.ValidationError({"favorite": "Send it alone."}, code="invalid")
            return attrs
        if not edited:
            raise serializers.ValidationError({"non_field_errors": "Nothing to change."}, code="invalid")
        if "based_on" not in attrs:
            raise serializers.ValidationError({"based_on": "This field is required."}, code="required")
        return attrs


class RestoreSerializer(serializers.Serializer):
    """The body of `POST /api/cards/{id}/versions/{n}/restore`: the version the person is looking at."""

    based_on = serializers.IntegerField(min_value=1)


class AdjustmentRequestSerializer(serializers.Serializer):
    """The body of `POST /api/cards/{id}/adjustments`: the adjustment and the version it starts from (see spec RN-24)."""

    kind = serializers.ChoiceField(choices=ADJUSTMENT_KINDS)
    based_on = serializers.IntegerField(min_value=1)
