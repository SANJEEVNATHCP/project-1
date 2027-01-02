"""Original PDF curriculum: 18 modules, one practice brand start to end.

Source: DIGITAL_MARKETING_WITH_AGENT_AI_GUIDE.pdf Student Tasks.
Each module: PDF title, task, scenario, steps, deliverable, simulator(s).
Topics are the task steps; lessons/activities are generated from them so
seed content always matches the PDF task. Trainer verification pending
(is_draft stays True as internal metadata).
"""
PHASES = [(1, "Master Digital Marketing"), (2, "Understand & Apply AI"),
          (3, "Learn AI Agents for Marketing"), (4, "Build Your Capstone")]

# number, phase, title, simulator, task, scenario, steps, deliverable
_RAW = [
(1,1,"Digital Marketing Fundamentals","BrandLab","Build a Mini Marketing Strategy for Your Practice Brand",
 "Choose one real local business (cafe, gym, salon, tuition centre or shop) or your own business idea. Use this same practice brand in every module until the capstone.",
 ["Write a one-paragraph business description: what it sells, where, price range",
  "Create one detailed buyer persona: name, age, job, goals, problems, favourite apps",
  "Analyse 2 competitors: prices, social media presence, 3 points from Google reviews",
  "Write a one-line brand positioning statement",
  "Set one SMART objective and choose 2 KPIs to measure it",
  "Select 3 digital channels and explain in one line why each fits your persona"],
 "A 2-page document or 6-slide presentation titled 'Mini Digital Marketing Strategy - [Brand Name]'."),
(2,1,"Website & Landing Page Marketing","SiteLab","Audit and Redesign a Landing Page",
 "Your practice brand needs a landing page for one special offer, e.g. 'Free first class' or '20% off first order'.",
 ["Find a real landing page from an Instagram/Google ad and take screenshots",
  "Score it out of 10: headline, CTA, form length, mobile experience, trust signals",
  "Test speed with Google PageSpeed Insights and note the mobile score",
  "Wireframe a landing page for your offer: headline, 3 benefits, testimonial, CTA, 3-field form",
  "Write the exact headline, CTA button text and form fields"],
 "Audit sheet of the real page + wireframe and copy for your own landing page."),
(3,1,"Search Engine Optimization (SEO)","SeoLab","Keyword Research and On-Page SEO Plan",
 "Help your practice brand get found on Google by planning SEO for one important page.",
 ["Use Google autocomplete, People Also Ask and Keyword Planner/Ubersuggest to list 15 keywords",
  "Label each keyword by intent (Informational/Commercial/Transactional) and short-tail/long-tail",
  "Pick 1 main keyword and 3 supporting keywords for one page",
  "Write title tag under 60 chars, meta description under 155 chars, URL and H1/H2 headings",
  "Write 3 FAQ questions with 40-50 word answers for AEO",
  "Search your main keyword on Google and note SERP result types"],
 "Keyword research sheet + one-page on-page SEO plan."),
(4,1,"Content Marketing","ContentLab (to build) + PosterTeach","Create a 1-Month Content Plan and One Lead Magnet",
 "Your practice brand wants to attract potential customers through helpful content.",
 ["List 10 questions your buyer persona asks (People Also Ask, Quora, Reddit)",
  "Map each question to TOFU, MOFU or BOFU",
  "Build a 4-week content calendar: Date, Topic, Format, Platform, Funnel Stage, CTA",
  "Write one short blog post (400-600 words) from your calendar",
  "Design a simple 1-page lead magnet (checklist/tip sheet) in Canva",
  "Show how you will repurpose the blog into 3 other formats"],
 "Content calendar sheet + blog post + lead magnet PDF + repurposing plan."),
(5,1,"Social Media Marketing","SocialLab","Social Media Launch Plan for Your Practice Brand",
 "Your practice brand is starting or relaunching its social media presence.",
 ["Choose 2 platforms and justify each using your buyer persona",
  "Define 4 content pillars with 2 example post ideas each",
  "Create a 2-week posting calendar (at least 8 posts) with captions and hashtags",
  "Write a 30-second reel script with a strong hook in the first 3 seconds",
  "Find 3 micro-influencers in your niche: follower count and average engagement",
  "Write 3 reply templates: compliment, question, complaint"],
 "Social media plan document + 2-week calendar + reel script."),
(6,1,"Google Ads & Paid Search","AdLab","Plan a Google Search Campaign",
 "Your practice brand has Rs.20,000 per month for Google Ads. Plan on paper or in an account without launching.",
 ["Create campaign structure: 1 campaign with 3 ad groups",
  "List 8-10 keywords per ad group with match types, and 10 negative keywords",
  "Write one Responsive Search Ad: 10 headlines (max 30 chars), 4 descriptions (max 90 chars)",
  "Plan 4 sitelinks and 4 callouts",
  "Estimate results: assume CPC, calculate clicks, expected conversions, cost per lead",
  "Choose a bidding strategy and write which conversion you will track"],
 "Google Ads campaign plan in Google Sheets with budget and results estimate."),
(7,1,"Meta Ads & Social Media Advertising","MetaLab","Design a Meta Ads Lead Campaign",
 "Your practice brand wants leads or sales from Facebook and Instagram with Rs.15,000 for one month.",
 ["Choose the correct campaign objective and explain why",
  "Define 3 ad sets: interest-based cold, Lookalike, retargeting",
  "Create 2 ad creatives in Canva: square image and 9:16 vertical, primary text, headline, CTA",
  "Plan one A/B test: what single variable will you test?",
  "Split the budget across ad sets and justify it",
  "List 5 metrics to check weekly and action if each is poor"],
 "Meta Ads campaign plan document with ad creatives and testing plan."),
(8,1,"Email, WhatsApp & Lead Marketing","MailLab + WhatsLab","Build a Lead Nurturing Journey",
 "Your practice brand collects leads through a lead magnet. Now nurture them into customers.",
 ["Define your lead magnet and write the sign-up form fields",
  "Plan a 5-email welcome drip: day, subject, preview text, main message, CTA for each",
  "Write the full text of Email 1 and Email 5",
  "Create 3 audience segments and one personalised message idea for each",
  "Write WhatsApp greeting, away message and 3 quick replies",
  "Create a free Brevo/Mailchimp account and design Email 1 (optional, recommended)"],
 "Lead nurturing journey document with drip plan, 2 full emails and WhatsApp templates."),
(9,1,"GA4 & Marketing Analytics","Ga4Lab + TagLab","Analyse Real Data in the GA4 Demo Account",
 "Use the free GA4 Demo Account with real Google Merchandise Store data.",
 ["Note total users, sessions and engagement rate for last 28 days",
  "Find top 3 traffic channels and which brings most key events/purchases",
  "Identify top 5 landing pages and their engagement rate",
  "Compare mobile vs desktop users and conversion performance",
  "Create 3 UTM-tagged links (Instagram, email, WhatsApp) with Campaign URL Builder",
  "Calculate ROAS and ROI: spend Rs.40,000, revenue Rs.1,60,000, other costs Rs.90,000"],
 "One-page analytics report with 5 insights, 3 recommendations, UTM links and ROI/ROAS calculations."),
(10,2,"AI Fundamentals for Marketers","AiChatAssistant + AiToolCompare + AiImageWorkspace","AI Tools Exploration and Fact-Check Challenge",
 "Test AI tools on real marketing tasks for your practice brand and evaluate strengths and weaknesses.",
 ["Use at least 2 AI tools with the same request: 'Suggest 10 blog topics for [practice brand]'",
  "Compare outputs: relevance, creativity, specificity; score each out of 10",
  "Ask one tool for a 150-word product description; list anything you would change",
  "Ask a factual industry question and verify with an official/trusted source; note if AI was correct",
  "Upload an image (poster/competitor ad) and ask for feedback to test multimodal AI",
  "Write 5 Responsible AI rules for a marketing team"],
 "AI tools comparison sheet + fact-check results + 5 responsible AI rules."),
(11,2,"Prompt Engineering for Marketing","PromptStudio + PromptEval + PromptCatalogue + PromptLibrary","Build a Marketing Prompt Library",
 "Create a reusable prompt library you and your team could use for your practice brand.",
 ["Write one weak prompt and one improved prompt for the same task; compare outputs",
  "Create 6 prompt templates (SEO, content, social, Google/Meta ads, email, analytics) using Role + Task + Context + Format + Constraints",
  "Test each template with practice brand details; record output quality out of 10",
  "Few-shot: give 2 example captions, ask for 5 new ones in same style",
  "Ask for one output as a structured table and paste into Google Sheets",
  "Improve at least 2 prompts through iteration; note what changed"],
 "Prompt Library document with 6 tested templates, before/after examples and sample outputs."),
(12,3,"AI Agent Fundamentals","AgentBuilder + ModelConfig","Design Your First AI Agent on Paper",
 "Design (not build yet) an AI Agent for one repetitive practice-brand task, e.g. replying to Google reviews, weekly Instagram report, drafting blog outlines.",
 ["Write the agent's goal in one sentence",
  "Write instructions: role, step-by-step process, rules, tone, output format, 3 things it must never do",
  "List knowledge it needs and tools/APIs required",
  "Define the trigger: time-based, event-based or manual",
  "Draw workflow flowchart with at least one IF/ELSE decision",
  "Mark automatic vs human-approval actions; explain monitoring"],
 "AI Agent Design Card (1-2 pages) with workflow flowchart."),
(13,3,"AI Agents for Digital Marketing","WorkflowBuilder (manual simulation)","Run a Manual 'Agent Simulation' for Two Marketing Jobs",
 "Before automating, simulate how an agent would work by performing each step yourself with an AI chat tool.",
 ["Choose 2 agent types (e.g. SEO Agent, Social Media Agent) for your practice brand",
  "For each, write workflow in 5-7 steps: input, research, analysis, output, approval",
  "Perform workflow manually with real data and AI prompts for each step",
  "Save all prompts used as future agent instructions",
  "Produce final output: recommendations report for each agent",
  "Note which steps AI did well, which needed correction, which stay human"],
 "Two agent workflow documents, prompts used and final recommendation reports."),
(14,3,"AI Agent Workflow Automation","WorkflowBuilder + ApiTester","Build Your First Automated Marketing Workflow",
 "Using free Zapier, Make or n8n, build a working lead-handling workflow for your practice brand.",
 ["Create Google Form for enquiries: Name, Email, Service Interested, Budget",
  "Set trigger: New form response",
  "Add AI step to classify lead Hot/Warm/Cold and draft personalised reply",
  "Condition: Hot leads instant email alert; Warm/Cold go to nurture sheet",
  "Save every lead and AI classification to Google Sheets with Status column for approval",
  "Add error-handling step (alert if step fails); test with 5 sample submissions"],
 "Screenshots or screen recording of working workflow, plus flowchart and test results."),
(15,3,"AI Agent for Marketing Analytics & Reporting","AiAnalytics","Build a Weekly Marketing Report Agent",
 "Create a reporting workflow using GA4 demo data or a sample dataset in Google Sheets.",
 ["Create sheet with 8 weeks data: sessions, leads, ad spend, revenue by channel",
  "Define 5 KPIs with targets and an alert threshold for each",
  "Write agent instructions: what to compare, when to alert, report format",
  "Use AI/automation tool to generate weekly report from latest week",
  "Check report manually: verify at least 5 numbers, correct wrong statements",
  "Optional: schedule Monday email report; create Looker Studio dashboard"],
 "Data sheet, agent instructions, AI-generated report with your corrections, workflow diagram."),
(16,3,"AI Agent for CRM & Lead Management","CrmAgent + CrmLab","Design an AI-Assisted Lead Management System",
 "Your practice brand gets leads from website form, Instagram and WhatsApp. Design the system in free CRM (HubSpot/Zoho) or Google Sheets.",
 ["Create lead sheet/CRM fields: Name, Source, Interest, Budget, Timeline, Score, Segment, Stage, Owner, Next Follow-up",
  "Build lead scoring model: at least 6 positive and 2 negative rules",
  "Create 10 sample leads; use AI prompt to qualify each (BANT) and calculate score",
  "Define 3 segments; write one personalised follow-up (email/WhatsApp) for each",
  "Write sales handoff rules and lead summary template",
  "Draw customer journey from enquiry to repeat customer with automated touchpoints"],
 "Lead management sheet/CRM screenshots, scoring model, follow-up messages and customer journey map."),
(17,3,"AI Agent Security & Responsible Automation","AgentSecurity + AgentMonitor","Create a Security & Risk Plan for Your AI Agent",
 "Review the agent designed in Module 12 and workflow built in Module 14; make them safe for real business use.",
 ["List all data your agent uses; mark personal/sensitive data",
  "Create permissions table: each tool, access read/write/none, and why",
  "Classify agent actions Low/Medium/High risk with approval rule for each",
  "Identify 3 hallucination risks and 2 prompt injection risks, with prevention for each",
  "Define monitoring: what to check, how often, who is responsible, what is logged",
  "Set cost controls and action limits; describe emergency stop"],
 "AI Agent Security & Responsible Automation Plan (2-3 pages) with risk and permissions table."),
(18,4,"Final Capstone: AI-Powered Digital Marketing Agent","CapstoneLab","Final Capstone Project Submission",
 "Use the practice brand from Module 1 (or a new real business with permission) and deliver a complete AI-Powered Digital Marketing project.",
 ["Strategy document: research, personas, positioning, SMART goals, KPIs, channels, budget, timeline",
  "SEO audit with prioritised action list, plus keyword plan",
  "30-day social media plan with sample posts and at least one reel script",
  "Paid ads campaign plan (Google and/or Meta): ad copies, creatives, budget, tracking",
  "GA4 analytics report with insights, ROI/ROAS and UTM plan",
  "At least one working AI Agent workflow with documentation, approval steps, security plan and 2-3 minute demo video",
  "10-15 minute final presentation and portfolio case study on LinkedIn/portfolio website"],
 "Complete capstone folder (documents, sheets, workflow screenshots, demo video), final presentation deck and published portfolio case study."),
]

