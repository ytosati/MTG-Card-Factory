"""API routes under `/api/`. Details: specs/plan.md, section 6."""

from django.urls import path, re_path

from api import views

urlpatterns = [
    path("status", views.StatusView.as_view(), name="status"),
    path("status/connection-test", views.ConnectionTestView.as_view(), name="connection-test"),
    path("setup", views.SetupView.as_view(), name="setup"),
    path("setup/build", views.SetupBuildView.as_view(), name="setup-build"),
    path("instance", views.InstanceView.as_view(), name="instance"),
    path("heartbeat", views.HeartbeatView.as_view(), name="heartbeat"),
    path("jobs/<uuid:job_id>", views.JobView.as_view(), name="job"),
    path("usage", views.UsageView.as_view(), name="usage"),
    path("generations", views.GenerationsView.as_view(), name="generations"),
    path("cards", views.CardsView.as_view(), name="cards"),
    path("cards/<uuid:card_id>", views.CardView.as_view(), name="card"),
    path("cards/<uuid:card_id>/versions", views.CardVersionsView.as_view(), name="card-versions"),
    path("cards/<uuid:card_id>/adjustments", views.CardAdjustmentsView.as_view(), name="card-adjustments"),
    path(
        "cards/<uuid:card_id>/versions/<int:number>/restore",
        views.CardVersionRestoreView.as_view(),
        name="card-version-restore",
    ),
    # Last: an unknown API path answers 404 in the envelope, never an HTML page.
    re_path(r"", views.not_found),
]
