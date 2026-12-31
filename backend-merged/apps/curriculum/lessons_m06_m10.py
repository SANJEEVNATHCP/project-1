"""Lesson bodies and activities for Modules 06-10 (38 chapters).

Keys are (module number, chapter order) matching curriculum_phase1.py
(Modules 06-09) and curriculum_phase2.py (Module 10). All practice uses
the simulated tools (AdLab, MetaLab, MailLab, WhatsLab, CrmLab, Ga4Lab
and the AI tools workspace) with the practice business Kavya Clothing.
No real ad accounts, budgets or customer data are used.
"""

LESSONS = {
    # ------------------------------------------------------------------
    # Module 06 - Google Ads & Paid Search (AdLab)
    # ------------------------------------------------------------------
    (6, 1): {
        "body": (
            "What it is: Google Ads campaign creation means setting up a paid search campaign that shows your ad when people search on Google for words linked to your product. You choose the goal, location, language and daily budget before any ad runs.\n\n"
            "Why it matters: Search ads reach people who are already looking to buy, so they usually convert better than ads shown to cold audiences. A clear goal at the start decides every later setting.\n\n"
            "Example: Kavya Clothing wants online orders for cotton kurtis in Coimbatore. From its ₹20,000 monthly budget it gives Google Ads ₹8,000, about ₹267 per day. If one click costs ₹20, that buys roughly 13 clicks a day, so the goal and city must be narrow.\n\n"
            "Do it in simulator: Open AdLab, click Create campaign, choose Sales as the goal, select Search, set location to Coimbatore, language to English and Tamil, name it Kavya_Kurti_Search, and save as paused.\n\n"
            "Common mistake: Choosing a traffic goal when you actually want orders, then judging success by clicks instead of sales.\n\n"
            "Check yourself: What must you decide before creating a campaign? Answer: The goal, location, language and daily budget."
        ),
        "activity": "In AdLab, create a paused Search campaign for Kavya Clothing with a Sales goal, Coimbatore location and a daily budget taken from the ₹20,000 monthly plan. Screenshot the campaign summary.",
    },
    (6, 2): {
        "body": (
            "What it is: A campaign holds the budget and location, while ad groups inside it hold related keywords and ads. Campaign and ad group configuration means organising this structure so each ad group matches one product theme.\n\n"
            "Why it matters: Tight ad groups make ads more relevant to the search, which improves click-through rate and can lower click cost. One mixed ad group forces one generic ad to answer many different searches.\n\n"
            "Example: Kavya Clothing splits one campaign into three ad groups: Cotton Kurtis, Festive Sarees and Kids Wear. A person searching 'cotton kurti online' sees a kurti ad, not a saree ad, so the message matches the search exactly.\n\n"
            "Do it in simulator: In AdLab open your campaign, add three ad groups with clear names, set each ad group's status to paused, and check that no keyword theme appears in two ad groups.\n\n"
            "Common mistake: Putting every product into one ad group called General, which weakens relevance and makes results hard to read.\n\n"
            "Check yourself: What does an ad group contain? Answer: Related keywords and the ads written for that theme."
        ),
        "activity": "In AdLab, build three themed ad groups under your Kavya Clothing campaign and write one line explaining what belongs in each group and what does not.",
    },
    (6, 3): {
        "body": (
            "What it is: Keyword selection means choosing the search words that trigger your ad. Keywords have match types: broad matches loosely, phrase matches the meaning in order, and exact matches that search closely.\n\n"
            "Why it matters: Keywords decide who sees your ad and what each click costs. Buying intent words like 'buy cotton kurti online' usually convert better than learning words like 'what is a kurti'.\n\n"
            "Example: Kavya Clothing picks 10 exact and phrase keywords for kurtis instead of 200 broad ones. With ₹267 per day and ₹20 per click, focus protects the small budget from wasteful clicks.\n\n"
            "Do it in simulator: In AdLab open the Cotton Kurtis ad group, add keywords with match types, group them by intent, and remove any keyword that does not match the landing page.\n\n"
            "Common mistake: Adding hundreds of broad keywords on day one, then spending the whole budget on searches that never buy.\n\n"
            "Remember: start with a small, focused keyword list, read the actual search terms report every week, and promote converting searches into exact match keywords.\n\n"
            "Check yourself: Which keyword shows stronger buying intent, 'kurti designs' or 'buy kurti online'? Answer: 'Buy kurti online'."
        ),
        "activity": "In AdLab, add 8-12 keywords to one ad group using phrase and exact match, label each as buying or research intent, and delete the weakest two with a reason.",
    },
    (6, 4): {
        "body": (
            "What it is: Negative keyword configuration means listing words for which your ad must not show. If a search contains a negative keyword, Google skips your ad for that search.\n\n"
            "Why it matters: Negatives protect your budget from irrelevant clicks, such as job seekers, free downloads or wholesale buyers when you sell retail. Every saved click leaves money for real buyers.\n\n"
            "Example: Kavya Clothing sells kurtis online, so it adds negatives like jobs, free, wholesale, stitching course and PDF. If 20 of 100 clicks were irrelevant at ₹20 each, blocking them saves ₹400 for buyer clicks.\n\n"
            "Do it in simulator: In AdLab open Keywords, choose Negative keywords, add a shared list for jobs, free and wholesale terms, and apply it to the campaign.\n\n"
            "Common mistake: Adding a negative that also blocks good searches, such as blocking 'cotton' when your main product is cotton kurtis.\n\n"
            "Remember: build your negative list before launch, then review search terms weekly and add new negatives whenever irrelevant searches appear in the report.\n\n"
            "Check yourself: Why add 'jobs' as a negative keyword? Answer: So the ad does not show to people searching for work instead of products."
        ),
        "activity": "In AdLab, create a negative keyword list of at least 10 terms for Kavya Clothing, apply it at campaign level, and note one term you avoided blocking and why.",
    },
    (6, 5): {
        "body": (
            "What it is: A responsive search ad is an ad where you give several headlines and descriptions, and Google combines them to match each search. You also add the final URL of the landing page.\n\n"
            "Why it matters: More good headline choices let Google show the most relevant combination, which usually improves click-through rate. Clear prices, benefits and a call to action help the right people click.\n\n"
            "Example: For cotton kurtis, Kavya Clothing writes headlines like 'Cotton Kurtis From ₹699', 'Free Shipping Over ₹999' and 'Shop New Kurti Collection', with descriptions that mention sizes, easy returns and cash on delivery.\n\n"
            "Do it in simulator: In AdLab open one ad group, create a responsive search ad with at least 8 headlines and 3 descriptions, add the landing page URL, and check the ad strength meter.\n\n"
            "Common mistake: Repeating the same headline in different words, which gives Google nothing useful to combine.\n\n"
            "Remember: write headlines for different reasons to click, such as price, quality, delivery and returns, so Google can match the searcher's exact need.\n\n"
            "Check yourself: What does Google do with your headlines? Answer: It combines them in different ways to match each search."
        ),
        "activity": "In AdLab, write a responsive search ad with 8 varied headlines and 3 descriptions for one Kavya Clothing product, then pin the brand headline to position one.",
    },
    (6, 6): {
        "body": (
            "What it is: Budget configuration means setting how much a campaign may spend per day and choosing how bids are managed, such as maximising clicks or conversions within that budget.\n\n"
            "Why it matters: The daily budget controls speed of spending and learning. Too small a budget collects data slowly; too large a budget can waste money before you know which keywords work.\n\n"
            "Example: Kavya Clothing has ₹20,000 for the month. It gives Google Ads ₹8,000, which is ₹8,000 divided by 30, about ₹267 per day. At ₹20 per click that is roughly 13 clicks daily, or about 400 clicks in a month.\n\n"
            "Do it in simulator: In AdLab open campaign Settings, set the daily budget to ₹267, choose a bidding option, and use the budget planner to see estimated clicks.\n\n"
            "Common mistake: Setting a daily budget equal to the full monthly amount, so the month's money can finish in a few days.\n\n"
            "Remember: keep a small reserve from the monthly budget for testing new keywords, instead of committing every rupee to the first campaign structure.\n\n"
            "Check yourself: A monthly budget of ₹9,000 equals what daily budget? Answer: ₹9,000 divided by 30, which is ₹300 per day."
        ),
        "activity": "In AdLab, split Kavya Clothing's ₹20,000 across channels, set the Google Ads daily budget from your split, and show the monthly-to-daily calculation in your notes.",
    },
    (6, 7): {
        "body": (
            "What it is: Campaign performance simulation means running your campaign against simulated search traffic and reading impressions, clicks, cost, conversions and cost per conversion before real money is involved.\n\n"
            "Why it matters: Simulation shows which keywords and ads earn orders and which only spend. You learn to pause waste and shift budget using evidence, not feelings.\n\n"
            "Example: In one simulated week Kavya Clothing spends ₹1,800, gets 90 clicks and 6 orders. Cost per click is ₹1,800 divided by 90, which is ₹20. Cost per order is ₹1,800 divided by 6, which is ₹300, so each order must earn more than ₹300 profit.\n\n"
            "Do it in simulator: In AdLab run the performance simulation for seven days, sort keywords by cost per conversion, pause the worst keyword, and record what changed.\n\n"
            "Common mistake: Judging a campaign after one day or a few clicks, when the numbers are too small to trust.\n\n"
            "Remember: compare results over the same number of days each time, so weekday and weekend behaviour do not distort your decision.\n\n"
            "Check yourself: Spend is ₹2,000 and orders are 8. What is cost per order? Answer: ₹2,000 divided by 8, which is ₹250."
        ),
        "activity": "Run a seven-day simulation in AdLab, calculate CPC and cost per order from the results, and write two changes you would make with the numbers as proof.",
    },
    # ------------------------------------------------------------------
    # Module 07 - Meta Ads & Social Media Advertising (MetaLab)
    # ------------------------------------------------------------------
    (7, 1): {
        "body": (
            "What it is: Meta campaign creation means setting up ads for Facebook and Instagram in a structure of campaign, ad set and ad. The campaign holds the objective, the ad set holds audience and budget, and the ad holds the creative.\n\n"
            "Why it matters: The objective tells Meta what result to optimise for, such as sales, leads or traffic. Choosing the wrong objective brings cheap clicks that never buy.\n\n"
            "Example: Kavya Clothing gives Meta Ads ₹7,000 of its ₹20,000 monthly budget, about ₹233 per day. It chooses a Sales objective for kurtis, so Meta looks for people likely to purchase, not only to like the post.\n\n"
            "Do it in simulator: Open MetaLab, click Create, choose Sales, name the campaign Kavya_Kurti_Sales, set a daily budget of ₹233, and keep everything paused while you build.\n\n"
            "Common mistake: Boosting a post with an engagement objective and then expecting direct orders from it.\n\n"
            "Remember: name campaigns clearly with product, objective and month, so results are easy to find and compare when you review performance later.\n\n"
            "Check yourself: Which level holds the audience and budget? Answer: The ad set level."
        ),
        "activity": "In MetaLab, create a paused Sales campaign for Kavya Clothing with one ad set and a daily budget derived from the ₹20,000 monthly plan. Screenshot the structure.",
    },
    (7, 2): {
        "body": (
            "What it is: Audience targeting means choosing who sees your ad by location, age, gender, language and placements. It defines the pool of people Meta can show your ad to.\n\n"
            "Why it matters: A well-sized audience matches your real buyers and your budget. Too broad wastes money on people who will never buy; too narrow makes delivery slow and costly.\n\n"
            "Example: Kavya Clothing targets women aged 25-44 in Coimbatore and nearby towns for cotton kurtis, instead of all India aged 18-65. With ₹233 per day, a focused audience of a few lakh people is easier to reach repeatedly.\n\n"
            "Do it in simulator: In MetaLab open the ad set, set location, age and gender, choose placements, and watch the estimated audience size change as you adjust.\n\n"
            "Common mistake: Targeting everyone in India on a small budget, so the ad is seen once by many people and remembered by none.\n\n"
            "Remember: check audience size against daily budget; a focused audience seen a few times usually beats a huge audience seen only once.\n\n"
            "Check yourself: Why can a very narrow audience raise costs? Answer: Fewer people compete for delivery, so reaching them costs more and delivery slows."
        ),
        "activity": "In MetaLab, build an audience for one Kavya Clothing product with location, age and placements, and record the estimated size and one reason for each choice.",
    },
    (7, 3): {
        "body": (
            "What it is: Interest-based audience simulation means adding interests, such as ethnic wear, online shopping or specific fashion topics, so Meta shows ads to people whose activity suggests those interests.\n\n"
            "Why it matters: Interests help a new business with no customer list find likely buyers. Stacking related interests, or narrowing with 'must also match', can sharpen the audience.\n\n"
            "Example: Kavya Clothing tests two ad sets: one with ethnic wear and kurti interests, another with online shopping and fashion sale interests. Each gets about ₹115 per day from the ₹233 daily budget, and the better cost per order wins more budget later.\n\n"
            "Do it in simulator: In MetaLab duplicate your ad set, add different interest groups to each, run the simulation, and compare reach, clicks and cost per result.\n\n"
            "Common mistake: Adding twenty unrelated interests into one ad set, so you never learn which interest actually worked.\n\n"
            "Remember: interests describe likely behaviour, not certainty, so always judge interest ad sets by orders and cost per result, not by reach.\n\n"
            "Check yourself: Why test interests in separate ad sets? Answer: So you can see which interest group performs better and move budget to it."
        ),
        "activity": "In MetaLab, create two interest-based ad sets for Kavya Clothing, simulate both, and write which one you would fund next and why, using cost per result.",
    },
    (7, 4): {
        "body": (
            "What it is: A lookalike audience is built by Meta from a source audience, such as past buyers or website visitors. Meta finds new people who share similar patterns with that source.\n\n"
            "Why it matters: Lookalikes help you find new buyers who resemble your best customers, which is usually stronger than guessing interests. A small percentage lookalike is closer to the source; a larger one is broader.\n\n"
            "Example: Kavya Clothing uploads a simulated list of 300 past buyers, with permission, and creates a 1 percent lookalike for India. That audience is then tested with ₹150 per day against the interest audience.\n\n"
            "Do it in simulator: In MetaLab open Audiences, choose the simulated buyer source, create a 1 percent lookalike, attach it to a new ad set, and simulate delivery.\n\n"
            "Common mistake: Building a lookalike from all page visitors including accidental clicks, instead of real buyers or strong leads.\n\n"
            "Remember: refresh the source audience as new buyers arrive, because an old source slowly stops resembling your current best customers.\n\n"
            "Check yourself: What makes a lookalike audience strong? Answer: A good source audience of real buyers with similar patterns."
        ),
        "activity": "In MetaLab, create a 1 percent lookalike from the simulated buyer source, run it in its own ad set, and compare its cost per result with your interest ad set.",
    },
    (7, 5): {
        "body": (
            "What it is: Retargeting means showing ads to people who already visited your website, viewed a product or added to cart but did not buy. These warm audiences already know your brand.\n\n"
            "Why it matters: Most visitors do not buy on the first visit. A reminder ad with the viewed product, a review or a small offer can bring them back at a lower cost than finding new people.\n\n"
            "Example: Kavya Clothing retargets product viewers from the last 30 days with a carousel of kurtis they viewed. From its ₹7,000 Meta budget it keeps ₹1,500 for retargeting, about ₹50 per day, because this audience is small but valuable.\n\n"
            "Do it in simulator: In MetaLab create a custom audience of simulated product viewers, exclude recent buyers, build a retargeting ad set, and set a frequency cap.\n\n"
            "Common mistake: Retargeting people who already bought the same product, which wastes money and annoys customers.\n\n"
            "Remember: keep retargeting messages helpful and limited, showing the viewed product and one clear reason to return, not the same ad all day.\n\n"
            "Check yourself: Who should be excluded from a retargeting ad set? Answer: People who already purchased, at least for that product."
        ),
        "activity": "In MetaLab, build a 30-day product-viewer retargeting audience for Kavya Clothing, exclude buyers, and write the reminder ad copy you would show them.",
    },
    (7, 6): {
        "body": (
            "What it is: Advertisement creative development means making the image or video, headline, primary text and call-to-action button that people actually see and click.\n\n"
            "Why it matters: On Meta, creative decides whether people stop scrolling. A clear product photo, one benefit and an honest price usually beat a crowded design with five messages.\n\n"
            "Example: Kavya Clothing makes a short video of a kurti being worn, with text 'Cotton Kurtis From ₹699' and a Shop Now button. A second version shows three colours side by side, so both can be tested fairly.\n\n"
            "Do it in simulator: In MetaLab open the ad level, add creative, write primary text under 125 characters, add a headline and CTA, and preview it in Feed, Stories and Reels placements.\n\n"
            "Common mistake: Using a blurry image with tiny text that cannot be read on a phone, where most people see the ad.\n\n"
            "Remember: the first two seconds of a video and the top line of text decide whether people stop, so put the product and benefit first.\n\n"
            "Check yourself: What three parts make up a Meta ad creative? Answer: The visual, the text and headline, and the call-to-action button."
        ),
        "activity": "In MetaLab, build two creatives for one Kavya Clothing product with different visuals but the same offer, and preview both in mobile placements before saving.",
    },
    (7, 7): {
        "body": (
            "What it is: A/B testing means running two versions of an ad, audience or placement and comparing results fairly. Only one main variable changes, so you know what caused the difference.\n\n"
            "Why it matters: Opinions about ads are often wrong. A controlled test replaces guessing with evidence and tells you where the next rupee should go.\n\n"
            "Example: Kavya Clothing tests two kurti videos with the same audience and ₹115 per day each for four days. Version A gets orders at ₹280 each and Version B at ₹190 each, so B receives the budget, while A is paused.\n\n"
            "Do it in simulator: In MetaLab open Experiments, choose the variable to test, split the budget equally, set the test period, and read the result only after enough results arrive.\n\n"
            "Common mistake: Changing the image, text, audience and budget together, then having no idea which change helped.\n\n"
            "Remember: decide the winner by cost per result after enough data, not by likes or early clicks in the first few hours.\n\n"
            "Check yourself: In an A/B test, how many main variables should change? Answer: One, so the result can be explained."
        ),
        "activity": "In MetaLab, set up an A/B test changing only the creative for Kavya Clothing, state your success metric before running it, and record the winner with numbers.",
    },
    (7, 8): {
        "body": (
            "What it is: Campaign performance analysis means reading Meta results such as reach, impressions, clicks, click-through rate, cost per click, purchases and cost per purchase, then deciding what to scale, fix or stop.\n\n"
            "Why it matters: Numbers show where the funnel breaks. Good clicks with no orders point to the landing page or price; few clicks point to weak creative or audience.\n\n"
            "Example: Kavya Clothing spends ₹3,500 in 15 days, gets 175 clicks and 14 orders. Cost per click is ₹3,500 divided by 175, which is ₹20. Cost per order is ₹3,500 divided by 14, which is ₹250, so the campaign continues if profit per order is higher.\n\n"
            "Do it in simulator: In MetaLab open Ads Manager reporting, add CTR, CPC and cost per purchase columns, sort ad sets by cost per purchase, and note one scale and one stop decision.\n\n"
            "Common mistake: Celebrating cheap clicks while ignoring orders, even though the objective was sales.\n\n"
            "Remember: read results at ad set level before campaign level, because one strong ad set can hide another that is quietly wasting budget.\n\n"
            "Check yourself: Spend is ₹2,400 and purchases are 12. What is cost per purchase? Answer: ₹2,400 divided by 12, which is ₹200."
        ),
        "activity": "In MetaLab, analyse your simulated campaign, calculate CPC and cost per purchase, and write one scale, one fix and one stop decision with supporting numbers.",
    },
}

