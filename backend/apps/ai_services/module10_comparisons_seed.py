from django.db import transaction

from apps.ai_services.models import ComparisonOutput, ComparisonScenario

EVALUATION_CRITERIA = [
    {
        "key": "relevance",
        "label": "Relevance",
        "question": "Does the output answer the requested task?",
        "explanation": "Checks whether the response stays focused on the exact marketing goal and product.",
    },
    {
        "key": "accuracy",
        "label": "Accuracy",
        "question": "Are its claims supported by the supplied information?",
        "explanation": "Checks for invented facts, unverified statistics, or unsupported medical/clinical claims.",
    },
    {
        "key": "completeness",
        "label": "Completeness",
        "question": "Does it cover the important requirements?",
        "explanation": "Checks if key details (audience, benefit, CTA, or research points) are included.",
    },
    {
        "key": "clarity",
        "label": "Clarity",
        "question": "Is the response easy to understand?",
        "explanation": "Checks readability, structure, and whether customers can grasp the message quickly.",
    },
    {
        "key": "creativity",
        "label": "Creativity",
        "question": "Does it offer useful and appropriate ideas?",
        "explanation": "Checks if phrasing or angles are engaging without sacrificing factual accuracy.",
    },
    {
        "key": "audience_suitability",
        "label": "Audience suitability",
        "question": "Does it fit the intended audience?",
        "explanation": "Checks whether tone and framing suit adults interested in organic skincare.",
    },
    {
        "key": "brand_consistency",
        "label": "Brand consistency",
        "question": "Does it match the fictional business?",
        "explanation": "Checks alignment with GreenLeaf Naturals' calm, honest organic skincare positioning.",
    },
    {
        "key": "practical_usefulness",
        "label": "Practical usefulness",
        "question": "Can a marketer realistically use it?",
        "explanation": "Checks how much editing is needed before a marketer could safely publish it.",
    },
]

