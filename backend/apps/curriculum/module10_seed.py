from django.db import transaction

from apps.assessments.models import Assessment, AssessmentQuestion
from apps.curriculum.models import LearningActivity, LearningObjective, LearningUnit, Module, Topic

CONSISTENT_BRAND = "BrewBox Roasters (Specialty Filter Coffee & Subscriptions, Bengaluru)"


def _unit_blocks(
    *,
    intro: str,
    objectives: list[str],
    concepts: list[dict],
    scenario_title: str,
    scenario_body: str,
    ai_vs_human: str,
    terminology: list[dict],
    takeaways: list[str],
) -> list[dict]:
    return [
        {"type": "text", "body": intro},
        {"type": "bullets", "title": "Learning Objectives", "items": objectives},
        *concepts,
        {"type": "industry_example", "title": f"{CONSISTENT_BRAND} — {scenario_title}", "scenario": scenario_body},
        {"type": "info_card", "title": "AI-Generated vs Human Judgement", "body": ai_vs_human},
        {"type": "terminology", "items": terminology},
        {"type": "key_takeaways", "items": takeaways},
    ]


MODULE_10_UNITS = [
    {
        "order_index": 1,
        "title": "Unit 1: Introduction to Artificial Intelligence",
        "unit_type": LearningUnit.UnitType.CONCEPT,
        "content_blocks": _unit_blocks(
            intro=(
                "Artificial Intelligence (AI) refers to computer systems designed to perform tasks that typically "
                "require human intelligence, such as recognising patterns, understanding language, and making predictions."
            ),
            objectives=[
                "Define artificial intelligence in plain business language.",
                "Identify everyday applications of AI (recommendations, spam filters, voice assistants).",
                "Distinguish traditional rule-based software from AI systems that learn from data.",
                "Recognise practical marketing uses for AI.",
            ],
            concepts=[
                {"type": "heading", "level": 3, "text": "Traditional Software vs AI Systems"},
                {
                    "type": "comparison_table",
                    "headers": ["Dimension", "Traditional Software", "AI Systems"],
                    "rows": [
                        ["How it works", "Follows fixed rules written by programmers", "Learns patterns and probabilities from data"],
                        ["Adaptability", "Same input always produces exact same output", "Adapts predictions as new data arrives"],
                        ["Marketing example", "Send email at 9:00 AM every Tuesday", "Predict which subject line a subscriber is most likely to open"],
                    ],
                },
            ],
            scenario_title="Everyday AI in Action",
            scenario_body=(
                "BrewBox Roasters uses traditional software to send order-confirmation receipts, and AI-assisted "
                "recommendations to suggest roast strength based on past customer purchases."
            ),
            ai_vs_human="AI spots purchase patterns across thousands of orders; the BrewBox marketing lead decides which seasonal bundle fits the brand.",
            terminology=[
                {"term": "Artificial Intelligence (AI)", "definition": "Software capable of performing tasks associated with human intelligence, such as pattern recognition and language generation."},
                {"term": "Rule-Based Software", "definition": "Traditional programs that execute explicit if-then instructions without learning from new data."},
            ],
            takeaways=[
                "Traditional software executes fixed rules; AI learns patterns from data.",
                "Marketers use AI for prediction, personalisation, and drafting — not to replace strategy.",
            ],
        ),
        "interactive_config": {
            "activities": [
                {
                    "id": "u1_kc",
                    "type": "knowledge_check",
                    "prompt": "Which statement best describes an AI system compared to traditional software?",
                    "options": [
                        "It only follows static if-then rules written by a developer.",
                        "It learns patterns from data to make predictions or generate outputs.",
                        "It guarantees 100% accurate business decisions without review.",
                    ],
                    "correctIndex": 1,
                    "explanation": "AI systems learn patterns from data rather than relying solely on hard-coded rules.",
                }
            ]
        },
    },
    {
        "order_index": 2,
        "title": "Unit 2: Machine Learning Fundamentals",
        "unit_type": LearningUnit.UnitType.CONCEPT,
        "content_blocks": _unit_blocks(
            intro=(
                "Machine Learning (ML) is a core branch of AI where algorithms improve their predictions by analysing "
                "historical examples instead of being explicitly programmed for every case."
            ),
            objectives=[
                "Explain machine learning in beginner-friendly terms.",
                "Distinguish supervised learning from unsupervised learning.",
                "Understand how prediction and pattern recognition support marketing.",
            ],
            concepts=[
                {"type": "heading", "level": 3, "text": "Supervised vs Unsupervised Learning"},
                {
                    "type": "comparison_table",
                    "headers": ["Type", "How It Learns", "Marketing Example"],
                    "rows": [
                        ["Supervised Learning", "Learns from labeled historical examples (input + known outcome)", "Predicting whether a lead will convert based on past lead scores"],
                        ["Unsupervised Learning", "Finds hidden groups without pre-labeled answers", "Clustering BrewBox customers into morning commuters vs weekend home brewers"],
                    ],
                },
            ],
            scenario_title="Analysing a Sample Campaign Report",
            scenario_body=(
                "BrewBox Roasters reviews a 30-day campaign report. An ML clustering model groups buyers into three "
                "segments, while a supervised model flags subscribers at risk of pausing their monthly coffee box."
            ),
            ai_vs_human="ML identifies the at-risk subscriber segment; the human marketer designs a thoughtful retention offer and checks margin impact.",
            terminology=[
                {"term": "Supervised Learning", "definition": "Training a model on labeled examples where the target outcome is already known."},
                {"term": "Unsupervised Learning", "definition": "Discovering natural clusters or patterns in unlabeled data."},
            ],
            takeaways=[
                "Supervised learning predicts known outcomes; unsupervised learning discovers hidden segments.",
                "Prediction quality depends directly on clean, representative marketing data.",
            ],
        ),
        "interactive_config": {
            "activities": [
                {
                    "id": "u2_kc",
                    "type": "knowledge_check",
                    "prompt": "Grouping 5,000 customers into behavioural segments without pre-defined labels is an example of:",
                    "options": ["Supervised learning", "Unsupervised learning", "Manual rule writing"],
                    "correctIndex": 1,
                    "explanation": "Unsupervised learning discovers natural groupings without pre-labeled outcomes.",
                }
            ]
        },
    },
    {
        "order_index": 3,
        "title": "Unit 3: Generative AI",
        "unit_type": LearningUnit.UnitType.AI_CONNECTION,
        "content_blocks": _unit_blocks(
            intro=(
                "Generative AI creates new content — text, images, audio, or video — by predicting the most plausible "
                "next tokens or pixels based on patterns learned during training."
            ),
            objectives=[
                "Explain generative AI and Large Language Models (LLMs).",
                "Differentiate text generation, image generation, and multimodal AI.",
                "Understand that LLMs predict likely language patterns rather than verifying truth.",
            ],
            concepts=[
                {
                    "type": "bullets",
                    "title": "Core Generative AI Modalities",
                    "items": [
                        "Text generation (LLMs): Drafts product descriptions, ad headlines, email outlines, and summaries.",
                        "Image generation: Creates visual concepts, mood boards, and social graphics from text prompts.",
                        "Multimodal AI: Processes and combines text, images, audio, and video together.",
                    ],
                }
            ],
            scenario_title="Generating a Product Description",
            scenario_body=(
                "BrewBox Roasters prompts an LLM to draft three descriptions for its new Chikmagalur Single-Origin "
                "Filter Roast. The LLM produces fluent copy in seconds."
            ),
            ai_vs_human="AI generates the initial wording; the BrewBox product manager verifies roast notes, origin facts, and pricing before publishing.",
            terminology=[
                {"term": "Large Language Model (LLM)", "definition": "A generative AI model trained on vast text corpora to predict and generate human-like text."},
                {"term": "Multimodal AI", "definition": "AI models capable of understanding and generating across multiple formats such as text and images."},
            ],
            takeaways=[
                "Generative AI predicts plausible outputs; it does not 'know' facts like a database.",
                "Multimodal AI expands creative workflows across text and visuals.",
            ],
        ),
        "interactive_config": {
            "activities": [
                {
                    "id": "u3_kc",
                    "type": "reveal_answer",
                    "prompt": "Why can an LLM write a confident-sounding paragraph with an invented coffee farm name?",
                    "answer": "Because LLMs predict statistically plausible word sequences rather than querying a verified factual database.",
                }
            ]
        },
    },
    {
        "order_index": 4,
        "title": "Unit 4: AI Tools for Marketers",
        "unit_type": LearningUnit.UnitType.EXAMPLE,
        "content_blocks": _unit_blocks(
            intro=(
                "Modern marketers combine specialised AI tools across writing, research, visual design, video, "
                "analytics, and customer communication."
            ),
            objectives=[
                "Categorise six core AI tool families used in marketing.",
                "Match each tool category to an appropriate marketing task.",
            ],
            concepts=[
                {
                    "type": "bullets",
                    "title": "Six AI Tool Categories",
                    "items": [
                        "AI writing tools: Blog outlines, ad copy variations, email drafts.",
                        "AI research tools: Topic synthesis, competitor theme extraction, customer review clustering.",
                        "AI image tools: Product lifestyle mockups, social banners.",
                        "AI video tools: Short-form captions, script storyboards, clip editing.",
                        "AI analytics assistants: Summarising campaign trends and spotting anomalies.",
                        "AI customer communication tools: Drafting FAQ replies and routing support tickets.",
                    ],
                }
            ],
            scenario_title="Researching a Marketing Topic",
            scenario_body=(
                "BrewBox Roasters uses an AI research assistant to summarise common customer questions about pour-over "
                "grind sizes, then uses an AI writing tool to outline a beginner brewing guide."
            ),
            ai_vs_human="AI accelerates research synthesis and outlining; BrewBox's head barista verifies brewing ratios and brand tone.",
            terminology=[
                {"term": "AI Analytics Assistant", "definition": "An assistant that summarises performance metrics and highlights anomalies for human review."},
            ],
            takeaways=[
                "Choose tools based on the task (writing, research, visuals, video, analytics, or support).",
                "Tools assist execution; marketers own the brief and final approval.",
            ],
        ),
        "interactive_config": {"activities": []},
    },
    {
        "order_index": 5,
        "title": "Unit 5: AI in Digital Marketing",
        "unit_type": LearningUnit.UnitType.EXAMPLE,
        "content_blocks": _unit_blocks(
            intro=(
                "Every core digital marketing channel — from SEO to paid ads and analytics — benefits from targeted AI "
                "support when paired with clear strategy."
            ),
            objectives=[
                "Identify practical AI applications across SEO, content, social, ads, email, support, and analytics.",
            ],
            concepts=[
                {
                    "type": "comparison_table",
                    "headers": ["Channel", "Practical AI Application", "Human Judgement Required"],
                    "rows": [
                        ["SEO", "Clustering keyword topics & drafting meta descriptions", "Validating search intent & accuracy"],
                        ["Content & Social", "Brainstorming hooks, calendars, and post angles", "Brand voice, cultural sensitivity, originality"],
                        ["Advertising", "Generating RSA headline variations & ad copy ideas", "Budget limits, offer accuracy, compliance"],
                        ["Email & Support", "Drafting nurture sequences & FAQ responses", "Escalating sensitive complaints & tone"],
                        ["Analytics", "Summarising weekly channel KPI shifts", "Diagnosing root causes & reallocating spend"],
                    ],
                }
            ],
            scenario_title="Creating a Social Media Content Idea",
            scenario_body=(
                "BrewBox Roasters asks AI for five Instagram Reel concepts for Monsoon Coffee Week. AI suggests "
                "'Rainy Day French Press Ritual' and '3 Mistakes With Filter Coffee Grind'."
            ),
            ai_vs_human="AI proposes 5 hooks; the social media manager selects the 2 ideas that fit real cafe inventory and shoots authentic clips.",
            terminology=[
                {"term": "Human-in-the-Loop", "definition": "A workflow where AI generates drafts or insights, and a human reviews and approves before action."},
            ],
            takeaways=[
                "AI adds speed across all 7 marketing channels.",
                "Strategy, budget, and customer empathy remain human responsibilities.",
            ],
        ),
        "interactive_config": {"activities": []},
    },
    {
        "order_index": 6,
        "title": "Unit 6: AI Limitations",
        "unit_type": LearningUnit.UnitType.CONCEPT,
        "content_blocks": _unit_blocks(
            intro=(
                "Using AI safely requires understanding where AI fails: hallucinations, bias, outdated facts, narrow "
                "context windows, and copyright or privacy risks."
            ),
            objectives=[
                "Recognise hallucinations, factual errors, bias, and outdated knowledge.",
                "Identify context limitations, copyright, and privacy risks in marketing.",
            ],
            concepts=[
                {
                    "type": "bullets",
                    "title": "Key AI Limitations",
                    "items": [
                        "Hallucinations & incorrect information: Fabricated statistics, fake citations, or wrong product specs.",
                        "Bias: Training data may reflect stereotypes or skewed cultural assumptions.",
                        "Outdated information: Models may not know recent pricing, regulations, or product launches.",
                        "Context limitations: AI may miss unstated brand constraints or local market nuances.",
                        "Copyright & privacy concerns: Pasting customer PII into public tools or publishing unoriginal copies.",
                    ],
                },
                {
                    "type": "callout",
                    "variant": "warning",
                    "title": "Never Trust Unverified AI Statistics",
                    "body": "Always verify numbers, quotes, legal claims, and competitor facts against primary sources.",
                },
            ],
            scenario_title="Reviewing an AI-Generated Marketing Recommendation",
            scenario_body=(
                "An AI assistant recommends that BrewBox Roasters claim 'Clinically proven to boost productivity by 47%' "
                "in a Google Ad and paste its customer email list into a public prompt."
            ),
            ai_vs_human="Human review catches both the fabricated '47%' health claim and the severe customer privacy violation.",
            terminology=[
                {"term": "Hallucination", "definition": "When an AI model generates plausible-sounding but factually false or fabricated information."},
                {"term": "PII (Personally Identifiable Information)", "definition": "Data that can identify an individual (names, emails, phone numbers, addresses)."},
            ],
            takeaways=[
                "Hallucinations, bias, and outdated info are normal AI failure modes.",
                "Never paste private customer data into unapproved AI tools.",
            ],
        ),
        "interactive_config": {"activities": []},
    },
    {
        "order_index": 7,
        "title": "Unit 7: Responsible AI",
        "unit_type": LearningUnit.UnitType.TAKEAWAYS,
        "content_blocks": _unit_blocks(
            intro=(
                "Responsible AI in marketing means combining AI efficiency with rigorous verification, privacy "
                "protection, transparency, and human accountability."
            ),
            objectives=[
                "Apply a 6-point Responsible AI checklist before publishing AI-assisted marketing work.",
            ],
            concepts=[
                {
                    "type": "numbered",
                    "title": "Responsible AI Marketing Checklist",
                    "items": [
                        "Verify factual claims, prices, and statistics against primary sources.",
                        "Protect private customer and company information (never leak PII).",
                        "Avoid misleading or unsubstantiated advertising claims.",
                        "Review and edit generated content for accuracy, inclusivity, and brand voice.",
                        "Respect copyright and intellectual property when using text or images.",
                        "Maintain human responsibility for every published campaign and customer interaction.",
                    ],
                }
            ],
            scenario_title="Final Sign-Off at BrewBox Roasters",
            scenario_body=(
                "Before launching its Monsoon Campaign, BrewBox Roasters runs every AI-assisted ad headline, blog post, "
                "and email through its Responsible AI checklist."
            ),
            ai_vs_human="AI accelerates production; the marketing team signs off and holds full accountability for customer trust.",
            terminology=[
                {"term": "Responsible AI", "definition": "Designing and using AI systems ethically, transparently, safely, and with human accountability."},
            ],
            takeaways=[
                "Marketers — not AI tools — are accountable for published claims, privacy, and customer trust.",
                "Human verification is mandatory before any AI-assisted asset goes live.",
            ],
        ),
        "interactive_config": {"activities": []},
    },
]