def _module(raw):
    number, phase, title, simulator, task, scenario, steps, deliverable = raw
    topics = []
    for i, step in enumerate(steps, 1):
        topic_title = step.split(":")[0].split(";")[0].strip()
        if len(topic_title) > 90:
            topic_title = topic_title[:87].rstrip() + "..."
        topics.append({
            "order": i, "title": topic_title,
            "lesson": {"title": f"{topic_title} — lesson", "is_draft": True, "body": (
                f"Module {number} task: {task}. Simulator: {simulator}. "
                f"Practice brand: use the same practice brand you chose in Module 1 "
                f"and carry it through to the Module 18 capstone. "
                f"Scenario: {scenario} Step {i}: {step}. "
                f"Do this inside the simulator in Practice mode with the guide, "
                f"then prove it in the Actual Scenario for a new business without "
                f"the guide. Pass mark is 80% mastery with no critical failure.")},
            "activity": {"title": f"{topic_title} — practice activity", "xp": 50,
                         "instructions": (
                             f"In {simulator}, for your practice brand: {step}. "
                             f"Save the work to your practice-brand portfolio; it is "
                             f"reused in later modules and the capstone.")},
        })
    return {"number": number, "phase": phase, "title": title,
            "boss_pass_score": 80, "simulator": simulator, "task": task,
            "topics": topics,
            "questions": [
                {"text": f"In Module {number}, what is the student task?",
                 "choices": [task, "Watch videos only, no practical work",
                             "Copy a competitor's work", "Skip to the capstone"],
                 "correct_index": 0},
                {"text": "Which brand do you use for the practice task in this module?",
                 "choices": ["A new random brand every module",
                             "The same practice brand chosen in Module 1, carried to the capstone",
                             "Any competitor's brand", "No brand is needed"],
                 "correct_index": 1},
            ],
            "assignment": {"title": f"Module {number} Student Task: {task}",
                           "instructions": (
                               f"Simulator: {simulator}. Scenario: {scenario} "
                               f"Steps: " + " ".join(
                                   f"{i}) {s}." for i, s in enumerate(steps, 1)) +
                               f" Deliverable: {deliverable} "
                               f"Practice uses your Module 1 practice brand with the "
                               f"guide; Actual Scenario uses a new business without "
                               f"the guide. Mastery is 80% with no critical failure.")}}

MODULES = [_module(r) for r in _RAW]
TOPIC_COUNT = sum(len(m["topics"]) for m in MODULES)
