from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("tickets", "0001_initial"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]
    operations = [
        migrations.AddField(
            model_name="ticket",
            name="checked_in_by",
            field=models.ForeignKey(
                to=settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
                related_name="approved_tickets", null=True, blank=True, editable=False
            ),
        )
    ]
