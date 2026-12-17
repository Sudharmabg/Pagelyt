// Google guides: setting up Search Console, Analytics 4 and Google Ads, connecting each to Pagelyt, what to use it
// for and tips. Same format as POSTS in blog-data.ts, which appends these. Linked from the dashboard's Google data
// tabs and the Google integrations feature page; the assistant reads them like every other post.
import type { Post } from "./blog-data";

export const GOOGLE_GUIDE_TAG = "Google guides";

export const GOOGLE_POSTS: Post[] = [
  {
    slug: "google-search-console-setup-guide",
    tag: GOOGLE_GUIDE_TAG,
    title: "Google Search Console Setup: Verify, Connect and Use It",
    description:
      "How to set up Google Search Console: choose a domain or URL-prefix property, verify your site, submit your sitemap and read the reports that matter.",
    h1: "How to set up Google Search Console (and actually use it)",
    lead: "Search Console is Google telling you, for free, how your site does in Google Search. Here's how to set it up properly, connect it to Pagelyt and turn the numbers into fixes.",
    keywords: [
      "Google Search Console setup",
      "how to set up Google Search Console",
      "verify website Google Search Console",
      "domain property vs URL prefix",
      "submit sitemap to Google",
      "Search Console performance report",
      "Search Console tips",
    ],
    body: [
      { h2: "What Google Search Console is for" },
      {
        p: "Google Search Console is Google's free tool for site owners. It shows which searches your pages appear for, how often people click, which pages Google has indexed and why others aren't, and any problems Google found on your site, such as security issues or penalties.",
      },
      {
        p: "It's different from Google Analytics. Search Console covers what happens **in Google Search, before the click**. Analytics covers what visitors do **on your site, after the click**. You want both. See our [Google Analytics 4 setup guide](/blog/google-analytics-4-setup-guide).",
      },
      { h2: "Step 1: add your site" },
      {
        ol: [
          "Go to **search.google.com/search-console** and sign in with the Google account you want to own the property. Use a company account rather than a personal one, so access doesn't leave when a person does.",
          "Click **Add property**. Google offers two types: **Domain** and **URL prefix**.",
          "Choose **Domain** if you can edit your DNS. It covers every version of your site in one place: http and https, with and without www, and every subdomain.",
          "Choose **URL prefix** if you can't touch DNS. It only covers the exact address you type, for example https://www.example.com/, so type the version your site really uses.",
        ],
      },
      {
        tip: "Not sure which address your site uses? Open your homepage and copy it from the browser's address bar after any redirects. Pagelyt's free audit shows the final address too.",
      },
      { h2: "Step 2: verify that you own it" },
      {
        p: "**Domain property:** Google gives you a TXT record that starts with google-site-verification. Add it in your DNS provider (your domain registrar, Cloudflare or your host), then click Verify. DNS changes can take from a few minutes to a few hours to show up, so if verification fails at first, wait and try again.",
      },
      {
        p: "**URL prefix property:** the easiest methods are uploading the HTML file Google gives you to your site's root folder, or adding a meta tag to your homepage's head section. If Google Analytics or Google Tag Manager is already installed with the same Google account, you can verify through those in one click.",
      },
      {
        p: "Keep the verification in place. If the TXT record, file or tag is removed later, you lose access.",
      },
      { h2: "Step 3: submit your sitemap" },
      {
        p: "Open **Indexing, Sitemaps**, enter your sitemap's address (often /sitemap.xml or /sitemap_index.xml) and click Submit. A sitemap helps Google find every page you want in search, especially new pages and pages with few links. No sitemap yet? See [how to add an XML sitemap](/fix/no-sitemap) or build one with Pagelyt's [sitemap generator](/tools/sitemap-generator).",
      },
      { h2: "Step 4: add your team" },
      {
        p: "Under **Settings, Users and permissions**, add the people who need access. **Full** users can see everything and take most actions. **Restricted** users can see most data but can't change settings. Only give **Owner** to people who should be able to add and remove other users.",
      },
      { h2: "The reports worth checking" },
      {
        ul: [
          "**Performance:** clicks, impressions, click-through rate and average position, by search query, page, country and device, for up to 16 months.",
          "**Pages (indexing):** which pages are indexed and the reason each other page isn't. Read [why your website isn't showing on Google](/blog/why-is-my-website-not-showing-on-google) for what each reason means.",
          "**URL Inspection:** paste any URL to see whether it's on Google, when it was last crawled and which canonical Google chose. After fixing a page, use Request indexing.",
          "**Core Web Vitals:** real-user speed data, grouped into poor, needs improvement and good. See our [Core Web Vitals guide](/blog/core-web-vitals-explained).",
          "**Manual actions and Security issues:** should both say no issues. If not, fix them first, before anything else.",
        ],
      },
      { h2: "Connect Search Console to Pagelyt" },
      {
        p: "On its own, Search Console tells you which pages get traffic. Pagelyt tells you what's wrong with them. Connected, you see the real Google clicks behind every issue in your report, so you fix the problems that cost you the most searches first.",
      },
      {
        ol: [
          "Run a free scan of your site at [pagelyt.dev](/) and save it to your account under **Save & monitor**.",
          "Open **Google data** in your dashboard and choose the **Search Console** tab.",
          "Click **Connect** and sign in with a Google account that has access to your Search Console property. Pagelyt asks for read-only access: it can't change anything in Google.",
          "Pagelyt finds the property that matches your site. If you have several, pick the right one from the list.",
          "Your numbers appear within a minute and refresh every 24 hours. Switch between 7, 28 and 90 days at the top.",
        ],
      },
      {
        p: "Google data is free with a Pagelyt account. You can disconnect any time from your account page, which deletes the stored data and access.",
      },
      { h2: "What you can do with it in Pagelyt" },
      {
        ul: [
          "**Clicks on every issue.** Each finding shows how many Google clicks and impressions the affected pages get, and Top fixes ranks problems by real traffic.",
          "**Searches close to page one.** Searches where you rank around positions 8 to 20 with real impressions. A small improvement to these pages can move them onto page one, where most clicks happen.",
          "**Seen but not clicked.** Pages on page one that get far fewer clicks than their position suggests. Usually the title or description needs work. See [how to write title tags and meta descriptions](/blog/meta-title-and-description-guide).",
          "**Pages losing clicks.** Pages with the biggest drop against the previous period, next to any issues found on them.",
          "**Indexing check.** Google's own verdict on your top pages, straight from URL Inspection.",
          "**Analyse with AI.** A short list of insights from your numbers, each with a next step and a link to the page or issue it's about.",
        ],
      },
      { h2: "Tips to get more out of Search Console" },
      {
        ul: [
          "**Compare date ranges.** In Performance, use Date, Compare to see what changed. A drop that lines up with a site change usually points to the cause.",
          "**Split brand from non-brand.** Filter queries that don't contain your brand name. Non-brand clicks show how well you win new customers.",
          "**Fix titles on high-impression, low-click pages first.** It's the fastest win: no new content, just a better reason to click.",
          "**Data is two to three days behind.** Don't panic about yesterday's numbers.",
          "**Average position is an average.** A page can rank first for one search and fortieth for another. Look at positions per query, not just per page.",
          "**Some searches are hidden.** Google leaves out very rare queries for privacy, so query totals are lower than page totals. That's normal.",
          "**Check the Pages report after every big change,** such as a redesign, migration or new CMS. Problems show up there first.",
          "**Turn on email notifications** so Google tells you about new problems without you having to log in.",
        ],
      },
      {
        p: "Once data starts arriving, read [the Performance report explained](/blog/search-console-performance-report) to turn clicks, impressions and positions into a to-do list.",
      },
      { h2: "Next steps" },
      {
        p: "Connect [Google Analytics 4](/blog/google-analytics-4-setup-guide) to see what visitors do once they arrive, and [Google Ads](/blog/google-ads-setup-guide) if you pay for search traffic. Or [run a free audit](/) and see which issues sit on your busiest pages.",
      },
    ],
    faq: [
      [
        "Is Google Search Console free?",
        "Yes. Search Console is completely free. You only need a Google account and a way to prove you own the site.",
      ],
      [
        "Should I use a Domain property or a URL prefix property?",
        "Use a Domain property if you can edit your DNS. It covers http, https, www, non-www and all subdomains in one place. Use URL prefix only when DNS access isn't possible.",
      ],
      [
        "How long until data appears in Search Console?",
        "Usually within a few days of verifying. Performance data then runs two to three days behind real time.",
      ],
      [
        "Does connecting Search Console to Pagelyt give Pagelyt control of my account?",
        "No. Pagelyt asks for read-only access. It can read your search data and inspection results but can't change settings, submit sitemaps or remove pages. You can disconnect any time.",
      ],
      [
        "Why do Search Console and Google Analytics show different numbers?",
        "They measure different things. Search Console counts clicks from Google Search. Analytics counts visits from every source and depends on the tag loading and on cookie consent, so the two never match exactly.",
      ],
    ],
    related: ["google-analytics-4-setup-guide", "google-ads-setup-guide", "why-is-my-website-not-showing-on-google"],
  },
  {
    slug: "google-analytics-4-setup-guide",
    tag: GOOGLE_GUIDE_TAG,
    title: "Google Analytics 4 Setup: Install, Configure and Use GA4",
    description:
      "How to set up Google Analytics 4: create a property, install the tag, set data retention, mark key events and respect cookie consent. Step by step.",
    h1: "How to set up Google Analytics 4 the right way",
    lead: "GA4 tells you who visits your site, where they come from and whether they stay. Setting it up takes about fifteen minutes. Here's every step, the settings most people miss, and how to connect it to Pagelyt.",
    keywords: [
      "Google Analytics 4 setup",
      "how to set up GA4",
      "install Google Analytics",
      "GA4 measurement ID",
      "GA4 data retention",
      "GA4 key events",
      "Google Analytics tips",
    ],
    body: [
      { h2: "What Google Analytics 4 is for" },
      {
        p: "Google Analytics 4 (GA4) measures what happens on your website: how many people visit, which pages they see, where they came from (Google, social media, email, ads or typing your address) and whether they do what you want, such as buying, booking or filling in a form.",
      },
      {
        p: "It pairs with Google Search Console, which shows what happens in Google Search before the click. If you haven't set that up yet, start with our [Google Search Console setup guide](/blog/google-search-console-setup-guide).",
      },
      { h2: "Step 1: create your account and property" },
      {
        ol: [
          "Go to **analytics.google.com** and sign in with a company Google account.",
          "Click **Start measuring** (or **Admin, Create, Account** if you already use Analytics). Name the account after your business.",
          "Create a **property** for your website. Pick your reporting time zone and currency carefully: they decide where each day starts and how revenue is shown.",
          "Answer the business questions and choose your objectives. These only change which reports show by default.",
        ],
      },
      { h2: "Step 2: add a web data stream" },
      {
        p: "Choose **Web**, enter your website address and a name for the stream. Leave **Enhanced measurement** switched on: it tracks page views, scrolls, outbound clicks, site search, video plays, file downloads and form interactions without any extra code.",
      },
      {
        p: "Google then shows your **Measurement ID**, which starts with G-. You'll need it in the next step.",
      },
      { h2: "Step 3: install the Google tag" },
      {
        p: "GA4 only collects data once its tag is on every page of your site. Pick the method that suits your site:",
      },
      {
        ul: [
          "**Website builders (Shopify, Wix, Squarespace and similar):** paste your Measurement ID into the built-in Google Analytics setting. No code needed.",
          "**WordPress:** use Google's Site Kit plugin or your theme's analytics setting. Use one method only, or every visit is counted twice.",
          "**Google Tag Manager:** if you already use it, add a Google tag with your Measurement ID and publish the container.",
          "**By hand:** copy the Google tag code from the stream's **View tag instructions** and paste it straight after the opening head tag on every page.",
        ],
      },
      {
        p: "Then open your site in another tab and check **Reports, Realtime**. You should see yourself as an active user within a minute.",
      },
      {
        tip: "If you need visitor consent for cookies (in the UK and EU, for example), set up a cookie banner with Google's consent mode before going live. Pagelyt flags a missing cookie banner under Privacy & compliance.",
      },
      { h2: "Step 4: the settings to change on day one" },
      {
        ul: [
          "**Data retention:** under **Admin, Data collection and modification, Data retention**, change it from 2 months to **14 months**. It only affects detailed reports (Explorations), but you can't get older data back later.",
          "**Key events:** under **Admin, Events**, mark the actions that matter (a purchase, a booking, a contact form sent) as key events. Google used to call these conversions.",
          "**Internal traffic:** define your office IP addresses under the data stream's tag settings and switch on the internal traffic filter, so your own visits don't skew the numbers.",
          "**Product links:** under **Admin, Product links**, link Search Console and Google Ads. Ads can then import your key events and use them for bidding.",
          "**Users:** add your team under **Admin, Access management** with the lowest role they need. Viewer is enough to read reports.",
        ],
      },
      { h2: "Connect Google Analytics to Pagelyt" },
      {
        p: "Analytics tells you which pages get visitors. Pagelyt tells you what's broken on them. Connected, every issue in your report shows the visits it affects, so you know which fixes protect the most traffic.",
      },
      {
        ol: [
          "Scan your site at [pagelyt.dev](/) and save it under **Save & monitor**.",
          "In your dashboard, open **Google data** and choose the **Analytics** tab.",
          "Click **Connect** and sign in with a Google account that can view your GA4 property. Pagelyt asks for read-only access.",
          "Pagelyt matches the property whose web stream points at your site. If there's more than one, pick it from the list.",
          "Your numbers load in under a minute and refresh every 24 hours, with 7, 28 and 90-day views.",
        ],
      },
      {
        p: "Google data is free with a Pagelyt account. Disconnect any time from your account page.",
      },
      { h2: "What you can do with it in Pagelyt" },
      {
        ul: [
          "**Visits on every issue.** Each finding shows the visits and engagement on the pages it affects, so a broken page with 5,000 visits a month comes before one with 50.",
          "**Channels, devices and countries.** Where visitors come from, at a glance, with a table you can sort and download.",
          "**The drop detective.** Pages losing the most visitors against the previous period, with any issues on those pages next to them.",
          "**Pages that don't hold visitors.** Busy pages where a much smaller share of visits is engaged than on the rest of your site. Slow loading is a common cause. See [why your website is slow](/blog/why-is-my-website-slow).",
          "**Analyse with AI.** A short list of insights from your numbers, each with a next step and a link to the page or issue.",
          "**In your PDF report.** Visitors, channels and AI insights can go in the branded report you send to clients.",
        ],
      },
      { h2: "Tips for reading GA4" },
      {
        ul: [
          "**Engagement rate beats bounce rate.** An engaged session lasted over 10 seconds, viewed two or more pages, or included a key event. Bounce rate is simply the opposite.",
          "**Tag your campaign links.** Add UTM tags (utm_source, utm_medium, utm_campaign) to links in emails, social posts and ads, or those visits land in the wrong channel.",
          "**Data is up to a day behind** in standard reports. Use Realtime to check something you just changed.",
          "**Small numbers may be hidden.** GA4 sometimes withholds rows with very few users for privacy. That's normal, not a tracking fault.",
          "**Never send personal data** such as email addresses or names into Analytics, for example in page addresses or event names. It's against Google's terms.",
          "**Compare like with like.** Compare a month with the same month last year when your business is seasonal, not just with the month before.",
          "**Check the tag after every redesign.** A new theme or template is the most common reason Analytics quietly stops counting.",
        ],
      },
      {
        p: "Next, [set up key events](/blog/ga4-key-events-setup) so GA4 records the actions that matter, and read [why GA4 and Search Console numbers don't match](/blog/ga4-vs-search-console-data) before comparing the two.",
      },
      { h2: "Next steps" },
      {
        p: "Set up [Search Console](/blog/google-search-console-setup-guide) for the searches behind your visits, and [Google Ads](/blog/google-ads-setup-guide) if you pay for traffic. Or [run a free audit](/) and see which issues sit on your most visited pages.",
      },
    ],
    faq: [
      [
        "Is Google Analytics 4 free?",
        "Yes, the standard version of GA4 is free. A paid version, Analytics 360, exists for very large companies.",
      ],
      [
        "What is a GA4 Measurement ID?",
        "It's the ID that starts with G- and tells the Google tag which property to send data to. Find it under Admin, Data streams, then your web stream.",
      ],
      [
        "Why is GA4 showing no data?",
        "Usually the tag isn't on the page, it's installed twice, or a cookie banner blocks it until visitors accept. Open your site and check Reports, Realtime. Data in standard reports can take up to a day to appear.",
      ],
      [
        "Can Pagelyt change my Google Analytics settings?",
        "No. Pagelyt asks for read-only access. It reads your reports but can't change settings, tags or users. Disconnect any time from your account page.",
      ],
      [
        "What's the difference between key events and conversions?",
        "In GA4, key events are the actions you mark as important. Google renamed GA4 conversions to key events; in Google Ads, imported key events are still called conversions.",
      ],
    ],
    related: ["google-search-console-setup-guide", "google-ads-setup-guide", "why-is-my-website-slow"],
  },
  {
    slug: "google-ads-setup-guide",
    tag: GOOGLE_GUIDE_TAG,
    title: "Google Ads Setup Guide: First Campaign, Tracking and Tips",
    description:
      "How to set up Google Ads: your first campaign, conversion tracking, keywords and negative keywords, budgets and the settings to change before you spend.",
    h1: "How to set up Google Ads without wasting money",
    lead: "Google Ads can bring customers the same day, or burn through your budget on the wrong searches. Here's how to set it up properly, connect it to Pagelyt and spot the spend that isn't working.",
    keywords: [
      "Google Ads setup",
      "how to set up Google Ads",
      "Google Ads expert mode",
      "Google Ads conversion tracking",
      "first Google Ads campaign",
      "negative keywords",
      "Google Ads landing page experience",
    ],
    body: [
      { h2: "What Google Ads is for" },
      {
        p: "Google Ads puts your business at the top of Google for the searches you choose, and you pay when someone clicks. Unlike SEO, it works from day one. Unlike SEO, it stops the moment you stop paying. Most businesses do best with both: ads for fast, targeted traffic, and SEO for clicks you don't pay for.",
      },
      {
        p: "Before you spend anything, make sure the pages you'll send people to load fast and work well. Every click on a slow or broken page is money spent for nothing. [Run a free audit](/) of your landing pages first.",
      },
      { h2: "Step 1: create your account in Expert mode" },
      {
        ol: [
          "Go to **ads.google.com** and sign in with a company Google account.",
          "Google suggests a simplified Smart campaign. For full control over keywords, budgets and reporting, look for **Switch to Expert Mode** at the bottom of the first screen.",
          "If you'd rather set up the campaign later, choose **Create an account without a campaign**.",
          "Confirm your country, time zone and currency. These can't be changed later.",
          "Add your billing details so ads can run.",
        ],
      },
      {
        tip: "Agencies and freelancers: create a **manager account** first and link client accounts to it. You see every client in one place, and clients keep ownership of their own accounts.",
      },
      { h2: "Step 2: set up conversion tracking first" },
      {
        p: "Without conversion tracking, Google Ads can only optimise for clicks, not customers. Set it up before your first campaign:",
      },
      {
        ul: [
          "**From Google Analytics (simplest):** link GA4 and Google Ads, then import your GA4 key events under **Goals, Conversions**. See our [GA4 setup guide](/blog/google-analytics-4-setup-guide).",
          "**With the Google tag:** create a conversion action in Google Ads (a purchase, lead form or call) and add the event code to your thank-you page or button.",
          "**Leave auto-tagging on,** so each ad click carries an ID that links it to what happens on your site.",
        ],
      },
      { h2: "Step 3: build your first Search campaign" },
      {
        ol: [
          "Choose **New campaign**, pick your goal (Sales or Leads usually) and choose **Search**.",
          "**Networks:** untick the Display Network for a Search campaign. It shows banner ads on other sites, which tend to get cheaper but lower-quality clicks.",
          "**Locations:** pick where your customers are, and under Location options choose **Presence**, so only people physically in those places see your ads.",
          "**Budget and bidding:** start with a daily budget you're comfortable losing while you learn. Use Maximise clicks or Maximise conversions until you have around 30 conversions a month, then consider a target cost per conversion.",
          "**Ad groups and keywords:** group keywords by theme, one ad group per service or product. Use phrase match (\"emergency plumber\") and exact match ([emergency plumber]) to start, rather than broad match.",
          "**Ads:** write a responsive search ad with up to 15 headlines and 4 descriptions. Include the main keyword, a clear benefit and a reason to act now.",
          "**Final URL:** send each ad group to the most relevant page, not the homepage. Someone searching for boiler repair should land on your boiler repair page.",
        ],
      },
      { h2: "Connect Google Ads to Pagelyt" },
      {
        p: "Google Ads tells you what you spend. Pagelyt tells you what's wrong with the pages you're paying to send people to. Connected, you see the ad spend landing on pages with issues, and the searches where you pay for clicks you'd get for free.",
      },
      {
        ol: [
          "Scan your site at [pagelyt.dev](/) and save it under **Save & monitor**.",
          "In your dashboard, open **Google data** and choose the **Google Ads** tab.",
          "Click **Connect** and sign in with a Google account that can see your Ads account. Pagelyt asks for read-only access: it can't change campaigns, bids or budgets.",
          "Pagelyt finds the account whose ads point at your site, including client accounts under a manager account. If there's more than one, pick it from the list.",
          "Your last 28 days of spend load in under a minute and refresh every 24 hours.",
        ],
      },
      {
        p: "Google data is free with a Pagelyt account. Disconnect any time from your account page.",
      },
      { h2: "What you can do with it in Pagelyt" },
      {
        ul: [
          "**Ad spend on pages with issues.** Every finding shows the ad clicks and spend landing on the pages it affects. Fixing a slow landing page you pay to send people to is the quickest return there is.",
          "**Keywords with a below-average landing page.** Google rates landing page experience for each keyword. A below-average rating raises your cost per click, so these pages are worth fixing first.",
          "**Paid searches you already rank for.** Searches where you pay for ads while already ranking in the top 3 organically, with what they cost. Test pausing some of them and watch whether total clicks hold.",
          "**Organic clicks priced as ads.** What your free Google clicks would cost if you bought them as ads. Handy for showing what SEO is worth (needs Search Console too).",
          "**Searches with spend and no conversions.** Search terms that cost real money and never converted. Most become negative keywords.",
          "**Analyse with AI.** A short list of insights from your numbers, each with a next step.",
        ],
      },
      { h2: "Tips to stop wasting ad spend" },
      {
        ul: [
          "**Check the search terms report every week.** It shows the actual searches that triggered your ads. Add irrelevant ones (\"free\", \"jobs\", \"DIY\", competitors you don't want) as negative keywords.",
          "**Fix landing pages before raising bids.** A faster, clearer page lowers your cost per click and raises conversions. See [why your website is slow](/blog/why-is-my-website-slow).",
          "**Watch the Quality Score columns.** Add Quality Score, Expected CTR, Ad relevance and Landing page experience to your keywords view. Below average in any of them means you pay more per click.",
          "**Match the ad to the page.** The headline people click should match the headline they land on. Mismatches waste clicks.",
          "**Don't change everything at once.** Smart bidding needs a week or two to settle after big changes. Change one thing, then wait.",
          "**Use ad schedule and location reports.** Cut bids at hours and in places that never convert.",
          "**Keep an eye on brand campaigns.** If no competitor bids on your name and you already rank first, test whether the ads add any clicks you wouldn't get anyway.",
        ],
      },
      { h2: "Next steps" },
      {
        p: "Connect [Search Console](/blog/google-search-console-setup-guide) to see paid and organic side by side, and [Google Analytics 4](/blog/google-analytics-4-setup-guide) for what visitors do after the click. Then [run a free audit](/) of the pages your ads send people to.",
      },
    ],
    faq: [
      [
        "How much does Google Ads cost?",
        "You set the budget. You pay per click, and the price depends on how competitive the search is. Start with a small daily budget, measure conversions, then grow what works.",
      ],
      [
        "What is Google Ads Expert mode?",
        "Expert mode is the full Google Ads interface, with control over campaign types, keywords, bidding and reporting. Smart mode is a simplified version with less control. Switch to Expert mode when you first set up the account.",
      ],
      [
        "What is landing page experience in Google Ads?",
        "It's Google's rating of how useful, relevant and easy to use the page after the click is. A below-average rating lowers your Quality Score and raises your cost per click. Speed, mobile usability and relevance all count.",
      ],
      [
        "Can Pagelyt change my Google Ads campaigns?",
        "No. Pagelyt asks for read-only access. It reads spend, keywords and search terms but can't change campaigns, bids or budgets. Disconnect any time from your account page.",
      ],
      [
        "Should I run Google Ads if I already rank on Google?",
        "Sometimes. Ads can take extra space on the results page and cover searches you don't rank for. But paying for searches where you're already in the top 3 can waste money. Pagelyt shows those overlaps so you can test pausing them.",
      ],
    ],
    related: ["google-search-console-setup-guide", "google-analytics-4-setup-guide", "why-is-my-website-slow"],
  },

  {
    slug: "search-console-performance-report",
    tag: GOOGLE_GUIDE_TAG,
    title: "Search Console Performance Report Explained: Clicks, Impressions, CTR",
    description: "How to read the Google Search Console Performance report: what clicks, impressions, CTR and average position mean, how to filter it, and what to act on first.",
    h1: "The Search Console Performance report, explained",
    lead: "Clicks, impressions, CTR and average position are the four numbers that show how your site does in Google. Here's what each one means and how to turn them into a to-do list.",
    keywords: [
      "Search Console performance report",
      "Google Search Console impressions",
      "average position Search Console",
      "CTR in Search Console",
      "how to read Google Search Console",
    ],
    body: [
      { p: "The Performance report is where Google Search Console shows how your site appears in Google search: which searches show your pages, how often people see them, how often they click and where you rank. If you haven't connected your site yet, start with the [Search Console setup guide](/blog/google-search-console-setup-guide). Then open Performance → Search results." },
      { h2: "The four numbers" },
      { ul: [
        "**Total clicks:** how many times someone clicked through to your site from Google search.",
        "**Total impressions:** how many times a link to your site appeared in results someone loaded. The searcher doesn't have to scroll to it.",
        "**Average CTR:** clicks divided by impressions. A page with 1,000 impressions and 30 clicks has a 3% CTR.",
        "**Average position:** your average ranking, based on the highest position your site held each time it appeared. Lower is better: 1 is the top result, 11 is the top of page two.",
      ] },
      { tip: "Average position is an average over every search and every place. A page that ranks 3rd for one search and 60th for another can show an average of 30 while still getting most of its clicks from the first search. Always look at it per query, not site-wide." },
      { h2: "The tabs below the chart" },
      { ul: [
        "**Queries:** the searches that showed your site. Very rare searches are hidden for privacy, so the queries never add up to the total.",
        "**Pages:** which of your URLs appeared. Google reports the canonical URL, not every variation.",
        "**Countries and Devices:** where the searchers were, and whether they used a phone, computer or tablet.",
        "**Search appearance:** special result types such as FAQ, video or review snippets, when you have them.",
        "**Dates:** day-by-day totals, useful for spotting when something changed.",
      ] },
      { p: "Click any row to filter the whole report by it. Click a page, then switch to Queries, and you see exactly which searches that page shows up for." },
      { h2: "Settings that change what you see" },
      { ul: [
        "**Date range:** the default is 3 months. Use Compare to put two periods side by side, such as the last 28 days against the 28 days before.",
        "**Search type:** Web is the default. Image, Video and News are separate, and Discover has its own report.",
        "**Filters:** + New lets you filter by query, page, country or device, for example queries containing your brand name.",
      ] },
      { p: "Data arrives about two days late, and the report keeps 16 months of history. The web interface exports up to 1,000 rows per table." },
      { h2: "What to act on first" },
      { ol: [
        "**Searches close to page one.** Queries with an average position between about 8 and 20 and a decent number of impressions. A small improvement to the page can move them onto page one. See [how to move a page from page 2 to page 1](/blog/page-2-to-page-1-google).",
        "**High impressions, low CTR.** Pages that rank on page one but few people click. Rewrite the title and meta description to match the search. See [how to write a meta description](/blog/meta-title-and-description-guide).",
        "**Pages losing clicks.** Compare two periods and sort by the clicks difference. If something dropped, read [why Google rankings drop](/blog/why-did-my-google-rankings-drop).",
        "**Brand vs non-brand.** Filter out your brand name to see how many people find you without already knowing you.",
      ] },
      { h2: "Common surprises" },
      { ul: [
        "**Impressions up, clicks flat.** Often a sign you've started appearing for broader searches, deeper in the results. It's usually good news that comes before clicks.",
        "**Clicks don't match Google Analytics.** They measure different things. See [why GA4 and Search Console numbers don't match](/blog/ga4-vs-search-console-data).",
        "**Position looks better than reality.** A few impressions at position 2 for a rare search can make an average look strong. Check how many impressions sit behind it.",
      ] },
      { h2: "See it next to your site's issues" },
      { p: "Pagelyt's [Google data dashboard](/features/google-integrations) pulls the same Search Console numbers and puts them beside your scan, so you see the searches close to page one, pages losing clicks and the fixes on each page together. It's free." },
    ],
    faq: [
      [
        "What is a good CTR in Google Search Console?",
        "It depends on position. The top result often gets 20 to 30% of clicks, position 5 around 5%, and page two well under 1%. Compare a page's CTR with others at a similar position rather than with one target number.",
      ],
      [
        "Why are my impressions high but clicks low?",
        "Usually because the page ranks low on the page or on page two, where few people click, or because the title doesn't match what the searcher wanted. Rich results and AI Overviews above you can also take clicks.",
      ],
      [
        "How is average position calculated?",
        "For each impression, Google records the highest position any link to your site held, then averages those across all impressions in your filter. That's why it moves when you filter by query, page or country.",
      ],
      [
        "How far back does Search Console data go?",
        "16 months. Export the data regularly if you want to keep a longer history.",
      ],
      [
        "Why doesn't the sum of my queries match total clicks?",
        "Google hides queries that very few people searched, to protect their privacy. Those clicks count in the totals but not in the Queries table.",
      ],
    ],
    related: ["google-search-console-setup-guide", "ga4-vs-search-console-data", "page-2-to-page-1-google"],
  },

  {
    slug: "ga4-vs-search-console-data",
    tag: GOOGLE_GUIDE_TAG,
    title: "Why GA4 and Search Console Numbers Don't Match (and Which to Trust)",
    description: "Why Google Analytics 4 sessions never match Search Console clicks: cookie consent, ad blockers, time zones, Bing traffic and more, and which number to use when.",
    h1: "Why don't GA4 and Search Console numbers match?",
    lead: "Search Console says 500 clicks from Google; GA4 says 380 organic sessions. Neither is broken. They count different things in different ways. Here's why, and which one to use.",
    keywords: [
      "GA4 and Search Console numbers don't match",
      "Search Console clicks vs GA4 sessions",
      "GA4 organic traffic lower than Search Console",
      "GA4 vs Search Console",
      "Search Console GA4 discrepancy",
    ],
    body: [
      { p: "Search Console counts what happens on Google's side: how often your pages appeared in search results and how often people clicked. Google Analytics 4 counts what happens on your site: visits recorded by a tag that runs in the visitor's browser. Because one is measured before the click and the other after it, the numbers are never the same. A gap of 10 to 30% is normal." },
      { h2: "The 8 reasons the numbers differ" },
      { ol: [
        "**Cookie consent.** If a visitor declines analytics cookies, GA4 records nothing, or only modelled data with Consent Mode. Search Console still counts their click. In Europe this is often the biggest gap.",
        "**Ad blockers and privacy browsers.** Many block the GA4 tag entirely. Search Console isn't affected.",
        "**Clicks are not sessions.** One person can click twice and create one session, or arrive once and have it split into two sessions after 30 minutes of inactivity.",
        "**Visitors who leave before the tag loads.** A slow page means some people are gone before GA4 starts. Search Console already counted the click.",
        "**Google only vs all search engines.** Search Console counts Google. GA4's Organic Search channel also includes Bing, DuckDuckGo, Yahoo and others.",
        "**Time zones.** Search Console uses Pacific Time. GA4 uses your property's time zone, so daily totals shift.",
        "**Different URLs.** Search Console reports the canonical URL Google chose. GA4 reports the page address the visitor actually landed on, including variations.",
        "**Discover and News.** Clicks from Google Discover and Google News have their own reports in Search Console, but in GA4 they often appear as organic or referral traffic.",
      ] },
      { h2: "Which number should you trust?" },
      { ul: [
        "**Use Search Console for search visibility:** queries, impressions, rankings and click-through rate. Only Google knows those.",
        "**Use GA4 for what visitors do:** engagement, pages viewed and key events such as sign-ups or purchases.",
        "**Watch trends, not exact matches.** If both go up together, things are improving. If Search Console clicks rise while GA4 organic sessions fall, check your tag and consent banner.",
      ] },
      { tip: "Link the two in GA4 (Admin → Product links → Search Console links). GA4 then shows Search Console's queries and landing pages in its own reports, so you compare like with like." },
      { h2: "When the gap is a real problem" },
      { p: "A gap above about 40%, or one that suddenly gets bigger, usually means a tracking fault rather than normal differences. Check these:" },
      { ul: [
        "The GA4 tag is missing from some templates, such as blog posts or landing pages built with a different layout.",
        "The tag only loads after consent, and the consent banner is broken or hidden on mobile.",
        "Redirects strip the source, so visits arrive as Direct instead of Organic Search.",
        "Two GA4 tags or two properties split the data.",
      ] },
      { p: "The [GA4 setup guide](/blog/google-analytics-4-setup-guide) covers checking the tag with DebugView, and the [Search Console setup guide](/blog/google-search-console-setup-guide) covers verification. To track what visitors do after they arrive, set up [GA4 key events](/blog/ga4-key-events-setup)." },
      { h2: "See both in one place" },
      { p: "Pagelyt's [Google data dashboard](/features/google-integrations) reads Search Console and GA4 side by side for each page, next to the issues found on that page. It's free." },
    ],
    faq: [
      [
        "Is it normal for GA4 to show fewer organic visits than Search Console clicks?",
        "Yes. Cookie consent, ad blockers and visitors who leave before the page loads all reduce GA4's count. A difference of 10 to 30% is common, and more in regions with strict consent rules.",
      ],
      [
        "Can GA4 show more organic traffic than Search Console?",
        "Yes, because GA4's Organic Search channel includes Bing and other search engines, and sometimes Google Discover. Compare against GA4's Google / organic source instead.",
      ],
      [
        "Which is more accurate, GA4 or Search Console?",
        "Each is accurate for what it measures. Search Console is the reliable source for clicks from Google search. GA4 is the source for what visitors do on your site.",
      ],
      [
        "Why does GA4 show (not set) or (not provided) for search terms?",
        "Google doesn't pass search terms to websites. The only way to see the queries is Search Console, or GA4's Search Console reports after you link the two.",
      ],
      [
        "How do I link Search Console to GA4?",
        "In GA4, go to Admin → Product links → Search Console links → Link, choose your Search Console property and web stream, and submit. You need to be an owner of the Search Console property and an editor in GA4.",
      ],
    ],
    related: ["google-analytics-4-setup-guide", "search-console-performance-report", "ga4-key-events-setup"],
  },

  {
    slug: "ga4-key-events-setup",
    tag: GOOGLE_GUIDE_TAG,
    title: "How to Set Up Key Events in GA4 (Formerly Conversions)",
    description: "How to set up GA4 key events, the new name for conversions: mark an event, track form submissions and thank-you pages, test it in DebugView and send it to Google Ads.",
    h1: "How to set up key events in GA4",
    lead: "Key events are the actions that matter on your site, such as a sign-up, an enquiry or a purchase. Here's how to set them up in Google Analytics 4, step by step.",
    keywords: [
      "GA4 key events",
      "how to set up key events in GA4",
      "GA4 conversions",
      "mark as key event GA4",
      "GA4 form submission tracking",
    ],
    body: [
      { p: "In Google Analytics 4, a key event is any event you mark as important to your business: a contact form sent, a sign-up, a booking or a purchase. Until 2024 GA4 called these conversions. Google renamed them key events, and now uses \"conversions\" only for actions imported into Google Ads. Without key events, GA4 tells you how many people visited, but not whether the visits did anything for you. If GA4 isn't installed yet, start with the [GA4 setup guide](/blog/google-analytics-4-setup-guide)." },
      { h2: "Step 1: choose 2 to 5 key events" },
      { p: "Pick the actions that show a visitor became a lead or a customer. Most sites need only a few:" },
      { ul: [
        "**generate_lead:** a contact or quote form sent.",
        "**sign_up:** an account created.",
        "**purchase:** an order completed (online shops usually send this through their platform).",
        "**A booking, a call click or a file download**, if those are how customers reach you.",
      ] },
      { tip: "Use Google's recommended event names, such as generate_lead, sign_up and purchase, where they fit. GA4 and Google Ads understand them without extra setup." },
      { h2: "Step 2: make sure the event exists" },
      { p: "GA4 can only mark events it already receives. There are three common ways to get one:" },
      { ol: [
        "**From a thank-you page (easiest).** If your form sends people to a page such as /thank-you, go to Admin → Data display → Events → Create event. Name it generate_lead, and add the conditions event_name equals page_view and page_location contains /thank-you.",
        "**From enhanced measurement.** GA4 records form_submit, file_download and click events automatically when enhanced measurement is on (Admin → Data streams → your stream). Form tracking can be unreliable with some form tools, so test it.",
        "**From your site or Google Tag Manager.** Send the event in code when the action succeeds, for example gtag('event', 'generate_lead'). This is the most accurate option.",
      ] },
      { code: "<script>\n  // After the form is sent successfully\n  gtag('event', 'generate_lead', { form_name: 'contact' });\n</script>" },
      { h2: "Step 3: mark it as a key event" },
      { p: "Go to Admin → Data display → Key events → New key event, type the exact event name (for example generate_lead) and save. You can also open Admin → Data display → Events and switch on Mark as key event next to an event already listed." },
      { h2: "Step 4: test it" },
      { ol: [
        "Open Admin → DebugView, then complete the action on your site in another tab, with the Google Analytics Debugger browser extension on or Tag Manager's Preview mode running.",
        "Check that the event appears in DebugView with a key event icon.",
        "Wait 24 to 48 hours for it to appear in standard reports.",
      ] },
      { h2: "Step 5: choose how it's counted" },
      { p: "In Admin → Data display → Key events, each key event can be counted once per event or once per session. Use once per session for leads, so a visitor who sends the form twice counts once. Use once per event for purchases." },
      { h2: "Where to see the results" },
      { ul: [
        "**Reports → Engagement → Events and Key events:** totals for each key event.",
        "**Reports → Acquisition → Traffic acquisition:** key events by channel, so you can see whether organic search brings leads or just visits.",
        "**Google Ads:** import the key event as a conversion (in Google Ads: Goals → Conversions → Import → Google Analytics 4) to measure and optimise campaigns. See the [Google Ads setup guide](/blog/google-ads-setup-guide).",
      ] },
      { p: "When numbers look lower than you expect, remember that consent and ad blockers hide some visitors from GA4. See [why GA4 and Search Console numbers don't match](/blog/ga4-vs-search-console-data)." },
      { h2: "Key events next to your SEO" },
      { p: "Pagelyt's [Google data dashboard](/features/google-integrations) shows key events per page alongside Search Console clicks and the issues on each page, so you can see which pages bring leads, not just visits." },
    ],
    faq: [
      [
        "What is the difference between a key event and a conversion in GA4?",
        "They used to be the same thing. Since 2024, GA4 calls the actions you mark as important key events. The word conversion is now used for key events imported into Google Ads for bidding and reporting.",
      ],
      [
        "How many key events should I set up?",
        "Usually 2 to 5: the actions that show a visitor became a lead or customer. Marking every click as a key event makes the reports meaningless.",
      ],
      [
        "Why isn't my key event showing in reports?",
        "Standard reports can take 24 to 48 hours. If it's missing from DebugView too, the event isn't being sent: check the event name matches exactly, including lower case, and that the tag loads on that page.",
      ],
      [
        "Can I mark an event as a key event before it has fired?",
        "Yes. Add it under Admin → Data display → Key events → New key event using the exact name. It starts counting from the first time GA4 receives it.",
      ],
      [
        "Do key events count past data?",
        "No. Marking an event as a key event only counts from that point onwards. Past occurrences stay as ordinary events.",
      ],
    ],
    related: ["google-analytics-4-setup-guide", "ga4-vs-search-console-data", "google-ads-setup-guide"],
  },
];
