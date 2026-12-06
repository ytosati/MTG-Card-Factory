"""API views. Details: specs/plan.md, section 6."""

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import NotFound
from rest_framework.response import Response
from rest_framework.views import APIView

from api.serializers import (
    AdjustmentRequestSerializer,
    CardListQuerySerializer,
    CardListSerializer,
    CardPatchSerializer,
    CardSerializer,
    CardVersionListSerializer,
    ConnectionTestSerializer,
    GenerationRequestSerializer,
    InstanceSerializer,
    JobSerializer,
    RestoreSerializer,
    SetupSerializer,
    StatusSerializer,
    UsageQuerySerializer,
    UsageSerializer,
)
from api.services import run_connection_test, start_adjustment, start_generation
from cards import services as card_services
from cards.selectors import card_detail, get_card, list_cards, list_versions, usage_for
from catalog.setup import request_build, setup_snapshot
from core.owners import request_owner
from core import watchdog
from core.errors import CARD_NOT_FOUND_MESSAGE, CODE_NOT_FOUND, MappedError
from core.instance import instance_snapshot
from core.jobs import get_job
from core.status import status_snapshot

ANY_METHOD = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]


class StatusView(APIView):
    """Configuration status, database readiness and sources."""

    permission_classes = []

    def get(self, request):
        return Response(StatusSerializer(status_snapshot()).data)


class ConnectionTestView(APIView):
    """Tries the text key and models with a minimal call each (see spec RN-08)."""

    permission_classes = []

    def post(self, request):
        # Reading the body makes a non-JSON or malformed one answer bad_request before any call.
        request.data
        return Response(ConnectionTestSerializer(run_connection_test(request_owner(request))).data)


class InstanceView(APIView):
    """Identifies Card Factory and its home on this port, for the launcher probe."""

    permission_classes = []

    def get(self, request):
        return Response(InstanceSerializer(instance_snapshot()).data)


class HeartbeatView(APIView):
    """A tab is still open: keeps the launcher's watchdog from stopping the application."""

    permission_classes = []

    def post(self, request):
        # Reading the body makes a non-JSON or malformed one answer bad_request before the heartbeat counts.
        request.data
        watchdog.heartbeat()
        return Response(status=status.HTTP_204_NO_CONTENT)


class JobView(APIView):
    """A long operation's progress, result or error."""

    permission_classes = []

    def get(self, request, job_id):
        job = get_job(job_id)
        if job is None:
            raise NotFound()
        return Response(JobSerializer(job).data)


class SetupView(APIView):
    """Build state, download size and free space for the Setup screen (see spec RN-28)."""

    permission_classes = []

    def get(self, request):
        return Response(SetupSerializer(setup_snapshot()).data)


class SetupBuildView(APIView):
    """Starts the reference database build, or returns the one that runs."""

    permission_classes = []

    def post(self, request):
        # Reading the body makes a non-JSON or malformed one answer bad_request before a build starts.
        request.data
        return Response(JobSerializer(request_build()).data, status=status.HTTP_202_ACCEPTED)


class UsageView(APIView):
    """The text usage records of a card (see spec RN-09)."""

    def get(self, request):
        owner = request_owner(request)
        query = UsageQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        card = get_card(owner, query.validated_data["card"])
        if card is None:
            raise MappedError(CODE_NOT_FOUND, CARD_NOT_FOUND_MESSAGE)
        return Response(UsageSerializer({"card": card.pk, "text": usage_for(owner, card)}).data)


class GenerationsView(APIView):
    """Starts a card generation as a job (see spec RN-11, RN-50)."""

    def post(self, request):
        serializer = GenerationRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        job = start_generation(request_owner(request), serializer.validated_data)
        return Response(JobSerializer(job).data, status=status.HTTP_202_ACCEPTED)


def _card_answer(owner, card_id, http_status=status.HTTP_200_OK):
    detail = card_detail(owner, card_id)
    if detail is None:
        raise MappedError(CODE_NOT_FOUND, CARD_NOT_FOUND_MESSAGE)
    return Response(CardSerializer(detail).data, status=http_status)


class CardsView(APIView):
    """The cards of the library, optionally only the favorites (see spec RN-26)."""

    def get(self, request):
        query = CardListQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        cards = list_cards(request_owner(request), query.validated_data["favorite"])
        return Response(CardListSerializer({"cards": cards}).data)


class CardView(APIView):
    """A card with its current version and its text usage; edited, favorited or deleted (see spec RN-23, RN-26)."""

    def get(self, request, card_id):
        return _card_answer(request_owner(request), card_id)

    def patch(self, request, card_id):
        owner = request_owner(request)
        body = CardPatchSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        data = body.validated_data
        if "favorite" in data:
            card_services.set_favorite(owner, card_id, data["favorite"])
        else:
            based_on = data.pop("based_on")
            card_services.edit_fields(owner, card_id, based_on=based_on, **data)
        return _card_answer(owner, card_id)

    def delete(self, request, card_id):
        card_services.delete_card(request_owner(request), card_id)
        return Response(status=status.HTTP_204_NO_CONTENT)


class CardAdjustmentsView(APIView):
    """Starts a quick adjustment of a card as a job (see spec RN-24, RN-50)."""

    def post(self, request, card_id):
        owner = request_owner(request)
        body = AdjustmentRequestSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        if get_card(owner, card_id) is None:
            raise MappedError(CODE_NOT_FOUND, CARD_NOT_FOUND_MESSAGE)
        data = body.validated_data
        job = start_adjustment(owner, card_id, data["kind"], data["based_on"])
        return Response(JobSerializer(job).data, status=status.HTTP_202_ACCEPTED)


class CardVersionsView(APIView):
    """The versions of a card, newest first (see spec RN-25)."""

    def get(self, request, card_id):
        versions = list_versions(request_owner(request), card_id)
        if versions is None:
            raise MappedError(CODE_NOT_FOUND, CARD_NOT_FOUND_MESSAGE)
        return Response(CardVersionListSerializer({"versions": versions}).data)


class CardVersionRestoreView(APIView):
    """Restores an earlier version as a new one (see spec RN-25)."""

    def post(self, request, card_id, number):
        owner = request_owner(request)
        body = RestoreSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        card_services.restore_version(owner, card_id, number, based_on=body.validated_data["based_on"])
        return _card_answer(owner, card_id, status.HTTP_201_CREATED)


@api_view(ANY_METHOD)
@permission_classes([])
def not_found(request, *args, **kwargs):
    """Any unknown `/api/` path, whatever the method."""
    raise NotFound()
