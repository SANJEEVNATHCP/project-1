from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

User = get_user_model()

def user_data(u):
    return {"id": u.id, "email": u.email, "username": u.username, "role": u.role,
            "college_name": u.college_name, "leaderboard_opt_in": u.leaderboard_opt_in}

class RegisterView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"
    def post(self, request):
        email = (request.data.get("email") or "").strip().lower()
        password = request.data.get("password") or ""
        if not email or User.objects.filter(email=email).exists():
            return Response({"detail": "Email required or already registered."}, status=400)
        try:
            validate_password(password)
        except ValidationError as e:
            return Response({"detail": list(e.messages)}, status=400)
        # Role is NEVER taken from the client: registration always creates a student.
        user = User.objects.create_user(
            username=email.split("@")[0] + str(User.objects.count() + 1),
            email=email, password=password, role=User.Role.STUDENT,
            college_name=(request.data.get("college_name") or "")[:200])
        return Response(user_data(user), status=status.HTTP_201_CREATED)

class MeView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request):
        return Response(user_data(request.user))
    def patch(self, request):
        if "leaderboard_opt_in" in request.data:
            request.user.leaderboard_opt_in = bool(request.data["leaderboard_opt_in"])
            request.user.save(update_fields=["leaderboard_opt_in"])
        return Response(user_data(request.user))