LESSONS.update({
    # ------------------------------------------------------------------
    # Module 08 - Email, WhatsApp & Lead Marketing
    # (MailLab, WhatsLab, CrmLab)
    # ------------------------------------------------------------------
    (8, 1): {
        "body": (
            "What it is: Lead form creation means building a short form that collects a visitor's name, phone or email and their interest, in exchange for something useful like a catalogue, price list or discount code. The form must ask only for details you truly need.\n\n"
            "Why it matters: A form is where anonymous visitors become leads you can follow up with. Every extra field reduces completions, so short forms with a clear benefit usually collect more quality leads.\n\n"
            "Example: Kavya Clothing offers a festive collection catalogue. Its form asks for name, WhatsApp number, city and product interest, plus an unticked consent box saying 'Yes, send me offers and updates on WhatsApp and email.' Out of 200 visitors, 36 submit, an 18 percent conversion rate.\n\n"
            "Do it in simulator: In CrmLab open Lead Forms, add the four fields, write the consent line with an empty checkbox, connect the form to a landing page, and submit a test lead to check it is saved.\n\n"
            "Common mistake: Pre-ticking the consent box or hiding it, so people receive messages they never agreed to. Consent must be clear, specific and freely given.\n\n"
            "Check yourself: Why keep a lead form short? Answer: Fewer fields mean more people finish it, while still giving you enough detail to follow up."
        ),
        "activity": "In CrmLab, build a lead form for Kavya Clothing with four fields and a clear unticked consent checkbox, submit a test lead, and confirm it appears in the leads list.",
    },
    (8, 2): {
        "body": (
            "What it is: Email template creation means designing a reusable email layout with your logo, headline, image, body text, one clear call-to-action button and a footer with your business address and an unsubscribe link.\n\n"
            "Why it matters: A clean template builds trust and makes every campaign faster to produce. Most emails are opened on phones, so the design must read well on a small screen with large, tappable buttons.\n\n"
            "Example: Kavya Clothing builds a template with a festive banner, three product blocks with prices, and one Shop Now button. The footer shows the shop address and 'Unsubscribe' clearly, so anyone can stop emails in one click.\n\n"
            "Do it in simulator: In MailLab open Templates, choose a mobile-friendly layout, add logo, headline, image and button, write alt text for images, and send a test email to yourself.\n\n"
            "Common mistake: Sending one big image with no real text, which many email apps block, leaving readers with a blank message.\n\n"
            "Remember: test the template in light and dark mode and on a small phone screen, because many subscribers will read it that way.\n\n"
            "Check yourself: What two things must every marketing email footer contain? Answer: The business identity or address and a working unsubscribe link."
        ),
        "activity": "In MailLab, create a reusable Kavya Clothing email template with one CTA and an unsubscribe footer, then check the mobile preview and send yourself a test.",
    },
    (8, 3): {
        "body": (
            "What it is: Email campaign configuration means setting up one email send: choosing the opted-in audience, subject line, preview text, sender name, send time and tracking, then reviewing everything before sending.\n\n"
            "Why it matters: Good configuration decides whether the email is opened and trusted. A clear sender name and honest subject line protect your sender reputation and keep emails out of junk folders.\n\n"
            "Example: Kavya Clothing sends a festive sale email only to 1,200 subscribers who opted in. The subject is 'Festive Kurtis From ₹699 - Ends Sunday', the sender is 'Kavya Clothing', and it is scheduled for 10 AM, when past campaigns were opened most.\n\n"
            "Do it in simulator: In MailLab create a campaign, select the opted-in segment, write subject and preview text, set sender details, enable open and click tracking, and use the pre-send checklist.\n\n"
            "Common mistake: Writing a misleading subject like 'You won a prize' for a normal sale, which breaks trust and can trigger complaints.\n\n"
            "Remember: send to a small test group first when the list is large, check opens and complaints, then release the campaign to everyone.\n\n"
            "Check yourself: Who should receive a marketing email campaign? Answer: Only people who gave clear opt-in consent for marketing emails."
        ),
        "activity": "In MailLab, configure a complete campaign for Kavya Clothing to an opted-in segment, complete the pre-send checklist, and schedule it without sending to real contacts.",
    },
    (8, 4): {
        "body": (
            "What it is: Customer segmentation means dividing your contact list into groups by interest, behaviour or value, such as new subscribers, past buyers, product viewers or people interested in sarees versus kurtis.\n\n"
            "Why it matters: Relevant messages get more opens, clicks and orders, and fewer unsubscribes. Sending every offer to everyone trains people to ignore you, even when the offer would have suited some of them.\n\n"
            "Example: Kavya Clothing segments 1,200 subscribers into 500 kurti buyers, 400 saree viewers and 300 new subscribers. The saree group gets a saree email first, while new subscribers get a welcome offer, so each message matches known interest.\n\n"
            "Do it in simulator: In CrmLab open Segments, build three segments using tags and purchase history, check the counts, and attach each segment to a matching MailLab campaign.\n\n"
            "Common mistake: Buying or borrowing a contact list to make segments look bigger. Those people never opted in to hear from you.\n\n"
            "Remember: update segments as behaviour changes, moving buyers out of new-subscriber groups and into groups that match what they actually purchased.\n\n"
            "Check yourself: What is the main benefit of segmentation? Answer: Each group receives messages relevant to its interest, improving response and reducing unsubscribes."
        ),
        "activity": "In CrmLab, create three segments for Kavya Clothing from tags and behaviour, record each count, and write the different message angle you would send to each.",
    },
    (8, 5): {
        "body": (
            "What it is: Automated email sequences are a series of emails sent automatically after a trigger, such as subscribing, abandoning a cart or making a first purchase. Each email has a delay, a purpose and one call to action.\n\n"
            "Why it matters: Automation follows up at the right moment without manual work, while the customer's interest is still fresh. A welcome sequence also sets expectations and introduces your best products.\n\n"
            "Example: When someone joins Kavya Clothing's list, email one welcomes them with a 10 percent code, email two on day three shows best-selling kurtis, and email three on day six shares customer reviews. If they buy, the sequence stops and a thank-you email begins.\n\n"
            "Do it in simulator: In MailLab open Automations, choose the welcome trigger, add three emails with delays, set the exit rule for buyers, and test the full flow with a test contact.\n\n"
            "Common mistake: Sending daily automated emails with no exit rule, so even buyers keep receiving 'please buy' messages.\n\n"
            "Check yourself: Why should a welcome sequence stop after a purchase? Answer: The goal is met, and continuing sales pressure messages annoys a new customer."
        ),
        "activity": "In MailLab, build a three-email welcome sequence for Kavya Clothing with delays and a buyer exit rule, then run a test contact through the whole flow.",
    },
    (8, 6): {
        "body": (
            "What it is: WhatsApp message configuration means preparing approved message templates and opt-in based broadcasts for WhatsApp, with clear sender identity, useful content and an easy way to stop messages.\n\n"
            "Why it matters: WhatsApp messages are read quickly, which makes them powerful and sensitive. People must explicitly opt in first, and every marketing message must respect that consent or trust and the account itself are at risk.\n\n"
            "Example: Kavya Clothing messages only customers who ticked the WhatsApp consent box. The template says: 'Hi {{name}}, festive kurtis from ₹699 are live. View the collection: {{link}}. Reply STOP to opt out.' It is sent once for the sale, not every day.\n\n"
            "Do it in simulator: In WhatsLab create a template with variables for name and link, add the opt-out line, select only the opted-in segment, and preview the message on a phone screen.\n\n"
            "Common mistake: Messaging numbers collected from bills, groups or purchased lists without marketing consent, then sending repeated offers.\n\n"
            "Check yourself: What must happen before a business sends WhatsApp marketing messages? Answer: The customer must give clear opt-in consent for those messages."
        ),
        "activity": "In WhatsLab, create an approved-style template for Kavya Clothing with an opt-out line, select only opted-in contacts, and document where their consent came from.",
    },
    (8, 7): {
        "body": (
            "What it is: Follow-up automation means planned, automatic follow-ups after a lead arrives: an instant thank-you, a helpful message after a day, and a reminder later, across email or WhatsApp according to the consent given.\n\n"
            "Why it matters: Leads go cold quickly. Fast, polite follow-up answers questions while interest is high, and automation ensures no lead is forgotten when the team is busy.\n\n"
            "Example: A lead asks Kavya Clothing for the festive catalogue. Instantly she receives it on WhatsApp, the next day a short email shows best sellers, and after three days one gentle reminder arrives. If she replies or buys, automation pauses and a human continues.\n\n"
            "Do it in simulator: In CrmLab open Follow-up Flows, set the new-lead trigger, add timed email and WhatsApp steps using opted-in channels only, add stop conditions for replies and purchases, and test it.\n\n"
            "Common mistake: Automating many messages with no stop condition, so a customer who already replied or bought keeps getting reminders.\n\n"
            "Remember: every automated step should add value, such as the catalogue, sizing help or reviews, rather than repeating the same sales request.\n\n"
            "Check yourself: When should automated follow-up stop? Answer: When the person replies, buys, or opts out."
        ),
        "activity": "In CrmLab, build a three-step follow-up flow for new Kavya Clothing leads with reply, purchase and opt-out stop conditions, and test it end to end.",
    },
    # ------------------------------------------------------------------
    # Module 09 - Marketing Analytics & Reporting (Ga4Lab)
    # ------------------------------------------------------------------
    (9, 1): {
        "body": (
            "What it is: GA4 data analysis means reading Google Analytics 4 reports about users, sessions, engagement, events and conversions on your website or app, to understand what visitors actually do.\n\n"
            "Why it matters: Opinions tell you what you hope happened; GA4 shows what did happen. It reveals which pages attract buyers, where people drop off, and whether campaigns bring engaged visitors or only clicks.\n\n"
            "Example: Kavya Clothing sees 4,000 sessions in a month, 2,600 engaged sessions and 120 purchases. Engagement rate is 2,600 divided by 4,000, which is 65 percent. The kurti category page drives most purchases, so it receives more promotion.\n\n"
            "Do it in simulator: In Ga4Lab open Reports, set the date range to 28 days, check users, sessions, engagement rate and conversions, then compare with the previous period.\n\n"
            "Common mistake: Looking only at total users and celebrating growth, while conversions and revenue are actually falling.\n\n"
            "Remember: annotate big changes, such as a sale or website update, so future readers know why the numbers suddenly moved that week.\n\n"
            "Check yourself: What does engagement rate measure? Answer: The percentage of sessions where visitors meaningfully interacted with the site."
        ),
        "activity": "In Ga4Lab, analyse 28 days of Kavya Clothing data, record users, sessions, engagement rate and conversions, and write two findings with the numbers behind them.",
    },
    (9, 2): {
        "body": (
            "What it is: Traffic source analysis means breaking visitors down by where they came from, such as organic search, paid search, social, email or direct, using source and medium in analytics.\n\n"
            "Why it matters: Each channel costs different money and brings different quality. Source analysis shows which channels deserve more budget and which only look busy.\n\n"
            "Example: Kavya Clothing gets 1,500 sessions from organic search with 60 orders, and 800 sessions from paid social with 16 orders. Organic converts at 4 percent, paid social at 2 percent, so SEO content deserves continued investment alongside ads.\n\n"
            "Do it in simulator: In Ga4Lab open Traffic acquisition, sort by sessions, add conversions, and compare conversion rate by source and medium for the same date range.\n\n"
            "Common mistake: Judging a channel by sessions alone, without checking whether those visitors bought or enquired.\n\n"
            "Remember: compare channels over the same date range and check both new and returning users, because some channels mainly bring people back.\n\n"
            "Check yourself: A channel brings 1,000 sessions and 30 orders. What is its conversion rate? Answer: 30 divided by 1,000, which is 3 percent."
        ),
        "activity": "In Ga4Lab, compare Kavya Clothing traffic by source and medium, calculate conversion rate for the top three channels, and recommend where budget should shift.",
    },
    (9, 3): {
        "body": (
            "What it is: Landing page analysis means studying the first page visitors arrive on: how many arrive, how many engage, how many convert, and how fast the page loads on mobile.\n\n"
            "Why it matters: Ads and posts only bring people to the door; the landing page must convince them. A weak page wastes every rupee spent bringing traffic to it.\n\n"
            "Example: Kavya Clothing's kurti landing page gets 1,000 sessions and 45 orders, a 4.5 percent conversion rate. The saree page gets 1,000 sessions and 15 orders, only 1.5 percent, so its headline, images and price display are fixed first.\n\n"
            "Do it in simulator: In Ga4Lab open Landing page report, sort by sessions, compare engagement and conversions per page, and note the weakest high-traffic page.\n\n"
            "Common mistake: Sending all ad traffic to the home page, where visitors must search for the product the ad promised.\n\n"
            "Remember: check landing pages on a real phone size, since slow loading and hidden buttons often explain poor conversion better than traffic quality.\n\n"
            "Check yourself: Two pages get equal traffic but one converts three times better. What do you do? Answer: Study and copy its strengths, and fix or redirect the weaker page."
        ),
        "activity": "In Ga4Lab, rank Kavya Clothing landing pages by sessions and conversion rate, then write three specific fixes for the weakest high-traffic page.",
    },
    (9, 4): {
        "body": (
            "What it is: UTM link creation means adding tracking tags to a URL so analytics can identify the campaign. The main tags are utm_source, utm_medium and utm_campaign, with optional content and term tags.\n\n"
            "Why it matters: Without UTM tags, clicks from Instagram posts, WhatsApp broadcasts and email buttons blur together. With them, every campaign's traffic and orders can be measured separately.\n\n"
            "Example: Kavya Clothing shares a festive link on WhatsApp tagged utm_source=whatsapp, utm_medium=broadcast and utm_campaign=festive_kurti. In GA4 it can then see exactly how many sessions and orders that broadcast produced.\n\n"
            "Do it in simulator: In Ga4Lab open the UTM Builder, enter the landing page URL and the three main tags in lowercase with underscores, copy the final link, and test that it opens correctly.\n\n"
            "Common mistake: Using different spellings like WhatsApp, whatsapp and WA for the same source, which splits one channel into three reports.\n\n"
            "Remember: keep a shared UTM naming sheet for the whole team, so every link follows the same source, medium and campaign style.\n\n"
            "Check yourself: Which UTM tag names the campaign? Answer: utm_campaign, for example utm_campaign=festive_kurti."
        ),
        "activity": "In Ga4Lab, build UTM links for Kavya Clothing's email, WhatsApp and Instagram festive posts using one consistent naming style, and save them in a tracking sheet.",
    },
    (9, 5): {
        "body": (
            "What it is: CTR, CPC and conversion calculations measure ad response. CTR is click-through rate, CPC is cost per click, and conversion rate is the share of clicks or sessions that become orders or leads.\n\n"
            "Why it matters: These three numbers diagnose different problems. Low CTR suggests weak ad or targeting, high CPC suggests costly competition or low relevance, and low conversion rate suggests a landing page or offer problem.\n\n"
            "Example: Kavya Clothing's ad gets 20,000 impressions and 400 clicks, so CTR equals clicks divided by impressions: 400 divided by 20,000, which is 2 percent. Spend is ₹8,000, so CPC equals spend divided by clicks: ₹8,000 divided by 400, which is ₹20. Orders are 20, so conversion rate is 20 divided by 400, which is 5 percent, and CPA, cost per acquisition, is ₹8,000 divided by 20, which is ₹400.\n\n"
            "Do it in simulator: In Ga4Lab open the Metrics Calculator, enter impressions, clicks, spend and conversions, and verify CTR, CPC, conversion rate and CPA by hand.\n\n"
            "Common mistake: Mixing up CTR and conversion rate; CTR uses impressions, conversion rate uses clicks or sessions.\n\n"
            "Check yourself: Impressions are 10,000 and clicks are 250. What is CTR? Answer: 250 divided by 10,000, which is 2.5 percent."
        ),
        "activity": "Using Ga4Lab figures for Kavya Clothing, calculate CTR, CPC, conversion rate and CPA in a table, showing each formula and result.",
    },
    (9, 6): {
        "body": (
            "What it is: ROAS and ROI calculations measure money returned. ROAS is return on ad spend: revenue divided by ad spend. ROI is return on investment: profit divided by total cost, usually shown as a percentage.\n\n"
            "Why it matters: Clicks and orders do not pay bills; profitable revenue does. ROAS shows how hard ad money works, while ROI includes product and other costs, giving the fuller picture.\n\n"
            "Example: Kavya Clothing spends ₹20,000 on ads in a month and earns ₹80,000 revenue from those campaigns. ROAS equals ₹80,000 divided by ₹20,000, which is 4, written as 4x or 400 percent. If product and delivery costs are ₹40,000, total cost is ₹60,000, profit is ₹20,000, and ROI equals ₹20,000 divided by ₹60,000, about 33 percent.\n\n"
            "Do it in simulator: In Ga4Lab open the ROAS and ROI calculator, enter ad spend, revenue and other costs for one campaign, and compare ROAS with ROI.\n\n"
            "Common mistake: Calling revenue profit. A high ROAS can still lose money if product costs and discounts are ignored.\n\n"
            "Check yourself: Ad spend is ₹5,000 and revenue is ₹15,000. What is ROAS? Answer: ₹15,000 divided by ₹5,000, which is 3x."
        ),
        "activity": "For Kavya Clothing's ₹20,000 monthly spend, calculate ROAS from campaign revenue and ROI after product costs, then state whether the month was truly profitable.",
    },
    (9, 7): {
        "body": (
            "What it is: Dashboard creation means building one visual page that shows your key metrics together, such as sessions, conversion rate, revenue, ad spend, CPA and ROAS, updated for a chosen date range.\n\n"
            "Why it matters: A dashboard saves time and prevents cherry-picking. When the same agreed numbers are seen every week, decisions become faster and arguments about whose numbers are right disappear.\n\n"
            "Example: Kavya Clothing's weekly dashboard shows spend ₹5,000, revenue ₹19,000, ROAS 3.8x, orders 38 and CPA about ₹132. One glance tells the owner whether the week beat the target CPA of ₹150.\n\n"
            "Do it in simulator: In Ga4Lab open Dashboards, add scorecards for spend, revenue, ROAS and CPA, add a channel chart and a trend line, and set the default range to 28 days.\n\n"
            "Common mistake: Filling the dashboard with twenty charts nobody reads, instead of the six numbers that drive decisions.\n\n"
            "Remember: add the target beside each key metric, such as CPA below ₹150, so a viewer instantly knows whether the week passed.\n\n"
            "Check yourself: What belongs on a marketing dashboard? Answer: The few agreed KPIs tied to goals, such as spend, revenue, CPA and ROAS."
        ),
        "activity": "In Ga4Lab, build a one-page dashboard for Kavya Clothing with spend, revenue, ROAS, CPA and channel performance, and export or screenshot it.",
    },
    (9, 8): {
        "body": (
            "What it is: Marketing report generation means turning analytics into a short, clear report: what was spent, what happened, why it happened, and what will change next. Numbers are paired with honest interpretation.\n\n"
            "Why it matters: Owners and clients act on reports, not raw dashboards. A good report builds trust because it shows weak results as clearly as strong ones and links every recommendation to evidence.\n\n"
            "Example: Kavya Clothing's monthly report states: spend ₹20,000, revenue ₹76,000, ROAS 3.8x, best channel Google Search at CPA ₹300, weakest paid social at CPA ₹520. Next month, ₹2,000 shifts from paid social to search, and the saree landing page is redesigned.\n\n"
            "Do it in simulator: In Ga4Lab generate the monthly report, add a summary, channel table and insights section, and write three next actions with owners and dates.\n\n"
            "Common mistake: Reporting only impressions and reach, hiding spend and revenue, so nobody can judge whether marketing paid for itself.\n\n"
            "Remember: keep the report to one page where possible, with detail in an appendix, so busy readers actually finish and act on it.\n\n"
            "Check yourself: What four parts should a marketing report contain? Answer: Spend, results, reasons behind them, and next actions."
        ),
        "activity": "In Ga4Lab, generate a one-page monthly report for Kavya Clothing with spend, revenue, ROAS, channel findings and three evidence-based next actions.",
    },
})

