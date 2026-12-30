from django.contrib.auth.models import AbstractUser
from django.db import models

class User(AbstractUser):
    class Role(models.TextChoices):
        STUDENT = "student"; STAFF = "staff"; ADMIN = "admin"
        COLLEGE_ADMIN = "college_admin"; FACULTY = "faculty"
    email = models.EmailField(unique=True)
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.STUDENT, db_index=True)
    college_name = models.CharField(max_length=200, blank=True)
    leaderboard_opt_in = models.BooleanField(default=False)
    assigned_staff = models.ForeignKey("self", null=True, blank=True, on_delete=models.SET_NULL,
                                       related_name="assigned_students")
    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["username"]
    @property
    def is_staff_role(self):
        return self.role in {self.Role.STAFF, self.Role.FACULTY, self.Role.COLLEGE_ADMIN, self.Role.ADMIN}
