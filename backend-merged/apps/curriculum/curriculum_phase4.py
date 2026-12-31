"""Phase 4 curriculum data: Module 15 capstone.

New 15-module curriculum (user brief, 2026-12-31):
  Phase 4: Final Practical Capstone
  Module 15: Complete AI-Powered Digital Marketing Project

Pure data module, no Django imports, so the seed command (or any importer)
can consume it. Shape mirrors the other curriculum_phase*.py files:

    PHASE = {"number": 4, "title": ...}
    MODULES = [
        {
            "number": 15, "phase": 4, "title": ..., "boss_pass_score": 70,
            "topics": [   # chapters, in order
                {"order": 1, "title": ...,
                 "lesson": {"title": ..., "body": ..., "is_draft": True},
                 "activity": {"title": ..., "instructions": ..., "xp": 50},
                 "tools": ["AdLab Simulator", ...]},
                ...
            ],
            "questions": [{"text": ..., "choices": [...], "correct_index": 0}],
            "assignment": {"title": ..., "instructions": ...},
        }
    ]

All lesson/activity content is DRAFT and needs trainer verification before
student use. Every simulated result must stay labelled SIMULATED; students
must never present simulated numbers as real client results.
"""

PHASE = {"number": 4, "title": "Final Practical Capstone"}

# The 10 required capstone activities from the brief, in order. Each one is
# one chapter/topic of Module 15 and reuses work from Modules 1-14.
CAPSTONE_REQUIRED_ACTIVITIES = [
    "Select a real or practice business.",
    "Develop its website and landing page.",
    "Implement SEO.",
    "Create social media campaigns.",
    "Build Google Ads and Meta Ads campaign simulations.",
    "Configure email and WhatsApp marketing.",
    "Connect marketing analytics.",
    "Build at least one functional AI marketing agent.",
    "Automate lead generation and management.",
    "Generate a final marketing performance report.",
]

# Portfolio rubric for the capstone assignment (percentages sum to 100).
CAPSTONE_RUBRIC = [
    {"area": "Business, audience and objectives", "weight": 10},
    {"area": "Website and landing page", "weight": 10},
    {"area": "SEO implementation", "weight": 10},
    {"area": "Social media campaigns", "weight": 10},
    {"area": "Google Ads and Meta Ads simulations", "weight": 15},
    {"area": "Email and WhatsApp marketing", "weight": 10},
    {"area": "Analytics connection and measurement", "weight": 10},
    {"area": "Functional AI marketing agent", "weight": 10},
    {"area": "Lead generation and management automation", "weight": 10},
    {"area": "Final performance report and presentation", "weight": 5},
]


def _topic(order, title, lesson_body, activity_instructions, tools, xp=50):
    return {
        "order": order,
        "title": title,
        "lesson": {
            "title": f"{title} — capstone guide",
            "body": lesson_body,
            "is_draft": True,
        },
        "activity": {
            "title": f"Capstone: {title}",
            "instructions": activity_instructions,
            "xp": xp,
        },
        "tools": tools,
    }


