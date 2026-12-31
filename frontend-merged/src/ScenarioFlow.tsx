import { cloneElement, isValidElement, useCallback, useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import './scenarioflow.css';
import GameGuide, { type GameMission } from './GameGuide';
import { post } from './api';
import { SCENARIO_PROGRESS_EVENT, type ScenarioBusiness, type ScenarioContext, type ScenarioMode, type ScenarioProgress, type ScenarioReport } from './scenario-contract';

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
    "practice": "Register Kavya Clothing, research 3 competitors, survey customers, generate a buyer persona and set KPI objectives.",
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
    "practice": "Build Kavya Clothing website: landing page, one CTA, lead form with consent, publish.",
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
    "practice": "Rank Kavya Clothing for cotton saree keywords: research, fix on-page, technical audit, publish.",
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
    "id": "simulator",
    "label": "AdLab · Google Ads",
    "module": "M06",
    "practice": "Launch first Search campaign for Kavya Clothing within ₹20,000/30 days, get purchases.",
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
    "module": "M06/M09",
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
    "practice": "Analyse Kavya store GA4: find top source, funnel drop and mobile problem.",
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
    "practice": "Build welcome email flow for Kavya Clothing with segment, A/B subject and deliverability checks.",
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
    "module": "M04/M05",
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
    "practice": "Set up WhatsApp marketing for Kavya: opt-in list, template, first broadcast within quality limits.",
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
    "module": "M08/M14B",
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
    "practice": "Plan 7-day social calendar for Kavya with pillars, reel hook and best time.",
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
    "practice": "Create Meta Sales campaign for Kavya: interest audience, creative, publish and read ROAS.",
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
    "practice": "Use AI chat to write product descriptions and captions, fact-check output.",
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
    "practice": "Create poster image for Kavya sale: prompt with style, lighting, headline space.",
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
    "practice": "Compare AI tools for content, image and automation; recommend stack for Kavya.",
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
    "practice": "Build reusable SEO prompt with role, context, format and few-shot example.",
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
    "practice": "Test two prompt variants on 8 cases, find hallucinations, ship the better one.",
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
    "practice": "Find WhatsApp and Google Ads prompts from catalogue, fill variables and use.",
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
    "practice": "Organise your prompts in folders with tags, versions and export portfolio.",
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
    "practice": "Build lead-qualification agent: trigger, LLM, tools, memory, human approval.",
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
    "practice": "Configure model for marketing agent: temperature, routing, fallback and budget.",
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
    "module": "M13",
    "practice": "Build lead workflow: form → sheet → AI classify → personalised email → notify.",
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
    "module": "M13",
    "practice": "Send lead API request, handle 401/422 errors, set webhook with HMAC.",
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
    "module": "M14A",
    "practice": "Find Meta CPA spike in 12-week data, forecast and build client report.",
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
    "module": "M14B",
    "practice": "Qualify 10 leads with AI score, draft replies, approve before sending.",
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
    "module": "M14C",
    "practice": "Investigate failed agent runs from traces, set alert thresholds.",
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
    "module": "M14C",
    "practice": "Set agent permissions, approval policy, PII rules and kill switch test.",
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
    "module": "M15",
    "practice": "Complete Kavya project: website, SEO, social, Google+Meta ads, email/WhatsApp, analytics, agent, report.",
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
const BRANDLAB_HIGHLIGHTS: string[][] = [
  ['[data-guide="business-name"]', '[data-guide="brandlab-business-form"]', '[data-guide="brandlab-stage-1"]', '[data-guide="brandlab-start"]'],
  ['[data-guide="competitor-search-box"]', '[data-guide="brandlab-competitor-search"]', '[data-guide="brandlab-stage-2"]'],
  ['[data-guide="survey-add-multiple"]', '[data-guide="brandlab-survey"]', '[data-guide="brandlab-stage-3"]'],
  ['[data-guide="persona-generate"]', '[data-guide="brandlab-persona"]', '[data-guide="brandlab-stage-4"]'],
  ['[data-guide="objective-text"]', '[data-guide="brandlab-objectives"]', '[data-guide="brandlab-stage-5"]'],
];
const GENERIC_HIGHLIGHTS = ['.sf-tool [data-guide]', '.sf-tool input:not([type="hidden"])', '.sf-tool select', '.sf-tool textarea', '.sf-tool button', '.sf-tool'];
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

/** Pick the first highlight candidate that exists in the workspace right now. */
function useHighlightSelector(candidates: string[], active: boolean): string | undefined {
  const [selector, setSelector] = useState<string | undefined>(undefined);
  const key = candidates.join('|');
  useEffect(() => {
    if (!active) { setSelector(undefined); return; }
    const pick = () => {
      const found = candidates.find(c => document.querySelector(c));
      setSelector(prev => (prev === found ? prev : found));
    };
    pick();
    const t = window.setInterval(pick, 700);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, active]);
  return selector;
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
  // auto-detection. There is no manual/checkbox fallback: if a tool
  // emits nothing, the student cannot complete practice (detection is
  // fixed in the tool, never bypassed here).
  const [autoDone, setAutoDone] = useState<boolean[] | null>(null);
  const [autoDetail, setAutoDetail] = useState('');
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
      setAutoDetail(d.detail || '');
    };
    window.addEventListener(SCENARIO_PROGRESS_EVENT, onProgress);
    return () => window.removeEventListener(SCENARIO_PROGRESS_EVENT, onProgress);
  }, [sim, stage]);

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
  const autoGuide = autoDone !== null;
  // Auto-detection only: nothing emitted yet = nothing done.
  const effectiveDone = steps.map((_, i) => !!(autoDone && autoDone[i]));
  const allChecked = steps.length > 0 && steps.every((_, i) => !!effectiveDone[i]);
  const detectedCount = steps.filter((_, i) => !!effectiveDone[i]).length;
  const firstOpen = effectiveDone.findIndex(d => !d);
  const autoStep = Math.min(
    Math.max(0, steps.length - 1),
    Math.max(0, firstOpen === -1 ? steps.length - 1 : firstOpen),
  );

  const missions = useMemo(() => (sim ? missionsFor(sim) : []), [sim]);
  const highlightCandidates = sim?.id === 'brandlab'
    ? (BRANDLAB_HIGHLIGHTS[autoStep] ?? GENERIC_HIGHLIGHTS)
    : GENERIC_HIGHLIGHTS;
  const highlightSelector = useHighlightSelector(highlightCandidates, !!sim && stage === 'guided' && !allChecked);

  if (!sim) return <>{children}</>;

  function resetReport() {
    latestReportRef.current = null;
    setLatestReport(null);
  }

  function enterGuided() {
    resetReport();
    setResult(null); setFailVisible(false); setSubmitError('');
    setAutoDone(null); setAutoDetail('');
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
    setAutoDone(null); setAutoDetail('');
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
          <div className="sf-kicker">{sim.module} · {sim.label} · SIMULATED</div>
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
              detail="Tap Next and Milo will guide you mission by mission."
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
        <strong>{guided ? (teachingOnly ? '📘 Teaching (Guided)' : '📘 Practice (Guided)') : '🎯 Actual Scenario (No Guide)'} · {sim.label}</strong>
        <span>{guided ? sim.practice : sim.actual}
          {guided ? <> · <strong>{detectedCount}/{steps.length} missions auto-detected</strong></> : null}
          {guided && latestReport?.score != null ? <> · Practice score: <strong>{latestReport.score}</strong></> : null}
        </span>
        {guided
          ? (teachingOnly
            ? <button className="sf-primary" disabled={!allChecked} title={allChecked ? '' : 'Finish every mission in the tool — Milo auto-detects your work'} onClick={() => setStage('done')}>Finish teaching</button>
            : <button className="sf-primary" disabled={!allChecked} title={allChecked ? '' : 'Finish every mission in the tool — Milo auto-detects your work'} onClick={() => setStage('actual-brief')}>Complete Practice → Actual Scenario</button>)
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
              detail={autoGuide
                ? (autoDetail || `${detectedCount}/${steps.length} missions auto-detected`)
                : 'Milo is watching the tool and will auto-detect each mission as you do it.'}
              highlightSelector={highlightSelector}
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
