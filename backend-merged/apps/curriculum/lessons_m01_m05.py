"""Lessons for Modules 01-05 (32 chapters).

Keys are (module_number, chapter_order) matching curriculum_phase1._RAW.
Practice business: Kavya Clothing, Coimbatore (fictional). All practice is
simulated; no real accounts, budgets, or customer data.
"""

LESSONS = {
    # Module 1: Brand Setup & Market Research
    (1, 1): {  # Practice business registration.
        "body": (
            "What it is: Practice business registration means creating the basic identity record for a business before any marketing starts: name, category, location, contact details, opening hours, and a one-line description of what it sells.\n"
            "Why it matters: Every later step — website, Google profile, social accounts, ads — copies these details. If the name, phone number, or address differs between platforms, customers get confused and trust drops. One correct master record prevents that.\n"
            "Example: Kavya Clothing in Coimbatore registers as a women's ethnic-wear boutique in RS Puram, open 10 am-9 pm, selling kurtis and sarees from ₹799. That same name, area, and price range will appear on its website and Instagram bio.\n"
            "Do it in simulator (BrandLab): 1) Open BrandLab and start a new practice business. 2) Enter the business name, category, city, and area. 3) Add phone, email, and opening hours. 4) Write a one-line description with the main product and starting price. 5) Save and check the summary card for spelling errors.\n"
            "Common mistake: Choosing a fancy name that says nothing about the product, or entering different phone numbers in different places.\n"
            "Check yourself: Why register the business details before creating social accounts? Answer: So every platform copies one correct name, address, and contact record."
        ),
        "activity": (
            "In BrandLab, register Kavya Clothing with category, Coimbatore area, hours, contact details, and a one-line description including a starting price in ₹. Save the business profile, then re-open it and check that name spelling, phone, and hours match everywhere on the summary card."
        ),
    },
    (1, 2): {  # Competitor research.
        "body": (
            "What it is: Competitor research means studying 3-5 businesses selling similar products to the same customers: their prices, best-selling items, offers, reviews, and how they present themselves online.\n"
            "Why it matters: You cannot price or position Kavya Clothing sensibly without knowing the market. Research shows gaps — for example, rivals may sell festive sarees but ignore affordable daily-wear kurtis — and gaps are where a new brand wins customers.\n"
            "Example: Three Coimbatore boutiques sell kurtis at ₹999-₹1,499 and post only product photos. None offers free alteration. Kavya can price core kurtis at ₹899 and highlight free alteration, a clear reason to choose her shop.\n"
            "Do it in simulator (BrandLab): 1) Open the Competitor Research tab in BrandLab. 2) Add three practice competitors with location and category. 3) Record each one's price range, top products, and one strength. 4) Note one weakness or missing service for each. 5) Write Kavya's gap opportunity in one sentence and save.\n"
            "Common mistake: Copying a competitor's prices and posts exactly instead of finding a gap, or researching big national brands instead of local rivals.\n"
            "Check yourself: What is the main output of competitor research? Answer: A clear gap or difference your business can own, not a copy of rivals."
        ),
        "activity": (
            "In BrandLab, add three practice competitors for Kavya Clothing and record price range, top products, one strength, and one weakness for each. Finish by saving one sentence that names the gap Kavya will use, and check that every competitor row is complete."
        ),
    },
    (1, 3): {  # Customer research.
        "body": (
            "What it is: Customer research means learning who actually buys, why they buy, what stops them, and where they spend time online. Methods include short surveys, review reading, interviews, and observing questions customers ask in shops and comments.\n"
            "Why it matters: Marketing to 'everyone' wastes money. Research tells you the real age group, budget, and problem, so your product photos, prices, and ad targeting match real buyers instead of guesses.\n"
            "Example: Kavya asks 20 shoppers and reads rival reviews. Most buyers are women aged 25-40, budget ₹800-₹1,500, and the top complaint is poor size guidance. So Kavya adds a size chart and 'easy exchange' message to every post.\n"
            "Do it in simulator (BrandLab): 1) Open Customer Research in BrandLab. 2) Pick the survey questions about age, budget, and buying reason. 3) Run the simulated survey and view the results chart. 4) Record the top three customer problems. 5) Save one marketing change you will make from the findings.\n"
            "Common mistake: Asking only friends and family, who are too polite, or asking leading questions like 'You love our shop, right?'\n"
            "Check yourself: Why is customer research better than guessing the audience? Answer: It replaces assumptions with real budgets, problems, and buying reasons."
        ),
        "activity": (
            "Run the simulated customer survey in BrandLab for Kavya Clothing and note the main age group, budget range in ₹, and top three problems. Save one concrete marketing change based on the results, and check that it answers a problem customers actually named."
        ),
    },
    (1, 4): {  # Buyer persona creation.
        "body": (
            "What it is: A buyer persona is a one-page profile of your ideal customer built from research: a name, age, job, income range, goals, frustrations, favourite platforms, and what triggers a purchase.\n"
            "Why it matters: A persona turns research data into a person you can picture while writing captions, choosing photos, and setting ad targeting. Teams make faster, more consistent decisions when they ask, 'Would she click this?'\n"
            "Example: 'Priya, 32, school teacher in Coimbatore, earns ₹45,000 a month, wants comfortable kurtis for work under ₹1,200, shops on Instagram at night, hates wrong sizes.' Every Kavya post can now speak directly to Priya.\n"
            "Do it in simulator (BrandLab): 1) Open Buyer Persona in BrandLab. 2) Name the persona and set age, job, and city. 3) Add income, monthly clothing budget, and goals. 4) Add two frustrations and the platforms she uses. 5) Save the persona card and attach it to the brand profile.\n"
            "Common mistake: Creating five vague personas at once, or inventing details with no research behind them. Start with one evidence-based persona.\n"
            "Check yourself: What makes a persona useful instead of decorative? Answer: It is built from research and guides real content and targeting choices."
        ),
        "activity": (
            "Create one buyer persona card in BrandLab for Kavya Clothing with name, age, job, budget in ₹, goals, frustrations, and platforms used. Save the card to the brand profile and check that every detail traces back to your customer research findings."
        ),
    },
    (1, 5): {  # Marketing objectives and KPI configuration.
        "body": (
            "What it is: Marketing objectives are the results you want, such as more store visits or online orders. KPIs (key performance indicators) are the measurable numbers that prove progress, like enquiries per week, conversion rate, or cost per lead.\n"
            "Why it matters: Without objectives, every activity looks successful and budget decisions become opinions. A KPI with a target and deadline lets you judge a campaign in minutes and stop what is not working.\n"
            "Example: Kavya's objective is 60 WhatsApp enquiries in 30 days. Her KPIs are enquiries per week (target 15), cost per enquiry (under ₹80), and enquiry-to-sale rate (at least 25%). Now a ₹2,000 ad test has a clear pass mark.\n"
            "Do it in simulator (BrandLab): 1) Open Objectives and KPIs in BrandLab. 2) Write one objective with a number and deadline. 3) Add two or three KPIs with target values. 4) Set the review period, such as weekly. 5) Save and check each KPI can actually be measured in later tools.\n"
            "Common mistake: Setting vanity goals like 'get more followers' with no number, deadline, or link to sales.\n"
            "Check yourself: What three parts make an objective measurable? Answer: A number, a deadline, and a KPI you can track."
        ),
        "activity": (
            "In BrandLab, set one 30-day objective for Kavya Clothing with a number and deadline, plus two or three KPIs with target values in ₹ or counts. Save the configuration and check that each KPI is measurable and tied directly to the objective."
        ),
    },
    # Module 2: Website & Landing Page Development
    (2, 1): {  # Website creation.
        "body": (
            "What it is: Website creation means setting up the basic site structure: choosing a template or layout, setting the site name and logo, picking brand colours and fonts, and creating the main navigation menu.\n"
            "Why it matters: The website is the one place the business fully controls, unlike social platforms that can change rules anytime. A clean structure decided early saves rebuilding pages later when products and offers grow.\n"
            "Example: Kavya Clothing picks a simple boutique template, deep maroon and cream colours matching her shop board, and a menu of Home, Kurtis, Sarees, About, and Contact. Her ₹899 starting price appears in the top banner.\n"
            "Do it in simulator (SiteLab): 1) Open SiteLab and create a new practice website. 2) Enter the site name from your BrandLab profile. 3) Choose a template and set brand colours and font. 4) Build the main menu with five pages. 5) Preview the home page and save the site settings.\n"
            "Common mistake: Picking a heavy, animation-filled template that looks impressive but loads slowly and confuses visitors on mobile.\n"
            "Check yourself: Why decide menu structure before adding products? Answer: A clear structure prevents messy navigation as the site grows."
        ),
        "activity": (
            "Create the Kavya Clothing practice website in SiteLab with site name, template, brand colours, and a five-item menu. Preview the home page, save the settings, and check that the business name matches your BrandLab profile exactly."
        ),
    },
    (2, 2): {  # Website page development.
        "body": (
            "What it is: Website page development means building each page's content: headline, images, product details, prices, trust information, and contact options, arranged so a visitor understands the offer in seconds.\n"
            "Why it matters: Visitors decide quickly whether to stay. A page that clearly shows what is sold, for whom, at what price, and how to buy converts browsers into enquiries; a vague page sends them back to search results. Clear pages also reduce repeated WhatsApp questions about sizes, delivery, and exchange before ordering.\n"
            "Example: Kavya's Kurtis page opens with 'Comfortable cotton kurtis for work, ₹799 onwards', shows size options S-XXL, fabric details, and a WhatsApp order button under each product photo.\n"
            "Do it in simulator (SiteLab): 1) Open the Kurtis page in SiteLab. 2) Write a headline with product, benefit, and starting price. 3) Add three products with photo, price, and sizes. 4) Add delivery and exchange information. 5) Preview the page and save.\n"
            "Common mistake: Filling pages with long company history before showing products and prices, so visitors never reach the offer.\n"
            "Check yourself: What four things should a product page show quickly? Answer: Product, benefit, price, and how to buy."
        ),
        "activity": (
            "Build one product page in SiteLab for Kavya Clothing with a benefit headline, three products with ₹ prices and sizes, and delivery or exchange details. Preview it as a visitor would, save, and check that price and buying option are visible without scrolling far."
        ),
    },
    (2, 3): {  # Landing page creation.
        "body": (
            "What it is: A landing page is a single focused page built for one campaign and one action, such as claiming a festive offer or joining a WhatsApp list. It removes menus and distractions that a normal website page keeps.\n"
            "Why it matters: Ad clicks cost money, so the page they land on must match the ad promise exactly. A focused page converts far better than sending ad traffic to a general home page with ten choices.\n"
            "Example: Kavya runs a Pongal offer: 'Flat 20% off festive sarees, ₹1,999 onwards, this week only.' The landing page repeats that headline, shows three sarees, and has one 'Claim offer on WhatsApp' button.\n"
            "Do it in simulator (SiteLab): 1) Create a landing page in SiteLab from the offer template. 2) Write a headline matching the campaign offer. 3) Add three product blocks with prices. 4) Add one clear action button and a short trust line. 5) Preview, remove extra links, and save.\n"
            "Common mistake: Sending campaign traffic to the home page, where the offer is buried and visitors wander away.\n"
            "Check yourself: How is a landing page different from a home page? Answer: It has one offer and one action, with distractions removed."
        ),
        "activity": (
            "Create a festive-offer landing page in SiteLab for Kavya Clothing with a matching headline, three products with ₹ prices, and a single action button. Save it and check that no extra menu links distract from the one campaign action."
        ),
    },
    (2, 4): {  # CTA configuration.
        "body": (
            "What it is: A CTA (call to action) is the button or link that tells the visitor the next step: 'Order on WhatsApp', 'Get price list', or 'Book a fitting'. Configuration covers its wording, colour, size, and placement.\n"
            "Why it matters: Visitors rarely guess the next step. A clear, visible CTA turns interest into enquiries, while a vague 'Click here' or a button hidden at the page bottom loses ready buyers.\n"
            "Example: On Kavya's ₹1,199 kurti page, a green 'Order on WhatsApp' button sits right under the price and again after the size chart. Enquiries rise because the action is obvious at the moment of interest.\n"
            "Do it in simulator (SiteLab): 1) Select a page in SiteLab and add a CTA button. 2) Write action wording that names the benefit. 3) Set a contrasting colour and readable size. 4) Place it near the price and repeat it lower on the page. 5) Preview on mobile view and save.\n"
            "Common mistake: Using three competing CTAs — call, visit, subscribe — on one page, so visitors choose none.\n"
            "Check yourself: What makes CTA wording strong? Answer: It names the exact action and benefit, like 'Get the ₹ price list'."
        ),
        "activity": (
            "Add and configure a CTA button in SiteLab on a Kavya Clothing product page with action wording, contrasting colour, and placement near the price. Preview in mobile view, save, and check the button is visible and tappable without zooming."
        ),
    },
    (2, 5): {  # Lead form integration.
        "body": (
            "What it is: Lead form integration means adding a form that collects a visitor's name, phone number, and interest, and connects those submissions to a list or inbox where the business can follow up.\n"
            "Why it matters: Most visitors do not buy on the first visit. A short form captures interested people so Kavya can send the price list, answer questions, and convert them later instead of losing them forever.\n"
            "Example: Kavya's form asks name, WhatsApp number, and 'Kurtis or sarees?' in exchange for the festive price list. Ten forms a week at even a 30% buying rate means three extra sales of about ₹1,200 each.\n"
            "Do it in simulator (SiteLab): 1) Add a lead form block in SiteLab. 2) Keep fields to name, phone, and one interest question. 3) Write the form heading with the benefit offered. 4) Connect submissions to the practice lead list. 5) Submit a test entry and check it appears in the list.\n"
            "Common mistake: Asking for address, age, and ten other fields. Every extra field reduces submissions.\n"
            "Check yourself: Why keep a lead form short? Answer: Fewer fields mean more people complete it, so you capture more leads."
        ),
        "activity": (
            "Integrate a lead form in SiteLab for Kavya Clothing with name, phone, and one interest field, connected to the practice lead list. Submit a test entry, save, and check the test lead appears correctly in the list."
        ),
    },
    (2, 6): {  # Mobile responsiveness.
        "body": (
            "What it is: Mobile responsiveness means the website layout automatically adjusts to phone screens: text stays readable, buttons stay tappable, images resize, and nothing needs sideways scrolling or pinching to zoom.\n"
            "Why it matters: Most local customers browse on phones, often from Instagram or WhatsApp links. If prices are tiny or the order button is cut off, they leave within seconds and buy from a competitor whose site works.\n"
            "Example: Kavya checks her ₹899 kurti page on a phone view. The size chart overflows the screen, so she stacks it vertically and enlarges the WhatsApp button. Mobile enquiries become easy instead of frustrating.\n"
            "Do it in simulator (SiteLab): 1) Switch SiteLab preview to mobile view. 2) Check headline, price, and CTA visibility. 3) Fix any overflowing tables or images. 4) Enlarge small tap targets. 5) Scroll the full page, then save the responsive settings.\n"
            "Common mistake: Designing only on a desktop screen and never checking the phone view real customers use.\n"
            "Check yourself: What is the fastest mobile check? Answer: Open the page in phone view and confirm price and CTA are visible and tappable."
        ),
        "activity": (
            "Open your Kavya Clothing pages in SiteLab mobile preview and fix one layout problem such as overflow, tiny text, or a small button. Save the changes and check the full page scrolls cleanly with price and CTA easy to tap."
        ),
    },
    (2, 7): {  # Website speed testing.
        "body": (
            "What it is: Website speed testing measures how fast pages load, especially on mobile data, and identifies heavy images, extra scripts, or large files that slow the site down.\n"
            "Why it matters: Slow pages lose buyers before they see the product, and search engines rank slow sites lower. A page that loads in two seconds keeps the visitor you paid to attract; six seconds sends them away.\n"
            "Example: Kavya's saree page loads in 5.8 seconds because of uncompressed photos. After resizing images, it loads in 2.1 seconds, and more visitors reach the ₹1,999 festive collection instead of bouncing.\n"
            "Do it in simulator (SiteLab): 1) Open Speed Test in SiteLab and run it on the home page. 2) Note the load time and the top warnings. 3) Compress the largest images. 4) Remove unused blocks or widgets. 5) Re-run the test and save the improved result.\n"
            "Common mistake: Uploading full-size camera photos of several megabytes each when a resized version looks identical on screen.\n"
            "Check yourself: What is the most common cause of a slow small-business page? Answer: Oversized, uncompressed images."
        ),
        "activity": (
            "Run the SiteLab speed test on the Kavya Clothing home page, note the load time, and fix the biggest warning such as image size. Re-run the test, save both results, and check that load time improved."
        ),
    },
    # Module 3: Search Engine Optimization (SEO)
    (3, 1): {  # Keyword research.
        "body": (
            "What it is: Keyword research means finding the exact words and phrases customers type into Google, such as 'cotton kurtis in Coimbatore' or 'saree shop near RS Puram', along with how often they are searched.\n"
            "Why it matters: SEO starts from customer language, not business jargon. Targeting phrases people actually search brings free, ready-to-buy visitors; guessing keywords means writing pages nobody finds. Local phrases also reveal festival and budget demand that can shape future collections and offers.\n"
            "Example: Kavya discovers 'kurtis under 1000 in Coimbatore' is searched often, while 'ethnic fusion wear' is not. She builds a page titled 'Cotton Kurtis Under ₹1,000 in Coimbatore' to match real demand.\n"
            "Do it in simulator (SeoLab): 1) Open Keyword Research in SeoLab. 2) Enter seed words like 'kurtis Coimbatore'. 3) Review search volume and difficulty for each phrase. 4) Shortlist five phrases with decent volume and low difficulty. 5) Save the list to the brand workspace.\n"
            "Common mistake: Targeting one huge keyword like 'saree' that national brands dominate, instead of local long phrases you can win.\n"
            "Check yourself: Why prefer 'kurtis under 1000 Coimbatore' over 'kurtis'? Answer: It matches local buying intent and has achievable competition."
        ),
        "activity": (
            "Use SeoLab keyword research to shortlist five phrases for Kavya Clothing with volume and difficulty noted, favouring local buying phrases. Save the list and check each phrase sounds like something a real customer would type."
        ),
    },
    (3, 2): {  # Competitor keyword analysis.
        "body": (
            "What it is: Competitor keyword analysis means checking which search phrases rival websites rank for, which pages earn their traffic, and where their coverage is thin or missing.\n"
            "Why it matters: Rivals reveal proven demand for free. If three boutiques rank for 'festive saree collection Coimbatore' but none covers 'office wear kurtis', that gap is a faster path to traffic than fighting head-on. This keeps limited time and budget focused where a small boutique can realistically win visibility.\n"
            "Example: Kavya sees rivals rank for bridal sarees above ₹10,000 but ignore daily-wear kurtis under ₹999. She targets the ignored segment and reaches working women rivals are not serving.\n"
            "Do it in simulator (SeoLab): 1) Open Competitor Keywords in SeoLab. 2) Select two practice competitor sites. 3) Compare their top ranking phrases. 4) Mark phrases they rank for that you do not. 5) Save two gap keywords to target first.\n"
            "Common mistake: Copying every competitor keyword, including branded terms and high-difficulty phrases, instead of choosing winnable gaps.\n"
            "Check yourself: What is a keyword gap? Answer: A searched phrase competitors rank for, or miss, that you can target to win traffic."
        ),
        "activity": (
            "In SeoLab, compare two practice competitors' ranking keywords for Kavya Clothing and identify phrases you do not cover. Save two gap keywords to target and check they fit your products and price range in ₹."
        ),
    },
    (3, 3): {  # On-page SEO implementation.
        "body": (
            "What it is: On-page SEO means optimising each page itself: title tag, headings, URL, image alt text, internal links, and body content that naturally includes the target keyword and answers the searcher's need.\n"
            "Why it matters: Search engines rank pages they can understand, and visitors stay on pages that answer clearly. Good on-page work is the foundation; without it, even great products stay invisible in search.\n"
            "Example: Kavya's page title becomes 'Cotton Kurtis Under ₹1,000 in Coimbatore | Kavya Clothing', the heading repeats the promise, photos get alt text like 'blue cotton kurti size M', and links point to the size guide.\n"
            "Do it in simulator (SeoLab): 1) Pick a page and target keyword in SeoLab. 2) Write a title tag with keyword and benefit. 3) Set one clear H1 heading. 4) Add alt text to product images. 5) Add two internal links and run the on-page checker.\n"
            "Common mistake: Stuffing the keyword into every sentence, which reads badly and can hurt rankings instead of helping.\n"
            "Check yourself: Name three on-page elements to optimise. Answer: Title tag, heading, and image alt text (plus URL and internal links)."
        ),
        "activity": (
            "Optimise one Kavya Clothing page in SeoLab: title tag, H1, image alt text, and two internal links for your chosen keyword. Run the on-page checker, save, and fix any red warnings before finishing."
        ),
    },
    (3, 4): {  # Technical SEO auditing.
        "body": (
            "What it is: A technical SEO audit checks whether search engines can crawl and index the site properly: broken links, missing pages, duplicate titles, mobile issues, slow loading, and sitemap or robots errors.\n"
            "Why it matters: Even perfect content cannot rank if Google cannot reach it. Technical problems silently block pages, so a regular audit protects all the content and keyword work you have already done.\n"
            "Example: Kavya's audit finds her ₹1,499 festive page returning a 404 error after a URL change, plus three duplicate titles. Fixing the redirect restores the page to search results within weeks.\n"
            "Do it in simulator (SeoLab): 1) Run the Technical Audit in SeoLab. 2) Review errors by severity: crawl, index, speed, mobile. 3) Fix broken links and duplicate titles first. 4) Confirm the sitemap lists key pages. 5) Re-run the audit and save the cleaner report.\n"
            "Common mistake: Writing new blog posts while key product pages are blocked or broken, so effort goes where it cannot rank.\n"
            "Check yourself: Why fix technical errors before adding content? Answer: Pages Google cannot crawl or index cannot rank, however good the content."
        ),
        "activity": (
            "Run the SeoLab technical audit on the Kavya Clothing practice site and fix the top errors, starting with broken links or duplicate titles. Re-run the audit, save the report, and check the error count dropped."
        ),
    },
    (3, 5): {  # Google Search Console.
        "body": (
            "What it is: Google Search Console is Google's free tool showing how your site performs in search: which queries bring impressions and clicks, average position, indexing status, and mobile or security warnings.\n"
            "Why it matters: It is direct data from Google, not guesses. You can see which pages almost rank, which queries convert, and whether new pages are indexed, then improve exactly where it counts.\n"
            "Example: Kavya sees 'kurtis under 1000 Coimbatore' at position 9 with many impressions but few clicks. She improves the title with '₹799 onwards' and clicks rise without any ad spend.\n"
            "Do it in simulator (SeoLab): 1) Open the Search Console view in SeoLab. 2) Review top queries by clicks and impressions. 3) Find a query ranking on page one with low clicks. 4) Check the indexing report for excluded pages. 5) Save one improvement action from the data.\n"
            "Common mistake: Checking only total clicks and ignoring impressions and position, which show near-ranking opportunities.\n"
            "Check yourself: A page has high impressions but low clicks at position 9. What do you improve first? Answer: Its title and description, to earn more clicks."
        ),
        "activity": (
            "In the SeoLab Search Console view, find Kavya Clothing's top queries and one near-ranking page with low clicks. Save a specific improvement for its title or content and check the indexing report shows key pages indexed."
        ),
    },
    (3, 6): {  # AEO and GEO content optimisation.
        "body": (
            "What it is: AEO (answer engine optimisation) and GEO (generative engine optimisation) mean structuring content so search engines and AI assistants can lift clear answers: direct question headings, short factual answers, lists, and trustworthy details.\n"
            "Why it matters: Many customers now ask Google or AI tools 'best kurtis under ₹1,000 in Coimbatore?' and read the summarised answer without visiting sites. Content written as clear answers gets quoted; vague marketing copy gets skipped.\n"
            "Example: Kavya adds a FAQ block: 'What is the price of cotton kurtis at Kavya Clothing? ₹799-₹1,499, sizes S-XXL, free alteration in RS Puram.' That exact answer can be picked up by AI summaries.\n"
            "Do it in simulator (SeoLab): 1) Open AEO/GEO Optimisation in SeoLab. 2) Pick a page and list three customer questions. 3) Write a two-line direct answer under each question heading. 4) Add facts like price, sizes, and location. 5) Run the checker and save.\n"
            "Common mistake: Hiding key facts like price and location in images, where answer engines cannot read them.\n"
            "Check yourself: What format helps AI tools quote your content? Answer: Clear question headings with short, factual answers including price and place."
        ),
        "activity": (
            "Add three question-and-answer blocks to a Kavya Clothing page in SeoLab, each with a direct answer including ₹ price, sizes, or location. Run the AEO/GEO checker, save, and confirm answers are readable as plain text."
        ),
    },
    # Module 4: Content Creation & Marketing
    (4, 1): {  # AI content generation.
        "body": (
            "What it is: AI content generation means using AI tools to produce first versions of captions, product descriptions, blog outlines, and ad copy from a clear prompt describing audience, product, tone, and goal.\n"
            "Why it matters: It speeds up routine writing so a small business can post consistently. But AI can invent prices, sizes, or claims, so human review against real facts is what makes the output safe to publish.\n"
            "Example: Kavya prompts: 'Write three Instagram captions for cotton kurtis ₹899 onwards, for working women in Coimbatore, friendly tone, mention free alteration.' She picks one, corrects the size range, and posts it.\n"
            "Do it in simulator (Poster + Content studio): 1) Open the AI Content tool in the Poster + Content studio. 2) Write a prompt with product, price, audience, and tone. 3) Generate three options. 4) Edit the best one and verify every fact. 5) Save the final version to the content library.\n"
            "Common mistake: Publishing AI output without reading it, including wrong prices or claims the business cannot honour.\n"
            "Check yourself: What must happen before AI content is published? Answer: A human checks facts, price, and tone against the real offer."
        ),
        "activity": (
            "Generate three caption options in the Poster + Content studio for a Kavya Clothing product with ₹ price and audience in the prompt. Edit the best one, verify every fact, save it to the library, and check no invented claim remains."
        ),
    },
    (4, 2): {  # Blog creation.
        "body": (
            "What it is: Blog creation means publishing helpful articles on your website that answer customer questions, such as styling guides, size advice, or festival shopping tips, each targeting a search keyword.\n"
            "Why it matters: Blogs bring free search traffic for months, build trust before purchase, and give social posts something valuable to link to. One good article can keep sending buyers long after an ad stops.\n"
            "Example: Kavya publishes 'How to choose kurti sizes for office wear' with a size chart and links to her ₹999 collection. Working women find it on Google, trust her guidance, and enquire on WhatsApp.\n"
            "Do it in simulator (Poster + Content studio): 1) Open Blog Creation in the Poster + Content studio. 2) Choose a customer question as the topic. 3) Write headings, short paragraphs, and a size or price table. 4) Add product links and a WhatsApp CTA. 5) Preview, check readability, and save.\n"
            "Common mistake: Writing only about the company ('we are the best') instead of answering a question customers actually search.\n"
            "Check yourself: What makes a blog post bring buyers? Answer: It answers a searched question and links naturally to relevant products."
        ),
        "activity": (
            "Create a blog post in the Poster + Content studio answering one Kavya Clothing customer question, with headings, a helpful table, and product links with ₹ prices. Preview it, save, and check the CTA is clear at the end."
        ),
    },
    (4, 3): {  # Social media poster creation.
        "body": (
            "What it is: Social media poster creation means designing a visual post with one clear message: product image, headline, price or offer, brand colours, and logo, sized correctly for the platform.\n"
            "Why it matters: People scroll fast and stop for visuals, not paragraphs. A poster with a readable headline and price earns saves and enquiries; a cluttered design with tiny text gets skipped in half a second.\n"
            "Example: Kavya's poster shows a model in a maroon kurti, headline 'Office Kurtis ₹899 Onwards', 'Free alteration | RS Puram' at the bottom, in her maroon and cream brand colours.\n"
            "Do it in simulator (Poster + Content studio): 1) Open Poster Creation and pick the square post size. 2) Add the product image. 3) Write a headline of five words or fewer plus the price. 4) Apply brand colours and logo. 5) Preview at small size, check readability, and save.\n"
            "Common mistake: Cramming five offers, two phone numbers, and a paragraph of text into one poster.\n"
            "Check yourself: What three elements must a poster show at a glance? Answer: Product, headline or offer, and price or next step."
        ),
        "activity": (
            "Design a square social poster in the Poster + Content studio for Kavya Clothing with product image, short headline, ₹ price, and brand colours. Preview it small, save it, and check the headline is readable at thumbnail size."
        ),
    },
    (4, 4): {  # Video script generation.
        "body": (
            "What it is: Video script generation means planning a short video before filming: a hook in the first three seconds, the main points or demonstration, and a closing call to action, written scene by scene.\n"
            "Why it matters: Unscripted videos ramble and lose viewers. A simple script keeps a 30-second reel focused, shows the product benefit clearly, and ends by telling viewers exactly how to order.\n"
            "Example: Kavya's reel script: Hook — 'Kurtis that fit after lunch?' Demo — show fabric stretch and sizes S-XXL at ₹999. Close — 'WhatsApp us for the catalogue.' Filming takes ten minutes with this plan.\n"
            "Do it in simulator (Poster + Content studio): 1) Open Video Script in the Poster + Content studio. 2) Choose the product and video goal. 3) Write a three-second hook line. 4) List three demo scenes with spoken lines. 5) Add the closing CTA and save the script.\n"
            "Common mistake: Starting with 'Hello friends, welcome to our shop' while viewers scroll away before seeing the product.\n"
            "Check yourself: What must the first three seconds of a script do? Answer: Hook attention with the problem or benefit, not a greeting."
        ),
        "activity": (
            "Write a 30-second video script in the Poster + Content studio for a Kavya Clothing product with hook, three demo scenes, and a closing CTA. Save the script and check the price in ₹ and ordering step are spoken clearly."
        ),
    },
    (4, 5): {  # Infographic creation.
        "body": (
            "What it is: An infographic presents information visually — charts, icons, steps, or comparisons — so complex details like size charts, price ranges, or care instructions become easy to scan and share.\n"
            "Why it matters: Customers save and forward useful visuals on WhatsApp and Instagram. A clear size-guide infographic reduces wrong-size orders and returns, which saves Kavya money and customer goodwill.\n"
            "Example: Kavya's infographic 'Find Your Kurti Size' shows bust measurements for S-XXL with simple icons. Posted as a story highlight beside her ₹999 kurtis, it answers the top customer question before they even message.\n"
            "Do it in simulator (Poster + Content studio): 1) Open Infographic Creation in the Poster + Content studio. 2) Choose one topic, such as a size guide. 3) Add a title and four to six data points with icons. 4) Apply brand colours and keep text large. 5) Preview, check numbers, and save.\n"
            "Common mistake: Putting a full spreadsheet of tiny numbers into one graphic that nobody can read on a phone.\n"
            "Check yourself: Why do infographics get shared? Answer: They make useful information quick to understand and forward."
        ),
        "activity": (
            "Create an infographic in the Poster + Content studio for Kavya Clothing, such as a size guide or ₹ price-range chart, with a title and four to six clear points. Save it and check every number is correct and readable on mobile."
        ),
    },
    (4, 6): {  # E-book and lead magnet creation.
        "body": (
            "What it is: A lead magnet is a free, useful resource — often a short e-book or checklist — offered in exchange for contact details. An e-book version might be a festive styling guide with photos and tips.\n"
            "Why it matters: It converts casual visitors into leads you can follow up with. People who download a styling guide are warmer prospects than random scrollers, and the contact list becomes a lasting marketing asset.\n"
            "Example: Kavya offers 'Festive Saree Styling Guide: 10 looks under ₹2,499' as a free PDF. Visitors share their WhatsApp number to get it, and she follows up with the matching collection.\n"
            "Do it in simulator (Poster + Content studio): 1) Open Lead Magnet Creation in the Poster + Content studio. 2) Choose a specific problem and title. 3) Build five short pages with tips and product photos. 4) Add a cover and a final offer page with CTA. 5) Connect it to the lead form and save.\n"
            "Common mistake: Making a long, generic e-book nobody finishes, instead of a short guide solving one specific problem.\n"
            "Check yourself: What does a lead magnet exchange? Answer: A useful free resource for the visitor's contact details, with consent."
        ),
        "activity": (
            "Create a short lead-magnet e-book in the Poster + Content studio for Kavya Clothing with a specific title, five helpful pages, and a final offer page. Connect it to your lead form, save, and check the download step works in preview."
        ),
    },
    (4, 7): {  # Content calendar management.
        "body": (
            "What it is: A content calendar is a planned schedule of what to publish, where, and when: post topics, formats, captions, and dates organised weekly or monthly around offers and festivals.\n"
            "Why it matters: Posting only when free leads to silent weeks and rushed, repetitive content. A calendar keeps Kavya visible consistently, balances selling posts with helpful ones, and makes festival campaigns ready in advance.\n"
            "Example: Kavya plans two weeks: Monday size-guide infographic, Wednesday ₹999 kurti reel, Friday customer review, Sunday festive saree poster. Each entry has caption and image ready before the week starts.\n"
            "Do it in simulator (Poster + Content studio): 1) Open the Content Calendar in the Poster + Content studio. 2) Add four posts across one week with varied formats. 3) Attach caption and visual to each entry. 4) Mark one offer post and one helpful post. 5) Review the week for balance and save.\n"
            "Common mistake: Planning only sales posts every day, which bores followers, or planning a month with no content actually prepared.\n"
            "Check yourself: What balance should a weekly calendar have? Answer: A mix of helpful, trust-building, and selling content, not sales alone."
        ),
        "activity": (
            "Plan one week in the Poster + Content studio content calendar for Kavya Clothing with four posts in varied formats, each with caption and visual attached. Save the week and check it mixes helpful content with at least one ₹ offer post."
        ),
    },
    # Module 5: Social Media Marketing
    (5, 1): {  # Business account setup simulation.
        "body": (
            "What it is: Business account setup means creating professional social profiles with the correct business name, category, profile photo, bio with location and offer, contact buttons, and a link to the website or WhatsApp.\n"
            "Why it matters: Customers check the profile before trusting or visiting. A complete profile with area, hours, and ordering link converts profile visits into enquiries; an empty personal-style account looks unofficial.\n"
            "Example: Kavya's Instagram bio reads 'Kavya Clothing | Kurtis & Sarees ₹799 onwards | RS Puram, Coimbatore | Free alteration', with WhatsApp and directions buttons enabled and story highlights for sizes and reviews.\n"
            "Do it in simulator (SocialLab): 1) Open Account Setup in SocialLab. 2) Enter business name and category from BrandLab. 3) Add profile photo and a bio with product, price, and area. 4) Enable contact and WhatsApp buttons. 5) Preview the profile as a visitor and save.\n"
            "Common mistake: Using a personal account with a nickname, no location, and no way to contact or order.\n"
            "Check yourself: What four details belong in a business bio? Answer: What you sell, starting price, location, and how to contact or order."
        ),
        "activity": (
            "Set up the Kavya Clothing business profile in SocialLab with name, category, bio including ₹ starting price and area, and contact buttons. Preview it as a visitor, save, and check the name matches your BrandLab record."
        ),
    },
    (5, 2): {  # Social media post creation.
        "body": (
            "What it is: Social media post creation means combining a visual, caption, and call to action into one publishable post designed for a goal: product discovery, trust, or direct enquiries.\n"
            "Why it matters: Each post is a free shop window. A post that shows the product clearly, states the price, and tells viewers the next step generates enquiries, while a photo with no details leaves interested buyers guessing.\n"
            "Example: Kavya posts a carousel of a ₹1,199 anarkali kurti: front view, fabric close-up, size chart, and final slide 'WhatsApp to order, free alteration in store.' Saves and enquiries follow.\n"
            "Do it in simulator (SocialLab): 1) Open Post Creation in SocialLab. 2) Choose the goal and add product visuals. 3) Write a caption with benefit, price, and sizes. 4) End with one clear CTA. 5) Preview the post, check spelling, and save or publish in the simulator.\n"
            "Common mistake: Posting a product photo with only emojis, no price, no sizes, and no ordering instruction.\n"
            "Check yourself: What should every product post include? Answer: Clear visual, price, key details, and one next-step CTA."
        ),
        "activity": (
            "Create a product post in SocialLab for Kavya Clothing with visuals, a caption stating ₹ price and sizes, and one CTA. Preview it, save or publish in the simulator, and check price and ordering step are unmissable."
        ),
    },
    (5, 3): {  # Reels and stories creation.
        "body": (
            "What it is: Reels are short vertical videos that reach new audiences, while stories are 24-hour updates for existing followers: new arrivals, polls, offers, and behind-the-scenes moments with stickers and links.\n"
            "Why it matters: Reels discover new customers through the algorithm, and stories keep current followers engaged daily. Together they cover both growth and loyalty, which static posts alone cannot do.\n"
            "Example: Kavya's reel shows three office kurtis styled in 20 seconds with prices on screen. Her story that evening runs a poll, 'Maroon or teal for Friday?' with a ₹999 offer sticker and WhatsApp link.\n"
            "Do it in simulator (SocialLab): 1) Open Reels and Stories in SocialLab. 2) Build a reel from your video script with on-screen price text. 3) Add a hook caption and cover frame. 4) Create a story with a poll or question sticker. 5) Preview both in vertical view and save.\n"
            "Common mistake: Uploading horizontal videos with tiny text, or reels with no prices and no hook in the first seconds.\n"
            "Check yourself: How do reels and stories differ in job? Answer: Reels reach new audiences; stories engage existing followers daily."
        ),
        "activity": (
            "Create one reel and one story in SocialLab for Kavya Clothing: the reel with hook and on-screen ₹ prices, the story with a poll or question sticker. Preview both vertically, save, and check text is readable and inside safe margins."
        ),
    },
    (5, 4): {  # Caption and hashtag generation.
        "body": (
            "What it is: Caption and hashtag generation means writing the text under a post — hook line, details, CTA — plus relevant hashtags that help the platform categorise the post and customers discover it.\n"
            "Why it matters: The first line decides whether people tap 'more', and local hashtags put Kavya in front of Coimbatore shoppers. Weak captions waste a good visual; stuffed hashtags look spammy and reach nobody relevant. Good captions also answer price and size questions early, reducing repetitive comments and messages later.\n"
            "Example: Caption: 'Office-ready cotton kurtis, ₹899 onwards, sizes S-XXL. Free alteration at RS Puram — WhatsApp to order.' Hashtags: #CoimbatoreShopping #KurtisOfInstagram #OfficeWearKurtis #RSPuram.\n"
            "Do it in simulator (SocialLab): 1) Open Caption Generator in SocialLab. 2) Enter product, price, and audience. 3) Generate options and pick a hook-first caption. 4) Add five to eight relevant local and product hashtags. 5) Edit for accuracy and save with the post.\n"
            "Common mistake: Copying thirty generic hashtags like #love #fashion that bring irrelevant viewers who never buy locally.\n"
            "Check yourself: What makes hashtags useful for a local shop? Answer: They mix product and city terms real nearby buyers browse."
        ),
        "activity": (
            "Generate and edit a caption in SocialLab for a Kavya Clothing post with a hook first line, ₹ price, CTA, and five to eight local product hashtags. Save it with the post and check every detail matches the real offer."
        ),
    },
    (5, 5): {  # Content scheduling.
        "body": (
            "What it is: Content scheduling means preparing posts in advance and setting them to publish automatically at chosen dates and times, instead of posting manually whenever you remember.\n"
            "Why it matters: Consistency builds reach, and scheduled batches save daily effort. Kavya can prepare a week of posts on Sunday and still be present during busy shop hours and festival rush. Scheduling also protects festival campaigns, because offer posts go live on time even during shop rush.\n"
            "Example: Kavya schedules Monday 7 pm size-guide post, Wednesday 7 pm ₹999 kurti reel, and Friday 6 pm festive offer, matching when her working-women audience scrolls after office.\n"
            "Do it in simulator (SocialLab): 1) Open the Scheduler in SocialLab. 2) Select prepared posts from your calendar. 3) Set date and time for each, based on audience activity. 4) Check captions and visuals in the queue. 5) Confirm the schedule and save.\n"
            "Common mistake: Scheduling a month of posts and never checking comments, or posting at 3 am when the audience is asleep.\n"
            "Check yourself: Why schedule around audience activity times? Answer: Posts seen early by active followers earn more engagement and reach."
        ),
        "activity": (
            "Schedule three prepared Kavya Clothing posts in SocialLab across one week at audience-active times, with captions and visuals checked in the queue. Save the schedule and verify each date, time, and ₹ price is correct."
        ),
    },
    (5, 6): {  # Comment management.
        "body": (
            "What it is: Comment management means monitoring, replying to, and moderating comments and messages: answering price and size questions, thanking buyers, and handling complaints calmly and publicly where appropriate.\n"
            "Why it matters: Fast, helpful replies convert questions into orders and show silent readers the business is trustworthy. Ignored questions go to competitors, and rude replies damage the brand in front of everyone.\n"
            "Example: A comment asks, 'Price and size for maroon kurti?' Kavya replies within the hour: '₹1,199, sizes S-XXL, free alteration. WhatsApp us to order.' Three other readers message after seeing the clear answer.\n"
            "Do it in simulator (SocialLab): 1) Open Comment Management in SocialLab. 2) Read new comments and sort questions from praise and complaints. 3) Reply with price, sizes, and next step. 4) Handle one negative comment politely with a solution. 5) Save replies and note repeated questions for future posts.\n"
            "Common mistake: Replying 'DM for price' to every question, which frustrates buyers and hides information others need.\n"
            "Check yourself: Why answer price questions publicly? Answer: It helps the asker and every silent reader considering the same product."
        ),
        "activity": (
            "In SocialLab comment management, reply to practice comments for Kavya Clothing including one price question with ₹ amount and sizes, and one complaint handled politely. Save your replies and note one repeated question to answer in a future post."
        ),
    },
    (5, 7): {  # Engagement analytics.
        "body": (
            "What it is: Engagement analytics means measuring how audiences respond to content: reach, likes, comments, shares, saves, profile visits, and enquiries, compared across posts and time periods.\n"
            "Why it matters: Numbers show what to repeat and what to stop. If size-guide posts earn saves and ₹999 reels earn enquiries, Kavya makes more of those instead of guessing or copying trends that do not sell.\n"
            "Example: Kavya's analytics show reels reach 4,000 people and bring 12 enquiries, while plain product photos reach 600 with none. She shifts to three reels a week and keeps photos for the catalogue highlights.\n"
            "Do it in simulator (SocialLab): 1) Open Engagement Analytics in SocialLab. 2) Compare reach, saves, shares, and enquiries by post. 3) Identify the top two and bottom two posts. 4) Note what the top posts have in common. 5) Save one content change for next week based on the data.\n"
            "Common mistake: Judging success by likes alone while ignoring saves, shares, and actual enquiries that lead to sales.\n"
            "Check yourself: Which metrics matter most for a shop? Answer: Saves, shares, profile visits, and enquiries — actions close to buying."
        ),
        "activity": (
            "Review engagement analytics in SocialLab for Kavya Clothing and rank posts by saves, shares, and enquiries, not likes alone. Save one content change for next week based on the top performers and check it links to your Module 1 KPI."
        ),
    },
}