MODULE_10_ACTIVITIES = [
    {
        "order_index": 1,
        "activity_type": LearningActivity.ActivityType.MULTIPLE_CHOICE,
        "title": "1. AI Concept Identification",
        "instructions": "Select the statement that accurately defines Generative AI and Large Language Models.",
        "learning_objective": "Identify core AI and generative AI concepts accurately.",
        "input_config": {
            "allow_multiple": False,
            "options": [
                "LLMs look up every answer in a live, verified fact database.",
                "LLMs generate text by predicting plausible next tokens from learned patterns.",
                "Unsupervised learning requires every data point to be manually labeled first.",
            ],
        },
        "evaluation_config": {
            "correct_indices": [1],
            "why_it_matters": "Understanding how LLMs generate text explains why human fact-checking is essential.",
        },
        "hints": ["Think about how generative models produce fluent text without guaranteed factual accuracy."],
    },
    {
        "order_index": 2,
        "activity_type": LearningActivity.ActivityType.MULTIPLE_CHOICE,
        "title": "2. Traditional Software vs AI Comparison",
        "instructions": "Which tasks are best suited for AI systems rather than traditional fixed-rule software? (Select all that apply.)",
        "learning_objective": "Distinguish traditional rule-based software from AI-driven prediction and generation.",
        "input_config": {
            "allow_multiple": True,
            "options": [
                "Clustering 10,000 customer orders into hidden buying personas",
                "Calculating 18% GST tax on an invoice total",
                "Drafting 10 ad headline variations from a product brief",
            ],
        },
        "evaluation_config": {
            "correct_indices": [0, 2],
            "why_it_matters": "Use deterministic software for exact arithmetic/rules, and AI for pattern discovery and drafting.",
        },
        "hints": ["Tax math must follow exact rules; clustering and copy drafting rely on patterns."],
    },
    {
        "order_index": 3,
        "activity_type": LearningActivity.ActivityType.MULTIPLE_CHOICE,
        "title": "3. AI Marketing Use-Case Classification",
        "instructions": "BrewBox Roasters wants to cluster subscribers by purchase frequency without pre-set labels. Which approach fits best?",
        "learning_objective": "Match marketing use cases to the right AI/ML approach.",
        "input_config": {
            "allow_multiple": False,
            "options": [
                "Unsupervised machine learning (clustering)",
                "Image generation",
                "Static if-then email autoresponder",
            ],
        },
        "evaluation_config": {
            "correct_indices": [0],
            "why_it_matters": "Matching the right ML method to the marketing problem avoids wasted tooling.",
        },
        "hints": ["Look for the ML method that finds hidden groups in unlabeled data."],
    },
    {
        "order_index": 4,
        "activity_type": LearningActivity.ActivityType.MULTIPLE_CHOICE,
        "title": "4. AI Limitation Identification",
        "instructions": "Which of the following represent genuine AI limitations marketers must guard against? (Select all that apply.)",
        "learning_objective": "Identify hallucinations, outdated data, and privacy risks in AI workflows.",
        "input_config": {
            "allow_multiple": True,
            "options": [
                "AI inventing a fake statistic (hallucination)",
                "AI lacking knowledge of yesterday's price change (outdated info)",
                "Pasting customer phone numbers into a public AI prompt (privacy risk)",
            ],
        },
        "evaluation_config": {
            "correct_indices": [0, 1, 2],
            "why_it_matters": "Every one of these risks can harm brand credibility or violate customer trust.",
        },
        "hints": ["All three options describe real operational risks."],
    },
    {
        "order_index": 5,
        "activity_type": LearningActivity.ActivityType.SHORT_ANSWER,
        "title": "5. Responsible AI Scenario Evaluation",
        "instructions": (
            "Scenario: An AI tool drafts a BrewBox Roasters ad claiming '#1 Doctor-Recommended Coffee in India' and "
            "suggests uploading a CSV of 2,000 customer emails into a free public chatbot. Explain two risks and what "
            "the marketer must do before launching."
        ),
        "learning_objective": "Evaluate a marketing AI scenario using Responsible AI principles.",
        "input_config": {"placeholder": "Identify the misleading claim risk, privacy risk, and required human actions..."},
        "validation_rules": {"min_length": 30, "max_length": 1500},
        "evaluation_config": {
            "key_concepts": ["verify", "claim", "privacy", "email", "human", "responsible"],
            "model_guidance": (
                "A strong answer flags: (1) unverified/misleading '#1' claim requiring factual verification/removal, "
                "(2) customer PII privacy violation from uploading emails to a public tool, and (3) human review & accountability."
            ),
            "why_it_matters": "Responsible AI protects customers, brand reputation, and legal compliance.",
        },
        "hints": ["Address both the unverified ad claim and the customer email privacy risk."],
    },
]