MODULE_15 = {
    "number": 15,
    "phase": 4,
    "title": "Complete AI-Powered Digital Marketing Project",
    "boss_pass_score": 70,
    "goal": (
        "Combine the practical work from Modules 1-14 into one complete, "
        "presentable AI-powered digital marketing project for a real or "
        "practice business."
    ),
    "required_activities": CAPSTONE_REQUIRED_ACTIVITIES,
    "rubric": CAPSTONE_RUBRIC,
    "topics": [
        _topic(
            1,
            "Select a Real or Practice Business",
            "DRAFT — trainer verification required. Choose one business and use "
            "it for the whole capstone. Reuse Module 1 work: practice business "
            "registration, competitor research, customer research, buyer persona, "
            "marketing objectives and KPI configuration. Write a one-page brief: "
            "business, offer, target customer, location, budget assumption, main "
            "objective and the KPI that proves success. If a real business is "
            "used, take permission first and never publish its private data.",
            "Submit the one-page business brief: business profile, 3 competitors, "
            "buyer persona, objective, primary KPI and budget assumption. "
            "Deliverable: capstone brief document.",
            ["Certification Path & Badges"],
        ),
        _topic(
            2,
            "Develop the Website and Landing Page",
            "DRAFT — trainer verification required. Reuse Module 2: website and "
            "page development, landing page creation, CTA configuration, lead form "
            "integration, mobile responsiveness and website speed testing. The "
            "landing page must match the capstone offer and persona, with one "
            "clear CTA above the fold and a working (simulated) lead form.",
            "Present the website/landing page: homepage, offer landing page, CTA, "
            "lead form, mobile view check and speed-test result with fixes. "
            "Deliverable: page links/screenshots plus speed and mobile checklist.",
            ["TagLab Simulator", "AdLab Simulator"],
        ),
        _topic(
            3,
            "Implement SEO",
            "DRAFT — trainer verification required. Reuse Module 3: keyword "
            "research, competitor keyword analysis, on-page SEO, technical SEO "
            "audit, Google Search Console setup and AEO/GEO content optimisation. "
            "Apply titles, meta descriptions, headings, internal links and FAQ/"
            "answer content to the capstone pages; list every change made.",
            "Submit keyword list with search intent, competitor gap notes, on-page "
            "changes applied, technical audit findings and Search Console/"
            "AEO-GEO checklist. Deliverable: SEO implementation sheet.",
            ["M11 · Prompt Studio", "M10 · AI Chat Assistant"],
        ),
        _topic(
            4,
            "Create Social Media Campaigns",
            "DRAFT — trainer verification required. Reuse Modules 4-5: content "
            "calendar, poster/reel/story creation, captions and hashtags, "
            "scheduling, comment management and engagement analytics. Plan a "
            "minimum 2-week campaign for the capstone business with clear content "
            "pillars tied to the objective. Poster design is visual teaching: "
            "element placement, user attraction and catchy elements.",
            "Submit the 2-week content calendar, at least 6 ready posts/reels with "
            "captions and hashtags, scheduling plan and engagement reply samples. "
            "Deliverable: social campaign pack.",
            ["SocialLab Simulator", "Poster Design Teaching", "M10 · AI Image Workspace"],
        ),
        _topic(
            5,
            "Build Google Ads and Meta Ads Campaign Simulations",
            "DRAFT — trainer verification required. Reuse Modules 6-7. Google Ads: "
            "campaign and ad group configuration, keyword selection, negative "
            "keywords, responsive search ads, budget configuration and performance "
            "simulation in AdLab. Meta Ads: campaign creation, audience and "
            "interest targeting, lookalike and retargeting simulation, creative "
            "development, A/B testing and performance analysis. All budgets and "
            "results are SIMULATED and must be labelled as such.",
            "Submit one Google Ads simulation (campaign, ad groups, keywords, "
            "negatives, RSA, budget, simulated results) and one Meta Ads plan "
            "(audience, creative, A/B test, simulated results) with CPA/ROAS "
            "reading. Deliverable: paid ads simulation report.",
            ["AdLab Simulator", "TagLab Simulator", "SocialLab Simulator"],
        ),
        _topic(
            6,
            "Configure Email and WhatsApp Marketing",
            "DRAFT — trainer verification required. Reuse Module 8: lead form, "
            "email templates, campaign configuration, customer segmentation, "
            "automated sequences, WhatsApp message configuration and follow-up "
            "automation. Use opt-in lists only; include unsubscribe/opt-out and "
            "never use bought lists. WhatsApp marketing needs approved templates "
            "and opt-in.",
            "Submit one segmented email campaign, one automated sequence (welcome "
            "or follow-up) and one WhatsApp template flow with opt-in/opt-out "
            "handling. Deliverable: email + WhatsApp configuration pack.",
            ["MailLab Simulator", "WhatsLab Simulator"],
        ),
        _topic(
            7,
            "Connect Marketing Analytics",
            "DRAFT — trainer verification required. Reuse Module 9: GA4 analysis, "
            "traffic sources, landing page analysis, UTM links, CTR/CPC/conversion "
            "and ROAS/ROI calculations, dashboard creation and report generation. "
            "Tag the capstone landing page (TagLab), define the primary conversion "
            "and build UTM links for every campaign so results can be compared.",
            "Submit tracking plan (events/conversion), UTM sheet for all campaigns, "
            "GA4-style dashboard reading and CTR/CPC/CPA/ROAS calculations. "
            "Deliverable: analytics dashboard + calculation sheet.",
            ["GA4 Lab Simulator", "TagLab Simulator", "M15 · AI Analytics & Reporting"],
        ),
        _topic(
            8,
            "Build a Functional AI Marketing Agent",
            "DRAFT — trainer verification required. Reuse Modules 10-13: choose one "
            "agent job (lead qualification, content drafting, analytics reporting "
            "or follow-up), configure instructions, LLM, knowledge, tools/API "
            "connections, trigger, conditional decisions and human approval, then "
            "test it. The agent must have a human approval step before anything is "
            "sent to a customer, and API keys must never be shared or pasted in "
            "the project files.",
            "Demonstrate the working agent: goal, instructions, tools connected, "
            "trigger, test runs with outputs, human approval step and failure "
            "handling. Deliverable: agent demo + configuration summary.",
            ["M12 · AI Agent Builder", "M13-14 · Workflow Automation Builder",
             "M11 · Prompt Studio"],
        ),
        _topic(
            9,
            "Automate Lead Generation and Management",
            "DRAFT — trainer verification required. Reuse Modules 13-14: lead "
            "collection automation, form and sheet integration, AI lead "
            "classification/scoring, personalised follow-up, conditional workflow, "
            "notifications, error handling, CRM journey tracking, permissions, "
            "output validation, monitoring, error alerts and emergency stop. Test "
            "the full path: form submit -> CRM lead -> score -> follow-up draft -> "
            "human approval -> notification.",
            "Submit the end-to-end lead automation: flow diagram, CRM pipeline with "
            "sample leads, scoring rules, follow-up samples, error/alert handling "
            "and emergency stop. Deliverable: lead automation demo + test log.",
            ["CrmLab Simulator", "M16 · AI CRM Agent",
             "M13-14 · Workflow Automation Builder", "M14 · API & Webhook Tester",
             "M17 · Agent Security & Approvals", "M17 · Agent Monitoring & Logs"],
        ),
        _topic(
            10,
            "Generate the Final Marketing Performance Report",
            "DRAFT — trainer verification required. Combine every capstone result "
            "into one report: objective vs KPI, channel-wise performance (SEO, "
            "social, Google Ads, Meta Ads, email, WhatsApp), leads generated, "
            "CPA/ROAS/ROI, agent and automation outcomes, what worked, what failed "
            "and the next 30-day plan. Clearly separate real results from "
            "SIMULATED results; never present simulated numbers as real client "
            "performance.",
            "Submit the final performance report and present the complete project: "
            "business, website, SEO, social, ads, email/WhatsApp, analytics, "
            "agent, lead automation, results and next plan. Deliverable: final "
            "report + presentation.",
            ["GA4 Lab Simulator", "M15 · AI Analytics & Reporting",
             "Certification Practice Exam"],
            xp=100,
        ),
    ],
    "questions": [
        {"text": "What is the main goal of the Module 15 capstone?",
         "choices": ["Combine Modules 1-14 work into one complete project for one business",
                     "Learn a new tool that was not in earlier modules",
                     "Copy a competitor's full marketing plan"],
         "correct_index": 0},
        {"text": "Simulated ad results in the capstone report must be…",
         "choices": ["Labelled as simulated, separate from real results",
                     "Presented as real client performance",
                     "Hidden from the trainer"],
         "correct_index": 0},
        {"text": "Before an AI agent sends a message to a customer, the capstone requires…",
         "choices": ["A human approval step", "No checking at all",
                     "Sharing the API key with the customer"],
         "correct_index": 0},
        {"text": "Which lead list is allowed for email/WhatsApp capstone campaigns?",
         "choices": ["Opt-in list with unsubscribe/opt-out", "Bought list",
                     "Scraped phone numbers"],
         "correct_index": 0},
        {"text": "UTM links in the capstone are used to…",
         "choices": ["Compare which campaign/source brought traffic and leads",
                     "Increase the ad budget automatically",
                     "Hide traffic from analytics"],
         "correct_index": 0},
        {"text": "A complete lead automation test must show…",
         "choices": ["Form -> CRM lead -> score -> follow-up -> approval -> notification",
                     "Only the form design",
                     "Only the final report"],
         "correct_index": 0},
        {"text": "The final performance report must include…",
         "choices": ["Objective vs KPI, channel results, CPA/ROAS, learnings and next 30-day plan",
                     "Only screenshots with no numbers",
                     "Only the business name"],
         "correct_index": 0},
        {"text": "If a real business is used for the capstone, the student must…",
         "choices": ["Take permission and protect its private data",
                     "Publish its customer phone numbers",
                     "Use its ad account without asking"],
         "correct_index": 0},
    ],
    "assignment": {
        "title": "Complete AI-Powered Digital Marketing Project — final portfolio",
        "instructions": (
            "DRAFT — trainer verification required. Submit one complete project "
            "portfolio for a real (with permission) or practice business covering "
            "all 10 required activities: business selection and brief; website and "
            "landing page; SEO implementation; social media campaigns; Google Ads "
            "and Meta Ads campaign simulations; email and WhatsApp marketing; "
            "connected analytics with UTM tracking; at least one functional AI "
            "marketing agent with human approval; automated lead generation and "
            "management with error handling and emergency stop; and a final "
            "marketing performance report with presentation. Label every simulated "
            "result as SIMULATED. Rubric weights: "
            + ", ".join(f"{r['area']} {r['weight']}%" for r in CAPSTONE_RUBRIC)
            + ". Pass: boss assessment >= 70 and no critical failure (fake results, "
            "bought/scraped lists, agent sending without approval, exposed API keys, "
            "or real-business data used without permission)."
        ),
    },
}

MODULES = [MODULE_15]

# Aliases for flexible importing by the seed command / parent integration.
PHASE4 = PHASE
PHASE_4 = PHASE
MODULE15 = MODULE_15
CURRICULUM_PHASE4 = {"phase": PHASE, "modules": MODULES}


def get_phase4():
    """Return {'phase': ..., 'modules': [...]} for seed/import code."""
    return CURRICULUM_PHASE4
