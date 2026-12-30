import os
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.curriculum.models import Assignment
from .models import Submission

ALLOWED_EXT = {".pdf", ".png", ".jpg", ".jpeg", ".docx", ".txt", ".md"}
MAX_BYTES = 10 * 1024 * 1024

def serialize(s):
    return {"id": s.id, "assignment_id": s.assignment_id, "student": s.user.email,
            "status": s.status, "feedback": s.feedback, "text": s.text,
            "file": s.file.url if s.file else None}

class CreateView(APIView):
    def post(self, request):
        assignment = get_object_or_404(Assignment, id=request.data.get("assignment_id"))
        f = request.FILES.get("file")
        if f:
            if os.path.splitext(f.name)[1].lower() not in ALLOWED_EXT:
                return Response({"detail": "File type not allowed."}, status=400)
            if f.size > MAX_BYTES:
                return Response({"detail": "File over 10 MB."}, status=400)
        s = Submission.objects.create(user=request.user, assignment=assignment, file=f,
                                      text=request.data.get("text", ""))
        return Response(serialize(s), status=status.HTTP_201_CREATED)

class StaffQueueView(APIView):
    """Staff see ONLY submissions from students assigned to them (admin sees all)."""
    def get(self, request):
        if not request.user.is_staff_role:
            return Response({"detail": "Staff only."}, status=403)
        qs = Submission.objects.select_related("user", "assignment").filter(status=Submission.Status.PENDING)
        if request.user.role != "admin":
            qs = qs.filter(user__assigned_staff=request.user)
        page = self.paginate(qs)
        return page
    def paginate(self, qs):
        from rest_framework.pagination import PageNumberPagination
        paginator = PageNumberPagination()
        items = paginator.paginate_queryset(qs.order_by("-created_at"), self.request)
        return paginator.get_paginated_response([serialize(s) for s in items])

class ReviewView(APIView):
    def post(self, request, pk):
        if not request.user.is_staff_role:
            return Response({"detail": "Staff only."}, status=403)
        qs = Submission.objects.select_related("user")
        if request.user.role != "admin":
            qs = qs.filter(user__assigned_staff=request.user)
        s = get_object_or_404(qs, id=pk)
        s.status = request.data.get("status", Submission.Status.APPROVED)
        if s.status not in Submission.Status.values:
            return Response({"detail": "Invalid status."}, status=400)
        s.feedback = request.data.get("feedback", "")
        s.reviewer = request.user
        s.save(update_fields=["status", "feedback", "reviewer"])
        return Response(serialize(s))
