from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import Notification

class ListView(APIView):
    def get(self, request):
        qs = Notification.objects.filter(user=request.user)
        paginator = PageNumberPagination()
        items = paginator.paginate_queryset(qs, request)
        return paginator.get_paginated_response(
            [{"id": n.id, "title": n.title, "body": n.body, "is_read": n.is_read} for n in items])
    def post(self, request):  # mark all read
        Notification.objects.filter(user=request.user, is_read=False).update(is_read=True)
        return Response({"ok": True})
