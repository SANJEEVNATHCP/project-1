import { useEffect, useMemo, useRef, useState } from 'react';
import { emitScenarioProgress, type ScenarioContext } from '../scenario-contract';
import { api, post } from '../api';
import './promptcatalogue.css';

/* Prompt Template Catalogue — Module 11 standalone tool (process 6/7).
   Search/filter marketing prompt templates by module, preview, fill
   variables and use, star ratings with notes, favourites, collections,
   5 mini tasks graded by backend (local mirror fallback unwired). */

type Template = { id: string; title: string; module: number; category: string;
  difficulty: string; rating: number; uses: number; minutes: number;
  variables: string[]; prompt: string; best_for: string; caution: string;
  tags: string[]; example_output: string };
type Used = { template_id: string; values: Record<string, string> };
type Ws = { search: { query: string; module: string; category: string };
  opened: string[]; favorites: string[]; collection: string[];
  ratings: Record<string, number>; rating_notes: Record<string, string>;
  used: Used[] };
type Task = { id: number; title: string; xp: number; brief: string;
  status: string; best_score?: number };
type Grade = { score: number; passed: boolean; xp: number;
  criteria: { label: string; target: string; achieved: string; met: boolean; fix: string }[] };

const FALLBACK: Template[] = [{"id": "buyer-persona", "title": "Buyer Persona Builder", "module": 1, "category": "Strategy", "difficulty": "Beginner", "rating": 4.8, "uses": 1240, "minutes": 5, "variables": ["brand", "product", "city", "price_range"], "prompt": "Act as a marketing strategist. For {{brand}} selling {{product}} in {{city}} at {{price_range}}, create one buyer persona: name, age, job, goals, problems, favourite apps, buying trigger. End with 3 messages that would attract her.", "best_for": "Module 01 strategy task", "caution": "Persona is a hypothesis \u2014 validate with real customers.", "tags": ["strategy", "module-01", "beginner"], "example_output": "Simulated example for Buyer Persona Builder: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "competitor-gap", "title": "Competitor Gap Finder", "module": 1, "category": "Strategy", "difficulty": "Beginner", "rating": 4.6, "uses": 980, "minutes": 6, "variables": ["brand", "competitor_1", "competitor_2", "city"], "prompt": "Compare {{brand}} with {{competitor_1}} and {{competitor_2}} in {{city}} on price, social presence, reviews and offers. List 3 competitor weaknesses we can turn into our selling points, with evidence to check.", "best_for": "Positioning", "caution": "Verify competitor facts yourself; AI can invent details.", "tags": ["strategy", "module-01", "beginner"], "example_output": "Simulated example for Competitor Gap Finder: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "landing-headline", "title": "Landing Page Headline Set", "module": 2, "category": "Website", "difficulty": "Beginner", "rating": 4.7, "uses": 1510, "minutes": 4, "variables": ["offer", "audience", "benefit", "proof"], "prompt": "Write 10 landing page headlines for {{offer}} aimed at {{audience}}. Main benefit: {{benefit}}. Proof available: {{proof}}. Each under 10 words, specific, no fake claims. Mark the strongest 3 and say why.", "best_for": "Module 02 landing page", "caution": "Never invent proof, numbers or guarantees.", "tags": ["website", "module-02", "beginner"], "example_output": "Simulated example for Landing Page Headline Set: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "cta-audit", "title": "CTA & Form Audit", "module": 2, "category": "Website", "difficulty": "Intermediate", "rating": 4.5, "uses": 760, "minutes": 7, "variables": ["page_goal", "current_cta", "form_fields", "audience"], "prompt": "Audit this landing page goal: {{page_goal}}. Current CTA: {{current_cta}}. Form fields: {{form_fields}}. Audience: {{audience}}. Score headline, CTA, form length, trust, mobile. Give exact replacement CTA text and fields to remove.", "best_for": "CRO practice", "caution": "Test changes; do not assume a rewrite always wins.", "tags": ["website", "module-02", "intermediate"], "example_output": "Simulated example for CTA & Form Audit: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "keyword-clusters", "title": "SEO Keyword Clusters", "module": 3, "category": "SEO", "difficulty": "Intermediate", "rating": 4.8, "uses": 1730, "minutes": 8, "variables": ["product", "city", "audience", "intent"], "prompt": "For {{product}} in {{city}} for {{audience}}, build keyword clusters by search intent ({{intent}} focus): informational, commercial, transactional. 8 keywords each, mark long-tail, suggest one page per cluster.", "best_for": "Module 03 SEO task", "caution": "Check volume/difficulty in a real keyword tool.", "tags": ["seo", "module-03", "intermediate"], "example_output": "Simulated example for SEO Keyword Clusters: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "meta-tags", "title": "Title & Meta Description Writer", "module": 3, "category": "SEO", "difficulty": "Beginner", "rating": 4.6, "uses": 1890, "minutes": 3, "variables": ["page_topic", "keyword", "brand", "city"], "prompt": "Write 5 title tags (max 60 chars) and meta descriptions (max 155 chars) for {{page_topic}}, keyword {{keyword}}, brand {{brand}}, city {{city}}. Include a clear benefit and call to action. Count characters.", "best_for": "On-page SEO", "caution": "Avoid keyword stuffing and duplicate titles.", "tags": ["seo", "module-03", "beginner"], "example_output": "Simulated example for Title & Meta Description Writer: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "content-calendar", "title": "30-Day Content Calendar", "module": 4, "category": "Content", "difficulty": "Intermediate", "rating": 4.7, "uses": 1620, "minutes": 10, "variables": ["brand", "pillars", "audience", "platforms"], "prompt": "Create a 30-day content calendar for {{brand}}. Pillars: {{pillars}}. Audience: {{audience}}. Platforms: {{platforms}}. Table: day, pillar, hook, format, CTA. Max 20% offers.", "best_for": "Module 04 content plan", "caution": "Adapt to real festivals and stock availability.", "tags": ["content", "module-04", "intermediate"], "example_output": "Simulated example for 30-Day Content Calendar: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "blog-brief", "title": "Blog Post Brief", "module": 4, "category": "Content", "difficulty": "Beginner", "rating": 4.5, "uses": 890, "minutes": 6, "variables": ["topic", "keyword", "audience", "goal"], "prompt": "Write a blog brief on {{topic}} targeting {{keyword}} for {{audience}}. Goal: {{goal}}. Include search intent, H2 outline, questions to answer, internal links, CTA and word count.", "best_for": "SEO content", "caution": "Add original experience; do not publish raw AI text.", "tags": ["content", "module-04", "beginner"], "example_output": "Simulated example for Blog Post Brief: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "reel-hooks", "title": "Reel Hook Generator", "module": 5, "category": "Social", "difficulty": "Beginner", "rating": 4.9, "uses": 2210, "minutes": 4, "variables": ["product", "audience", "pain_point", "offer"], "prompt": "Write 15 reel hooks (first 3 seconds) for {{product}} for {{audience}} with pain point {{pain_point}}. Offer: {{offer}}. Mix question, mistake, number and before-after hooks. Each under 8 words.", "best_for": "Module 05 social", "caution": "Hook must match the actual video content.", "tags": ["social", "module-05", "beginner"], "example_output": "Simulated example for Reel Hook Generator: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "caption-hashtags", "title": "Caption + Hashtag Writer", "module": 5, "category": "Social", "difficulty": "Beginner", "rating": 4.6, "uses": 1980, "minutes": 4, "variables": ["post_topic", "brand", "audience", "cta"], "prompt": "Write 3 Instagram captions for {{post_topic}} by {{brand}} for {{audience}}, ending with CTA {{cta}}. Add 8 relevant hashtags and alt text. Keep tone friendly, no hashtag spam.", "best_for": "Social posts", "caution": "Check hashtags are relevant, not banned/spammy.", "tags": ["social", "module-05", "beginner"], "example_output": "Simulated example for Caption + Hashtag Writer: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "rsa-builder", "title": "Google Ads RSA Builder", "module": 6, "category": "Google Ads", "difficulty": "Intermediate", "rating": 4.9, "uses": 2140, "minutes": 7, "variables": ["product", "keyword", "offer", "city"], "prompt": "Create a Responsive Search Ad for {{product}}, keyword {{keyword}}, offer {{offer}}, city {{city}}: 15 headlines max 30 chars, 4 descriptions max 90 chars, include keyword, benefit, proof placeholder and CTA. Show character counts.", "best_for": "Module 06 AdLab", "caution": "Ad claims must be true and policy-safe.", "tags": ["google ads", "module-06", "intermediate"], "example_output": "Simulated example for Google Ads RSA Builder: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "negative-keywords", "title": "Negative Keyword Miner", "module": 6, "category": "Google Ads", "difficulty": "Intermediate", "rating": 4.7, "uses": 1310, "minutes": 5, "variables": ["product", "audience", "search_terms", "budget"], "prompt": "For {{product}} sold to {{audience}} with budget {{budget}}, review these search terms: {{search_terms}}. Mark keep vs negative, group negatives by theme (free, jobs, DIY, wholesale) and explain waste saved.", "best_for": "Search terms cleanup", "caution": "Do not block terms that actually convert.", "tags": ["google ads", "module-06", "intermediate"], "example_output": "Simulated example for Negative Keyword Miner: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "meta-ad-copy", "title": "Meta Ad Copy Angles", "module": 7, "category": "Meta Ads", "difficulty": "Intermediate", "rating": 4.7, "uses": 1760, "minutes": 6, "variables": ["product", "audience", "offer", "pain_point"], "prompt": "Write 5 Meta ad angles for {{product}} for {{audience}}: pain point {{pain_point}}, offer {{offer}}. Each: primary text, headline, CTA button, creative idea. No before-after body claims.", "best_for": "Module 07 Meta Ads", "caution": "Follow ad policy; avoid personal-attribute wording.", "tags": ["meta ads", "module-07", "intermediate"], "example_output": "Simulated example for Meta Ad Copy Angles: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "audience-builder", "title": "Meta Audience Builder", "module": 7, "category": "Meta Ads", "difficulty": "Intermediate", "rating": 4.5, "uses": 1040, "minutes": 6, "variables": ["product", "city", "age_range", "interests"], "prompt": "Build 4 Meta ad audiences for {{product}} in {{city}}, age {{age_range}}, interests {{interests}}: broad, interest stack, lookalike seed idea, retargeting. Note size risk and test order.", "best_for": "Targeting practice", "caution": "Small audiences can raise costs; test broad too.", "tags": ["meta ads", "module-07", "intermediate"], "example_output": "Simulated example for Meta Audience Builder: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "email-subjects", "title": "Email Subject Line Lab", "module": 8, "category": "Email", "difficulty": "Beginner", "rating": 4.8, "uses": 2050, "minutes": 3, "variables": ["campaign", "audience", "offer", "brand"], "prompt": "Write 12 email subject lines + preheaders for {{campaign}} from {{brand}} to {{audience}}, offer {{offer}}. Mix curiosity, benefit, number, deadline. No spam words, no fake Re:/Fwd:.", "best_for": "Module 08 MailLab", "caution": "Subject must match email content.", "tags": ["email", "module-08", "beginner"], "example_output": "Simulated example for Email Subject Line Lab: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "welcome-email", "title": "Welcome Email Sequence", "module": 8, "category": "Email", "difficulty": "Intermediate", "rating": 4.7, "uses": 1420, "minutes": 8, "variables": ["brand", "lead_magnet", "product", "tone"], "prompt": "Write a 3-email welcome sequence for {{brand}} after signup for {{lead_magnet}}, introducing {{product}}, tone {{tone}}. Each: subject, body outline, one CTA, send delay. Include unsubscribe reminder.", "best_for": "Automation flows", "caution": "Only email people who opted in.", "tags": ["email", "module-08", "intermediate"], "example_output": "Simulated example for Welcome Email Sequence: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "whatsapp-broadcast", "title": "WhatsApp Broadcast Template", "module": 8, "category": "WhatsApp", "difficulty": "Intermediate", "rating": 4.6, "uses": 1180, "minutes": 5, "variables": ["brand", "offer", "audience", "cta"], "prompt": "Draft a WhatsApp marketing template for {{brand}}: offer {{offer}}, audience {{audience}}, CTA {{cta}}. Header, body with {{1}} name variable, buttons, opt-out line. Keep under 1024 chars, no spammy caps.", "best_for": "Module 08 WhatsLab", "caution": "Needs opt-in and template approval in real life.", "tags": ["whatsapp", "module-08", "intermediate"], "example_output": "Simulated example for WhatsApp Broadcast Template: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "analytics-insight", "title": "GA4 Insight Explainer", "module": 9, "category": "Analytics", "difficulty": "Intermediate", "rating": 4.8, "uses": 1360, "minutes": 6, "variables": ["metric_change", "channel", "period", "business"], "prompt": "Explain this analytics change for {{business}}: {{metric_change}} on {{channel}} over {{period}}. Give 4 possible causes, checks to run in GA4, and next action for each. Separate fact from guess.", "best_for": "Module 09 GA4 Lab", "caution": "Verify in data; correlation is not causation.", "tags": ["analytics", "module-09", "intermediate"], "example_output": "Simulated example for GA4 Insight Explainer: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "monthly-report", "title": "Client Monthly Report Summary", "module": 9, "category": "Analytics", "difficulty": "Beginner", "rating": 4.6, "uses": 990, "minutes": 7, "variables": ["brand", "top_channel", "revenue", "next_goal"], "prompt": "Write a client-friendly monthly summary for {{brand}}: top channel {{top_channel}}, revenue {{revenue}}, next goal {{next_goal}}. Wins, problems, what we changed, next month plan. Plain English, no jargon.", "best_for": "Reporting", "caution": "Use only numbers from the real report.", "tags": ["analytics", "module-09", "beginner"], "example_output": "Simulated example for Client Monthly Report Summary: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "image-prompt", "title": "AI Image Prompt Builder", "module": 10, "category": "AI Tools", "difficulty": "Beginner", "rating": 4.7, "uses": 1840, "minutes": 4, "variables": ["subject", "style", "lighting", "aspect_ratio"], "prompt": "Write an image generation prompt: subject {{subject}}, style {{style}}, lighting {{lighting}}, aspect ratio {{aspect_ratio}}. Add composition, colours, negative prompt (no text, no watermark, no distorted hands).", "best_for": "Module 10 image workspace", "caution": "Label AI images; avoid real people's likeness.", "tags": ["ai tools", "module-10", "beginner"], "example_output": "Simulated example for AI Image Prompt Builder: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "tool-chooser", "title": "AI Tool Chooser", "module": 10, "category": "AI Tools", "difficulty": "Beginner", "rating": 4.5, "uses": 870, "minutes": 5, "variables": ["task", "budget", "skill_level", "output"], "prompt": "Recommend AI tools for {{task}} with budget {{budget}}, skill {{skill_level}}, output needed {{output}}. Compare 4 options: free tier, strength, weakness, best use. Give a final pick and why.", "best_for": "Module 10 comparison", "caution": "Prices/features change \u2014 recheck before buying.", "tags": ["ai tools", "module-10", "beginner"], "example_output": "Simulated example for AI Tool Chooser: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "prompt-improver", "title": "Prompt Improver (Role-Context-Format)", "module": 11, "category": "Prompting", "difficulty": "Beginner", "rating": 4.9, "uses": 2360, "minutes": 5, "variables": ["weak_prompt", "audience", "format", "tone"], "prompt": "Improve this weak prompt: {{weak_prompt}}. Rewrite with role, context, task, audience {{audience}}, format {{format}}, constraints and tone {{tone}}. Show before/after and explain each change.", "best_for": "Module 11 studio", "caution": "Keep the original goal; do not add fake facts.", "tags": ["prompting", "module-11", "beginner"], "example_output": "Simulated example for Prompt Improver (Role-Context-Format): structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "few-shot", "title": "Few-Shot Example Builder", "module": 11, "category": "Prompting", "difficulty": "Intermediate", "rating": 4.6, "uses": 920, "minutes": 7, "variables": ["task", "input_example", "output_example", "brand"], "prompt": "Build a few-shot prompt for {{task}} for {{brand}}. Use input example {{input_example}} and output example {{output_example}}, add 2 more example pairs in same style, then a blank input slot.", "best_for": "Prompt testing", "caution": "Examples must be correct and consistent.", "tags": ["prompting", "module-11", "intermediate"], "example_output": "Simulated example for Few-Shot Example Builder: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "agent-design", "title": "Marketing Agent Designer", "module": 12, "category": "AI Agents", "difficulty": "Advanced", "rating": 4.7, "uses": 810, "minutes": 10, "variables": ["agent_job", "inputs", "tools", "approval"], "prompt": "Design an AI agent for {{agent_job}}. Inputs: {{inputs}}. Tools: {{tools}}. Human approval point: {{approval}}. Define trigger, steps, output, failure handling and what it must never do alone.", "best_for": "Module 12 agents", "caution": "Keep human approval for spending/publishing.", "tags": ["ai agents", "module-12", "advanced"], "example_output": "Simulated example for Marketing Agent Designer: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "agent-brief", "title": "Campaign Agent Brief", "module": 13, "category": "AI Agents", "difficulty": "Intermediate", "rating": 4.6, "uses": 740, "minutes": 8, "variables": ["campaign_goal", "brand", "budget", "channels"], "prompt": "Write a brief for a marketing agent: goal {{campaign_goal}}, brand {{brand}}, budget {{budget}}, channels {{channels}}. Tasks, data it can use, deliverables, review checklist, stop conditions.", "best_for": "Module 13", "caution": "Agent output still needs human review.", "tags": ["ai agents", "module-13", "intermediate"], "example_output": "Simulated example for Campaign Agent Brief: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "workflow-spec", "title": "Automation Workflow Spec", "module": 14, "category": "Automation", "difficulty": "Intermediate", "rating": 4.7, "uses": 860, "minutes": 8, "variables": ["trigger", "steps", "apps", "owner"], "prompt": "Specify an automation: trigger {{trigger}}, steps {{steps}}, apps {{apps}}, owner {{owner}}. Map nodes, conditions, error path, test cases and rollback plan.", "best_for": "Module 14 n8n-style", "caution": "Test with dummy data before live leads.", "tags": ["automation", "module-14", "intermediate"], "example_output": "Simulated example for Automation Workflow Spec: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "reporting-agent", "title": "Reporting Agent Prompt", "module": 15, "category": "Analytics", "difficulty": "Intermediate", "rating": 4.5, "uses": 690, "minutes": 7, "variables": ["data_sources", "kpis", "audience", "frequency"], "prompt": "Design a reporting agent using {{data_sources}}, KPIs {{kpis}}, for {{audience}}, {{frequency}}. Output format, anomaly alerts, checks before sending, example insight.", "best_for": "Module 15", "caution": "Numbers must come from source data, not AI memory.", "tags": ["analytics", "module-15", "intermediate"], "example_output": "Simulated example for Reporting Agent Prompt: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "lead-scoring", "title": "Lead Scoring Rules Designer", "module": 14, "category": "CRM", "difficulty": "Intermediate", "rating": 4.7, "uses": 930, "minutes": 7, "variables": ["product", "ideal_customer", "signals", "sales_team"], "prompt": "Design lead scoring for {{product}}: ideal customer {{ideal_customer}}, signals {{signals}}, team {{sales_team}}. Points table, hot/warm/cold thresholds, assignment and follow-up SLA.", "best_for": "Module 14B CRM", "caution": "Review scores against real won/lost leads.", "tags": ["crm", "module-14", "intermediate"], "example_output": "Simulated example for Lead Scoring Rules Designer: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "follow-up", "title": "Lead Follow-Up Messages", "module": 14, "category": "CRM", "difficulty": "Beginner", "rating": 4.6, "uses": 1210, "minutes": 4, "variables": ["lead_name", "interest", "brand", "next_step"], "prompt": "Write follow-up messages for lead {{lead_name}} interested in {{interest}} from {{brand}}, next step {{next_step}}: WhatsApp, email and call opening. Helpful, not pushy, with opt-out.", "best_for": "CRM follow-up", "caution": "Respect opt-outs and contact hours.", "tags": ["crm", "module-14", "beginner"], "example_output": "Simulated example for Lead Follow-Up Messages: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "security-check", "title": "AI Security & Privacy Check", "module": 14, "category": "Security", "difficulty": "Intermediate", "rating": 4.8, "uses": 780, "minutes": 6, "variables": ["workflow", "data_used", "tools", "users"], "prompt": "Audit this AI workflow {{workflow}} using data {{data_used}} in tools {{tools}} for users {{users}}: personal data risks, prompt injection, access control, logging, safer alternative for each risk.", "best_for": "Module 14C security", "caution": "Never paste passwords, keys or customer data into AI.", "tags": ["security", "module-14", "intermediate"], "example_output": "Simulated example for AI Security & Privacy Check: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "responsible-ai", "title": "Responsible AI Content Check", "module": 14, "category": "Security", "difficulty": "Beginner", "rating": 4.6, "uses": 720, "minutes": 5, "variables": ["content", "brand", "claims", "audience"], "prompt": "Check this content for {{brand}}: {{content}}. Claims: {{claims}}. Audience: {{audience}}. Flag fake proof, stereotypes, copyright risk, disclosure needed. Rewrite risky lines safely.", "best_for": "Responsible automation", "caution": "Disclosure rules vary; check platform policy.", "tags": ["security", "module-14", "beginner"], "example_output": "Simulated example for Responsible AI Content Check: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "capstone-plan", "title": "Capstone Campaign Plan", "module": 15, "category": "Capstone", "difficulty": "Advanced", "rating": 4.9, "uses": 640, "minutes": 12, "variables": ["brand", "goal", "budget", "channels"], "prompt": "Build a capstone plan for {{brand}}: goal {{goal}}, budget {{budget}}, channels {{channels}}. Audience, offer, funnel, content, ads, tracking, CRM follow-up, KPIs, 30-day calendar and portfolio evidence list.", "best_for": "Module 15 capstone", "caution": "Plan must use simulated/approved data only.", "tags": ["capstone", "module-15", "advanced"], "example_output": "Simulated example for Capstone Campaign Plan: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}, {"id": "portfolio-story", "title": "Portfolio Case Study Writer", "module": 15, "category": "Capstone", "difficulty": "Beginner", "rating": 4.7, "uses": 580, "minutes": 6, "variables": ["project", "skills", "result", "tools"], "prompt": "Write a portfolio case study: project {{project}}, skills {{skills}}, result {{result}}, tools {{tools}}. Problem, process, screenshots to show, honest result, what I learned. No invented metrics.", "best_for": "Career portfolio", "caution": "Only claim results you can prove.", "tags": ["capstone", "module-15", "beginner"], "example_output": "Simulated example for Portfolio Case Study Writer: structured, ready-to-edit output for Kavya Clothing (fictional practice brand) using your filled variables \u2014 always fact-check before use."}];
const TASKS: Task[] = [
  { id: 1, title: 'Find the right template', xp: 40, brief: 'Client needs Google Ads headlines. Search/filter, open the RSA template (Module 06) and favourite it.', status: 'available' },
  { id: 2, title: 'Fill variables properly', xp: 50, brief: 'Use any template and fill every variable with specific Kavya Clothing details. Quality 80+.', status: 'locked' },
  { id: 3, title: 'Rate with a reason', xp: 40, brief: 'Rate 3 templates with stars and a short written note for each.', status: 'locked' },
  { id: 4, title: 'Build a mini collection', xp: 60, brief: 'Save 5 templates covering at least 3 different modules for one campaign.', status: 'locked' },
  { id: 5, title: 'Campaign prompt pack', xp: 90, brief: 'Use 3 templates from 3 different modules, fully filled, average quality 80+.', status: 'locked' },
];
const emptyWs = (): Ws => ({ search: { query: '', module: '', category: '' },
  opened: [], favorites: [], collection: [], ratings: {}, rating_notes: {}, used: [] });

function fillLocal(t: Template, values: Record<string, string>) {
  let filled = t.prompt; const missing: string[] = [];
  t.variables.forEach(v => { const val = (values[v] || '').trim();
    if (!val) missing.push(v); filled = filled.replaceAll('{{' + v + '}}', val || '{{' + v + '}}'); });
  const specific = t.variables.filter(v => (values[v] || '').trim().length >= 4).length;
  const quality = Math.round(100 * (0.7 * (1 - missing.length / t.variables.length)
    + 0.3 * specific / t.variables.length));
  return { filled, missing, quality };
}
function gradeLocal(id: number, ws: Ws, all: Template[]): Grade {
  const byId = Object.fromEntries(all.map(t => [t.id, t]));
  const crit: Grade['criteria'] = [];
  const add = (label: string, target: string, achieved: string, met: boolean, fix: string) =>
    crit.push({ label, target, achieved, met, fix });
  const used = ws.used.filter(u => byId[u.template_id])
    .map(u => ({ u, r: fillLocal(byId[u.template_id], u.values) }));
  const complete = used.filter(x => !x.r.missing.length);
  if (id === 1) {
    add('Opened RSA template', 'rsa-builder', ws.opened.join(', ') || 'none', ws.opened.includes('rsa-builder'), "Search 'RSA' or filter Module 06.");
    add('Favourited it', 'in favourites', ws.favorites.join(', ') || 'none', ws.favorites.includes('rsa-builder'), 'Tap favourite on the RSA template.');
    add('Used search or filter', 'set', JSON.stringify(ws.search), !!(ws.search.query || ws.search.module || ws.search.category), 'Use search/filter first.');
  } else if (id === 2) {
    const best = Math.max(0, ...used.map(x => x.r.quality));
    add('One fully filled template', '1 complete', complete.length + ' complete', complete.length > 0, 'Fill every variable, then Use.');
    add('Fill quality', '80+', String(best), best >= 80, 'Use specific values, not one-word fillers.');
  } else if (id === 3) {
    const rated = Object.keys(ws.ratings).filter(k => byId[k]);
    const noted = rated.filter(k => (ws.rating_notes[k] || '').trim().length >= 10);
    add('Rated templates', '3', String(rated.length), rated.length >= 3, 'Star-rate any 3 templates.');
    add('Notes written', '3 notes', String(noted.length), noted.length >= 3, 'Write why each helps or not.');
  } else if (id === 4) {
    const valid = ws.collection.filter(c => byId[c]);
    const mods = new Set(valid.map(c => byId[c].module));
    add('Collection size', '5', String(valid.length), valid.length >= 5, 'Add templates to collection.');
    add('Module spread', '3+ modules', String(mods.size), mods.size >= 3, 'Pick from different modules.');
  } else {
    const mods = new Set(complete.map(x => byId[x.u.template_id].module));
    const avg = complete.length ? Math.round(complete.reduce((s, x) => s + x.r.quality, 0) / complete.length) : 0;
    add('Templates used complete', '3', String(complete.length), complete.length >= 3, 'Use and fully fill 3 templates.');
    add('Different modules', '3', String(mods.size), mods.size >= 3, 'Choose 3 different modules.');
    add('Average quality', '80+', String(avg), avg >= 80, 'Specific values raise quality.');
  }
  const score = Math.round(100 * crit.filter(c => c.met).length / crit.length);
  const passed = crit.every(c => c.met);
  return { score, passed, xp: passed ? TASKS[id - 1].xp : 0, criteria: crit };
}

export default function PromptCatalogue({ scenario }: { scenario?: ScenarioContext } = {}) {
  const actual = scenario?.mode === 'actual';
  const [templates, setTemplates] = useState<Template[]>(FALLBACK);
  const [ws, setWs] = useState<Ws>(() => {
    try { return { ...emptyWs(), ...JSON.parse(localStorage.getItem(scenario ? scenario.storageKey('draft') : 'promptcatalogue-ws') || '{}') }; }
    catch { return emptyWs(); } });
  const [sort, setSort] = useState('rating');
  const [difficulty, setDifficulty] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [values, setValues] = useState<Record<string, string>>({});
  const [result, setResult] = useState<any>(null);
  const [tasks, setTasks] = useState<Task[]>(TASKS);
  const [activeTask, setActiveTask] = useState(1);
  const [grade, setGrade] = useState<Grade | null>(null);
  const [msg, setMsg] = useState('');
  const [tab, setTab] = useState<'catalogue' | 'collection' | 'tasks'>('catalogue');
  // Auto-guide progress: session-only record of REAL student actions, so a
  // restored draft or the default preview never pre-completes a step.
  const [guide, setGuide] = useState({ searched: false, moduleFiltered: false,
    previewedId: '', filled: false, usedId: '', ratedId: '', collectedId: '' });

  useEffect(() => { try { localStorage.setItem(scenario ? scenario.storageKey('draft') : 'promptcatalogue-ws', JSON.stringify(ws)); } catch { /* ignore */ } }, [ws]); // eslint-disable-line react-hooks/exhaustive-deps
  const reportRef = useRef(scenario?.report); reportRef.current = scenario?.report;
  useEffect(() => { reportRef.current?.({ workspace: ws, score: grade?.score ?? null }); }, [ws, grade]);
  useEffect(() => {
    api('/simulators/promptcatalogue/scenario/')
      .then(d => { if (d.templates?.length) setTemplates(d.templates.map((t: Template) => ({ ...t, module: t.module >= 18 ? 15 : t.module >= 16 ? 14 : t.module }))); }).catch(() => {});
    api('/simulators/promptcatalogue/tasks/')
      .then(d => { if (d.tasks?.length) setTasks(d.tasks); }).catch(() => {});
  }, []);

  const categories = useMemo(() => [...new Set(templates.map(t => t.category))].sort(), [templates]);
  const filtered = useMemo(() => {
    const q = ws.search.query.trim().toLowerCase();
    const out = templates.filter(t =>
      (!ws.search.module || t.module === Number(ws.search.module)) &&
      (!ws.search.category || t.category === ws.search.category) &&
      (!difficulty || t.difficulty === difficulty) &&
      (!q || (t.title + ' ' + t.category + ' ' + t.best_for).toLowerCase().includes(q)));
    return out.sort((a, b) => sort === 'uses' ? b.uses - a.uses
      : sort === 'module' ? a.module - b.module || b.rating - a.rating
      : sort === 'title' ? a.title.localeCompare(b.title) : b.rating - a.rating);
  }, [templates, ws.search, difficulty, sort]);
  const visible = tab === 'collection'
    ? filtered.filter(t => ws.collection.includes(t.id)) : filtered;
  // Preview must always match the visible results: if the selected template
  // is filtered out, auto-select the first result; if none, show no preview.
  const sel = visible.find(t => t.id === selectedId) || (actual ? visible[0] : undefined);
  useEffect(() => {
    if (tab === 'tasks') return;
    if (!visible.length) {
      if (selectedId) { setSelectedId(''); setValues({}); setResult(null); }
    } else if (selectedId && !visible.some(t => t.id === selectedId)) {
      setSelectedId(''); setValues({}); setResult(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible.map(t => t.id).join(','), tab]);
  // Guide steps, in ScenarioFlow order, read from the actions above:
  // 1 searched + module-filtered, 2 previewed a template, 3 filled every
  // variable, 4 used and star-rated the same prompt, 5 saved to collection
  // (still present there). Emitted on mount (all false) and on every change;
  // actual mode is unguided, so it emits nothing and works as before.
  const filledCount = sel
    ? sel.variables.filter(v => (values[v] || '').trim()).length : 0;
  const rawSteps = [
    guide.searched && guide.moduleFiltered,
    !!guide.previewedId,
    guide.filled,
    !!guide.usedId && guide.usedId === guide.ratedId,
    !!guide.collectedId && ws.collection.includes(guide.collectedId),
  ];
  const stepsDone = rawSteps.map((d, i) => d && rawSteps.slice(0, i).every(Boolean));
  const guideDetail = `${stepsDone.filter(Boolean).length}/5 · search ${guide.searched ? 'done' : 'pending'}`
    + ` · module filter ${guide.moduleFiltered ? 'done' : 'pending'}`
    + ` · preview ${guide.previewedId || 'none'}`
    + ` · variables ${filledCount}/${sel?.variables.length ?? 0}`
    + ` · used ${guide.usedId || 'none'} · rated ${guide.ratedId || 'none'}`
    + ` · collection ${ws.collection.length}`;
  useEffect(() => {
    if (actual) return;
    const progress = { toolId: 'promptcatalogue', stepsDone, detail: guideDetail };
    emitScenarioProgress(progress);
    queueMicrotask(() => emitScenarioProgress(progress)); // parent listener registers after child mount effect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actual, guideDetail, stepsDone.join(',')]);
  const clearFilters = () => {
    setDifficulty(''); setSort('rating'); setTab('catalogue');
    setWs(w => ({ ...w, search: { query: '', module: '', category: '' } }));
  };
  const toggle = (key: 'favorites' | 'collection', id: string) => {
    if (key === 'collection' && !ws.collection.includes(id))
      setGuide(g => ({ ...g, collectedId: id }));
    setWs(w => ({ ...w, [key]: w[key].includes(id) ? w[key].filter(x => x !== id) : [...w[key], id] }));
  };
  const open = (id: string) => { setSelectedId(id); setValues({}); setResult(null);
    setGuide(g => ({ ...g, previewedId: id }));
    setWs(w => ({ ...w, opened: [...new Set([...w.opened, id])] })); };

  async function useTemplate() {
    if (!sel) return;
    let r: any;
    try { r = await post('/simulators/promptcatalogue/use/', { template_id: sel.id, values }); }
    catch { const l = fillLocal(sel, values);
      r = { filled_prompt: l.filled, missing: l.missing, quality: l.quality, flags: [],
        simulated_output: l.missing.length ? 'Fill all variables first.' : sel.example_output, caution: sel.caution }; }
    setResult(r);
    if (!r.missing?.length) setGuide(g => ({ ...g, usedId: sel.id }));
    setWs(w => ({ ...w, used: [...w.used.filter(u => u.template_id !== sel.id),
      { template_id: sel.id, values }] }));
    setMsg(r.missing?.length ? 'Missing: ' + r.missing.join(', ') : 'Template used — quality ' + r.quality + '/100');
  }
  async function gradeTask() {
    let g: Grade;
    try { g = await post('/simulators/promptcatalogue/tasks/grade/',
      { task_id: activeTask, workspace: ws, attempt_id: 'ui-' + Date.now() }); }
    catch { g = gradeLocal(activeTask, ws, templates); }
    setGrade(g);
    if (g.passed) setTasks(ts => ts.map(t => t.id === activeTask ? { ...t, status: 'passed', best_score: g.score }
      : t.id === activeTask + 1 && t.status === 'locked' ? { ...t, status: 'available' } : t));
  }
  const thumbHue = (t: Template) => (t.module * 47 + t.title.length * 13) % 360;
  const initials = (t: Template) => t.title.split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  const stars = (id: string) => [1, 2, 3, 4, 5].map(n =>
    <button key={n} className={'pcat-star' + ((ws.ratings[id] || 0) >= n ? ' on' : '')}
      onClick={() => { setGuide(g => ({ ...g, ratedId: id }));
        setWs(w => ({ ...w, ratings: { ...w.ratings, [id]: n } })); }}>★</button>);

  return <div className="pcat">
    <header className="pcat-topbar">
      <div className="pcat-brand"><span className="pcat-brandmark">P</span>
        <div><strong>Prompt Catalogue</strong><small>Module 11 · Marketplace</small></div></div>
      <div className="pcat-topmeta"><span>{templates.length} prompts</span><span>15 modules</span>
        <span className="pcat-badge">SIMULATED — no real AI call</span></div>
    </header>
    <section className="pcat-hero">
      <p className="pcat-eyebrow">Reference catalogue to analyse — your collection starts empty</p>
      <h2>Find the right prompt.<br />Get better results, faster.</h2>
      <p className="pcat-herosub">Browse {templates.length} ready-to-use templates for {scenario
        ? <><strong>{scenario.business.name}</strong> ({scenario.business.category}, {scenario.business.city})</>
        : 'the Kavya Clothing practice brand'} — preview, fill variables, rate and collect.</p>
      <div className="pcat-herosearch">
        <span aria-hidden="true">⌕</span>
        <input placeholder="Search prompts… e.g. RSA, email subject, reel hook" value={ws.search.query}
          onChange={e => { const query = e.target.value;
            if (query.trim()) setGuide(g => ({ ...g, searched: true }));
            setWs(w => ({ ...w, search: { ...w.search, query } })); }} />
        <button onClick={() => setTab('catalogue')}>Search</button>
      </div>
      <div className="pcat-herostats">
        <span><strong>{templates.length}</strong> templates</span>
        <span><strong>{categories.length}</strong> categories</span>
        <span><strong>★ {(templates.reduce((a, t) => a + t.rating, 0) / Math.max(1, templates.length)).toFixed(1)}</strong> avg rating</span>
        <span><strong>{ws.collection.length}</strong> in your collection</span>
      </div>
    </section>
    <div className="pcat-workspace"><div className="pcat-main">
    <nav className="pcat-chips" aria-label="Categories">
      <button className={!ws.search.category ? 'active' : ''}
        onClick={() => setWs(w => ({ ...w, search: { ...w.search, category: '' } }))}>All prompts</button>
      {categories.map(c => <button key={c} className={ws.search.category === c ? 'active' : ''}
        onClick={() => { setTab('catalogue');
          setWs(w => ({ ...w, search: { ...w.search, category: w.search.category === c ? '' : c } })); }}>{c}</button>)}
    </nav>
    {msg && <p className="pcat-msg">{msg}</p>}

    {tab !== 'tasks' && <>
      <section className="pcat-filters">
        <span className="pcat-count">{visible.length} results</span>
        <select value={ws.search.module} onChange={e => { const module = e.target.value;
          if (module) setGuide(g => ({ ...g, moduleFiltered: true }));
          setWs(w => ({ ...w, search: { ...w.search, module } })); }}>
          <option value="">All modules</option>
          {Array.from({ length: 15 }, (_, i) => i + 1).map(m =>
            <option key={m} value={m}>Module {String(m).padStart(2, '0')}</option>)}
        </select>
        <select value={ws.search.category} onChange={e => setWs(w => ({ ...w, search: { ...w.search, category: e.target.value } }))}>
          <option value="">All categories</option>{categories.map(c => <option key={c}>{c}</option>)}
        </select>
        <select value={difficulty} onChange={e => setDifficulty(e.target.value)}>
          <option value="">Any level</option><option>Beginner</option><option>Intermediate</option><option>Advanced</option>
        </select>
        <select value={sort} onChange={e => setSort(e.target.value)}>
          <option value="rating">Top rated</option><option value="uses">Most used</option>
          <option value="module">Module order</option><option value="title">Title A–Z</option>
        </select>
      </section>
      <div className="pcat-layout">
        <section className="pcat-grid">
          {visible.map(t =>
            <article key={t.id} className={'pcat-card' + (sel?.id === t.id ? ' sel' : '')}>
              <button className="pcat-thumb" onClick={() => open(t.id)}
                style={{ background: `linear-gradient(135deg, hsl(${thumbHue(t)} 85% 62%), hsl(${(thumbHue(t) + 70) % 360} 85% 45%))` }}
                aria-label={'Preview ' + t.title}>
                <span className="pcat-thumbinit">{initials(t)}</span>
                <span className="pcat-thumbcat">{t.category}</span>
                <span className="pcat-price">Free</span>
              </button>
              <div className="pcat-cardbody">
              <div className="pcat-cardtop"><span>Module {String(t.module).padStart(2, '0')}</span>
                <span className="pcat-rating">★ {t.rating} <em>({t.uses})</em></span></div>
              <h3>{t.title}</h3><p>{t.best_for}</p>
              <div className="pcat-seller"><span className="pcat-avatar">KC</span>
                <span>Kavya Clothing</span><span className="pcat-meta">· {t.difficulty} · ~{t.minutes} min</span></div>
              <p className="pcat-meta">{t.variables.length} variables to fill</p>
              <div className="pcat-actions">
                <button onClick={() => open(t.id)}>Preview / Use</button>
                <button onClick={() => toggle('favorites', t.id)}>{ws.favorites.includes(t.id) ? '♥ Favourited' : '♡ Favourite'}</button>
                <button onClick={() => toggle('collection', t.id)}>{ws.collection.includes(t.id) ? '✓ In collection' : '+ Collection'}</button>
              </div>
              </div>
            </article>)}
          {!visible.length && <div className="pcat-empty">
            <h3>{tab === 'collection' && !ws.collection.length
              ? 'Your collection is empty' : 'No templates match'}</h3>
            <p>{tab === 'collection' && !ws.collection.length
              ? 'Add templates from the catalogue to see them here.'
              : 'No template matches this search + filter combination. Try removing one filter.'}</p>
            <button className="pcat-primary pcat-clear" onClick={clearFilters}>
              Clear search &amp; filters</button>
          </div>}
        </section>

        {!sel && <aside className="pcat-preview"><h3>No template previewed yet</h3><p className="pcat-meta">Search and filter by module, then tap Preview / Use on a template. Nothing is selected for you.</p></aside>}
        {sel && <aside className="pcat-preview">
          <div className="pcat-prevthumb"
            style={{ background: `linear-gradient(135deg, hsl(${thumbHue(sel)} 85% 62%), hsl(${(thumbHue(sel) + 70) % 360} 85% 45%))` }}>
            <span className="pcat-thumbinit">{initials(sel)}</span>
            <span className="pcat-price">Free</span>
          </div>
          <span className="pcat-badge">Module {String(sel.module).padStart(2, '0')} · {sel.category}</span>
          <h3>{sel.title}</h3>
          <div className="pcat-seller"><span className="pcat-avatar">KC</span><span>Kavya Clothing</span>
            <span className="pcat-rating">★ {sel.rating} <em>({sel.uses} uses)</em></span></div>
          <p className="pcat-meta">{sel.difficulty} · ~{sel.minutes} min · {sel.best_for}</p>
          <h4>Template prompt</h4><pre>{sel.prompt}</pre>
          <h4>Fill variables</h4>
          {sel.variables.map(v => <label key={v}>{v}
            <input value={values[v] || ''} placeholder={'e.g. specific ' + v.replaceAll('_', ' ')}
              onChange={e => { const next = { ...values, [v]: e.target.value };
                setValues(next);
                if (sel.variables.every(x => (next[x] || '').trim()))
                  setGuide(g => ({ ...g, filled: true })); }} /></label>)}
          <button className="pcat-primary" onClick={useTemplate}>Use template</button>
          {result && <div className="pcat-result">
            <p><strong>Quality {result.quality}/100</strong>
              {result.missing?.length ? ' · missing ' + result.missing.join(', ') : ' · complete'}</p>
            <pre>{result.filled_prompt}</pre><p>{result.simulated_output}</p>
            {result.flags?.length > 0 && <p className="pcat-warn">⚠ Flags: {result.flags.join(', ')}</p>}
          </div>}
          <p className="pcat-warn">Caution: {sel.caution}</p>
          <h4>Your rating</h4><div>{stars(sel.id)}</div>
          <textarea placeholder="Why this rating? (helps next student, 10+ characters)"
            value={ws.rating_notes[sel.id] || ''}
            onChange={e => setWs(w => ({ ...w, rating_notes: { ...w.rating_notes, [sel.id]: e.target.value } }))} />
        </aside>}
      </div>
    </>}

    {!actual && tab === 'tasks' && <section className="pcat-tasks">
      {tasks.map(t => <article key={t.id} className={'pcat-task ' + t.status}>
        <div><strong>Task {t.id}: {t.title}</strong> <span>{t.xp} XP · {t.status}</span>
          <p>{t.brief}</p></div>
        <button disabled={t.status === 'locked'} onClick={() => { setActiveTask(t.id); setGrade(null); setTab('catalogue'); }}>
          {t.status === 'passed' ? 'Redo in catalogue' : 'Start in catalogue'}</button>
      </article>)}
      <div className="pcat-gradebar">
        <label>Grade task <select value={activeTask} onChange={e => setActiveTask(Number(e.target.value))}>
          {tasks.map(t => <option key={t.id} value={t.id}>{t.id}. {t.title}</option>)}</select></label>
        <button className="pcat-primary" onClick={gradeTask}>Check my work</button>
      </div>
      {grade && <div className="pcat-result">
        <p><strong>{grade.passed ? '✅ Passed' : 'Not yet'} — {grade.score}/100{grade.passed ? ' · +' + grade.xp + ' XP' : ''}</strong></p>
        {grade.criteria.map(c => <p key={c.label}>{c.met ? '✅' : '⬜'} {c.label}: target {c.target}, you have {c.achieved}
          {!c.met && <em> — {c.fix}</em>}</p>)}
      </div>}
    </section>}
    </div>
    <aside className="pcat-rightpanel" aria-label="Navigation panel">
      <div className="pcat-navhead">Navigate</div>
      <div className="pcat-menu-label">Menu</div>
      <div className="pcat-menu" role="navigation" aria-label="Workspace menu">
        <button type="button" className={tab === 'catalogue' ? 'active' : ''} aria-current={tab === 'catalogue' ? 'page' : undefined} onClick={() => setTab('catalogue')}>Catalogue</button>
        <button type="button" className={tab === 'collection' ? 'active' : ''} aria-current={tab === 'collection' ? 'page' : undefined} onClick={() => setTab('collection')}>My Collection ({ws.collection.length})</button>
        {!actual && <button type="button" className={tab === 'tasks' ? 'active' : ''} aria-current={tab === 'tasks' ? 'page' : undefined} onClick={() => setTab('tasks')}>Mini Tasks (5)</button>}
      </div>
      <p className="pcat-navnote">{ws.favorites.length} favourites · {ws.collection.length} collected</p>
    </aside>
    </div>
  </div>;
}
