from django.conf import settings
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import AIInteraction

class ChatView(APIView):
    """Demo mode by default — runs with no API key. Live provider is env-gated;
    wire the real provider call here only when AI_LIVE_PROVIDER_ENABLED=1 and a key exists.
    AI gives feedback commentary only; it never scores or unlocks anything."""
    def post(self, request):
        prompt = (request.data.get("prompt") or "")[:4000]
        if not prompt:
            return Response({"detail": "prompt required"}, status=400)
        live = settings.AI_LIVE_PROVIDER_ENABLED and bool(settings.AI_PROVIDER_API_KEY)
        if live:
            return Response({"detail": "Live provider enabled but not wired in this merged skeleton."}, status=501)
        reply = ("[Demo AI tutor] Good question. Break it into: goal, audience, "
                 "one measurable next step. (Live AI is disabled; this is a simulated reply.)")
        AIInteraction.objects.create(user=request.user, feature=request.data.get("feature", "tutor"),
                                     prompt=prompt, response=reply, mode="demo")
        return Response({"mode": "demo", "response": reply})
