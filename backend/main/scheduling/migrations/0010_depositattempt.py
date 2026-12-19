from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [("scheduling", "0009_review_two_way")]

    operations = [
        migrations.CreateModel(
            name="DepositAttempt",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("status", models.CharField(choices=[("accepted", "Accepted"), ("declined", "Declined")], max_length=8)),
                ("decline_code", models.CharField(blank=True, max_length=32)),
                ("card_brand", models.CharField(max_length=32)),
                ("card_last4", models.CharField(max_length=4)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("checkout_session", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="deposit_attempts", to="scheduling.checkoutsession")),
            ],
        ),
    ]
