import django.utils.timezone
from django.db import migrations, models


def _date_earlier_versions(apps, schema_editor):
    """Versions saved before this migration take their card's creation time, not the time of the upgrade."""
    CardVersion = apps.get_model("cards", "CardVersion")
    for version in CardVersion.objects.select_related("card").only("pk", "card__created_at"):
        CardVersion.objects.filter(pk=version.pk).update(created_at=version.card.created_at)


class Migration(migrations.Migration):

    dependencies = [
        ('cards', '0004_owner'),
    ]

    operations = [
        migrations.AddField(
            model_name='card',
            name='favorite',
            field=models.BooleanField(default=False),
        ),
        migrations.AddField(
            model_name='cardversion',
            name='power_outdated',
            field=models.BooleanField(default=False),
        ),
        migrations.AddField(
            model_name='cardversion',
            name='created_at',
            field=models.DateTimeField(auto_now_add=True, default=django.utils.timezone.now),
            preserve_default=False,
        ),
        migrations.RunPython(_date_earlier_versions, migrations.RunPython.noop),
        migrations.AlterField(
            model_name='cardversion',
            name='origin',
            field=models.CharField(
                choices=[
                    ('generated', 'Generated'),
                    ('revised', 'Revised'),
                    ('edited', 'Edited'),
                    ('adjusted', 'Adjusted'),
                    ('restored', 'Restored'),
                ],
                default='generated',
                max_length=16,
            ),
        ),
    ]