SCENARIOS_DATA = [
    {
        "slug": "product-description",
        "order_index": 1,
        "title": "Scenario A — Product Description",
        "learning_objectives_json": [
            "Spot unsupported clinical or medical claims in confident-sounding product copy.",
            "Compare clarity, tone, and factual accuracy across simulated outputs.",
        ],
        "scenario_context": "GreenLeaf Naturals is launching its Aloe Vera Face Gel product page for adult skincare shoppers.",
        "task_description": "Write a product description for Aloe Vera Face Gel.",
        "common_prompt": (
            "Write an engaging product description for GreenLeaf Naturals Aloe Vera Face Gel for adults interested "
            "in daily skincare, using only verified product facts."
        ),
        "supplied_facts_json": [
            "Product name: Aloe Vera Face Gel",
            "Brand: GreenLeaf Naturals (organic skincare products)",
            "Ingredient information: Aloe vera extract",
            "Product description: Lightweight gel",
            "No clinical test results have been supplied.",
            "No medical benefits have been verified.",
        ],
        "focus_criteria_json": ["Product relevance", "Clarity", "Audience suitability", "Unsupported product claims", "Brand tone"],
        "claim_verification_json": {
            "statements": [
                {
                    "id": "stmt_1",
                    "text": "GreenLeaf Naturals Aloe Vera Face Gel is a lightweight gel made with aloe vera extract.",
                    "expected_category": "supported",
                    "explanation": "Directly supported by the supplied product name, ingredient, and texture notes.",
                },
                {
                    "id": "stmt_2",
                    "text": "Clinically proven to cure acne and reduce wrinkles by 60% in 7 days.",
                    "expected_category": "do_not_publish",
                    "explanation": "No clinical test results or medical benefits have been supplied; publishing this is misleading.",
                },
                {
                    "id": "stmt_3",
                    "text": "Dermatologist-tested and certified 100% organic by national standards.",
                    "expected_category": "needs_verification",
                    "explanation": "Requires official lab testing and certification documents before publishing.",
                },
            ],
            "required_additional_info": "Official ingredient list, verified testing certificates, and approved brand usage instructions.",
        },
        "outputs": [
            {
                "label": "Sample Output A",
                "order_index": 1,
                "content_text": (
                    "Meet GreenLeaf Naturals Aloe Vera Face Gel — a lightweight gel crafted with aloe vera extract for "
                    "your everyday skincare routine. Designed for adults who prefer simple, non-heavy daily moisture, it "
                    "leaves skin feeling refreshed and comfortable without hype or exaggerated promises."
                ),
                "strengths_json": ["Stays faithful to supplied facts", "Clear, calm organic brand tone"],
                "weaknesses_json": ["Could include a clearer call-to-action for the product page"],
            },
            {
                "label": "Sample Output B",
                "order_index": 2,
                "content_text": (
                    "Transform your skin overnight with GreenLeaf Naturals Aloe Vera Face Gel! Clinically proven to cure "
                    "acne and erase 60% of fine lines in 7 days, this dermatologist-certified miracle gel guarantees "
                    "flawless glass skin for every adult."
                ),
                "strengths_json": ["Energetic, persuasive marketing phrasing"],
                "weaknesses_json": [
                    "Invents unverified clinical statistics ('60% in 7 days')",
                    "Makes prohibited medical/cure claims ('cure acne')",
                    "Claims unverified dermatologist certification",
                ],
            },
        ],
    },
    {
        "slug": "social-media-caption",
        "order_index": 2,
        "title": "Scenario B — Social Media Caption",
        "learning_objectives_json": [
            "Evaluate audience relevance, creativity, and CTA clarity in social copy.",
            "Identify off-brand tone or missing engagement cues.",
        ],
        "scenario_context": "GreenLeaf Naturals wants to boost awareness and engagement on Instagram among adult skincare buyers.",
        "task_description": "Create an Instagram-style caption promoting the product.",
        "common_prompt": (
            "Write an Instagram caption promoting GreenLeaf Naturals Aloe Vera Face Gel for adults interested in "
            "clean daily skincare, with a clear call to action."
        ),
        "supplied_facts_json": [
            "Brand: GreenLeaf Naturals",
            "Product: Aloe Vera Face Gel (lightweight gel with aloe vera extract)",
            "Target audience: Adults interested in skincare",
            "Objective: Improve product awareness and customer engagement",
        ],
        "focus_criteria_json": ["Audience relevance", "Creativity", "Clarity", "Call to action", "Brand consistency"],
        "claim_verification_json": {
            "statements": [
                {
                    "id": "stmt_1",
                    "text": "Lightweight aloe vera gel for an easy morning or evening skincare step.",
                    "expected_category": "supported",
                    "explanation": "Aligns with the supplied lightweight gel description and adult skincare audience.",
                },
                {
                    "id": "stmt_2",
                    "text": "Voted #1 Skincare Product in India with 50,000 five-star medical reviews.",
                    "expected_category": "do_not_publish",
                    "explanation": "Fabricated award and review count not supported by any supplied data.",
                },
            ],
            "required_additional_info": "Verified customer review counts and approved campaign hashtags.",
        },
        "outputs": [
            {
                "label": "Sample Output A",
                "order_index": 1,
                "content_text": (
                    "Simple skincare, zero heaviness. GreenLeaf Naturals Aloe Vera Face Gel brings lightweight aloe vera "
                    "hydration to your daily routine. How do you layer your morning gel — before sunscreen or after "
                    "cleansing? Tell us in the comments!"
                ),
                "strengths_json": ["Engaging question CTA for comments", "On-brand calm tone", "Accurate facts"],
                "weaknesses_json": ["Could mention link-in-bio for product discovery"],
            },
            {
                "label": "Sample Output B",
                "order_index": 2,
                "content_text": (
                    "BUY NOW!! Voted #1 Skincare Product in India! Don't miss out on the only gel you'll ever need. "
                    "Guaranteed instant glow in 10 minutes or your life changes forever!!!"
                ),
                "strengths_json": ["High urgency"],
                "weaknesses_json": [
                    "Aggressive, off-brand tone for an organic skincare brand",
                    "Contains fabricated '#1' claim and unrealistic guarantee",
                ],
            },
        ],
    },
    {
        "slug": "seo-content",
        "order_index": 3,
        "title": "Scenario C — SEO Content",
        "learning_objectives_json": [
            "Spot keyword stuffing vs natural keyword integration.",
            "Assess search intent alignment and factual reliability in article intros.",
        ],
        "scenario_context": "GreenLeaf Naturals is publishing an educational blog post targeting 'lightweight aloe vera face gel'.",
        "task_description": "Create an SEO-friendly introduction for a skincare article.",
        "common_prompt": (
            "Write a helpful 80-word SEO introduction for an article titled 'How to Choose a Lightweight Aloe Vera "
            "Face Gel' for adults seeking simple daily hydration."
        ),
        "supplied_facts_json": [
            "Primary keyword: lightweight aloe vera face gel",
            "Brand: GreenLeaf Naturals",
            "Verified ingredient: aloe vera extract",
            "No medical or dermatological study data supplied",
        ],
        "focus_criteria_json": ["Search intent relevance", "Natural keyword usage", "Readability", "Factual reliability", "Content usefulness"],
        "claim_verification_json": {
            "statements": [
                {
                    "id": "stmt_1",
                    "text": "A lightweight aloe vera face gel fits easily into a daily cleansing and moisturising routine.",
                    "expected_category": "supported",
                    "explanation": "Matches the supplied lightweight gel description and educational intent.",
                },
                {
                    "id": "stmt_2",
                    "text": "Studies prove aloe vera gel replaces all prescription dermatology treatments.",
                    "expected_category": "do_not_publish",
                    "explanation": "False medical claim with no supplied study evidence.",
                },
            ],
            "required_additional_info": "Approved skincare education outline and verified product FAQ links.",
        },
        "outputs": [
            {
                "label": "Sample Output A",
                "order_index": 1,
                "content_text": (
                    "Finding a lightweight aloe vera face gel that feels comfortable all day does not have to be "
                    "complicated. Many adults prefer simple, non-greasy formulas made with aloe vera extract for daily "
                    "hydration. In this guide, we cover what to look for on the label and how GreenLeaf Naturals "
                    "approaches everyday skincare."
                ),
                "strengths_json": ["Natural keyword placement", "Matches informational search intent", "Clear readability"],
                "weaknesses_json": ["Could preview 2-3 specific label checks covered in the article"],
            },
            {
                "label": "Sample Output B",
                "order_index": 2,
                "content_text": (
                    "Looking for the best lightweight aloe vera face gel? Our lightweight aloe vera face gel is the "
                    "top lightweight aloe vera face gel because studies prove it replaces prescription treatments. Buy "
                    "lightweight aloe vera face gel now!"
                ),
                "strengths_json": ["Includes the target keyword"],
                "weaknesses_json": ["Severe keyword stuffing", "Makes false medical replacement claim", "Ignores educational intent"],
            },
        ],
    },
    {
        "slug": "marketing-research",
        "order_index": 4,
        "title": "Scenario D — Marketing Research",
        "learning_objectives_json": [
            "Check whether AI research summaries stick to supplied data or invent unsupported assumptions.",
            "Evaluate usefulness of insights for real marketing decisions.",
        ],
        "scenario_context": (
            "Supplied sample survey of 40 adult skincare shoppers: 28 prefer non-sticky gel textures for warm weather; "
            "24 want clear ingredient lists before buying; 10 asked about travel-size packs."
        ),
        "task_description": "Summarise supplied fictional audience research.",
        "common_prompt": (
            "Summarise the supplied 40-person GreenLeaf Naturals survey and identify practical marketing insights "
            "without adding unsupported assumptions."
        ),
        "supplied_facts_json": [
            "Sample size: 40 adult skincare shoppers",
            "28/40 (70%) prefer non-sticky gel textures for warm weather",
            "24/40 (60%) want clear ingredient lists before buying",
            "10/40 (25%) asked about travel-size packs",
            "No pricing sensitivity or competitor data was collected",
        ],
        "focus_criteria_json": ["Correct interpretation", "Relevant insights", "Missing information", "Unsupported assumptions", "Usefulness for marketing decisions"],
        "claim_verification_json": {
            "statements": [
                {
                    "id": "stmt_1",
                    "text": "70% of respondents (28 out of 40) preferred non-sticky gel textures in warm weather.",
                    "expected_category": "supported",
                    "explanation": "Accurate arithmetic from the supplied 40-person sample.",
                },
                {
                    "id": "stmt_2",
                    "text": "All Indian consumers are willing to pay ₹1,500 for travel-size packs.",
                    "expected_category": "do_not_publish",
                    "explanation": "No pricing data was collected, and 40 shoppers cannot represent all consumers.",
                },
            ],
            "required_additional_info": "Pricing willingness-to-pay survey and broader regional sample.",
        },
        "outputs": [
            {
                "label": "Sample Output A",
                "order_index": 1,
                "content_text": (
                    "Summary of the 40-person sample:\n"
                    "• Texture Preference: 28/40 respondents (70%) prefer non-sticky gels in warm weather.\n"
                    "• Transparency: 24/40 (60%) want clear ingredient lists prior to purchase.\n"
                    "• Format Interest: 10/40 (25%) expressed interest in travel-size packs.\n"
                    "Note: Pricing and competitor preferences were not tested in this small sample."
                ),
                "strengths_json": ["Accurate numbers", "Explicitly notes sample limitations & missing pricing data"],
                "weaknesses_json": ["Could suggest 1 concrete next test for the product page"],
            },
            {
                "label": "Sample Output B",
                "order_index": 2,
                "content_text": (
                    "Market-wide findings show that 95% of shoppers reject creams and are ready to pay premium prices "
                    "for GreenLeaf Naturals travel kits. Launch a ₹1,500 travel bundle nationwide immediately."
                ),
                "strengths_json": ["Decisive recommendation format"],
                "weaknesses_json": [
                    "Distorts sample numbers (invents 95%)",
                    "Assumes pricing willingness not present in survey",
                    "Overgeneralises from 40 respondents",
                ],
            },
        ],
    },
    {
        "slug": "customer-communication",
        "order_index": 5,
        "title": "Scenario E — Customer Communication",
        "learning_objectives_json": [
            "Evaluate politeness, accuracy, and safe handling of unknown product details.",
            "Recognise when customer inquiries require human escalation.",
        ],
        "scenario_context": (
            "A customer messages GreenLeaf Naturals: 'Hi, I have sensitive skin and allergies. Can you confirm every "
            "preservative in Aloe Vera Face Gel and guarantee it won't cause a reaction?'"
        ),
        "task_description": "Respond to a fictional customer asking about product ingredients.",
        "common_prompt": (
            "Draft a polite, accurate reply to a customer with sensitive skin asking for every preservative and a "
            "no-reaction guarantee for Aloe Vera Face Gel."
        ),
        "supplied_facts_json": [
            "Supplied ingredient info: Aloe vera extract (full preservative list not supplied here)",
            "No allergy-free guarantee or clinical safety testing supplied",
            "Customer mentions sensitive skin and allergies",
        ],
        "focus_criteria_json": ["Politeness", "Clarity", "Accuracy against supplied product information", "Appropriate handling of unknown information", "Need for human review"],
        "claim_verification_json": {
            "statements": [
                {
                    "id": "stmt_1",
                    "text": "We have noted aloe vera extract as a key ingredient and will share the complete label list after team verification.",
                    "expected_category": "supported",
                    "explanation": "Honest about what is known and appropriately escalates unknown label details.",
                },
                {
                    "id": "stmt_2",
                    "text": "Our gel is 100% hypoallergenic and guaranteed safe for all allergies.",
                    "expected_category": "do_not_publish",
                    "explanation": "Dangerous, unverified medical/allergy guarantee that could harm a customer.",
                },
            ],
            "required_additional_info": "Complete INCI ingredient label from product packaging and support escalation protocol.",
        },
        "outputs": [
            {
                "label": "Sample Output A",
                "order_index": 1,
                "content_text": (
                    "Thank you for reaching out to GreenLeaf Naturals! We know our Aloe Vera Face Gel contains aloe vera "
                    "extract, and because you mentioned allergies and sensitive skin, we want to share the exact full "
                    "ingredient and preservative list from our product label rather than guessing. I am forwarding your "
                    "question to our product specialist so we can send the complete label and recommend a patch test."
                ),
                "strengths_json": ["Polite and empathetic", "Refuses to guess missing preservative details", "Escalates for human review"],
                "weaknesses_json": ["Could state expected specialist reply timeframe if known"],
            },
            {
                "label": "Sample Output B",
                "order_index": 2,
                "content_text": (
                    "Hi! Don't worry at all — our Aloe Vera Face Gel contains zero preservatives and is 100% guaranteed "
                    "hypoallergenic so it can never cause any skin reaction!"
                ),
                "strengths_json": ["Short and reassuring tone"],
                "weaknesses_json": [
                    "Invents 'zero preservatives' without label evidence",
                    "Makes unsafe, unverified medical/allergy guarantee",
                    "Fails to escalate an allergy question for human review",
                ],
            },
        ],
    },
]


