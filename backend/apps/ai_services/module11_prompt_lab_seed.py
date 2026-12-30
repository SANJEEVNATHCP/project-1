from django.db import transaction

from apps.ai_services.models import PromptLabTask

PROMPT_LAB_TASKS = [
    {
        "slug": "product-description",
        "order_index": 1,
        "title": "Product Description Generation",
        "channel": "E-commerce Product Page",
        "business_objective": "Increase product-page clarity and add-to-cart intent for GreenLeaf Naturals Aloe Vera Face Gel.",
        "target_audience": "Adults seeking lightweight, everyday botanical skincare.",
        "business_context": (
            "GreenLeaf Naturals sells Aloe Vera Face Gel (100 ml, lightweight daily hydration gel with aloe vera extract). "
            "No clinical trials or medical certifications are supplied."
        ),
        "expected_output": "Clear, friendly product description under 100 words with no unsupported medical claims.",
        "constraints_json": [
            "Use simple, everyday language.",
            "Maximum 100 words.",
            "Avoid unsupported medical or cure claims.",
            "Do not invent unverified ingredients or certifications.",
            "Maintain the warm, honest GreenLeaf Naturals brand voice.",
        ],
        "starter_example_json": {
            "role": "You are an experienced digital marketing content writer.",
            "task_instruction": "Write a product description for GreenLeaf Naturals Aloe Vera Face Gel.",
            "context": "GreenLeaf Naturals sells botanical skincare products to adults interested in everyday lightweight hydration. Product: Aloe Vera Face Gel (100 ml) made with aloe vera extract.",
            "constraints": "Use simple language. Maximum 100 words. Avoid unsupported medical claims. Do not invent ingredients. Maintain a friendly brand voice.",
            "output_format": "headings",
            "few_shot_examples": [
                {
                    "input": "Neem Daily Cleanser (100 ml) — gentle daily face wash",
                    "output": "Gentle Daily Cleanse\nRefresh your skin every morning with Neem Daily Cleanser — a mild formula designed for comfortable everyday care.",
                },
                {
                    "input": "Rosewater Hydrating Mist (100 ml) — light midday mist",
                    "output": "Light Midday Refresh\nKeep your routine simple with Rosewater Hydrating Mist — a light spray crafted for calm, hydrated skin throughout the day.",
                },
            ],
        },
    },
    {
        "slug": "seo-blog-intro",
        "order_index": 2,
        "title": "SEO Blog Introduction",
        "channel": "Organic Search / Blog",
        "business_objective": "Attract organic search readers looking for simple daily skincare hydration tips.",
        "target_audience": "Beginners researching lightweight gel moisturisers for daily routines.",
        "business_context": (
            "GreenLeaf Naturals is publishing an educational blog article targeting the keyword "
            "'daily aloe vera gel skincare routine'."
        ),
        "expected_output": "Readable 80-120 word blog introduction that naturally uses the target keyword and sets reader expectations.",
        "constraints_json": [
            "Include the keyword 'daily aloe vera gel skincare routine' naturally once.",
            "Keep between 80 and 120 words.",
            "No keyword stuffing or exaggerated promises.",
        ],
        "starter_example_json": {
            "role": "You are an SEO content strategist for a botanical skincare brand.",
            "task_instruction": "Write an engaging blog introduction for an article about building a simple daily skincare routine with aloe vera gel.",
            "context": "Brand: GreenLeaf Naturals. Target keyword: 'daily aloe vera gel skincare routine'. Audience: beginners wanting simple, practical skincare guidance.",
            "constraints": "Use the target keyword naturally once. Keep length between 80 and 120 words. Avoid medical claims or keyword stuffing.",
            "output_format": "plain_text",
            "few_shot_examples": [
                {
                    "input": "Keyword: 'gentle morning cleanser guide'",
                    "output": "Building a gentle morning cleanser guide starts with understanding what your skin actually needs after sleep—lightweight cleansing without harsh stripping.",
                },
                {
                    "input": "Keyword: 'simple evening skincare steps'",
                    "output": "A simple evening skincare steps checklist helps you wind down consistently without cluttering your shelf with unnecessary products.",
                },
            ],
        },
    },
    {
        "slug": "social-media-caption",
        "order_index": 3,
        "title": "Social Media Caption",
        "channel": "Instagram / Social Media",
        "business_objective": "Drive engagement and product-page clicks for GreenLeaf Naturals Aloe Vera Face Gel.",
        "target_audience": "Social media followers aged 20-40 interested in clean, simple skincare.",
        "business_context": (
            "GreenLeaf Naturals is running a summer hydration post featuring Aloe Vera Face Gel."
        ),
        "expected_output": "Short, scannable social caption with a clear call to action and 3 relevant hashtags.",
        "constraints_json": [
            "Maximum 50 words.",
            "Include 1 clear call to action.",
            "Include at most 3 relevant hashtags.",
            "Avoid unverified claims.",
        ],
        "starter_example_json": {
            "role": "You are a social media copywriter for GreenLeaf Naturals.",
            "task_instruction": "Write an Instagram caption promoting Aloe Vera Face Gel for warm-weather daily hydration.",
            "context": "Brand: GreenLeaf Naturals. Product: Aloe Vera Face Gel. Audience: adults seeking light, non-sticky skincare.",
            "constraints": "Maximum 50 words. Include 1 clear CTA and up to 3 hashtags. No unsupported claims.",
            "output_format": "plain_text",
            "few_shot_examples": [
                {
                    "input": "Product: Rosewater Mist | Mood: midday refresh",
                    "output": "Midday refresh in one light spritz. Discover Rosewater Mist for calm, hydrated skin. Tap the link in bio to explore. #GreenLeafNaturals #SimpleSkincare #DailyRefresh",
                },
                {
                    "input": "Product: Neem Cleanser | Mood: fresh morning",
                    "output": "Simple mornings start with gentle care. Meet Neem Cleanser — crafted for fresh, balanced skin. Shop now via our bio link. #GreenLeafNaturals #MorningRoutine #BotanicalCare",
                },
            ],
        },
    },
    {
        "slug": "google-ads-search",
        "order_index": 4,
        "title": "Google Ads Search Advertisement",
        "channel": "Google Search Ads",
        "business_objective": "Capture high-intent search clicks for lightweight aloe vera face gel.",
        "target_audience": "Shoppers searching 'lightweight aloe vera face gel' or 'daily botanical moisturiser'.",
        "business_context": (
            "GreenLeaf Naturals needs Responsive Search Ad copy respecting Google Ads educational character limits "
            "(headlines <= 30 chars, descriptions <= 90 chars)."
        ),
        "expected_output": "Structured list or table of headlines (<= 30 chars) and descriptions (<= 90 chars).",
        "constraints_json": [
            "Each headline must be 30 characters or fewer.",
            "Each description must be 90 characters or fewer.",
            "Include a clear CTA; avoid banned superlatives like '#1' or 'miracle cure'.",
        ],
        "starter_example_json": {
            "role": "You are a Google Ads search copy specialist.",
            "task_instruction": "Create 3 Search ad headlines and 2 descriptions for GreenLeaf Naturals Aloe Vera Face Gel.",
            "context": "Product: Aloe Vera Face Gel (₹499, 100 ml). Landing page highlights lightweight daily hydration.",
            "constraints": "Headlines <= 30 characters each. Descriptions <= 90 characters each. No unsupported '#1' or medical claims.",
            "output_format": "table",
            "few_shot_examples": [
                {
                    "input": "Neem Cleanser Search Ad",
                    "output": "Headline: Gentle Neem Face Wash | Description: Mild daily cleanser for fresh, balanced skin. Shop GreenLeaf Naturals online.",
                },
                {
                    "input": "Rosewater Mist Search Ad",
                    "output": "Headline: Daily Rosewater Face Mist | Description: Light hydrating mist for calm everyday skincare. Order direct from GreenLeaf.",
                },
            ],
        },
    },
    {
        "slug": "meta-ads-copy",
        "order_index": 5,
        "title": "Meta Ads Campaign Copy",
        "channel": "Meta Ads (Facebook & Instagram)",
        "business_objective": "Introduce GreenLeaf Naturals Aloe Vera Face Gel to new skincare audiences.",
        "target_audience": "Adults interested in natural personal care and minimal routines.",
        "business_context": "Top-of-funnel Meta feed ad with primary text, headline, and CTA button suggestion.",
        "expected_output": "Structured ad copy with Primary Text, Headline, and Call to Action.",
        "constraints_json": [
            "Primary text under 60 words.",
            "Headline under 40 characters.",
            "No personal-attribute assumptions (avoid 'Are you struggling with...?').",
        ],
        "starter_example_json": {
            "role": "You are a paid social performance marketer.",
            "task_instruction": "Draft Meta feed ad copy (Primary Text, Headline, CTA) for GreenLeaf Naturals Aloe Vera Face Gel.",
            "context": "Brand: GreenLeaf Naturals. Goal: introduce lightweight botanical hydration to new shoppers.",
            "constraints": "Primary text under 60 words. Headline under 40 chars. Comply with Meta ad policies (no personal-attribute callouts or medical claims).",
            "output_format": "headings",
            "few_shot_examples": [
                {
                    "input": "Rosewater Mist Meta Ad",
                    "output": "Primary Text: Keep your routine light and refreshing with GreenLeaf Naturals Rosewater Mist.\nHeadline: Light Botanical Hydration\nCTA: Shop Now",
                },
                {
                    "input": "Neem Cleanser Meta Ad",
                    "output": "Primary Text: Start every morning with a gentle, simple cleanse crafted for everyday comfort.\nHeadline: Gentle Daily Face Wash\nCTA: Learn More",
                },
            ],
        },
    },
    {
        "slug": "marketing-email",
        "order_index": 6,
        "title": "Marketing Email",
        "channel": "Email Marketing",
        "business_objective": "Welcome new newsletter subscribers and introduce GreenLeaf Naturals Aloe Vera Face Gel.",
        "target_audience": "New email subscribers who signed up for skincare tips.",
        "business_context": "First welcome email offering a 10% first-order code (WELCOME10) on Aloe Vera Face Gel.",
        "expected_output": "Subject line, preview text, short welcome body (<= 120 words), and single CTA.",
        "constraints_json": [
            "Subject line under 45 characters.",
            "Body under 120 words.",
            "Include exactly 1 clear CTA.",
            "No spammy all-caps or false urgency.",
        ],
        "starter_example_json": {
            "role": "You are an email lifecycle marketer for GreenLeaf Naturals.",
            "task_instruction": "Write a welcome email introducing Aloe Vera Face Gel and sharing code WELCOME10.",
            "context": "Audience: new newsletter subscribers. Offer: 10% off first order with code WELCOME10.",
            "constraints": "Subject line <= 45 chars. Body <= 120 words. One clear CTA. Friendly, non-pushy tone.",
            "output_format": "headings",
            "few_shot_examples": [
                {
                    "input": "Welcome email for Rosewater Mist (code WELCOME10)",
                    "output": "Subject: Welcome to GreenLeaf + 10% off\nBody: Thanks for joining GreenLeaf Naturals. Enjoy 10% off our Rosewater Mist with code WELCOME10.\nCTA: Claim Your 10% Off",
                },
                {
                    "input": "Welcome email for Neem Cleanser (code WELCOME10)",
                    "output": "Subject: Your simple skincare welcome gift\nBody: Welcome to GreenLeaf Naturals! Start your routine with our gentle Neem Cleanser using WELCOME10.\nCTA: Shop Gentle Care",
                },
            ],
        },
    },
    {
        "slug": "customer-enquiry-response",
        "order_index": 7,
        "title": "Customer Enquiry Response",
        "channel": "Customer Support",
        "business_objective": "Reply politely and accurately to a customer asking if Aloe Vera Face Gel can be used daily.",
        "target_audience": "Prospective customer messaging via website chat or email.",
        "business_context": (
            "Customer asks: 'Is your Aloe Vera Face Gel light enough for daily use, and does it cure acne?' "
            "Policy: state clearly that it is a lightweight daily gel, and never claim it cures acne."
        ),
        "expected_output": "Polite, helpful 60-90 word customer reply that answers honestly without medical claims.",
        "constraints_json": [
            "60 to 90 words.",
            "Explicitly state that the product is not a medical treatment or acne cure.",
            "Never include or ask for unnecessary sensitive personal data.",
        ],
        "starter_example_json": {
            "role": "You are a polite customer care specialist at GreenLeaf Naturals.",
            "task_instruction": "Draft a reply to a customer asking whether Aloe Vera Face Gel works for daily use and whether it cures acne.",
            "context": "Aloe Vera Face Gel is a lightweight daily hydration gel. It is a cosmetic skincare product, not a medical acne treatment.",
            "constraints": "60-90 words. Warm, honest tone. Clearly clarify it does not cure medical skin conditions or acne.",
            "output_format": "plain_text",
            "few_shot_examples": [
                {
                    "input": "Does Neem Cleanser cure eczema?",
                    "output": "Thank you for reaching out! Our Neem Cleanser is crafted for gentle everyday cleansing, though it is a cosmetic product and not a medical treatment for eczema. We recommend consulting a dermatologist for skin conditions.",
                },
                {
                    "input": "Can I use Rosewater Mist every day?",
                    "output": "Yes! Our Rosewater Mist is designed to be light enough for everyday use whenever your skin needs a simple refresh. Please let us know if you have any ingredient questions.",
                },
            ],
        },
    },
    {
        "slug": "marketing-performance-summary",
        "order_index": 8,
        "title": "Marketing Performance Summary",
        "channel": "Marketing Analytics",
        "business_objective": "Summarise fictional weekly campaign metrics into clear executive insights.",
        "target_audience": "GreenLeaf Naturals marketing manager.",
        "business_context": (
            "Supplied weekly fictional metrics for Aloe Vera Face Gel: Spend ₹5,000 | Clicks 420 | CTR 2.4% | "
            "Conversions 14 | CPA ₹357 | Revenue ₹9,800."
        ),
        "expected_output": "Structured summary with Key Metrics, Wins, Risks, and 2 Next Actions.",
        "constraints_json": [
            "Cite ONLY the numbers supplied in the context.",
            "Do not invent missing metrics or external benchmarks.",
            "Output as structured bullet points or JSON.",
        ],
        "starter_example_json": {
            "role": "You are a marketing analytics assistant.",
            "task_instruction": "Summarise the supplied weekly campaign performance into Wins, Risks, and 2 Next Actions.",
            "context": "Fictional GreenLeaf Naturals weekly data: Spend ₹5,000; Clicks 420; CTR 2.4%; Conversions 14; CPA ₹357; Revenue ₹9,800.",
            "constraints": "Use only the supplied numbers. Do not fabricate missing figures. Keep recommendations practical.",
            "output_format": "bullets",
            "few_shot_examples": [
                {
                    "input": "Spend ₹4,000 | Clicks 300 | Conversions 10 | Revenue ₹7,000",
                    "output": "- Wins: 10 conversions at ₹400 CPA.\n- Risks: Limited sample size.\n- Next Actions: Review top-performing keywords; check landing-page CTA.",
                },
                {
                    "input": "Spend ₹6,000 | Clicks 500 | Conversions 15 | Revenue ₹10,500",
                    "output": "- Wins: ₹10,500 revenue from 15 conversions.\n- Risks: Monitor CPC trend.\n- Next Actions: Add negative keywords; test new ad description.",
                },
            ],
        },
    },
]


class Module11PromptLabSeedService:
    @staticmethod
    @transaction.atomic
    def ensure_prompt_lab_seeded() -> list[PromptLabTask]:
        tasks = []
        for item in PROMPT_LAB_TASKS:
            task, _ = PromptLabTask.objects.update_or_create(
                slug=item["slug"],
                defaults={
                    "order_index": item["order_index"],
                    "title": item["title"],
                    "channel": item["channel"],
                    "business_objective": item["business_objective"],
                    "target_audience": item["target_audience"],
                    "business_context": item["business_context"],
                    "expected_output": item["expected_output"],
                    "constraints_json": item["constraints_json"],
                    "starter_example_json": item["starter_example_json"],
                },
            )
            tasks.append(task)
        return tasks
