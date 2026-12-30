from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.students.models import StudentProfile

from .budget_calculator import CampaignBudgetCalculatorService, DEFAULT_SCENARIO
from .keyword_engine import KeywordAdGroupService
from .landing_page_engine import CONVERSION_EVENT_GUIDE, RUBRIC_CRITERIA, LandingPageEvaluationService
from .optimisation_engine import OptimisationChallengeService
from .rsa_engine import RsaAndAssetsService
from .services import GoogleAdsSimulatorService


def _get_student(user):
    profile, _ = StudentProfile.objects.get_or_create(user=user)
    return profile


class GoogleAdsDraftView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        student = _get_student(request.user)
        return Response(GoogleAdsSimulatorService.get_draft(student), status=status.HTTP_200_OK)

    def put(self, request):
        student = _get_student(request.user)
        return Response(
            GoogleAdsSimulatorService.save_draft(student, request.data),
            status=status.HTTP_200_OK,
        )


class GoogleAdsValidateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        errors = GoogleAdsSimulatorService.validate_campaign_state(request.data)
        return Response(
            {"is_valid": len(errors) == 0, "validation_errors": errors},
            status=status.HTTP_200_OK,
        )


class GoogleAdsSubmitView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        student = _get_student(request.user)
        result = GoogleAdsSimulatorService.submit_simulation(student, request.data)
        return Response(result, status=status.HTTP_201_CREATED)


class AdGroupListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        student = _get_student(request.user)
        return Response(
            KeywordAdGroupService.get_state_summary(student, request.query_params.get("session_id")),
            status=status.HTTP_200_OK,
        )

    def post(self, request):
        student = _get_student(request.user)
        return Response(
            KeywordAdGroupService.create_ad_group(student, request.data),
            status=status.HTTP_201_CREATED,
        )


class AdGroupDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, group_id: str):
        student = _get_student(request.user)
        return Response(
            KeywordAdGroupService.update_ad_group(student, group_id, request.data),
            status=status.HTTP_200_OK,
        )

    def delete(self, request, group_id: str):
        student = _get_student(request.user)
        return Response(
            KeywordAdGroupService.delete_ad_group(student, group_id),
            status=status.HTTP_200_OK,
        )


class KeywordCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, group_id: str):
        student = _get_student(request.user)
        return Response(
            KeywordAdGroupService.add_keyword(student, group_id, request.data),
            status=status.HTTP_201_CREATED,
        )


class KeywordDeleteView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request, group_id: str, keyword_id: str):
        student = _get_student(request.user)
        return Response(
            KeywordAdGroupService.delete_keyword(student, group_id, keyword_id),
            status=status.HTTP_200_OK,
        )


class NegativeKeywordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        student = _get_student(request.user)
        return Response(
            KeywordAdGroupService.add_negative_keyword(student, request.data.get("text", "")),
            status=status.HTTP_201_CREATED,
        )

    def delete(self, request):
        student = _get_student(request.user)
        return Response(
            KeywordAdGroupService.remove_negative_keyword(student, request.data.get("text", "")),
            status=status.HTTP_200_OK,
        )


class KeywordSuggestionsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        student = _get_student(request.user)
        return Response(
            {"suggestions": KeywordAdGroupService.get_suggestions(student)},
            status=status.HTTP_200_OK,
        )


class SimulatedSearchTermsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        student = _get_student(request.user)
        return Response(
            KeywordAdGroupService.simulate_search_terms(student),
            status=status.HTTP_200_OK,
        )


class KeywordPerformanceView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        student = _get_student(request.user)
        return Response(
            KeywordAdGroupService.simulate_keyword_performance(student),
            status=status.HTTP_200_OK,
        )


class GoogleAdsRsaView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        student = _get_student(request.user)
        return Response(RsaAndAssetsService.get_rsa(student), status=status.HTTP_200_OK)

    def put(self, request):
        student = _get_student(request.user)
        return Response(RsaAndAssetsService.save_rsa(student, request.data), status=status.HTTP_200_OK)


class GoogleAdsAssetsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        student = _get_student(request.user)
        return Response(RsaAndAssetsService.get_assets(student), status=status.HTTP_200_OK)

    def put(self, request):
        student = _get_student(request.user)
        return Response(RsaAndAssetsService.save_assets(student, request.data), status=status.HTTP_200_OK)


class GoogleAdsRsaPreviewView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        student = _get_student(request.user)
        combo = int(request.query_params.get("combo", 0))
        return Response(RsaAndAssetsService.get_preview(student, combo), status=status.HTTP_200_OK)


class BudgetCalculatorView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(CampaignBudgetCalculatorService.calculate(DEFAULT_SCENARIO), status=status.HTTP_200_OK)

    def post(self, request):
        return Response(CampaignBudgetCalculatorService.calculate(request.data), status=status.HTTP_200_OK)


class LandingPageAuditListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        student = _get_student(request.user)
        return Response(
            {
                "rubric": RUBRIC_CRITERIA,
                "conversion_event_guide": CONVERSION_EVENT_GUIDE,
                "audits": LandingPageEvaluationService.list_audits(student),
            },
            status=status.HTTP_200_OK,
        )

    def post(self, request):
        student = _get_student(request.user)
        audit = LandingPageEvaluationService.save_and_evaluate(student, request.data)
        return Response(audit, status=status.HTTP_201_CREATED)


class LandingPageAuditDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, audit_id: str):
        student = _get_student(request.user)
        return Response(LandingPageEvaluationService.get_audit(student, audit_id), status=status.HTTP_200_OK)


class GoogleAdsHistoryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        student = _get_student(request.user)
        return Response(
            {"runs": GoogleAdsSimulatorService.get_simulation_history(student)},
            status=status.HTTP_200_OK,
        )


class OptimisationChallengeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        student = _get_student(request.user)
        return Response(OptimisationChallengeService.get_or_create_challenge(student), status=status.HTTP_200_OK)


class OptimisationDecisionsView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, challenge_id: str):
        student = _get_student(request.user)
        decisions = request.data.get("decisions", [])
        return Response(
            OptimisationChallengeService.save_decisions(student, challenge_id, decisions),
            status=status.HTTP_200_OK,
        )


class OptimisationResimulateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, challenge_id: str):
        student = _get_student(request.user)
        updated_state = request.data.get("campaign_state")
        return Response(
            OptimisationChallengeService.resimulate(student, challenge_id, updated_state),
            status=status.HTTP_200_OK,
        )
