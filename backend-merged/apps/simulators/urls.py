from django.urls import path
from .ga4lab import GA4LAB_URLPATTERNS
from .crmlab import CRMLAB_URLPATTERNS
from .maillab import MAILLAB_URLPATTERNS
from .sociallab import SOCIALLAB_URLPATTERNS
from .whatslab import WHATSLAB_URLPATTERNS
from .tool_aichat import AICHAT_URLPATTERNS
from .tool_aiimage import AIIMAGE_URLPATTERNS
from .tool_aicompare import AICOMPARE_URLPATTERNS
from .tool_promptstudio import PROMPTSTUDIO_URLPATTERNS
from .tool_prompteval import PROMPTEVAL_URLPATTERNS
from .tool_promptcatalogue import PROMPTCATALOGUE_URLPATTERNS
from .tool_promptlibrary import PROMPTLIBRARY_URLPATTERNS
from .tool_agentbuilder import AGENTBUILDER_URLPATTERNS
from .tool_modelconfig import MODELCONFIG_URLPATTERNS
from .tool_workflowbuilder import WORKFLOWBUILDER_URLPATTERNS
from .tool_apitester import APITESTER_URLPATTERNS
from .tool_aianalytics import AIANALYTICS_URLPATTERNS
from .tool_crmagent import CRMAGENT_URLPATTERNS
from .tool_agentmonitor import AGENTMONITOR_URLPATTERNS
from .tool_agentsecurity import AGENTSECURITY_URLPATTERNS
from .tool_certpath import CERTPATH_URLPATTERNS
from .tool_certexam import CERTEXAM_URLPATTERNS
from .tool_brandlab import BRANDLAB_URLPATTERNS
from .tool_sitelab import SITELAB_URLPATTERNS
from .tool_seolab import SEOLAB_URLPATTERNS
from .tool_metalab import METALAB_URLPATTERNS
from .tool_capstonelab import CAPSTONELAB_URLPATTERNS
from .scenario_attempts import ScenarioAttemptView
from .views import (ScenarioView, SubmitView, TagLabPreviewView,
                    TagLabScenarioView, TagLabSubmitView, TagLabTaskGradeView,
                    TagLabTaskListView, TaskGradeView, TaskListView)

# AdLab + TagLab Simulator routes; google-ads/* kept as legacy aliases.
# Mounted under api/v1/simulators/ (config/urls.py).
urlpatterns = [path("scenario-attempts/", ScenarioAttemptView.as_view()),
               path("adlab/scenario/", ScenarioView.as_view()),
               path("adlab/submit/", SubmitView.as_view()),
               path("adlab/tasks/", TaskListView.as_view()),
               path("adlab/tasks/grade/", TaskGradeView.as_view()),
               path("google-ads/scenario/", ScenarioView.as_view()),
               path("google-ads/submit/", SubmitView.as_view()),
               path("taglab/scenario/", TagLabScenarioView.as_view()),
               path("taglab/preview/", TagLabPreviewView.as_view()),
               path("taglab/submit/", TagLabSubmitView.as_view()),
               path("taglab/tasks/", TagLabTaskListView.as_view()),
               path("taglab/tasks/grade/", TagLabTaskGradeView.as_view()),
               ] + GA4LAB_URLPATTERNS + MAILLAB_URLPATTERNS + WHATSLAB_URLPATTERNS + CRMLAB_URLPATTERNS + SOCIALLAB_URLPATTERNS + AICHAT_URLPATTERNS + AIIMAGE_URLPATTERNS + AICOMPARE_URLPATTERNS + PROMPTSTUDIO_URLPATTERNS + PROMPTEVAL_URLPATTERNS + PROMPTCATALOGUE_URLPATTERNS + PROMPTLIBRARY_URLPATTERNS + AGENTBUILDER_URLPATTERNS + MODELCONFIG_URLPATTERNS + WORKFLOWBUILDER_URLPATTERNS + APITESTER_URLPATTERNS + AIANALYTICS_URLPATTERNS + CRMAGENT_URLPATTERNS + AGENTMONITOR_URLPATTERNS + AGENTSECURITY_URLPATTERNS + CERTPATH_URLPATTERNS + CERTEXAM_URLPATTERNS + BRANDLAB_URLPATTERNS + SITELAB_URLPATTERNS + SEOLAB_URLPATTERNS + METALAB_URLPATTERNS + CAPSTONELAB_URLPATTERNS