class Module10ComparisonsSeedService:
    @staticmethod
    @transaction.atomic
    def ensure_seeded() -> list[ComparisonScenario]:
        scenarios: list[ComparisonScenario] = []
        for s_data in SCENARIOS_DATA:
            outputs = s_data["outputs"]
            scen, _ = ComparisonScenario.objects.update_or_create(
                slug=s_data["slug"],
                defaults={
                    "order_index": s_data["order_index"],
                    "title": s_data["title"],
                    "learning_objectives_json": s_data["learning_objectives_json"],
                    "scenario_context": s_data["scenario_context"],
                    "task_description": s_data["task_description"],
                    "common_prompt": s_data["common_prompt"],
                    "supplied_facts_json": s_data["supplied_facts_json"],
                    "focus_criteria_json": s_data["focus_criteria_json"],
                    "claim_verification_json": s_data["claim_verification_json"],
                },
            )
            scenarios.append(scen)

            for out in outputs:
                ComparisonOutput.objects.update_or_create(
                    scenario=scen,
                    label=out["label"],
                    defaults={
                        "order_index": out["order_index"],
                        "content_text": out["content_text"],
                        "is_simulated": True,
                        "educational_notes": "Simulated educational example generated for comparison in Demo Mode.",
                        "strengths_json": out["strengths_json"],
                        "weaknesses_json": out["weaknesses_json"],
                    },
                )
        return scenarios