LESSONS.update({
    # ------------------------------------------------------------------
    # Module 10 - AI Marketing Tools & Prompt Execution (AI tools)
    # ------------------------------------------------------------------
    (10, 1): {
        "body": (
            "What it is: AI tool integration or access means connecting the AI tools workspace to your practice brand, checking which tools are available for text, image and analysis tasks, and confirming how usage limits and saved outputs work.\n\n"
            "Why it matters: Knowing your tools before a campaign saves time and avoids surprises. You learn which tool suits which job, where outputs are saved, and what must never be pasted into an AI tool, such as customer phone numbers or passwords.\n\n"
            "Example: Kavya Clothing sets up its brand profile once: name, products, price range, tone and target customer. Every later AI task then starts from the same facts, instead of each prompt describing the business from zero and producing inconsistent wording.\n\n"
            "Do it in simulator: Open the AI tools workspace, complete the Kavya Clothing brand profile, check the available text and image tools, note the usage limit shown, and save a test output to the brand workspace.\n\n"
            "Common mistake: Pasting real customer data, passwords or payment details into AI tools. Use practice data only, and keep private information out of prompts.\n\n"
            "Check yourself: What should you set up before generating marketing content with AI? Answer: The brand profile with correct products, prices, tone and audience."
        ),
        "activity": "In the AI tools workspace, complete the Kavya Clothing brand profile, list which tool you would use for text, image and analysis, and save one test output.",
    },
    (10, 2): {
        "body": (
            "What it is: AI content generation means using a prompt to write marketing content such as blog sections, ad copy, email text or product stories, then editing that first version into accurate, brand-matched final copy.\n\n"
            "Why it matters: AI gives a fast first version so you spend time improving instead of staring at a blank page. The value comes from your brief, your facts and your editing, not from accepting the first output unchanged.\n\n"
            "Example: Kavya Clothing prompts: 'Write a 120-word festive kurti announcement for women 25-44 in Coimbatore, friendly tone, prices from ₹699, free shipping over ₹999, one call to action.' That version is then checked for price accuracy and shortened before use.\n\n"
            "Do it in simulator: In the AI tools workspace, write a prompt with audience, goal, tone, facts and length, generate two versions, and edit the better one into final copy.\n\n"
            "Common mistake: Prompting only 'write about kurtis' and publishing the generic result, which could describe any shop anywhere.\n\n"
            "Check yourself: What five details make a content prompt strong? Answer: Audience, goal, tone, correct facts and required length or format."
        ),
        "activity": "In the AI tools workspace, generate two versions of a Kavya Clothing festive announcement from a detailed prompt, then edit one into final copy and note your changes.",
    },
    (10, 3): {
        "body": (
            "What it is: Product description generation means using AI to write clear product page text covering material, fit, sizes, care, price benefits and delivery information, based only on facts you supply.\n\n"
            "Why it matters: Good descriptions answer buyer questions and reduce returns. AI can produce consistent descriptions for many products quickly, but invented fabric, size or delivery claims create complaints and lost trust.\n\n"
            "Example: For a cotton kurti, Kavya Clothing supplies facts: 100 percent cotton, sizes S to XXL, ₹699, machine washable, dispatch in two days. AI turns these into a benefit-led description, and every claim is checked against the fact list before saving.\n\n"
            "Do it in simulator: In the AI tools workspace, paste a product fact sheet, prompt for a 90-word description plus five bullet points, and tick off each fact in the output.\n\n"
            "Common mistake: Letting AI invent premium fabric, discounts or delivery promises that the business cannot honour.\n\n"
            "Remember: write descriptions for the buyer first and search engines second, answering size, fabric, care and delivery questions in plain language.\n\n"
            "Check yourself: What must you give AI before it writes a product description? Answer: The verified product facts, so it does not invent claims."
        ),
        "activity": "In the AI tools workspace, generate a description and bullet points for one Kavya Clothing product from a fact sheet, and highlight any claim you had to correct.",
    },
    (10, 4): {
        "body": (
            "What it is: SEO keyword generation means using AI to expand seed topics into keyword ideas grouped by intent, such as buying, comparing and learning searches, which you then verify with real search data.\n\n"
            "Why it matters: AI is fast at brainstorming variations customers might type, including local and long-tail phrases. But AI does not know real search volume, so its list is a starting point, not proof of demand.\n\n"
            "Example: From the seed 'cotton kurti', Kavya Clothing generates groups like 'buy cotton kurti online', 'cotton kurti under 700' and 'how to style cotton kurti'. The buying group feeds product pages and ads, while the learning group feeds blog topics.\n\n"
            "Do it in simulator: In the AI tools workspace, prompt for 30 keywords grouped by intent for one product, remove duplicates and irrelevant terms, and mark five priority keywords with reasons.\n\n"
            "Common mistake: Publishing pages for every AI keyword without checking whether people actually search for them or whether the page can satisfy that search.\n\n"
            "Check yourself: Why must AI keyword lists be verified? Answer: AI suggests phrases but does not measure real search volume or competition."
        ),
        "activity": "In the AI tools workspace, generate keyword groups by intent for one Kavya Clothing product, clean the list, and choose five priorities with a reason for each.",
    },
    (10, 5): {
        "body": (
            "What it is: Social media caption generation means using AI to write captions with a hook, benefit, call to action and relevant hashtags, matched to the platform and the visual being posted.\n\n"
            "Why it matters: Captions turn a scroll into a save, comment or shop visit. AI helps produce several angles quickly, so you can choose the one that fits the photo and the audience instead of repeating the same line daily.\n\n"
            "Example: For a reel of three kurti colours, Kavya Clothing prompts for five captions under 40 words, friendly tone, ending with a question. It picks 'Which colour is your festive mood?' and adds five specific hashtags instead of thirty generic ones.\n\n"
            "Do it in simulator: In the AI tools workspace, describe the visual, audience and goal, generate five captions, select one, and edit it so it sounds like the brand, not a template.\n\n"
            "Common mistake: Posting AI captions with wrong prices, wrong product names or hashtags copied from unrelated trends.\n\n"
            "Check yourself: What parts should a strong sales caption contain? Answer: A hook, a clear benefit, a call to action and a few relevant hashtags."
        ),
        "activity": "In the AI tools workspace, generate five captions for one Kavya Clothing post, choose and edit the best, and explain why it fits the visual and audience.",
    },
    (10, 6): {
        "body": (
            "What it is: AI poster and creative generation means using AI image tools to create poster visuals, backgrounds or ad creatives from a written prompt describing subject, style, colours, composition and empty space for text.\n\n"
            "Why it matters: Fast creative versions help you test ideas before spending on design or photography. AI images can still contain errors, such as wrong hands, unreadable text or products that do not match what you sell, so checking is essential.\n\n"
            "Example: Kavya Clothing prompts: 'Festive poster background, Indian woman in a maroon cotton kurti smiling, warm Diwali lights, clean space at top for headline, no text in image.' The headline and price are added later in the design tool, where spelling can be controlled.\n\n"
            "Do it in simulator: In the AI tools workspace, write a detailed image prompt, generate three options, zoom in to check hands, faces and product details, and save the best with a note on fixes needed.\n\n"
            "Common mistake: Asking AI to render long poster text and prices inside the image, which often produces spelling errors.\n\n"
            "Check yourself: Why leave empty space in an AI poster image? Answer: So headline, price and logo can be added cleanly and spelled correctly afterwards."
        ),
        "activity": "In the AI tools workspace, generate three poster visuals for a Kavya Clothing offer, inspect each closely for errors, and save the best with your correction notes.",
    },
    (10, 7): {
        "body": (
            "What it is: Competitor advertisement analysis means studying publicly visible competitor ads, such as in ad libraries, and using AI to summarise their offers, hooks, formats and calls to action. You learn patterns; you do not copy their creative.\n\n"
            "Why it matters: Competitor ads show what messages the market is already seeing, helping you find a different angle instead of sounding identical. Analysis also reveals common offers and price anchors customers will compare you against.\n\n"
            "Example: Kavya Clothing reviews ten public kurti ads and finds most promise 'up to 50 percent off' with model photos. Its different angle becomes honest pricing from ₹699, real customer reviews and easy size exchange, shown in short videos.\n\n"
            "Do it in simulator: In the AI tools workspace, paste notes from public competitor ads, prompt for a table of hook, offer, format and CTA, then write one differentiation idea for Kavya Clothing.\n\n"
            "Common mistake: Copying a competitor's image, text or claims directly, which harms trust and can create legal trouble.\n\n"
            "Check yourself: What is the goal of competitor ad analysis? Answer: To find patterns and a distinct angle, not to copy another brand's work."
        ),
        "activity": "In the AI tools workspace, summarise public competitor ad notes into a comparison table and write one original angle Kavya Clothing can own, with evidence.",
    },
    (10, 8): {
        "body": (
            "What it is: AI output comparison and fact-checking means generating or collecting more than one AI output, comparing them against source facts, and correcting errors before anything is published or sent to customers.\n\n"
            "Why it matters: AI can sound confident while inventing prices, dates, features or statistics. A short checking routine protects customers, the brand's reputation and your own credibility as a marketer.\n\n"
            "Example: Two AI versions describe Kavya Clothing's kurti: one says ₹699 with free shipping over ₹999, the other invents '70 percent off today only'. Comparing both with the fact sheet, the second claim is removed, and only verified details remain in the final copy.\n\n"
            "Do it in simulator: In the AI tools workspace, generate two outputs for the same task, build a fact-check table of claim, source and verdict, and produce one corrected final version.\n\n"
            "Common mistake: Treating fluent AI text as verified truth and publishing without checking prices, offers, dates or product claims.\n\n"
            "Check yourself: What do you compare AI claims against? Answer: Trusted source facts, such as the product fact sheet, price list or official page."
        ),
        "activity": "In the AI tools workspace, compare two AI outputs for Kavya Clothing in a fact-check table, correct every unsupported claim, and save the verified final version.",
    },
})
