import { cloneElement, isValidElement, useCallback, useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import './scenarioflow.css';
import GameGuide, { type GameMission } from './GameGuide';
import { post } from './api';
import { SCENARIO_PROGRESS_EVENT, type ScenarioBusiness, type ScenarioContext, type ScenarioMode, type ScenarioProgress, type ScenarioReport } from './scenario-contract';
import { MICRO_GUIDE, type MicroStepDef } from './microguide-data';

export interface SimInfo {
  id: string;
  label: string;
  module: string;
  practice: string;
  actual: string;
  steps: string[];
  practiceBusiness: ScenarioBusiness;
  actualBusiness: ScenarioBusiness;
  teachingOnly?: boolean;
}
export const SIMULATORS: SimInfo[] = [
  {
    "id": "brandlab",
    "label": "BrandLab",
    "module": "M01",
    "practice": "PDF M01 Mini Marketing Strategy: Lab 1: choose your practice brand (carried through the whole course), then research 3 competitors, survey customers, generate a buyer persona and set KPI objectives.",
    "actual": "New business: a Coimbatore bakery. Register it, research competitors, build personas and KPIs without help.",
    "steps": [
      "Stage 1: Complete the business profile — name, category, products, location, price range, description — then Save",
      "Stage 2: In Google Search simulation, select 3 competitors and fill comparison notes",
      "Stage 3: In Google Forms simulation, publish the survey, collect responses and fill customer insights",
      "Stage 4: In ChatGPT simulation, generate and save the buyer persona",
      "Stage 5: Set one marketing objective with 2 or more KPIs, then check assessment"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "Crumb & Craft Bakery",
      "city": "Coimbatore",
      "category": "bakery"
    }
  },
  {
    "id": "sitelab",
    "label": "SiteLab",
    "module": "M02",
    "practice": "PDF M02 Audit & Redesign Landing Page: Build Kavya Clothing website: landing page, one CTA, lead form with consent, publish.",
    "actual": "Build a landing page for a fitness studio offer with lead form and publish it yourself.",
    "steps": [
      "Pick template, set site name and brand colour",
      "Edit landing headline, offer and CTA",
      "Enable lead form with consent checkbox",
      "Check mobile preview and speed test",
      "Add SEO title and Publish"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "FitForge Studio",
      "city": "Coimbatore",
      "category": "fitness studio"
    }
  },
  {
    "id": "seolab",
    "label": "SeoLab",
    "module": "M03",
    "practice": "PDF M03 Keyword Research & On-Page SEO: Rank Kavya Clothing for cotton saree keywords: research, fix on-page, technical audit, publish.",
    "actual": "A jewellery store page is not ranking. Do keyword research, fix the page and publish.",
    "steps": [
      "Research keywords and select targets",
      "Check competitor keyword gap",
      "Fix title, meta, H1 and content on-page",
      "Run technical audit and fix issues",
      "Publish and check ranking climb"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "Shree Gold Jewellery",
      "city": "Coimbatore",
      "category": "jewellery store"
    }
  },
  {
    "id": "contentlab", "label": "ContentLab", "module": "M04",
    "practice": "PDF M04 Content Plan & Lead Magnet: 10 customer questions, TOFU/MOFU/BOFU, 4-week calendar, blog, lead magnet, repurpose 3 formats.",
    "actual": "New business: build 1-month content plan, blog and lead magnet without guide.",
    "steps": ["Add customer questions","Build 4-week calendar with funnel stages","Write blog post","Create 1-page lead magnet","Repurpose blog into 3 formats"],
    "practiceBusiness": {"name":"Kavya Clothing","city":"Coimbatore","category":"clothing"},
    "actualBusiness": {"name":"FitForge Studio","city":"Coimbatore","category":"fitness studio"}
  },
  {
    "id": "simulator",
    "label": "AdLab · Google Ads",
    "module": "M06",
    "practice": "PDF M06 Google Search Campaign ₹20,000: Launch first Search campaign for Kavya Clothing within ₹20,000/30 days, get purchases.",
    "actual": "Launch a Search campaign for a new shoe brand, CPA under ₹650, no guidance.",
    "steps": [
      "Set objective Sales and budget within cap",
      "Add ad groups, keywords and match types",
      "Write RSA headlines and descriptions",
      "Add negatives, assets, landing and tracking",
      "Review, run simulation and read results"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "StrideX Shoes",
      "city": "Coimbatore",
      "category": "shoe brand"
    }
  },
  {
    "id": "taglab",
    "label": "TagLab · Tag Manager",
    "module": "M06/M09 support",
    "practice": "Install tags on Kavya store: pageview, add_to_cart and purchase conversion, preview and publish.",
    "actual": "Track generate_lead for a coaching institute form, preview and publish alone.",
    "steps": [
      "Create GA4 configuration tag",
      "Add triggers for cart and purchase",
      "Set variables from dataLayer",
      "Use Preview to verify tags fire",
      "Publish version with consent settings"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "Achieve Coaching Institute",
      "city": "Coimbatore",
      "category": "coaching institute"
    }
  },
  {
    "id": "ga4lab",
    "label": "GA4 Lab",
    "module": "M09",
    "practice": "PDF M09 GA4 Demo Analysis: Analyse Kavya store GA4: find top source, funnel drop and mobile problem.",
    "actual": "Client sales dropped. Find why from GA4 data and give one insight.",
    "steps": [
      "Check Home and Realtime",
      "Compare acquisition sources and ROAS",
      "Open funnel exploration, find biggest drop",
      "Compare mobile vs desktop conversion",
      "Write insight with UTM recommendation"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "UrbanKart Store",
      "city": "Coimbatore",
      "category": "client store"
    }
  },
  {
    "id": "maillab",
    "label": "MailLab",
    "module": "M08",
    "practice": "PDF M08 Lead Nurturing Journey: Build welcome email flow for Kavya Clothing with segment, A/B subject and deliverability checks.",
    "actual": "Create cart-recovery email campaign for electronics store without guide.",
    "steps": [
      "Build audience segment with double opt-in",
      "Write subject lines and A/B test",
      "Design email blocks with merge tags",
      "Set automation flow and send time",
      "Check SPF/DKIM/DMARC and reports"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "VoltEdge Electronics",
      "city": "Coimbatore",
      "category": "electronics store"
    }
  },
  {
    "id": "posterteach",
    "label": "Poster Design Teaching",
    "module": "M04 support",
    "practice": "Learn poster placement: fix a bad poster using hierarchy, hook and safe zones.",
    "actual": "Design-check a festival offer poster yourself using the checklist.",
    "steps": [
      "Compare good vs bad poster",
      "Place elements with rule of thirds",
      "Set hierarchy: hook, offer, CTA",
      "Check contrast and platform size",
      "Run before-you-post checklist"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "teachingOnly": true
  },
  {
    "id": "whatslab",
    "label": "WhatsLab",
    "module": "M08",
    "practice": "PDF M08 Lead Nurturing Journey: Set up WhatsApp marketing for Kavya: opt-in list, template, first broadcast within quality limits.",
    "actual": "Run a WhatsApp offer broadcast for a salon, keep quality green, no guide.",
    "steps": [
      "Check WABA, quality and tier",
      "Build opt-in contact segment",
      "Create and get template approved",
      "Send broadcast and watch funnel",
      "Handle inbox replies in 24h window"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "GlowNest Salon",
      "city": "Coimbatore",
      "category": "salon"
    }
  },
  {
    "id": "crmlab",
    "label": "CrmLab",
    "module": "M08/M16",
    "practice": "Clean Kavya leads: remove duplicates, score, assign owners and fix SLA breaches.",
    "actual": "150 course enquiries arrived. Organise pipeline and follow-ups alone.",
    "steps": [
      "Find and merge duplicate leads",
      "Build lead scoring rules",
      "Assign owners round-robin",
      "Move pipeline stages, set forecast",
      "Check source ROI report"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "SkillPro Institute",
      "city": "Coimbatore",
      "category": "course institute"
    }
  },
  {
    "id": "sociallab",
    "label": "SocialLab",
    "module": "M05",
    "practice": "PDF M05 Social Media Launch Plan: Plan 7-day social calendar for Kavya with pillars, reel hook and best time.",
    "actual": "Plan a launch week for a cafe on Instagram and LinkedIn without help.",
    "steps": [
      "Audit accounts and pillars",
      "Create posts with hook captions",
      "Schedule calendar at best times",
      "Reply inbox within SLA",
      "Read analytics and competitor posts"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "BeanLeaf Cafe",
      "city": "Coimbatore",
      "category": "cafe"
    }
  },
  {
    "id": "metalab",
    "label": "MetaLab · Meta Ads",
    "module": "M07",
    "practice": "PDF M07 Meta Lead Campaign ₹15,000: Create Meta Sales campaign for Kavya: interest audience, creative, publish and read ROAS.",
    "actual": "Create Leads campaign for a coaching centre, lookalike + retargeting, no guide.",
    "steps": [
      "Choose objective and budget",
      "Build ad set: interest audience and placements",
      "Create ad creative with primary text and CTA",
      "Publish and read results",
      "Run A/B test and pick winner"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "BrightPath Coaching Centre",
      "city": "Coimbatore",
      "category": "coaching centre"
    }
  },
  {
    "id": "aichat",
    "label": "AI Chat Assistant",
    "module": "M10",
    "practice": "PDF M10 AI Tools & Fact-Check: Use AI chat to write product descriptions and captions, fact-check output.",
    "actual": "Generate SEO blog outline and ad copies for a travel agency alone.",
    "steps": [
      "Pick model and system prompt",
      "Use a marketing template",
      "Generate and refine output",
      "Fact-check claims",
      "Save best version"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "WanderGo Travels",
      "city": "Coimbatore",
      "category": "travel agency"
    }
  },
  {
    "id": "aiimage",
    "label": "AI Image Workspace",
    "module": "M10",
    "practice": "PDF M10 AI Tools & Fact-Check: Create poster image for Kavya sale: prompt with style, lighting, headline space.",
    "actual": "Create product image for headphones launch without guidance.",
    "steps": [
      "Write subject and style prompt",
      "Set composition and aspect ratio",
      "Generate variations",
      "Check copyright and AI label",
      "Pick final for poster"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "SonicWave Headphones",
      "city": "Coimbatore",
      "category": "headphones brand"
    }
  },
  {
    "id": "aicompare",
    "label": "AI Tool Comparison",
    "module": "M10",
    "practice": "PDF M10 AI Tools & Fact-Check: Compare AI tools for content, image and automation; recommend stack for Kavya.",
    "actual": "Choose AI stack for a small agency budget and justify it.",
    "steps": [
      "Filter tools by category",
      "Compare 3 side by side",
      "Check pricing and free tier",
      "Run recommendation quiz",
      "Present final stack"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "PixelNest Agency",
      "city": "Coimbatore",
      "category": "small agency"
    }
  },
  {
    "id": "promptstudio",
    "label": "Prompt Studio",
    "module": "M11",
    "practice": "PDF M11 Marketing Prompt Library: Build reusable SEO prompt with role, context, format and few-shot example.",
    "actual": "Build ad-copy prompt library entry for real estate alone.",
    "steps": [
      "Set role, context and task",
      "Add audience, tone and format",
      "Add constraints and variables",
      "Test simulated output",
      "Save version"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "SkyNest Realty",
      "city": "Coimbatore",
      "category": "real estate"
    }
  },
  {
    "id": "prompteval",
    "label": "Prompt Testing & Eval",
    "module": "M11",
    "practice": "PDF M11 Marketing Prompt Library: Test two prompt variants on 8 cases, find hallucinations, ship the better one.",
    "actual": "Evaluate email prompt variants and decide ship or fix.",
    "steps": [
      "Review test cases",
      "Run variant A vs B",
      "Check rubric scores",
      "Flag hallucination cases",
      "Ship gate decision"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "TrendKart Store",
      "city": "Coimbatore",
      "category": "email client"
    }
  },
  {
    "id": "promptcatalogue",
    "label": "Prompt Catalogue",
    "module": "M11",
    "practice": "PDF M11 Marketing Prompt Library: Find WhatsApp and Google Ads prompts from catalogue, fill variables and use.",
    "actual": "Find prompts for SEO, email and analytics for a client project.",
    "steps": [
      "Search and filter by module",
      "Preview template",
      "Fill variables",
      "Use and rate prompt",
      "Save to collection"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "GreenLeaf Organics",
      "city": "Coimbatore",
      "category": "client project"
    }
  },
  {
    "id": "promptlibrary",
    "label": "My Prompt Library",
    "module": "M11",
    "practice": "PDF M11 Marketing Prompt Library: Organise your prompts in folders with tags, versions and export portfolio.",
    "actual": "Build personal prompt library for freelancing and export it.",
    "steps": [
      "Create folders and tags",
      "Add prompt with quality check",
      "Save versions",
      "Search and favourite",
      "Export portfolio"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "Freelance Prompt Studio",
      "city": "Coimbatore",
      "category": "freelancing"
    }
  },
  {
    "id": "agentbuilder",
    "label": "AI Agent Builder",
    "module": "M12",
    "practice": "PDF M12 Design First AI Agent: Build lead-qualification agent: trigger, LLM, tools, memory, human approval.",
    "actual": "Build support agent for an institute with guardrails, no guide.",
    "steps": [
      "Add trigger and LLM node",
      "Write role, goal, instructions",
      "Connect tools and knowledge",
      "Add human approval step",
      "Test chat and trace"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "LearnHub Institute",
      "city": "Coimbatore",
      "category": "institute"
    }
  },
  {
    "id": "modelconfig",
    "label": "Model Configuration",
    "module": "M12",
    "practice": "PDF M12 Design First AI Agent: Configure model for marketing agent: temperature, routing, fallback and budget.",
    "actual": "Configure low-cost high-volume model setup for chat agent.",
    "steps": [
      "Pick model and provider",
      "Set temperature and tokens",
      "Set routing and fallback",
      "Set budget and PII rules",
      "Compare and copy JSON"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "QuickHelp Support",
      "city": "Coimbatore",
      "category": "chat agent business"
    }
  },
  {
    "id": "workflowbuilder",
    "label": "Workflow Automation Builder",
    "module": "M13/M14",
    "practice": "PDF M13 Manual Agent Simulation + M14 Automated Workflow: Build lead workflow: form → sheet → AI classify → personalised email → notify.",
    "actual": "Build order-notification workflow with error handling alone.",
    "steps": [
      "Add trigger node",
      "Connect agent and tool nodes",
      "Add condition branch",
      "Set output and notifications",
      "Execute and check logs"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "OrderKart",
      "city": "Coimbatore",
      "category": "order business"
    }
  },
  {
    "id": "apitester",
    "label": "API & Webhook Tester",
    "module": "M14",
    "practice": "PDF M14 Automated Marketing Workflow: Send lead API request, handle 401/422 errors, set webhook with HMAC.",
    "actual": "Integrate CRM webhook and test retry behaviour yourself.",
    "steps": [
      "Set method, headers and auth",
      "Send request, read response",
      "Fix error codes",
      "Configure webhook signing",
      "Check history"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "SalesSync CRM",
      "city": "Coimbatore",
      "category": "CRM client"
    }
  },
  {
    "id": "aianalytics",
    "label": "AI Analytics & Reporting",
    "module": "M15",
    "practice": "PDF M15 Weekly Marketing Report Agent: Find Meta CPA spike in 12-week data, forecast and build client report.",
    "actual": "Weekly report for client: anomalies, forecast, recommendations.",
    "steps": [
      "Review channel KPIs",
      "Ask AI about anomaly",
      "Check forecast",
      "Build report sections",
      "Export report"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "StyleHub Store",
      "city": "Coimbatore",
      "category": "client"
    }
  },
  {
    "id": "crmagent",
    "label": "AI CRM Agent",
    "module": "M16",
    "practice": "PDF M16 AI Lead Management System: Qualify 10 leads with AI score, draft replies, approve before sending.",
    "actual": "Qualify course leads and set next actions without guidance.",
    "steps": [
      "Review lead scores and reasons",
      "Draft personalised reply",
      "Approve in queue",
      "Set next action",
      "Check pipeline"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "LearnHub Course Institute",
      "city": "Coimbatore",
      "category": "course institute"
    }
  },
  {
    "id": "agentmonitor",
    "label": "Agent Monitoring & Logs",
    "module": "M17",
    "practice": "PDF M17 Security & Risk Plan: Investigate failed agent runs from traces, set alert thresholds.",
    "actual": "Find why agent cost spiked and fix alert rules.",
    "steps": [
      "Filter runs by status",
      "Open trace waterfall",
      "Find error root cause",
      "Set alert threshold",
      "Verify recovery"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "AgentOps Team",
      "city": "Coimbatore",
      "category": "agent ops"
    }
  },
  {
    "id": "agentsecurity",
    "label": "Agent Security & Approvals",
    "module": "M17",
    "practice": "PDF M17 Security & Risk Plan: Set agent permissions, approval policy, PII rules and kill switch test.",
    "actual": "Secure a payments-touching agent before launch.",
    "steps": [
      "Review permissions",
      "Set approval policy",
      "Add PII and secret rules",
      "Check audit log",
      "Test kill switch"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "PaySafe Services",
      "city": "Coimbatore",
      "category": "payments business"
    }
  },
  {
    "id": "capstonelab",
    "label": "Capstone Workspace",
    "module": "M18",
    "practice": "PDF M18 Final Capstone: Complete Kavya project: website, SEO, social, Google+Meta ads, email/WhatsApp, analytics, agent, report.",
    "actual": "Complete full project for a new business of your choice, no guide.",
    "steps": [
      "Select business and goal",
      "Build landing, SEO and social",
      "Create Google and Meta campaigns",
      "Connect email, WhatsApp, analytics",
      "Build agent, automation and final report"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "Your New Business",
      "city": "Coimbatore",
      "category": "new business"
    }
  },
  {
    "id": "certpath",
    "label": "Certification Path & Badges",
    "module": "Certification",
    "practice": "Enrol Associate path, complete courses and labs, earn first skill badge.",
    "actual": "Plan Professional path readiness and close gaps yourself.",
    "steps": [
      "Enrol in path",
      "Complete learn courses",
      "Do labs within credits",
      "Earn and claim badge",
      "Check readiness score"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "Student Learner",
      "city": "Coimbatore",
      "category": "student"
    }
  },
  {
    "id": "certexam",
    "label": "Certification Practice Exam",
    "module": "Certification",
    "practice": "Take 15-question practice exam, flag hard questions, review explanations.",
    "actual": "Take full mock exam timed, pass 70% without help.",
    "steps": [
      "Start practice exam",
      "Answer and flag questions",
      "Review before submit",
      "Read domain scores",
      "Check certificate readiness"
    ],
    "practiceBusiness": {
      "name": "Kavya Clothing",
      "city": "Coimbatore",
      "category": "clothing"
    },
    "actualBusiness": {
      "name": "Student Learner",
      "city": "Coimbatore",
      "category": "student"
    }
  }
];


const BRANDLAB_MISSIONS: GameMission[] = [
  { title: 'Create Your Business', speech: "Hi! I'm Milo. Let's create your business profile first!", hint: 'Fill the business profile form, then Save.', xp: 50, badge: 'Business Founder' },
  { title: 'Find Your Competitors', speech: "Now let's discover who your competitors are!", hint: 'Search, open profiles, select 3 competitors and write comparison notes.', xp: 60, badge: 'Competitor Hunter' },
  { title: 'Discover Your Customers', speech: "Let's ask your customers what they really want!", hint: 'Build the survey, publish it, then read the responses and insights.', xp: 70, badge: 'Customer Listener' },
  { title: 'Create Your Buyer Persona', speech: 'Time to meet your ideal customer!', hint: 'Generate the persona from your research, edit it, then save.', xp: 80, badge: 'Persona Creator' },
  { title: 'Set Your Marketing Goals', speech: "Last mission — let's set goals you can measure!", hint: 'One objective, a measurable target, and 2 or more KPIs.', xp: 120, badge: 'Goal Setter' },
];
const SPEECH_OPENERS = ["Hi! I'm Milo. Let's start your first mission!", 'Great work! Next mission — you can do this!', 'You are on a roll! Here is the next one.', 'Almost there. Keep going!', 'Final mission — finish strong!'];

function missionsFor(sim: SimInfo): GameMission[] {
  if (sim.id === 'brandlab') return BRANDLAB_MISSIONS;
  return sim.steps.map((step, i) => ({
    title: step.length <= 42 ? step : step.slice(0, 40).trimEnd() + '…',
    speech: SPEECH_OPENERS[Math.min(i, SPEECH_OPENERS.length - 1)],
    hint: step,
    xp: 50,
    badge: `${sim.label} Mission ${i + 1}`,
  }));
}

/* ---------------- Milo micro-guide engine ----------------
 * Current mission = first mission not auto-done (tool stepsDone).
 * Micro-step done, in priority order:
 *  (a) tool-emitted microStepsDone[mission] — trusted over probing
 *      when the tool emits an array for that mission;
 *  (b) DOM probe of the micro target [data-guide="<target>"]: field
 *      value trimmed length >= (minLength || 1), checkbox/radio
 *      checked; a clicked button/link target also counts;
 *  (c) interaction tracker for micro-steps without a target (or with
 *      a plain container target): distinct newly-filled fields +
 *      button clicks inside .sf-tool since the mission started
 *      advance sub-steps, capped at the last one until the mission
 *      itself is auto-done.
 * Mission done => every micro-step done. Already-done micro-steps
 * (e.g. a prefilled business name) are auto-skipped: the current
 * micro-step is simply the first one not done.
 * Polls the DOM every 500ms and on input/change/click in the tool. */

type MicroTargetKind = 'field' | 'check' | 'clickable' | 'container' | 'missing';

interface MicroProbe {
  probeDone: boolean[];
  kinds: MicroTargetKind[];
  /** Trimmed value length per micro-step (null when not a text field). */
  lens: Array<number | null>;
  interactionCount: number;
  clicked: string[];
  highlightSelector?: string;
}

const EMPTY_PROBE: MicroProbe = {
  probeDone: [], kinds: [], lens: [], interactionCount: 0, clicked: [],
};

function microDefsFor(sim: SimInfo, missionIndex: number): MicroStepDef[] {
  const defs = MICRO_GUIDE[sim.id]?.[missionIndex];
  if (defs && defs.length > 0) return defs;
  // No micro data for this mission: one micro-step from the mission
  // text, completed only when the mission itself is auto-done.
  const step = sim.steps[missionIndex] ?? '';
  const mission = missionsFor(sim)[missionIndex];
  return [{ say: mission?.hint || step || mission?.title || 'Do this mission in the tool.' }];
}

function guideSelector(target: string): string {
  // target may list alternatives "a|b": first existing element wins
  // (e.g. objective button, or the +Create button that opens it).
  return target.split('|').map(t => {
    const esc = typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
      ? CSS.escape(t.trim())
      : t.trim().replace(/["\\]/g, '\\$&');
    return `.sf-tool [data-guide="${esc}"]`;
  }).join(', ');
}

function isVisibleEl(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return false;
  const cs = window.getComputedStyle(el);
  return cs.display !== 'none' && cs.visibility !== 'hidden';
}

function fieldKey(el: HTMLElement, index: number): string {
  return el.getAttribute('data-guide')
    || el.getAttribute('name')
    || el.id
    || el.getAttribute('placeholder')
    || el.getAttribute('aria-label')
    || `${el.tagName}:${index}`;
}

function isFilledField(el: HTMLElement): boolean {
  if (el instanceof HTMLInputElement) {
    if (el.type === 'hidden' || el.type === 'button' || el.type === 'submit') return false;
    if (el.type === 'checkbox' || el.type === 'radio') return el.checked;
    return el.value.trim().length > 0;
  }
  if (el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) {
    return el.value.trim().length > 0;
  }
  return false;
}

function filledFieldKeys(tool: Element): Set<string> {
  const keys = new Set<string>();
  tool.querySelectorAll<HTMLElement>('input, select, textarea').forEach((el, i) => {
    if (isFilledField(el)) keys.add(fieldKey(el, i));
  });
  return keys;
}

/** Probe one micro-step target in the live tool DOM. */
function probeMicro(def: MicroStepDef): { done: boolean; kind: MicroTargetKind; len: number | null } {
  if (!def.target) return { done: false, kind: 'missing', len: null };
  const els = Array.from(document.querySelectorAll<HTMLElement>(guideSelector(def.target)));
  if (els.length === 0) return { done: false, kind: 'missing', len: null };
  const min = def.minLength || 1;
  // Checkbox/radio target: done when any matching box is checked.
  const checks = els.filter(
    (el): el is HTMLInputElement =>
      el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio'),
  );
  if (checks.length > 0) {
    return { done: checks.some(el => el.checked), kind: 'check', len: null };
  }
  // Field target: first matching input/select/textarea decides.
  const field = els.find(
    el => el instanceof HTMLInputElement
      || el instanceof HTMLSelectElement
      || el instanceof HTMLTextAreaElement,
  ) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | undefined;
  if (field) {
    const len = field.value.trim().length;
    return { done: len >= min, kind: 'field', len };
  }
  const clickable = els.some(el =>
    el.tagName === 'BUTTON' || el.tagName === 'A' || el.getAttribute('role') === 'button');
  return { done: false, kind: clickable ? 'clickable' : 'container', len: null };
}

/** First visible, usable field/button in the tool (highlight fallback). */
function fallbackHighlightEl(tool: Element): HTMLElement | null {
  // Fields first, then buttons; enabled+visible preferred.
  const groups = [
    tool.querySelectorAll<HTMLElement>('input:not([type="hidden"]), select, textarea'),
    tool.querySelectorAll<HTMLElement>('button, a[href], [role="button"]'),
  ];
  for (const group of groups) {
    for (const el of group) {
      if ((el as HTMLButtonElement).disabled) continue;
      if (isVisibleEl(el)) return el;
    }
  }
  for (const group of groups) {
    for (const el of group) {
      if (isVisibleEl(el)) return el;
    }
  }
  return null;
}

type Stage = 'practice-brief' | 'guided' | 'actual-brief' | 'actual' | 'done';

interface AttemptResult {
  score?: number | null;
  passed?: boolean;
  pass_score?: number | null;
  feedback?: string[];
  critical_failures?: string[];
  saved?: boolean;
  graded_by?: string;
  attempt_id?: string;
  id?: string | number;
}

function newAttemptId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  } catch { /* fall through */ }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export default function ScenarioFlow({ id, userId, children, onHome }: { id: string; userId: number; children: ReactNode; onHome: () => void }) {
  const sim = SIMULATORS.find(s => s.id === id);
  const [stage, setStage] = useState<Stage>('practice-brief');
  // Guided progress comes ONLY from the tool's emitScenarioProgress
  // auto-detection. There is no manual/checkbox fallback and no
  // manual-confirm anywhere: zero detected work cannot complete.
  const [autoDone, setAutoDone] = useState<boolean[] | null>(null);
  const [toolMicroDone, setToolMicroDone] = useState<boolean[][] | null>(null);
  const [toolMicroFeedback, setToolMicroFeedback] = useState('');
  const [probe, setProbe] = useState<MicroProbe>(EMPTY_PROBE);
  const [idle, setIdle] = useState(false);
  const [attemptId, setAttemptId] = useState('');
  const [latestReport, setLatestReport] = useState<ScenarioReport | null>(null);
  const latestReportRef = useRef<ScenarioReport | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [failVisible, setFailVisible] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const report = useCallback((r: ScenarioReport) => {
    latestReportRef.current = r;
    setLatestReport(r);
  }, []);

  // Auto-detect guide: tool emits real progress; guide ticks + advances itself.
  useEffect(() => {
    if (!sim || stage !== 'guided') return;
    const onProgress = (e: Event) => {
      const d = (e as CustomEvent<ScenarioProgress>).detail;
      if (!d || d.toolId !== sim.id || !Array.isArray(d.stepsDone)) return;
      setAutoDone(sim.steps.map((_, i) => !!d.stepsDone[i]));
      setToolMicroDone(Array.isArray(d.microStepsDone) ? d.microStepsDone : null);
      setToolMicroFeedback(typeof d.microFeedback === 'string' ? d.microFeedback : '');
    };
    window.addEventListener(SCENARIO_PROGRESS_EVENT, onProgress);
    return () => window.removeEventListener(SCENARIO_PROGRESS_EVENT, onProgress);
  }, [sim, stage]);

  // Guided focus: hide the left simulator nav, workspace full width.
  // Cleaned up on stage change / unmount. (Milo's dock is inside the
  // workspace, not the left nav — see styles.css .layout > aside.)
  useEffect(() => {
    if (stage !== 'guided') return;
    document.body.classList.add('guided-focus');
    return () => document.body.classList.remove('guided-focus');
  }, [stage]);

  const scenario = useMemo<ScenarioContext | null>(() => {
    if (!sim || (stage !== 'guided' && stage !== 'actual')) return null;
    const m: ScenarioMode = stage === 'actual' ? 'actual' : 'guided';
    const aid = attemptId;
    return {
      toolId: sim.id,
      mode: m,
      attemptId: aid,
      brief: m === 'actual' ? sim.actual : sim.practice,
      business: m === 'actual' ? sim.actualBusiness : sim.practiceBusiness,
      storageKey: (suffix: string) => `sf:v1:${userId}:${sim.id}:${m}:${aid}:${suffix}`,
      report,
    };
  }, [sim, stage, attemptId, userId, report]);

  const steps = sim?.steps ?? [];
  const teachingOnly = !!sim?.teachingOnly;
  // Auto-detection only: nothing emitted yet = nothing done.
  const effectiveDone = steps.map((_, i) => !!(autoDone && autoDone[i]));
  const allChecked = steps.length > 0 && steps.every((_, i) => !!effectiveDone[i]);
  const detectedCount = steps.filter((_, i) => !!effectiveDone[i]).length;
  const firstOpen = effectiveDone.findIndex(d => !d);
  // Current mission = first not auto-done (last one when all done).
  const autoStep = Math.min(
    Math.max(0, steps.length - 1),
    Math.max(0, firstOpen === -1 ? steps.length - 1 : firstOpen),
  );
  const missions = useMemo(() => (sim ? missionsFor(sim) : []), [sim]);
  const totalXp = missions.reduce((a, m) => a + (m.xp ?? 50), 0);
  const earnedXp = missions.reduce((a, m, i) => a + (effectiveDone[i] ? (m.xp ?? 50) : 0), 0);
  const microDefs = useMemo(
    () => (sim ? microDefsFor(sim, autoStep) : []),
    [sim, autoStep],
  );

  // --- Micro done: tool-emitted > DOM probe > interaction tracker ---
  const toolArr = toolMicroDone?.[autoStep];
  const microDone = microDefs.map((def, i) => {
    if (effectiveDone[autoStep]) return true; // mission done => all micro done
    if (Array.isArray(toolArr) && toolArr.length > 0) return !!toolArr[i];
    if (def.target) {
      if (probe.probeDone[i]) return true;
      const kind = probe.kinds[i];
      // Clicked button/link (or since-unmounted) target counts; a
      // plain container target advances with general interaction.
      if (kind !== 'field' && kind !== 'check' && probe.clicked.includes(def.target)) return true;
      if (kind !== 'container') return false;
    }
    // No target (or container target): interaction tracker, capped at
    // the last micro-step until the mission itself is auto-done.
    return i < probe.interactionCount && i < microDefs.length - 1;
  });
  const firstOpenMicro = microDone.findIndex(d => !d);
  const microIndex = microDefs.length === 0
    ? 0
    : firstOpenMicro === -1 ? microDefs.length - 1 : firstOpenMicro;
  const micro = microDefs[microIndex];
  const microKey = `${attemptId}:${autoStep}:${microIndex}`;

  // Live feedback: tool microFeedback wins; else partial-value fix.
  const partialLen = probe.lens[microIndex];
  const microMin = micro?.minLength || 1;
  // Tool feedback overrides length feedback, but only once the
  // student has started this mission — before that the instruction +
  // example chip are the guidance (no oops line on arrival).
  const hasInteracted = probe.interactionCount > 0
    || probe.clicked.length > 0
    || (partialLen != null && partialLen > 0);
  const feedback = allChecked
    ? undefined
    : (toolMicroFeedback && hasInteracted ? toolMicroFeedback : undefined)
      || (micro && partialLen != null && partialLen > 0 && partialLen < microMin
        ? micro.fix
          || `Needs ${microMin}+ characters — you have ${partialLen}.${micro.example ? ` Try: ${micro.example}` : ''}`
        : undefined);
  const idleHint = idle && !allChecked && micro
    ? micro.example
      ? `Stuck? Try: ${micro.example}`
      : `Stuck? ${micro.fix || micro.say}`
    : undefined;

  // --- Interaction tracker + DOM probe (poll 500ms + tool events) ---
  const baselineFilledRef = useRef<Set<string>>(new Set());
  const clickCountRef = useRef(0);
  const clickedGuidesRef = useRef<Set<string>>(new Set());
  const lastInteractionRef = useRef(Date.now());
  const scrolledMicroRef = useRef('');
  const highlightRef = useRef<string | undefined>(undefined);
  const probeInputRef = useRef({ defs: microDefs, microIndex, allChecked });
  probeInputRef.current = { defs: microDefs, microIndex, allChecked };

  const recomputeProbe = useCallback(() => {
    const tool = document.querySelector('.sf-tool');
    if (!tool) return;
    const { defs, microIndex: cur, allChecked: doneAll } = probeInputRef.current;
    const probed = defs.map(probeMicro);
    const filled = filledFieldKeys(tool);
    let newlyFilled = 0;
    filled.forEach(k => { if (!baselineFilledRef.current.has(k)) newlyFilled += 1; });
    const interactionCount = newlyFilled + clickCountRef.current;

    // Highlight = current micro target; fallback = first visible
    // field/button in the tool when the target is missing/hidden.
    let highlightSelector: string | undefined;
    if (!doneAll) {
      const target = defs[cur]?.target;
      const targetEl = target
        ? document.querySelector<HTMLElement>(guideSelector(target))
        : null;
      if (target && targetEl && isVisibleEl(targetEl)) {
        highlightSelector = guideSelector(target);
      } else {
        const fb = fallbackHighlightEl(tool);
        if (fb) {
          tool.querySelectorAll('[data-sf-guide-fallback]').forEach(el => {
            if (el !== fb) el.removeAttribute('data-sf-guide-fallback');
          });
          fb.setAttribute('data-sf-guide-fallback', '1');
          highlightSelector = '.sf-tool [data-sf-guide-fallback="1"]';
        }
      }
    }
    highlightRef.current = highlightSelector;
    const next: MicroProbe = {
      probeDone: probed.map(p => p.done),
      kinds: probed.map(p => p.kind),
      lens: probed.map(p => p.len),
      interactionCount,
      clicked: Array.from(clickedGuidesRef.current),
      highlightSelector,
    };
    setProbe(prev => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
  }, []);

  // Mission (or attempt) change: reset tracker. Baseline = fields
  // already filled now, so prefilled values don't count as new work
  // (target probing still auto-skips those micro-steps).
  useEffect(() => {
    if (stage !== 'guided') return;
    const tool = document.querySelector('.sf-tool');
    baselineFilledRef.current = tool ? filledFieldKeys(tool) : new Set();
    clickCountRef.current = 0;
    clickedGuidesRef.current = new Set();
    lastInteractionRef.current = Date.now();
    setIdle(false);
    const t = window.setTimeout(recomputeProbe, 60);
    return () => window.clearTimeout(t);
  }, [stage, attemptId, autoStep, recomputeProbe]);

  useEffect(() => {
    if (!sim || stage !== 'guided' || allChecked) return;
    recomputeProbe();
    const poll = window.setInterval(recomputeProbe, 500);
    let pending: number | undefined;
    const schedule = () => {
      if (pending) window.clearTimeout(pending);
      pending = window.setTimeout(recomputeProbe, 60);
    };
    const inTool = (e: Event) =>
      e.target instanceof Element && !!e.target.closest('.sf-tool');
    const onInteract = (e: Event) => {
      if (!inTool(e)) return;
      lastInteractionRef.current = Date.now();
      setIdle(prev => (prev ? false : prev));
      schedule();
    };
    const onClick = (e: Event) => {
      if (!inTool(e) || !(e.target instanceof Element)) return;
      lastInteractionRef.current = Date.now();
      setIdle(prev => (prev ? false : prev));
      const clickable = e.target.closest('button, a[href], [role="button"]');
      if (clickable) {
        clickCountRef.current += 1;
        const guide = clickable.getAttribute('data-guide');
        if (guide) clickedGuidesRef.current.add(guide);
      } else {
        // Exact-target click (e.g. a data-guide card/tab div).
        const guided = e.target.closest('[data-guide]');
        if (guided && guided === e.target) {
          const guide = guided.getAttribute('data-guide');
          if (guide) clickedGuidesRef.current.add(guide);
        }
      }
      schedule();
    };
    document.addEventListener('input', onInteract, true);
    document.addEventListener('change', onInteract, true);
    document.addEventListener('click', onClick, true);
    return () => {
      window.clearInterval(poll);
      if (pending) window.clearTimeout(pending);
      document.removeEventListener('input', onInteract, true);
      document.removeEventListener('change', onInteract, true);
      document.removeEventListener('click', onClick, true);
    };
  }, [sim, stage, allChecked, recomputeProbe]);

  // Idle 25s on the same micro-step -> hint. Any tool interaction
  // resets the clock (checked again when the timer fires).
  useEffect(() => {
    if (stage !== 'guided' || allChecked) return;
    lastInteractionRef.current = Date.now();
    setIdle(false);
    let timer: number | undefined;
    const arm = () => {
      const wait = Math.max(250, 25000 - (Date.now() - lastInteractionRef.current));
      timer = window.setTimeout(() => {
        if (Date.now() - lastInteractionRef.current >= 25000) setIdle(true);
        else arm();
      }, wait);
    };
    arm();
    return () => { if (timer) window.clearTimeout(timer); };
  }, [stage, allChecked, microKey]);

  // Scroll the current micro target into view ONCE per micro change
  // (retries only while the target has not rendered yet).
  useEffect(() => {
    if (stage !== 'guided' || allChecked || !probe.highlightSelector) return;
    if (scrolledMicroRef.current === microKey) return;
    const el = document.querySelector<HTMLElement>(probe.highlightSelector);
    if (!el) return;
    scrolledMicroRef.current = microKey;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [stage, allChecked, microKey, probe.highlightSelector]);

  const replayMicro = useCallback(() => {
    recomputeProbe();
    const sel = highlightRef.current;
    const el = sel ? document.querySelector<HTMLElement>(sel) : null;
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [recomputeProbe]);

  if (!sim) return <>{children}</>;

  function resetReport() {
    latestReportRef.current = null;
    setLatestReport(null);
  }

  function enterGuided() {
    resetReport();
    setResult(null); setFailVisible(false); setSubmitError('');
    setAutoDone(null); setToolMicroDone(null); setToolMicroFeedback(''); setProbe(EMPTY_PROBE); setIdle(false);
    setAttemptId(newAttemptId());
    setStage('guided');
  }

  function enterActual() {
    resetReport();
    setResult(null); setFailVisible(false); setSubmitError('');
    setAttemptId(newAttemptId());
    setStage('actual');
  }

  function restart() {
    resetReport();
    setResult(null); setFailVisible(false); setSubmitError('');
    setAutoDone(null); setToolMicroDone(null); setToolMicroFeedback(''); setProbe(EMPTY_PROBE); setIdle(false);
    setStage('practice-brief');
  }

  async function submitActual() {
    if (submitting) return;
    setSubmitting(true);
    setSubmitError('');
    const latest = latestReportRef.current;
    try {
      const res = await post<AttemptResult>('/simulators/scenario-attempts/', {
        tool_id: sim!.id,
        attempt_id: attemptId,
        mode: 'actual',
        brief: sim!.actual,
        workspace: latest?.workspace ?? null,
        client_score: latest?.score ?? null,
      });
      setResult(res);
      if (res && res.passed) {
        setFailVisible(false);
        setStage('done');
      } else {
        // Failed: stay in the actual tool, show feedback, allow resubmit.
        setFailVisible(true);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Network error';
      setSubmitError(`Submission not saved — ${msg} Please check your connection and retry.`);
    } finally {
      setSubmitting(false);
    }
  }

  if (stage === 'practice-brief' || stage === 'actual-brief') {
    const practice = stage === 'practice-brief';
    const business = practice ? sim.practiceBusiness : sim.actualBusiness;
    return (
      <div className={`sf-wrap ${practice ? 'sf-wrap-welcome' : ''}`}>
        <div className="sf-card">
          <div className="sf-mission-head"><span className="sf-logo-tile">L</span><div className="sf-kicker">{sim.module} · {sim.label} · SIMULATED</div>{!teachingOnly && <span className="sf-xp-pill">⭐ {totalXp} XP</span>}</div>
          <h2>{teachingOnly ? '📘 Teaching Scenario' : practice ? '📘 Practice Scenario' : '🎯 Actual Scenario'}</h2>
          <p className="sf-brief">{practice ? sim.practice : sim.actual}</p>
          <p className="sf-business"><strong>{business.name}</strong> · {business.city} · {business.category}</p>
          <h3>{practice ? 'You will be guided step by step' : 'No guide this time — perform it yourself'}</h3>
          <ol className="sf-check">
            {(practice ? steps : ['Read the brief carefully', 'Use the tool like the real application', 'Complete the task and submit for grading']).map((s, i) => <li key={i}>{s}</li>)}
          </ol>
          <div className="sf-flowline">{teachingOnly
            ? 'Teaching Scenario → Guided Tool → Finish Teaching'
            : 'Practice Scenario → Guided Tool → Actual Scenario → Tool (no guide) → Submit'}</div>
          <div className="sf-actions">
            <button onClick={onHome}>← Home</button>
            <button className="sf-primary" onClick={() => (practice ? enterGuided() : enterActual())}>
              {practice ? 'Next: Open Guided Tool →' : 'Next: Open Tool — No Guide →'}
            </button>
          </div>
        </div>
        {practice && (
          /* Milo welcome lives in its own reserved block BELOW the brief
             card — it never overlays the brief or the Next button. */
          <div className="sf-brief-guide">
            <GameGuide
              variant="brief"
              moduleLabel={`${sim.module} · ${sim.label}`}
              missions={missions}
              stepsDone={steps.map(() => false)}
            />
          </div>
        )}
      </div>
    );
  }

  if (stage === 'done') {
    if (teachingOnly) return (
      <div className="sf-wrap"><div className="sf-card">
        <div className="sf-kicker">{sim.module} · {sim.label}</div>
        <h2>✅ Teaching completed — visual teaching only, no grading, no XP</h2>
        <p className="sf-brief">You worked through the guided poster-design teaching for {sim.label}. This was visual teaching only — there is no actual scenario, no grading and no XP for this module.</p>
        <div className="sf-actions"><button onClick={onHome}>← Home</button>
        <button className="sf-primary" onClick={restart}>↻ Practice Again</button></div>
      </div></div>
    );
    const savedAttemptId = result?.attempt_id ?? result?.id ?? attemptId;
    return (
      <div className="sf-wrap"><div className="sf-card sf-pass">
        <div className="sf-kicker">{sim.module} · {sim.label}</div>
        <h2>✅ Scenario Passed</h2>
        <p className="sf-brief">Score: <strong>{result?.score ?? '—'}</strong>
          {result?.pass_score != null ? <> · Pass score: <strong>{result.pass_score}</strong></> : null}
          {' '}· Passed: <strong>Yes</strong></p>
        {!!result?.feedback?.length && (
          <><h3>Feedback</h3><ul className="sf-feedback">
            {result.feedback.map((f, i) => <li key={i}>{String(f)}</li>)}
          </ul></>
        )}
        {!!result?.critical_failures?.length && (
          <><h3>Critical failures</h3><ul className="sf-critical">
            {result.critical_failures.map((f, i) => <li key={i}>{String(f)}</li>)}
          </ul></>
        )}
        <p className="sf-saved">{result?.saved
          ? <>Saved ✓ · Attempt ID: <code>{String(savedAttemptId)}</code></>
          : <>Not saved on the server · Attempt ID: <code>{String(savedAttemptId)}</code></>}
          {result?.graded_by ? <> · Graded by: {result.graded_by}</> : null}</p>
        <div className="sf-actions"><button onClick={onHome}>← Home</button>
        <button className="sf-primary" onClick={restart}>↻ Practice Again</button></div>
      </div></div>
    );
  }

  const guided = stage === 'guided';
  const toolChild = isValidElement(children) && scenario
    ? cloneElement(children as ReactElement<{ scenario?: ScenarioContext }>, { scenario, key: `${stage}:${attemptId}` })
    : children;

  return (
    <div className="sf-toolwrap">
      <div className="sf-topbar">
        {/* Exit/Home stays available in guided + actual (the left nav
            is hidden during guided focus). */}
        <button className="sf-home-btn" onClick={onHome} aria-label="Exit to home">← Home</button>
        <strong>{guided ? (teachingOnly ? '📘 Teaching (Guided)' : '📘 Practice (Guided)') : '🎯 Actual Scenario (No Guide)'} · {sim.label} · SIMULATED</strong>
        {!teachingOnly && <span className="sf-xp-pill">{guided ? `${earnedXp}/${totalXp} XP` : `${totalXp} XP`}</span>}
        <span>{guided ? sim.practice : sim.actual}
          {guided ? <> · <strong>{detectedCount}/{steps.length} missions auto-detected</strong></> : null}
          {guided && latestReport?.score != null ? <> · Practice score: <strong>{latestReport.score}</strong></> : null}
        </span>
        {guided && (allChecked
          ? <span className="sf-unlock-reason sf-unlock-ready">✓ All missions done — unlocked!</span>
          : <span className="sf-unlock-reason">🔒 Finish missions {detectedCount}/{steps.length} to unlock</span>)}
        {guided
          ? (teachingOnly
            ? <button className={`sf-primary sf-complete ${allChecked ? 'sf-complete-ready' : 'sf-complete-locked'}`} disabled={!allChecked} title={allChecked ? '' : `Locked — finish missions ${detectedCount}/${steps.length} in the tool; Milo auto-detects your work`} onClick={() => setStage('done')}>{allChecked ? '✓ Finish teaching' : '🔒 Finish teaching'}</button>
            : <button className={`sf-primary sf-complete ${allChecked ? 'sf-complete-ready' : 'sf-complete-locked'}`} disabled={!allChecked} title={allChecked ? '' : `Locked — finish missions ${detectedCount}/${steps.length} in the tool; Milo auto-detects your work`} onClick={() => setStage('actual-brief')}>{allChecked ? '✓ Complete Practice → Actual Scenario' : '🔒 Complete Practice → Actual Scenario'}</button>)
          : <button className="sf-primary" disabled={submitting} onClick={submitActual}>{submitting ? 'Submitting…' : 'Submit Actual Scenario ✓'}</button>}
      </div>

      {!guided && submitError && (
        <div className="sf-panel sf-panel-error" role="alert">
          <strong>Not saved.</strong> {submitError}
          <div className="sf-actions">
            <button onClick={() => setSubmitError('')}>Keep working</button>
            <button className="sf-primary" disabled={submitting} onClick={submitActual}>{submitting ? 'Submitting…' : 'Retry submit'}</button>
          </div>
        </div>
      )}

      {!guided && failVisible && result && !result.passed && (
        <div className="sf-panel sf-panel-fail" role="alert">
          <h3>Not passed yet — keep working and resubmit</h3>
          <p>Score: <strong>{result.score ?? '—'}</strong>
            {result.pass_score != null ? <> · Pass score: <strong>{result.pass_score}</strong></> : null}
            {result.saved ? <> · Attempt saved</> : <> · Attempt not saved</>}
            {result.graded_by ? <> · Graded by: {result.graded_by}</> : null}</p>
          {!!result.feedback?.length && (
            <><h4>Feedback</h4><ul className="sf-feedback">
              {result.feedback.map((f, i) => <li key={i}>{String(f)}</li>)}
            </ul></>
          )}
          {!!result.critical_failures?.length && (
            <><h4>Critical failures</h4><ul className="sf-critical">
              {result.critical_failures.map((f, i) => <li key={i}>{String(f)}</li>)}
            </ul></>
          )}
          <div className="sf-actions">
            <button onClick={() => setFailVisible(false)}>Keep working</button>
            <button className="sf-primary" disabled={submitting} onClick={submitActual}>{submitting ? 'Submitting…' : 'Resubmit'}</button>
          </div>
        </div>
      )}

      {guided ? (
        /* Reserved-space dock: workspace + Milo side by side on desktop
           (workspace/right menu shrink, never covered); workspace over a
           compact expandable Milo strip on mobile. No manual completion
           button exists — progress is auto-detection only. */
        <div className="sf-guided-body">
          <div className="sf-tool" key={`${stage}:${attemptId}`}>{toolChild}</div>
          <aside className="sf-milo-dock" aria-label="Milo guide panel">
            <GameGuide
              variant="dock"
              moduleLabel={`${sim.module} · ${sim.label}`}
              missions={missions}
              stepsDone={effectiveDone}
              currentMissionIndex={autoStep}
              microSay={allChecked ? undefined : micro?.say}
              microExample={allChecked ? undefined : micro?.example}
              microStepIndex={microIndex}
              microStepTotal={microDefs.length}
              microDone={microDone}
              feedback={feedback}
              idleHint={idleHint}
              highlightSelector={allChecked ? undefined : probe.highlightSelector}
              onReplay={replayMicro}
            />
          </aside>
        </div>
      ) : (
        /* Actual scenario: unguided — no Milo, full-width workspace. */
        <div className="sf-tool" key={`${stage}:${attemptId}`}>{toolChild}</div>
      )}
    </div>
  );
}