class Module10SeedService:
    @staticmethod
    @transaction.atomic
    def ensure_module10_seeded() -> Module:
        m10 = Module.objects.filter(number=10).first()
        if m10 is None:
            from apps.curriculum.services import CurriculumStructureService

            CurriculumStructureService.ensure_default_course()
            m10 = Module.objects.get(number=10)

        for u_data in MODULE_10_UNITS:
            LearningUnit.objects.update_or_create(
                module=m10,
                order_index=u_data["order_index"],
                defaults={
                    "title": u_data["title"],
                    "unit_type": u_data["unit_type"],
                    "content_blocks": u_data["content_blocks"],
                    "interactive_config": u_data["interactive_config"],
                },
            )
            Topic.objects.update_or_create(
                module=m10,
                order_index=u_data["order_index"],
                defaults={"title": u_data["title"]},
            )
            LearningObjective.objects.update_or_create(
                module=m10,
                order_index=u_data["order_index"],
                defaults={"description": f"Master {u_data['title']} for practical marketing workflows."},
            )

        for act in MODULE_10_ACTIVITIES:
            LearningActivity.objects.update_or_create(
                module=m10,
                order_index=act["order_index"],
                defaults={
                    "activity_type": act["activity_type"],
                    "title": act["title"],
                    "instructions": act["instructions"],
                    "learning_objective": act["learning_objective"],
                    "input_config": act["input_config"],
                    "validation_rules": act.get("validation_rules", {}),
                    "evaluation_config": act["evaluation_config"],
                    "hints": act.get("hints", []),
                },
            )

        # Ensure Module 10 has mastery assessment questions if none exist
        assessment, _ = Assessment.objects.get_or_create(
            module=m10,
            defaults={
                "title": "Module 10 Mastery Assessment: AI Fundamentals for Marketers",
                "assessment_type": Assessment.AssessmentType.MODULE_ASSESSMENT,
                "passing_score": 70,
                "max_score": 100,
            },
        )
        if not assessment.questions.exists():
            questions = [
                ("How does an AI system differ from traditional software?", ["It follows fixed rules only", "It learns patterns from data", "It cannot make predictions"], [1], 20),
                ("Which ML type discovers customer segments without pre-labeled outcomes?", ["Supervised learning", "Unsupervised learning", "Manual sorting"], [1], 20),
                ("What is an AI hallucination?", ["A verified database lookup", "Plausible-sounding but fabricated output", "A browser cookie"], [1], 20),
                ("Which action violates Responsible AI privacy standards?", ["Editing AI copy for tone", "Pasting customer PII into a public chatbot", "Checking primary sources"], [1], 20),
                ("Who is accountable for claims in an AI-assisted marketing campaign?", ["The AI vendor", "The human marketer/team", "The search engine"], [1], 20),
            ]
            for idx, (q_text, opts, correct, marks) in enumerate(questions, start=1):
                AssessmentQuestion.objects.create(
                    assessment=assessment,
                    order_index=idx,
                    question_type=AssessmentQuestion.QuestionType.SINGLE_CHOICE,
                    question_text=q_text,
                    options_json=opts,
                    correct_indices_json=correct,
                    marks=marks,
                )

        return m10
