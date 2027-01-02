/**
 * microguide-data.ts — Milo micro-step definitions for all 30 LASAK EDU simulators.
 *
 * Shape: MICRO_GUIDE[toolId][missionIndex][microStepIndex]
 * - toolId and mission order match SIMULATORS in ScenarioFlow.tsx exactly
 *   (5 missions per tool, in the same order as each tool's `steps`).
 * - `say`     : the one small action Milo asks for, short imperative speech.
 * - `example` : the exact value to use in the Kavya Clothing practice
 *               scenario, where a concrete value helps.
 * - `target`  : value of the element's data-guide attribute (the core guide
 *               highlights [data-guide="<target>"]). Only the proof tools
 *               (brandlab, metalab, simulator/AdLab) carry targets today;
 *               the other 27 tools omit it and the core falls back to
 *               interaction / DOM detection until data-guide attrs land.
 * - `minLength`: minimum characters expected in that text field.
 * - `fix`     : Milo's correction line when the field is too short / wrong.
 *
 * Practice guidance only — examples are Kavya Clothing values and must not
 * be shown as answers in the unguided actual scenario.
 */

export interface MicroStepDef { say: string; example?: string; target?: string; minLength?: number; fix?: string }

export const MICRO_GUIDE: Record<string, MicroStepDef[][]> = {
  contentlab: [
    [{say:'Add customer questions your persona asks',example:'How to choose cotton kurti size?',target:'content-question-input'}],
    [{say:'Fill 4 calendar rows: date, topic, funnel, CTA',target:'content-calendar'}],
    [{say:'Write your blog post',target:'content-blog'}],
    [{say:'Write lead magnet checklist points',target:'content-magnet'}],
    [{say:'Repurpose blog into 3 formats, one per line',target:'content-repurpose'}],
  ],
  // ── Proof tool: exact counts [7,5,6,4,6], exact targets ──────────────
  brandlab: [
    [
      { say: 'Choose your practice brand — type its business name', example: 'Kavya Clothing (or your own local business idea)', target: 'business-name' },
      { say: 'Select category: Clothing & Fashion', example: 'Clothing & Fashion', target: 'business-category' },
      { say: 'Type your main products', example: 'Cotton kurtis, sarees, leggings', target: 'business-products' },
      { say: 'Type your business city', example: 'Coimbatore', target: 'business-location' },
      { say: 'Select price range: ₹500–₹2,000', example: '₹500–₹2,000', target: 'business-price-range' },
      { say: 'Write a short business description', example: 'Cotton kurtis and sarees for women in Coimbatore — comfortable daily wear at honest prices.', target: 'business-description', minLength: 20, fix: 'Write at least 20 characters — what you sell, for whom, and why customers choose you.' },
      { say: 'Write your one-line positioning statement', example: 'Comfortable cotton daily wear for women in Coimbatore at honest prices.', target: 'business-positioning', minLength: 10, fix: 'Write 10+ characters — for whom, what you offer, why choose you.' },
      { say: 'Pick 3 digital channels for your customers', example: 'Instagram, WhatsApp, Google Search', target: 'business-channels' },
      { say: 'Tap Save Business Profile & Continue — this brand carries through the whole course', target: 'business-save' },
    ],
    [
      { say: 'Search for clothing competitors in your city, then tap Search', example: 'clothing store Coimbatore', target: 'competitor-search-box' },
      { say: 'Select 3 relevant clothing competitors', example: 'StyleKart Fashion, Trendy Threads, Ethnic Roots Boutique', target: 'competitor-select' },
      { say: 'Write comparison notes for each competitor — products, pricing, reviews', example: 'Strong Instagram reels, mid prices, good reviews, slow WhatsApp replies.', target: 'competitor-notes', minLength: 10, fix: 'Write at least 10 characters of comparison notes for every selected competitor.' },
      { say: 'Write your opportunity against each competitor', example: 'Faster WhatsApp replies, clear size chart and easy COD ordering.', target: 'competitor-opportunity', minLength: 10, fix: 'Write at least 10 characters — where can Kavya Clothing beat this competitor?' },
      { say: 'Tap Save Competitors & Continue', target: 'competitor-save' },
    ],
    [
      { say: 'Check the survey title', example: 'Kavya Clothing Customer Survey', target: 'survey-title' },
      { say: 'Write at least 3 survey questions', example: 'What do you prefer most? · What is your budget? · Which product do you want?', target: 'survey-question-first' },
      { say: 'Tap Publish simulated survey', target: 'survey-publish' },
      { say: 'Open the Responses tab and read the customer answers', target: 'survey-tab-responses' },
      { say: 'Open Analysis and fill all 5 customer insights', example: 'Quality first; sizes not available; cotton kurtis preferred; budget ₹500–₹1,000; fair price and WhatsApp ordering', target: 'survey-insights' },
      { say: 'Tap Save research & continue', target: 'survey-save' },
    ],
    [
      { say: 'Check the loaded research prompt for Kavya Clothing', example: 'Analyse this customer research for Kavya Clothing and generate a buyer persona', target: 'persona-prompt' },
      { say: 'Tap Send / Generate Persona', target: 'persona-generate' },
      { say: 'Check the persona card and edit any wrong field', example: 'Priya Sharma, 22–30, working professional, Coimbatore', target: 'persona-card' },
      { say: 'Tap Save persona & continue', target: 'persona-save' },
    ],
    [
      { say: 'Type one marketing objective', example: 'Generate customer enquiries for Kavya Clothing', target: 'objective-text' },
      { say: 'Type the target audience', example: 'Women 22–30 in Coimbatore who buy cotton kurtis', target: 'objective-audience' },
      { say: 'Set a measurable target and period in days', example: '100 enquiries in 30 days', target: 'objective-target' },
      { say: 'Fill KPI 1 with a target number', example: 'Number of enquiries: 100', target: 'objective-kpis' },
      { say: 'Fill KPI 2 with a target number (tap + Add KPI if needed)', example: 'Number of orders: 30', target: 'objective-add-kpi' },
      { say: 'Tap Save objective & KPIs → Assessment', target: 'objective-save' },
    ],
  ],

  // ── Proof tool: exact counts [4,5,5,3,4], exact targets ──────────────
  metalab: [
    [
      { say: 'Tap + Create, then select the Sales objective', example: 'Sales', target: 'meta-objective|meta-create' },
      { say: 'Set the daily budget within the ₹20,000 cap', example: '₹500/day', target: 'meta-budget' },
      { say: 'Name the campaign', example: 'Kavya Festival Sale — Sales', target: 'meta-campaign-name' },
      { say: 'Tap Next to build the audience', target: 'meta-next-audience' },
    ],
    [
      { say: 'Set the audience location', example: 'Coimbatore', target: 'meta-location' },
      { say: 'Add at least 2 fashion interests', example: 'Kurtis, Sarees', target: 'meta-interests' },
      { say: 'Select placements where your buyers scroll', example: 'Feed, Reels', target: 'meta-placements' },
      { say: 'Turn Pixel installed on so purchases can be tracked', target: 'meta-pixel' },
      { say: 'Tap Next to create the ad', target: 'meta-next-creative' },
    ],
    [
      { say: 'Write the primary text with a hook in the first line', example: 'Festival kurtis from ₹999 — soft cotton, COD available. Shop Kavya Clothing today!', target: 'meta-primary-text', minLength: 15, fix: 'Write at least 15 characters — start with a hook, like the festival price.' },
      { say: 'Write a short headline', example: 'Festival Kurtis ₹999 Onwards', target: 'meta-headline' },
      { say: 'Select the Shop Now call to action', example: 'Shop Now', target: 'meta-cta' },
      { say: 'Add the destination URL', example: 'https://example-clothing-store.in/kurtis', target: 'meta-url' },
      { say: 'Publish the campaign', target: 'meta-publish' },
    ],
    [
      { say: 'Publish the campaign if it is not live yet', target: 'meta-publish' },
      { say: 'Open Results', target: 'meta-results' },
      { say: 'Read ROAS and cost per purchase', example: 'ROAS above 2x, cost per purchase under ₹650', target: 'meta-results' },
    ],
    [
      { say: 'Turn the A/B test on', target: 'meta-ab-toggle' },
      { say: 'Add a second ad for the test', example: 'Ad B — price hook', target: 'meta-add-ad' },
      { say: 'Write a different primary-text hook and headline for Ad B', example: 'Cotton kurtis under ₹999 with easy returns — sizes S to 3XL at Kavya Clothing! · Headline: Kurtis Under ₹999', target: 'meta-primary-text', minLength: 15, fix: 'Write at least 15 characters — change only the hook, keep the offer the same.' },
      { say: 'Open Results and pick the winner by cost per purchase', target: 'meta-results' },
    ],
  ],

  // ── Proof tool (AdLab · Google Ads): exact counts [5,5,5,5,4] ─────────
  simulator: [
    [
      { say: 'Tap + New campaign, then select the Sales objective', example: 'Sales', target: 'ad-objective|ad-create-campaign' },
      { say: 'Set the daily budget within the ₹20,000 / 30-day cap', example: '₹650/day', target: 'ad-budget' },
      { say: 'Choose the bidding strategy for purchases', example: 'Maximise conversions', target: 'ad-bidding' },
      { say: 'Tap Create campaign to open the builder', target: 'ad-create-campaign' },
      { say: 'Name the campaign', example: 'Kavya Clothing — Search — Kurtis', target: 'ad-campaign-name' },
    ],
    [
      { say: 'Name the first ad group', example: 'Cotton Kurtis', target: 'ad-adgroup' },
      { say: 'Add buying keywords for kurtis', example: 'cotton kurtis online, buy cotton kurtis, kurtis online india', target: 'ad-keywords' },
      { say: 'Set the match type so ads stay relevant', example: 'Phrase match', target: 'ad-match-type' },
      { say: 'Open Keyword Planner and check search volume and CPC', target: 'ad-keyword-planner' },
      { say: 'Add a second ad group for sarees, with its keywords', example: 'Cotton Sarees — cotton sarees online, buy cotton saree', target: 'ad-adgroup' },
    ],
    [
      { say: 'Write the first headline', example: 'Shop Kurtis Online Today', target: 'ad-headlines' },
      { say: 'Add more headline variations', example: 'Comfortable Cotton Kurtis · Easy Returns, COD Available · New Kurti Styles Weekly', target: 'ad-headlines' },
      { say: 'Write the ad descriptions', example: 'Soft cotton kurtis for daily and festive wear. COD available, sizes S to 3XL — shop Kavya Clothing.', target: 'ad-descriptions' },
      { say: 'Set the final URL to the kurtis page', example: 'https://example-clothing-store.in/kurtis', target: 'ad-final-url' },
      { say: 'Check the ad preview before moving on', target: 'ad-preview' },
    ],
    [
      { say: 'Add negative keywords to block wasted clicks', example: 'free, jobs, wholesale, stitching course', target: 'ad-negatives' },
      { say: 'Add assets — sitelinks and callouts', example: 'New Arrivals · Cotton Kurtis · COD Available · Easy 7-Day Returns', target: 'ad-assets' },
      { say: 'Check the landing page headline and CTA match the ad', example: 'Cotton Kurtis — Shop Now', target: 'ad-landing' },
      { say: 'Turn purchase conversion tracking on', target: 'ad-tracking' },
      { say: 'Turn consent mode on', target: 'ad-consent' },
    ],
    [
      { say: 'Review the campaign summary — budget, keywords, ads', target: 'ad-review' },
      { say: 'Run the simulation', target: 'ad-run' },
      { say: 'Open the results', target: 'ad-results' },
      { say: 'Read CPA and ROAS, then note one fix', example: 'CPA under ₹650; pause the keyword with clicks but no purchases', target: 'ad-results' },
    ],
  ],

  // ── Remaining 27 tools: 3 micro-steps per mission, no targets yet ─────
  sitelab: [
    [
      { say: 'Pick a clean shop template for Kavya Clothing', example: 'Fashion store template' },
      { say: 'Set the site name', example: 'Kavya Clothing' },
      { say: 'Set the brand colour', example: 'Deep maroon #7F1D3A' },
    ],
    [
      { say: 'Write the landing headline', example: 'Cotton Kurtis & Sarees for Every Day' },
      { say: 'Write the offer line', example: 'Festival kurtis from ₹999 — COD available' },
      { say: 'Set one clear CTA button', example: 'Shop Kurtis Now' },
    ],
    [
      { say: 'Turn the lead form on', example: 'Name, WhatsApp number, size interest' },
      { say: 'Add the consent checkbox text', example: 'I agree to receive offers on WhatsApp' },
      { say: 'Set the thank-you message after submit', example: 'Thanks! We will WhatsApp the latest kurtis to you.' },
    ],
    [
      { say: 'Open the mobile preview and check the headline fits' },
      { say: 'Check the CTA button is visible without scrolling' },
      { say: 'Run the speed test and note the score', example: 'Mobile speed 80+' },
    ],
    [
      { say: 'Write the SEO title', example: 'Cotton Kurtis & Sarees Online | Kavya Clothing Coimbatore' },
      { say: 'Write the meta description', example: 'Shop comfortable cotton kurtis and sarees from ₹999. COD available across India.' },
      { say: 'Tap Publish and open the live page link' },
    ],
  ],

  seolab: [
    [
      { say: 'Search keyword ideas for sarees', example: 'cotton saree online' },
      { say: 'Pick target keywords with buying intent', example: 'cotton saree online, buy cotton sarees, cotton saree price' },
      { say: 'Check search volume and difficulty for each target' },
    ],
    [
      { say: 'Open the competitor keyword gap report' },
      { say: 'Note keywords competitors rank for but Kavya does not', example: 'cotton saree wholesale price' },
      { say: 'Shortlist 2 gap keywords worth targeting', example: 'daily wear cotton saree, cotton saree under 1000' },
    ],
    [
      { say: 'Fix the page title with the main keyword', example: 'Buy Cotton Sarees Online | Kavya Clothing' },
      { say: 'Fix the meta description and H1', example: 'H1: Cotton Sarees for Daily & Festive Wear' },
      { say: 'Add the keyword naturally in the first paragraph', example: 'Our cotton saree collection is made for Coimbatore weather…' },
    ],
    [
      { say: 'Run the technical audit' },
      { say: 'Fix the top issue the audit flags', example: 'Missing image alt text on saree photos' },
      { say: 'Re-run the audit and check the score improves' },
    ],
    [
      { say: 'Publish the fixed page' },
      { say: 'Check the new ranking position', example: 'cotton saree online — moving into top 10' },
      { say: 'Note the next keyword to work on', example: 'cotton kurtis online' },
    ],
  ],

  taglab: [
    [
      { say: 'Create the GA4 configuration tag', example: 'GA4 — Kavya Store' },
      { say: 'Paste the Measurement ID', example: 'G-KAVYA12345' },
      { say: 'Set it to fire on all pages', example: 'Trigger: All Pages' },
    ],
    [
      { say: 'Add the add_to_cart trigger', example: 'Custom event: add_to_cart' },
      { say: 'Add the purchase trigger', example: 'Custom event: purchase' },
      { say: 'Attach each trigger to its conversion tag' },
    ],
    [
      { say: 'Create the value variable from the dataLayer', example: 'dlv - value' },
      { say: 'Create the currency variable', example: 'dlv - currency (INR)' },
      { say: 'Create the transaction ID variable', example: 'dlv - transaction_id' },
    ],
    [
      { say: 'Open Preview and connect the Kavya store' },
      { say: 'Add a kurti to cart and check add_to_cart fires' },
      { say: 'Complete a test purchase and check purchase fires with value' },
    ],
    [
      { say: 'Set the consent settings for the tags', example: 'Require ad_storage and analytics_storage consent' },
      { say: 'Name the version', example: 'v1 — GA4 + cart + purchase' },
      { say: 'Publish the container version' },
    ],
  ],

  ga4lab: [
    [
      { say: 'Open Home and note active users today' },
      { say: 'Open Realtime and check live users on the kurtis page' },
      { say: 'Note the top live page', example: '/kurtis' },
    ],
    [
      { say: 'Open Acquisition and compare sessions by source', example: 'Google Ads vs Instagram vs Organic' },
      { say: 'Compare purchase revenue and ROAS by source' },
      { say: 'Name the top source for sales', example: 'Google Ads — highest purchase revenue' },
    ],
    [
      { say: 'Open the funnel exploration' },
      { say: 'Read each step — view item, add to cart, checkout, purchase' },
      { say: 'Find the biggest drop step', example: 'Add to cart → checkout drop' },
    ],
    [
      { say: 'Compare mobile vs desktop sessions' },
      { say: 'Compare mobile vs desktop conversion rate' },
      { say: 'Note the mobile problem in one line', example: 'Mobile converts half of desktop — checkout button below the fold' },
    ],
    [
      { say: 'Write the main insight from the data', example: 'Instagram brings traffic, Google Ads brings purchases' },
      { say: 'Add the UTM recommendation', example: 'utm_source=instagram&utm_medium=social&utm_campaign=festival_kurtis' },
      { say: 'Save the insight for the client report' },
    ],
  ],

  maillab: [
    [
      { say: 'Build the welcome segment', example: 'New subscribers — last 30 days' },
      { say: 'Turn double opt-in on' },
      { say: 'Check the segment size before sending' },
    ],
    [
      { say: 'Write subject line A', example: 'Welcome to Kavya Clothing — 10% off your first kurti' },
      { say: 'Write subject line B for the A/B test', example: 'Your first cotton kurti is waiting, {{first_name}}' },
      { say: 'Set the A/B winner by open rate' },
    ],
    [
      { say: 'Add the header and hero image block', example: 'New cotton kurtis — from ₹999' },
      { say: 'Add the product block with a merge tag greeting', example: 'Hi {{first_name}}, styles picked for you' },
      { say: 'Add one CTA button and the footer with unsubscribe', example: 'Shop New Kurtis' },
    ],
    [
      { say: 'Set the automation trigger', example: 'Send when a contact joins the welcome segment' },
      { say: 'Add a 2-day wait, then the bestsellers email' },
      { say: 'Set the send time', example: '10:00 AM IST' },
    ],
    [
      { say: 'Check SPF, DKIM and DMARC show green' },
      { say: 'Send a test email and check it on mobile' },
      { say: 'Open Reports and read open and click rates' },
    ],
  ],

  posterteach: [
    [
      { say: 'Look at the bad poster and spot what confuses you first' },
      { say: 'Look at the good poster and find the hook in 2 seconds', example: 'Festival Kurtis from ₹999' },
      { say: 'Note one difference between the two posters', example: 'Good poster: one big hook, bad poster: five equal texts' },
    ],
    [
      { say: 'Place the kurti photo on a rule-of-thirds line' },
      { say: 'Keep the model face away from the text zone' },
      { say: 'Leave empty space where the headline will sit' },
    ],
    [
      { say: 'Set the hook as the biggest text', example: 'FESTIVAL KURTIS ₹999' },
      { say: 'Set the offer smaller, under the hook', example: 'COD available · Sizes S–3XL' },
      { say: 'Place one CTA where the eye lands last', example: 'Shop Now — Kavya Clothing' },
    ],
    [
      { say: 'Check text contrast against the background' },
      { say: 'Check the poster size for the platform', example: 'Instagram portrait 1080 × 1350' },
      { say: 'Zoom out small and check the hook is still readable' },
    ],
    [
      { say: 'Run the before-you-post checklist' },
      { say: 'Fix the first checklist item that fails' },
      { say: 'Confirm brand name and contact are on the poster', example: 'Kavya Clothing · Coimbatore' },
    ],
  ],

  whatslab: [
    [
      { say: 'Check the WABA status is connected' },
      { say: 'Check quality rating is green' },
      { say: 'Note your messaging tier limit', example: 'Tier 1 — 1,000 conversations/day' },
    ],
    [
      { say: 'Build the opt-in contact segment', example: 'Past buyers who opted in on WhatsApp' },
      { say: 'Remove contacts without opt-in' },
      { say: 'Check the final segment count' },
    ],
    [
      { say: 'Create the marketing template', example: 'festival_kurtis_offer' },
      { say: 'Write the template body with variables', example: 'Hi {{1}}, festival kurtis from ₹999 at Kavya Clothing. Reply STOP to opt out.' },
      { say: 'Submit the template and wait for approval' },
    ],
    [
      { say: 'Select the approved template for the broadcast' },
      { say: 'Send the broadcast to the opt-in segment' },
      { say: 'Watch the funnel — sent, delivered, read, replied' },
    ],
    [
      { say: 'Open the inbox and read new replies' },
      { say: 'Reply inside the 24-hour window', example: 'Yes, size L is available. Shall I share the payment link?' },
      { say: 'Tag the chat with the outcome', example: 'Interested — kurti size L' },
    ],
  ],

  crmlab: [
    [
      { say: 'Filter leads to show duplicates' },
      { say: 'Merge the duplicate Kavya enquiries into one record' },
      { say: 'Check the lead count after merging' },
    ],
    [
      { say: 'Add a scoring rule for budget mentioned', example: '+20 — budget ₹1,000+' },
      { say: 'Add a scoring rule for WhatsApp reply', example: '+15 — replied on WhatsApp' },
      { say: 'Set the hot-lead score threshold', example: 'Hot = 50+' },
    ],
    [
      { say: 'Select unassigned leads' },
      { say: 'Assign owners round-robin' },
      { say: 'Check every hot lead now has an owner' },
    ],
    [
      { say: 'Move contacted leads to the right pipeline stage', example: 'New → Contacted → Interested' },
      { say: 'Set the expected close date on interested leads' },
      { say: 'Check the forecast total for the month' },
    ],
    [
      { say: 'Open the source ROI report' },
      { say: 'Compare leads and sales by source', example: 'Instagram vs Google Ads vs Walk-in' },
      { say: 'Note the best source in one line' },
    ],
  ],

  sociallab: [
    [
      { say: 'Audit the Kavya Instagram profile — bio, link, highlights' },
      { say: 'Set content pillar 1', example: 'New kurti styles' },
      { say: 'Set pillars 2 and 3', example: 'Styling tips · Customer photos & offers' },
    ],
    [
      { say: 'Write the reel hook for Day 1', example: '3 cotton kurtis under ₹999 you can wear all day' },
      { say: 'Write the caption with one CTA', example: 'Comment KURTI and we will WhatsApp the link' },
      { say: 'Add hashtags for Coimbatore buyers', example: '#KavyaClothing #CoimbatoreFashion #CottonKurtis' },
    ],
    [
      { say: 'Place 7 posts across the week calendar' },
      { say: 'Set each post at the best time', example: 'Reels 7:00 PM, posts 12:30 PM' },
      { say: 'Check no day is left empty' },
    ],
    [
      { say: 'Open the inbox and read new comments and DMs' },
      { say: 'Reply to the price question within SLA', example: 'This kurti is ₹999, COD available. Your size?' },
      { say: 'Mark every conversation as handled' },
    ],
    [
      { say: 'Open analytics and find the top post by saves' },
      { say: 'Check the best posting time from insights' },
      { say: 'Note one competitor post idea to adapt', example: 'Try-on reel with size chart overlay' },
    ],
  ],

  aichat: [
    [
      { say: 'Pick the chat model for copywriting' },
      { say: 'Set the system prompt for Kavya Clothing', example: 'You write short, honest product copy for a Coimbatore clothing store. No fake claims.' },
      { say: 'Set the tone', example: 'Friendly, simple English' },
    ],
    [
      { say: 'Open the marketing templates' },
      { say: 'Pick the product description template' },
      { say: 'Fill the product details', example: 'Cotton kurti, maroon, ₹999, sizes S–3XL, COD available' },
    ],
    [
      { say: 'Generate the first description' },
      { say: 'Ask for a shorter, punchier version', example: 'Make it 2 lines with the price in line 1' },
      { say: 'Generate one Instagram caption from the same output' },
    ],
    [
      { say: 'Check every claim against the real product', example: 'Price ₹999 and COD — both true' },
      { say: 'Delete any claim you cannot prove', example: 'Remove “best in India”' },
      { say: 'Fix sizes and fabric details if the AI guessed them' },
    ],
    [
      { say: 'Pick the best version' },
      { say: 'Save it with a clear name', example: 'Maroon cotton kurti — description v2' },
      { say: 'Copy it ready for the product page' },
    ],
  ],

  aiimage: [
    [
      { say: 'Write the subject of the poster image', example: 'Woman wearing a maroon cotton kurti, smiling, boutique background' },
      { say: 'Add the style', example: 'Bright product photography, natural light' },
      { say: 'Say what must NOT appear', example: 'No text, no logo, no extra people' },
    ],
    [
      { say: 'Set the aspect ratio for the poster', example: 'Portrait 4:5 for Instagram' },
      { say: 'Keep empty space at the top for the headline' },
      { say: 'Place the model on the right third of the frame' },
    ],
    [
      { say: 'Generate the first set of variations' },
      { say: 'Generate one more set with a saree instead of a kurti' },
      { say: 'Shortlist the 2 cleanest images' },
    ],
    [
      { say: 'Check the image has no copied brand or logo' },
      { say: 'Check hands, face and fabric look natural' },
      { say: 'Add the AI-generated label note for the poster', example: 'Image: AI-generated illustration' },
    ],
    [
      { say: 'Pick the final image for the sale poster' },
      { say: 'Check headline space is still empty', example: 'Space for: Festival Kurtis ₹999' },
      { say: 'Save the final image to the poster project' },
    ],
  ],

  aicompare: [
    [
      { say: 'Filter tools by the content category' },
      { say: 'Filter tools by the image category' },
      { say: 'Filter tools by the automation category' },
    ],
    [
      { say: 'Select 3 tools to compare side by side' },
      { say: 'Compare their main features row by row' },
      { say: 'Note which tool fits Kavya Clothing best for content' },
    ],
    [
      { say: 'Check the monthly price of each tool' },
      { say: 'Check what the free tier allows' },
      { say: 'Add the total monthly cost of your stack', example: 'Keep the stack under ₹1,500/month' },
    ],
    [
      { say: 'Start the recommendation quiz' },
      { say: 'Answer with Kavya needs', example: 'Daily captions, poster images, WhatsApp follow-ups' },
      { say: 'Read the recommended stack' },
    ],
    [
      { say: 'Present the final stack with one reason per tool' },
      { say: 'State the total monthly cost' },
      { say: 'Name the first tool Kavya should start with' },
    ],
  ],

  promptstudio: [
    [
      { say: 'Set the role', example: 'You are an SEO copywriter for Indian clothing stores' },
      { say: 'Add the context', example: 'Kavya Clothing, Coimbatore, cotton kurtis and sarees, ₹500–₹2,000' },
      { say: 'Write the task', example: 'Write an SEO product description for {{product}}' },
    ],
    [
      { say: 'Set the audience', example: 'Women 22–40 buying daily-wear kurtis online' },
      { say: 'Set the tone', example: 'Simple, honest, no hype' },
      { say: 'Set the output format', example: 'Title, 80-word description, 3 bullet benefits' },
    ],
    [
      { say: 'Add constraints', example: 'Use keyword {{keyword}} twice. Never invent discounts.' },
      { say: 'Add the variables', example: '{{product}} {{price}} {{sizes}} {{keyword}}' },
      { say: 'Add one few-shot example of a good output', example: 'Example: Maroon Cotton Kurti — soft daily wear…' },
    ],
    [
      { say: 'Fill the variables with a real product', example: 'product: cotton saree, price: ₹1,299, keyword: cotton saree online' },
      { say: 'Run the simulated test output' },
      { say: 'Check the keyword and price appear correctly' },
    ],
    [
      { say: 'Name the prompt', example: 'SEO product description — Kavya v1' },
      { say: 'Save it as version 1' },
      { say: 'Note what to improve in v2', example: 'Add size-chart line' },
    ],
  ],

  prompteval: [
    [
      { say: 'Open the 8 test cases' },
      { say: 'Read one case fully — input and expected output', example: 'Input: kurti ₹999 → output must show price and COD' },
      { say: 'Check the cases cover price, size and offer questions' },
    ],
    [
      { say: 'Run variant A on all cases' },
      { say: 'Run variant B on all cases' },
      { say: 'Wait for both runs to finish before judging' },
    ],
    [
      { say: 'Compare the rubric scores of A and B' },
      { say: 'Find the lowest-scoring case', example: 'Case 5 — wrong size range' },
      { say: 'Note which variant wins on accuracy' },
    ],
    [
      { say: 'Flag any output with an invented claim', example: '“Free delivery” — not in the input: hallucination' },
      { say: 'Flag any wrong price or size' },
      { say: 'Count hallucinations per variant' },
    ],
    [
      { say: 'Decide: ship the better variant or fix first' },
      { say: 'Write the one fix needed before shipping', example: 'Add constraint: never invent delivery offers' },
      { say: 'Record the ship-gate decision' },
    ],
  ],

  promptcatalogue: [
    [
      { say: 'Search the catalogue for WhatsApp prompts', example: 'WhatsApp offer message' },
      { say: 'Filter by module', example: 'Module: WhatsApp Marketing' },
      { say: 'Search for one Google Ads prompt too', example: 'RSA headlines' },
    ],
    [
      { say: 'Open the WhatsApp prompt preview' },
      { say: 'Read the variables it needs', example: '{{customer_name}} {{offer}} {{product}}' },
      { say: 'Check the sample output sounds like Kavya Clothing' },
    ],
    [
      { say: 'Fill the variables', example: 'customer_name: Priya, offer: kurtis from ₹999, product: cotton kurti' },
      { say: 'Preview the filled prompt' },
      { say: 'Fix any variable left blank' },
    ],
    [
      { say: 'Use the prompt and read the output' },
      { say: 'Check the output has no invented offer' },
      { say: 'Rate the prompt honestly', example: '4/5 — good, slightly long' },
    ],
    [
      { say: 'Save the prompt to your collection', example: 'Collection: Kavya WhatsApp' },
      { say: 'Add a tag so you can find it again', example: 'Tag: festival-offer' },
      { say: 'Confirm it appears in the collection' },
    ],
  ],

  promptlibrary: [
    [
      { say: 'Create a folder for Kavya prompts', example: 'Folder: Kavya Clothing' },
      { say: 'Create sub-folders by channel', example: 'SEO · Ads · WhatsApp · Social' },
      { say: 'Add tags you will reuse', example: 'kurti, festival, caption' },
    ],
    [
      { say: 'Add your best caption prompt', example: 'Instagram caption — kurti launch' },
      { say: 'Run the quality check on it' },
      { say: 'Fix the first quality warning', example: 'Add output length: under 40 words' },
    ],
    [
      { say: 'Save the current prompt as v1' },
      { say: 'Improve one line and save as v2', example: 'v2: add CTA “Comment KURTI”' },
      { say: 'Check both versions are listed' },
    ],
    [
      { say: 'Search your library by tag', example: 'Search: festival' },
      { say: 'Favourite the prompt you use most' },
      { say: 'Open the favourite and copy it' },
    ],
    [
      { say: 'Select the prompts for your portfolio' },
      { say: 'Export the portfolio file' },
      { say: 'Open the export and check names and versions show' },
    ],
  ],

  agentbuilder: [
    [
      { say: 'Add the trigger node', example: 'Trigger: new WhatsApp enquiry' },
      { say: 'Add the LLM node after the trigger' },
      { say: 'Connect trigger to LLM' },
    ],
    [
      { say: 'Write the agent role', example: 'Lead qualification assistant for Kavya Clothing' },
      { say: 'Write the goal', example: 'Find product, size and budget, then hand hot leads to the owner' },
      { say: 'Write the instructions', example: 'Ask one question at a time. Never promise a discount.' },
    ],
    [
      { say: 'Connect the product catalogue tool' },
      { say: 'Connect the knowledge base', example: 'Sizes, prices, COD and returns policy' },
      { say: 'Turn memory on for the conversation' },
    ],
    [
      { say: 'Add the human approval step before sending offers' },
      { say: 'Set what needs approval', example: 'Any price offer or payment link' },
      { say: 'Set the fallback reply', example: 'Our team will reply shortly on WhatsApp.' },
    ],
    [
      { say: 'Test the chat as a customer', example: 'Hi, do you have cotton kurtis in size L?' },
      { say: 'Check the agent asks size and budget' },
      { say: 'Open the trace and follow each node step' },
    ],
  ],

  modelconfig: [
    [
      { say: 'Pick the model for the marketing agent' },
      { say: 'Pick the provider' },
      { say: 'Note the cost per 1,000 requests' },
    ],
    [
      { say: 'Set temperature for steady replies', example: 'Temperature: 0.3' },
      { say: 'Set max tokens per reply', example: 'Max tokens: 300' },
      { say: 'Check the reply length still fits WhatsApp' },
    ],
    [
      { say: 'Set routing — simple questions to the small model' },
      { say: 'Set the fallback model if the first fails' },
      { say: 'Set the retry limit', example: 'Retry once, then fallback' },
    ],
    [
      { say: 'Set the monthly budget cap', example: '₹1,000/month' },
      { say: 'Turn PII masking on for phone numbers' },
      { say: 'Set the alert at 80% of budget' },
    ],
    [
      { say: 'Compare this setup with the high-cost option' },
      { say: 'Copy the config JSON' },
      { say: 'Paste it where the agent reads its settings' },
    ],
  ],

  workflowbuilder: [
    [
      { say: 'Add the form trigger node', example: 'Trigger: Kavya lead form submitted' },
      { say: 'Map the form fields', example: 'name, phone, product interest' },
      { say: 'Test the trigger with one sample lead' },
    ],
    [
      { say: 'Connect the sheet node to save the lead' },
      { say: 'Connect the AI classify node', example: 'Classify: kurti / saree / other + hot or cold' },
      { say: 'Connect the email node with a personalised template' },
    ],
    [
      { say: 'Add the condition branch', example: 'IF hot lead → notify owner now' },
      { say: 'Set the cold-lead path', example: 'Cold → add to weekly offers list' },
      { say: 'Check both branches connect to an output' },
    ],
    [
      { say: 'Set the owner notification', example: 'WhatsApp: New hot lead — Priya, kurti size L' },
      { say: 'Set the customer email subject', example: 'Thanks for your interest in Kavya Clothing' },
      { say: 'Turn error notification on' },
    ],
    [
      { say: 'Execute the workflow with the sample lead' },
      { say: 'Check the sheet row, email and notification all arrived' },
      { say: 'Open the logs and confirm every node succeeded' },
    ],
  ],

  apitester: [
    [
      { say: 'Set the method and endpoint', example: 'POST /leads' },
      { say: 'Add the auth header', example: 'Authorization: Bearer <token>' },
      { say: 'Write the JSON body', example: '{ "name": "Priya", "phone": "98XXXXXXXX", "interest": "cotton kurti" }' },
    ],
    [
      { say: 'Send the request' },
      { say: 'Read the status code', example: '201 Created' },
      { say: 'Read the response body and find the lead ID' },
    ],
    [
      { say: 'Trigger a 401 by removing the token, then read the error' },
      { say: 'Fix the auth header and resend' },
      { say: 'Trigger a 422 with a missing phone, then fix the body' },
    ],
    [
      { say: 'Set the webhook URL for new-lead events' },
      { say: 'Turn HMAC signing on and copy the secret safely' },
      { say: 'Send a test webhook and verify the signature' },
    ],
    [
      { say: 'Open request history' },
      { say: 'Find the successful 201 request' },
      { say: 'Save it as a reusable example', example: 'Saved: Create Kavya lead' },
    ],
  ],

  aianalytics: [
    [
      { say: 'Review channel KPIs for the last 12 weeks' },
      { say: 'Compare Meta and Google spend vs sales' },
      { say: 'Note the channel with rising cost per purchase', example: 'Meta CPA rising 3 weeks in a row' },
    ],
    [
      { say: 'Ask the AI about the anomaly', example: 'Why did Meta CPA spike in week 9?' },
      { say: 'Read the AI explanation and the data behind it' },
      { say: 'Check the spike against campaign changes that week' },
    ],
    [
      { say: 'Open the forecast for next month' },
      { say: 'Read the expected sales range' },
      { say: 'Note what happens if Meta budget stays the same' },
    ],
    [
      { say: 'Add the summary section to the client report' },
      { say: 'Add the anomaly and forecast sections' },
      { say: 'Write 2 recommendations', example: 'Refresh Meta creative; shift 20% budget to Google Search' },
    ],
    [
      { say: 'Preview the full report' },
      { say: 'Export the report file' },
      { say: 'Check charts and numbers show correctly in the export' },
    ],
  ],

  crmagent: [
    [
      { say: 'Open the 10 new leads with AI scores' },
      { say: 'Read the score reason for the top lead', example: 'Hot: asked price + size L + budget ₹1,000' },
      { say: 'Sort leads hot to cold' },
    ],
    [
      { say: 'Draft a personalised reply for the top lead', example: 'Hi Priya, size L maroon kurti is ₹999 with COD. Shall I book it?' },
      { say: 'Check the draft uses the right product and price' },
      { say: 'Remove any promise the shop cannot keep' },
    ],
    [
      { say: 'Open the approval queue' },
      { say: 'Approve the correct drafts' },
      { say: 'Edit or reject any draft with a wrong detail' },
    ],
    [
      { say: 'Set the next action for the hot lead', example: 'WhatsApp follow-up tomorrow 11 AM' },
      { say: 'Set next actions for the remaining leads' },
      { say: 'Check no lead is left without a next step' },
    ],
    [
      { say: 'Open the pipeline view' },
      { say: 'Check hot leads moved to the right stage' },
      { say: 'Note the total expected orders this week' },
    ],
  ],

  agentmonitor: [
    [
      { say: 'Filter runs by failed status' },
      { say: 'Note how many runs failed today' },
      { say: 'Open the most recent failed run' },
    ],
    [
      { say: 'Open the trace waterfall for that run' },
      { say: 'Find the slowest step in the trace' },
      { say: 'Find the step marked as error' },
    ],
    [
      { say: 'Read the error message', example: 'Catalogue tool timeout after 10s' },
      { say: 'Check if other failed runs show the same error' },
      { say: 'Write the root cause in one line' },
    ],
    [
      { say: 'Set an alert for failure rate', example: 'Alert if failures above 5% in 1 hour' },
      { say: 'Set an alert for cost spike', example: 'Alert if daily agent cost crosses ₹200' },
      { say: 'Save the alert rules' },
    ],
    [
      { say: 'Re-run the failed case after the fix' },
      { say: 'Check the run now succeeds in the trace' },
      { say: 'Confirm failure rate is back to normal' },
    ],
  ],

  agentsecurity: [
    [
      { say: 'Review what the agent is allowed to do', example: 'Read catalogue, draft replies — no payments' },
      { say: 'Remove any permission it does not need' },
      { say: 'Confirm send-message needs approval' },
    ],
    [
      { say: 'Set the approval policy', example: 'Owner approves offers, payment links and refunds' },
      { say: 'Set who can approve', example: 'Shop owner only' },
      { say: 'Set the approval timeout behaviour', example: 'No reply in 2 hours → send safe holding message' },
    ],
    [
      { say: 'Add the PII rule', example: 'Mask phone numbers in logs' },
      { say: 'Add the secret rule', example: 'Never show API keys or OTPs in chat' },
      { say: 'Test with a sample phone number and check masking' },
    ],
    [
      { say: 'Open the audit log' },
      { say: 'Find the last approved action and who approved it' },
      { say: 'Check no action ran without a log entry' },
    ],
    [
      { say: 'Find the kill switch' },
      { say: 'Test it — agent must stop replying at once' },
      { say: 'Turn the agent back on and confirm normal replies' },
    ],
  ],

  capstonelab: [
    [
      { say: 'Select the business for your project', example: 'Kavya Clothing, Coimbatore' },
      { say: 'Set the project goal', example: '100 enquiries and 30 orders in 30 days' },
      { say: 'Check the project checklist sections' },
    ],
    [
      { say: 'Finish the landing page section', example: 'Headline, offer, Shop Now CTA, lead form' },
      { say: 'Finish the SEO section', example: 'Target: cotton kurtis online, cotton saree online' },
      { say: 'Finish the social section', example: '7-day calendar with reel hooks' },
    ],
    [
      { say: 'Create the Google Search campaign', example: '₹650/day, Sales objective, kurti keywords' },
      { say: 'Create the Meta Sales campaign', example: '₹500/day, Kurtis + Sarees interests, Shop Now' },
      { say: 'Check both campaigns stay within budget' },
    ],
    [
      { say: 'Connect the welcome email flow' },
      { say: 'Connect the WhatsApp opt-in broadcast' },
      { say: 'Check analytics shows both campaign sources' },
    ],
    [
      { say: 'Build the lead agent with human approval' },
      { say: 'Connect the lead workflow automation' },
      { say: 'Write and export the final project report' },
    ],
  ],

  certpath: [
    [
      { say: 'Open the Associate path' },
      { say: 'Check the courses and labs inside it' },
      { say: 'Enrol in the path' },
    ],
    [
      { say: 'Start the first learn course' },
      { say: 'Finish the lesson and its check questions' },
      { say: 'Check course progress moves up' },
    ],
    [
      { say: 'Open the first lab in the path' },
      { say: 'Check your remaining lab credits before starting' },
      { say: 'Complete the lab task' },
    ],
    [
      { say: 'Check the skill badge you just earned' },
      { say: 'Claim the badge' },
      { say: 'View it on your profile' },
    ],
    [
      { say: 'Open your readiness score' },
      { say: 'Note the weakest area', example: 'Analytics — do one more GA4 lab' },
      { say: 'Pick the next course or lab to close the gap' },
    ],
  ],

  certexam: [
    [
      { say: 'Read the exam rules — 15 questions, pass at 70%' },
      { say: 'Check the timer before you start' },
      { say: 'Start the practice exam' },
    ],
    [
      { say: 'Answer the questions you know first' },
      { say: 'Flag hard questions to revisit', example: 'Flag: GA4 funnel question' },
      { say: 'Keep an eye on the timer as you go' },
    ],
    [
      { say: 'Open the review screen before submitting' },
      { say: 'Revisit every flagged question' },
      { say: 'Submit only when no question is blank' },
    ],
    [
      { say: 'Read your total score' },
      { say: 'Read domain scores and find the weakest domain', example: 'Weakest: Analytics & Measurement' },
      { say: 'Read explanations for the questions you got wrong' },
    ],
    [
      { say: 'Check certificate readiness against the 70% pass mark' },
      { say: 'Note 2 topics to revise', example: 'GA4 funnels, Meta placements' },
      { say: 'Decide: retake practice or attempt the full mock' },
    ],
  ],
};
