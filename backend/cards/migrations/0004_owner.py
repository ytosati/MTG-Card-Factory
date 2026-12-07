import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models

# Same value as core.owners.LOCAL_USERNAME, fixed here so the migration never changes with the code.
LOCAL_USERNAME = "local"
TABLES = ("card", "cardversion", "usagerecord")


def give_rows_to_local_user(apps, schema_editor):
    """Rows saved before owners existed belong to the local user, created here when any row needs it."""
    user_model = apps.get_model(*settings.AUTH_USER_MODEL.split("."))
    to_fill = [apps.get_model("cards", name) for name in ("Card", "CardVersion", "UsageRecord")]
    if not any(model.objects.exists() for model in to_fill):
        return
    user = user_model.objects.filter(username=LOCAL_USERNAME).first()
    if user is None:
        # "!" is not a valid password hash: the account can never be signed in to (an unusable password).
        user = user_model.objects.create(username=LOCAL_USERNAME, password="!")
    for model in to_fill:
        model.objects.filter(owner__isnull=True).update(owner=user)


class Migration(migrations.Migration):

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ("cards", "0003_usage_seconds"),
    ]

    operations = [
        *[
            migrations.AddField(
                model_name=table,
                name="owner",
                field=models.ForeignKey(
                    null=True, on_delete=django.db.models.deletion.CASCADE, to=settings.AUTH_USER_MODEL
                ),
            )
            for table in TABLES
        ],
        migrations.RunPython(give_rows_to_local_user, migrations.RunPython.noop),
        *[
            migrations.AlterField(
                model_name=table,
                name="owner",
                field=models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, to=settings.AUTH_USER_MODEL),
            )
            for table in TABLES
        ],
    ]
