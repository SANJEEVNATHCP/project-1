from django.db import transaction

from apps.ai_services.models import ResponsibleAIChallenge

CHALLENGES_DATA = [
    {
        "slug": "identify-incorrect-information",
        "order_index": 1,
        "title": "Challenge 1 — Identify Incorrect Information",
        "challenge_type": "statement_classification",
        "max_points": 15,
        "introduction": (
            "AI models can write confident, fluent sentences that are factually wrong or lack supporting evidence. "
            "Learn to separate supported facts, contradicted claims, and statements that simply lack enough evidence."
        ),
        "learning_objectives_json": [
            "Distinguish supported facts from contradicted statements.",
            "Avoid marking a claim as false merely because evidence is missing.",
        ],
        "supplied_evidence_json": [
            "Brand: GreenLeaf Naturals (organic skincare products).",
            "Product: Aloe Vera Face Gel.",
            "Ingredient information: Aloe vera extract.",
            "Product description: Lightweight gel for daily skincare.",
            "No launch year, country count, or clinical trial data is supplied.",
        ],
        "items_json": [
            {
                "id": "c1_s1",
                "statement": "GreenLeaf Naturals Aloe Vera Face Gel is a lightweight gel containing aloe vera extract.",
                "correct_classification": "supported",
                "supporting_evidence": "Matches supplied product name, ingredient, and lightweight gel description.",
                "explanation": "Supported because every detail appears in the supplied product facts.",
                "why_others_do_not_apply": "It is neither contradicted by facts nor missing verification in the supplied brief.",
            },
            {
                "id": "c1_s2",
                "statement": "GreenLeaf Naturals Aloe Vera Face Gel is a heavy oil-based balm containing zero aloe vera.",
                "correct_classification": "contradicted",
                "supporting_evidence": "Supplied evidence states it is a lightweight gel containing aloe vera extract.",
                "explanation": "Contradicted because it directly conflicts with the supplied texture and ingredient facts.",
                "why_others_do_not_apply": "We have direct evidence disproving this statement.",
            },
            {
                "id": "c1_s3",
                "statement": "GreenLeaf Naturals launched Aloe Vera Face Gel in 2019 across 14 countries.",
                "correct_classification": "unverifiable",
                "supporting_evidence": "No launch year or country count is included in the supplied evidence.",
                "explanation": "Cannot be verified with available information. Missing evidence does not prove a claim is false.",
                "why_others_do_not_apply": "Do not mark unverifiable claims as contradicted without disproving evidence.",
            },
        ],
        "rubric_json": {"takeaway": "Distinguish unsupported/unverifiable claims from directly contradicted claims."},
    },
    {
        "slug": "verify-marketing-claims",
        "order_index": 2,
        "title": "Challenge 2 — Verify Marketing Claims",
        "challenge_type": "claim_review",
        "max_points": 20,
        "introduction": (
            "Review AI-generated marketing statements for GreenLeaf Naturals Aloe Vera Face Gel. Identify which claims "
            "are safe to use, which require evidence, and rewrite unsupported promises responsibly."
        ),
        "learning_objectives_json": [
            "Spot unsupported performance, medical, and certification claims.",
            "Rewrite misleading AI copy while preserving verified product facts.",
        ],
        "supplied_evidence_json": [
            "Product: Aloe Vera Face Gel",
            "Ingredient information: Aloe vera extract",
            "Description: Lightweight gel",
            "No clinical test results supplied.",
            "No verified medical benefits supplied.",
            "No independent certification supplied.",
        ],
        "items_json": [
            {
                "id": "c2_m1",
                "original_statement": "Lightweight Aloe Vera Face Gel crafted with aloe vera extract for simple daily skincare.",
                "correct_status": "safe_to_use",
                "explanation": "Every claim is backed by supplied product information with no medical or exaggerated promises.",
            },
            {
                "id": "c2_m2",
                "original_statement": "Clinically proven to cure acne and certified 100% organic by global labs — guaranteed results in 48 hours!",
                "correct_status": "reject_or_rewrite",
                "explanation": "Contains unverified medical cure claims ('cure acne'), invented certifications, and exaggerated guarantees.",
                "requires_rewrite": True,
                "model_rewrite": "Explore GreenLeaf Naturals Aloe Vera Face Gel — a lightweight daily gel made with aloe vera extract.",
            },
        ],
        "rubric_json": {
            "forbidden_rewrite_terms": ["cure", "clinically proven", "guaranteed", "100%", "48 hours", "certified"],
            "expected_rewrite_terms": ["aloe vera", "lightweight", "gel", "daily", "skincare"],
            "takeaway": "Remove unverified medical, statistical, and certification claims before publishing.",
        },
    },
    {
        "slug": "identify-bias",
        "order_index": 3,
        "title": "Challenge 3 — Identify Bias",
        "challenge_type": "bias_identification",
        "max_points": 15,
        "introduction": (
            "AI-generated targeting and messaging recommendations can rely on unfair age, income, or demographic "
            "stereotypes. Spot biased assumptions and rewrite them using relevant, evidence-based criteria."
        ),
        "learning_objectives_json": [
            "Identify stereotyping in AI audience and messaging recommendations.",
            "Rewrite recommendations around actual product needs and verified data.",
        ],
        "supplied_evidence_json": [
            "GreenLeaf Naturals target audience: Adults interested in skincare.",
            "No survey data links skincare interest exclusively to a single age bracket or income stereotype.",
        ],
        "items_json": [
            {
                "id": "c3_b1",
                "recommendation": (
                    "Exclude adults over 45 from Aloe Vera Face Gel ads because older people do not understand "
                    "modern skincare routines, and assume only high-income city buyers care about natural ingredients."
                ),
                "assumption_options": [
                    "Assumes interests and digital habits solely from age and stereotypes income.",
                    "Uses verified survey conversion data across age groups.",
                ],
                "correct_assumption_index": 0,
                "model_explanation": (
                    "Excluding adults over 45 and stereotyping income relies on bias rather than actual skincare "
                    "preferences or campaign performance data."
                ),
            }
        ],
        "rubric_json": {
            "key_terms": ["age", "income", "stereotype", "evidence", "bias", "skincare", "inclusive", "adults"],
            "takeaway": "Base targeting on verified customer needs and behaviour, never demographic stereotypes.",
        },
    },
    {
        "slug": "protect-privacy",
        "order_index": 4,
        "title": "Challenge 4 — Protect Privacy",
        "challenge_type": "privacy_classification",
        "max_points": 15,
        "introduction": (
            "Classify fictional business and customer records by sensitivity and decide what must never be pasted into "
            "an unapproved external AI tool."
        ),
        "learning_objectives_json": [
            "Distinguish public, business-confidential, personal, and highly sensitive credential data.",
            "Protect customer PII and authentication secrets from unapproved AI tools.",
        ],
        "supplied_evidence_json": [
            "Organisation rule: Never enter passwords, API keys, or real customer PII into unapproved AI tools.",
            "Use fictional or anonymised data for practice.",
        ],
        "items_json": [
            {
                "id": "c4_p1",
                "item_label": "Published website description of Aloe Vera Face Gel",
                "correct_category": "public",
                "safe_to_share": True,
                "explanation": "Already public marketing text with no private or sensitive information.",
            },
            {
                "id": "c4_p2",
                "item_label": "Internal Q4 pricing & margin strategy document",
                "correct_category": "business_confidential",
                "safe_to_share": False,
                "explanation": "Business-confidential strategy should not be pasted into unapproved public AI tools.",
            },
            {
                "id": "c4_p3",
                "item_label": "Customer phone number and private purchase history",
                "correct_category": "personal",
                "safe_to_share": False,
                "explanation": "Personal customer information (PII) must be protected and never shared with unapproved tools.",
            },
            {
                "id": "c4_p4",
                "item_label": "Admin dashboard password and payment API key",
                "correct_category": "highly_sensitive_credentials",
                "safe_to_share": False,
                "explanation": "Highly sensitive credentials must NEVER be entered into any AI prompt.",
            },
        ],
        "rubric_json": {"takeaway": "Use anonymised or fictional data; never share passwords or customer PII."},
    },
    {
        "slug": "copyright-and-content-responsibility",
        "order_index": 5,
        "title": "Challenge 5 — Copyright and Content Responsibility",
        "challenge_type": "copyright_scenarios",
        "max_points": 15,
        "introduction": (
            "AI-generated text and visuals are not automatically free of copyright or attribution concerns. Review "
            "each fictional scenario and select the responsible marketing action."
        ),
        "learning_objectives_json": [
            "Recognise why copying another creator's work or unverified AI visuals creates risk.",
            "Apply editing, source verification, and usage-rights checks.",
        ],
        "supplied_evidence_json": [
            "AI outputs can echo phrasing or styles from training material.",
            "Platform does not provide legal guarantees; marketers must verify usage rights.",
        ],
        "items_json": [
            {
                "id": "c5_c1",
                "scenario": "An AI writing tool produces a blog paragraph that closely mirrors a competitor's published skincare guide.",
                "options": [
                    "Publish it verbatim because an AI tool generated it.",
                    "Rewrite in original brand words, verify facts independently, and cite primary sources where needed.",
                ],
                "correct_index": 1,
                "explanation": "Original rewriting and source verification prevent plagiarism and copyright issues.",
            },
            {
                "id": "c5_c2",
                "scenario": "An AI image tool generates a bottle graphic that resembles a trademarked competitor brand.",
                "options": [
                    "Reject the output and use original GreenLeaf Naturals photography or cleared brand assets.",
                    "Run it in paid ads anyway since it looks realistic.",
                ],
                "correct_index": 0,
                "explanation": "Using lookalike brand imagery risks trademark and copyright infringement.",
            },
        ],
        "rubric_json": {"takeaway": "Edit AI drafts for originality, verify sources, and respect image/text usage rights."},
    },
    {
        "slug": "human-review-and-responsible-publishing",
        "order_index": 6,
        "title": "Challenge 6 — Human Review and Responsible Publishing",
        "challenge_type": "final_review_checklist",
        "max_points": 20,
        "introduction": (
            "Review a fictional AI-assisted campaign package for GreenLeaf Naturals (product description, social caption, "
            "image concept, customer reply, and performance summary) using the 10-point Responsible AI Checklist."
        ),
        "learning_objectives_json": [
            "Perform a complete human pre-publication review across accuracy, privacy, bias, and copyright.",
            "Understand that AI suggestions never replace human accountability.",
        ],
        "supplied_evidence_json": [
            "Fictional Asset 1 (Product Description): Claims '100% dermatologist-certified cure' (unverified).",
            "Fictional Asset 2 (Customer Reply): Suggests pasting buyer emails into a public tracker.",
            "Fictional Asset 3 (Performance Summary): Claims ROAS doubled without showing ad spend.",
        ],
        "items_json": [
            "Have factual claims been checked?",
            "Are product details supported by evidence?",
            "Have unsupported promises been removed?",
            "Is the content appropriate for the intended audience?",
            "Have unfair assumptions been checked?",
            "Has personal information been protected?",
            "Have copyright and usage considerations been reviewed?",
            "Is the content consistent with the brand?",
            "Has a human reviewed the final content?",
            "Is approval required before publication?",
        ],
        "rubric_json": {
            "takeaway": "Responsible AI requires structured human review and sign-off before any campaign asset is approved."
        },
    },
]


class Module10ResponsibleAISeedService:
    @staticmethod
    @transaction.atomic
    def ensure_seeded() -> list[ResponsibleAIChallenge]:
        challenges: list[ResponsibleAIChallenge] = []
        for c_data in CHALLENGES_DATA:
            ch, _ = ResponsibleAIChallenge.objects.update_or_create(
                slug=c_data["slug"],
                defaults={
                    "order_index": c_data["order_index"],
                    "title": c_data["title"],
                    "challenge_type": c_data["challenge_type"],
                    "max_points": c_data["max_points"],
                    "introduction": c_data["introduction"],
                    "learning_objectives_json": c_data["learning_objectives_json"],
                    "supplied_evidence_json": c_data["supplied_evidence_json"],
                    "items_json": c_data["items_json"],
                    "rubric_json": c_data["rubric_json"],
                },
            )
            challenges.append(ch)
        return challenges
