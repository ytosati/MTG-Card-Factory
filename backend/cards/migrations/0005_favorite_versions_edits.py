import django.utils.timezone
from django.db import migrations, models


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
