// Second batch of blog posts. Same format as POSTS in blog-data.ts, which appends these.
import type { Post } from "./blog-data";

export const MORE_POSTS: Post[] = [
  {
    slug: "why-is-my-website-not-showing-on-google",
    tag: "SEO",
    title: "Why Is My Website Not Showing on Google? Causes and Fixes",
    description:
      "Why is my website not showing on Google? Check indexing, noindex tags, robots.txt, sitemaps and duplicate content, with a fix for each common cause.",
    h1: "Why isn't my website showing up on Google?",
    lead: "You search for your business and your site isn't there. The cause is almost always one of a handful of fixable problems. Here's how to find which one.",
    keywords: [
      "website not showing on Google",
      "why is my website not on Google",
      "how to get my website on Google",
      "check if my site is indexed",
      "Google Search Console indexing",
    ],
    body: [
      { h2: "First, check whether Google has indexed your site" },
      {
        p: "Search Google for **site:yourdomain.com**. If nothing comes back, Google hasn't indexed any of your pages. If some pages appear but not the one you want, the problem is with that page, not the whole site.",
      },
      {
        p: "For a definitive answer, use the **URL Inspection** tool in Google Search Console. It tells you whether a URL is on Google, when Googlebot last crawled it and, if it isn't indexed, the reason why.",
      },
      {
        tip: "The site: search is a quick estimate, not an exact count. Use Search Console for anything you need to rely on.",
      },
      { h2: "Is your website brand new?" },
      {
        p: "A new site usually takes a few days to a few weeks to appear, and Google doesn't promise a timeline. You can speed it up by adding the site to Search Console, submitting your XML sitemap and linking to it from places Google already crawls, such as your social profiles or a business directory listing.",
      },
      { h2: "Technical reasons Google can't index your site" },
      {
        ol: [
          "**robots.txt blocks Googlebot.** A single **Disallow: /** line stops Google crawling everything. This often happens when a site moves from a staging server to live and the staging rules come with it.",
          "**A noindex tag.** Many website builders have a 'discourage search engines' or 'hide from search' setting. In WordPress it's under Settings, Reading. Leave it on and Google is told not to index your pages.",
          "**The wrong canonical tag.** If a page's canonical tag points to a different URL, Google indexes that other URL instead. See [how to fix canonical tags](/fix/no-canonical).",
          "**No XML sitemap.** A sitemap tells Google which pages exist. Without one, pages that aren't well linked can be missed. See [how to add a sitemap](/fix/no-sitemap).",
          "**Server errors or a slow server.** If your server returns errors or takes seconds to respond, Google crawls less. See [fixing slow server response](/fix/slow-response).",
          "**Orphan pages.** Pages that no other page links to are hard for Google to find and look unimportant when it does.",
          "**Content hidden behind logins or scripts.** Google can't index what it can't see. Content that only loads after a click, or sits behind a login, may never be indexed.",
        ],
      },
      { h2: "What does 'Discovered, currently not indexed' mean?" },
      {
        p: "Google knows the URL exists, usually from your sitemap or a link, but hasn't crawled it yet. Often Google decided the page wasn't a priority, or held back because crawling more would have overloaded your server.",
      },
      {
        p: "**How to fix it:** link to the page from your important pages and menu, make sure your server responds quickly, and keep your sitemap limited to pages you actually want in Google.",
      },
      { h2: "What does 'Crawled, currently not indexed' mean?" },
      {
        p: "Google fetched the page and chose not to add it to the index, at least for now. This is usually a judgement about quality or duplication, not a technical error. Thin pages, near-duplicate pages (tag archives, filtered product lists, location pages that only swap the town name) and pages that add nothing new are common causes.",
      },
      {
        p: "**How to fix it:** improve or merge thin pages, make sure each page answers something specific that other pages on your site don't, and strengthen internal links. Asking Google to index the page again without changing it rarely helps. Our guide to [Crawled – currently not indexed](/blog/crawled-currently-not-indexed) covers both statuses in detail, and [how to fix thin content](/fix/crawl-thin-content) covers the most common cause.",
      },
      { h2: "Your site is indexed but doesn't rank" },
      {
        p: "Being indexed and ranking are different things. Search for your exact business name first. If you don't appear even for that, it's an indexing problem or a very new site. If you appear for your name but not for searches like 'plumber in Leeds', it's a ranking problem.",
      },
      {
        ul: [
          "Give every page a unique title tag that contains the phrase people search for. See [how to write title tags](/blog/meta-title-and-description-guide).",
          "Create a dedicated page for each service and each area you serve, rather than listing everything on one page.",
          "For local searches, set up and complete a Google Business Profile, then ask happy customers for reviews with a free [Google review link](/tools/google-review-link-generator).",
          "Earn links from local directories, suppliers, partners and press. Links are still one of the strongest signals Google uses.",
        ],
      },
      { h2: "Did your site suddenly disappear from Google?" },
      {
        p: "If you used to rank and now don't, look at what changed recently. The usual suspects are a redesign or migration that added a noindex tag or changed URLs without redirects, a robots.txt change, an [expired domain](/tools/domain-age-checker) or SSL certificate, a manual action (check the Manual actions report in Search Console) or a Google core update that re-evaluated your content.",
      },
      {
        p: "If your site used to rank and has slipped, see [why Google rankings drop](/blog/why-did-my-google-rankings-drop). If it ranks for you but not for others, see [why your Google ranking is different for other people](/blog/why-is-my-google-ranking-different).",
      },
      { h2: "How to get your website on Google, step by step" },
      {
        ol: [
          "Verify your site in Google Search Console.",
          "Submit your XML sitemap in the Sitemaps report.",
          "Check robots.txt and remove any noindex tag from pages you want found.",
          "Inspect your home page URL and click Request indexing.",
          "Link to your key pages from the home page and main menu.",
          "Create a Google Business Profile if you serve customers in a local area.",
        ],
      },
      {
        p: "Not sure which of these applies to you? [Run a free website audit](/). Pagelyt checks robots.txt, noindex tags, canonical tags, your sitemap and server response time in one scan.",
      },
    ],
    faq: [
      [
        "How long does it take for a new website to show up on Google?",
        "Usually a few days to a few weeks. Submitting a sitemap in Google Search Console and linking to the site from existing profiles can speed it up, but Google doesn't guarantee a timeline.",
      ],
      [
        "Why does my website show on Bing but not on Google?",
        "Each search engine crawls and indexes on its own. Check Google Search Console for Google-specific problems such as crawl errors, a manual action or pages Google chose not to index.",
      ],
      [
        "Does paying for Google Ads help my website get indexed?",
        "No. Google Ads and organic search are separate. Advertising doesn't affect whether your pages are indexed or how they rank.",
      ],
      [
        "How do I ask Google to index my website?",
        "In Google Search Console, paste the URL into URL Inspection and click Request indexing. That's fine for a few key pages. For a whole site, submit an XML sitemap instead.",
      ],
      [
        "Why are my pages 'Crawled, currently not indexed'?",
        "Google fetched them but decided they weren't worth indexing yet, usually because they're thin, very similar to other pages or add little new information. Improving or merging those pages is the fix.",
      ],
    ],
    related: ["technical-seo-checklist", "meta-title-and-description-guide"],
  },

  {
    slug: "how-to-get-cited-in-google-ai-overviews",
    tag: "GEO",
    title: "How to Get Cited in Google AI Overviews and AI Mode",
    description:
      "How to get cited in Google AI Overviews and AI Mode: what cited pages have in common, how AI Mode picks sources, and how to write answers AI can quote.",
    h1: "How to get your website cited in Google AI Overviews and AI Mode.",
    lead: "AI Overviews and AI Mode answer the question at the top of Google and link to a handful of sources. Here's what decides which pages earn those links.",
    keywords: [
      "how to appear in Google AI Overviews",
      "Google AI Overviews SEO",
      "AI Mode SEO",
      "how to get cited by Google AI Mode",
      "get cited in AI Overviews",
      "AI Overview ranking factors",
      "does schema help AI Overviews",
      "opt out of AI Overviews",
    ],
    body: [
      { h2: "What are AI Overviews and AI Mode?" },
      {
        p: "**AI Overviews** are AI-written summaries that appear above the regular results for many searches, with links to the pages they draw from. **AI Mode** is a separate, conversational search experience that handles follow-up questions and also cites sources. Both are built on Google's normal search index.",
      },
      { h2: "What makes a page eligible to appear?" },
      {
        p: "Google says there are no extra technical requirements beyond normal Search. A page needs to be indexed and eligible to show in results with a snippet. You don't need special AI markup, an AI-specific file or a particular schema type. The entry ticket is ordinary SEO:",
      },
      {
        ul: [
          "Googlebot can crawl the page, so it isn't blocked in robots.txt.",
          "The page is indexed. Check it with URL Inspection in Search Console.",
          "The page is allowed to show a snippet, so it doesn't use nosnippet or a very small max-snippet value.",
        ],
      },
      {
        tip: "Blocking Google-Extended in robots.txt does not remove you from AI Overviews. Google-Extended controls whether your content is used for Gemini models outside Search, not whether Google Search shows it.",
      },
      { h2: "How does Google choose which sources to cite?" },
      {
        p: "Google hasn't published a formula. AI Overviews pull specific passages that answer the question, so a page doesn't have to rank first overall to be cited. A clear passage on a page further down the results can still be picked. Strong rankings help, but they aren't the whole story.",
      },
      {
        p: "Across industry studies and Google's own guidance, the same qualities keep coming up:",
      },
      {
        ul: [
          "**A direct answer** in the first sentence or two under a heading that matches the question.",
          "**Specific facts:** numbers, steps, names, prices, conditions and exceptions, not vague generalities.",
          "**Original information:** your own data, examples and experience, rather than a rewrite of what already ranks.",
          "**Clear authorship** and signs that the writer knows the subject, which Google calls E-E-A-T (experience, expertise, authoritativeness and trust).",
          "**Up-to-date content** for topics that change, with old figures and screenshots refreshed.",
        ],
      },
      { h2: "How to get cited in Google AI Mode" },
      {
        p: "AI Mode follows the same rules as AI Overviews: a page must be indexed and allowed to show a snippet, and there is no separate AI Mode markup. What differs is how it searches. Google describes a \"query fan-out\" technique: AI Mode splits a question into related sub-questions, searches for each, and builds its answer from the pages that cover them best.",
      },
      {
        p: "That rewards pages that answer the follow-up questions too, not just the headline one:",
      },
      {
        ul: [
          "**Cover the next question.** After 'what is X', answer 'how much does X cost', 'X vs Y' and 'how to fix X' on the same page or on linked pages.",
          "**Make each section stand alone.** A sub-question may only pull one passage, so each heading's first two sentences should answer it without the rest of the page.",
          "**Use comparison tables and clear lists.** AI Mode often answers comparisons and step-by-step questions, and both are easy to quote from structured content.",
          "**Link related pages together.** A cluster of pages on one topic gives AI Mode more passages from your site to choose from.",
        ],
      },
      {
        p: "AI Mode traffic is counted with regular web search in the Search Console Performance report, so there's no separate AI Mode report to check yet.",
      },
      { h2: "How to structure content for AI Overviews" },
      {
        ol: [
          "Use headings that ask the questions your customers ask, such as 'How long does a boiler service take?'",
          "Answer in two or three plain sentences straight after the heading, then go into detail.",
          "Use numbered lists for steps and tables for comparisons, prices and specifications.",
          "Keep one idea per section, so each passage makes sense if it's quoted on its own.",
          "Add structured data that describes the page truthfully. See [how to add structured data](/fix/no-structured-data) and our [schema markup guide](/blog/schema-markup-guide).",
        ],
      },
      { h2: "Does structured data help with AI Overviews?" },
      {
        p: "Google says no special schema is needed to appear in AI features. Structured data still helps Google understand what your page is about and who's behind it, such as your business, products and authors, which supports everything else. Treat it as good housekeeping, not a shortcut.",
      },
      { h2: "How to track your AI Overview visibility" },
      {
        p: "At the time of writing, Search Console counts clicks and impressions from AI features inside its normal web search totals, so you can't cleanly separate them. A practical approach is to:",
      },
      {
        ul: [
          "Watch for queries where impressions rise but clicks fall, which often means an AI Overview is answering the question.",
          "Run your most important searches yourself and note whether you're cited.",
          "Track how AI assistants talk about your brand. Pagelyt's AI visibility check asks AI assistants about your business and records whether you're mentioned.",
        ],
      },
      { h2: "Can I stop my site appearing in AI Overviews?" },
      {
        p: "Only with the same controls that limit normal snippets: the nosnippet rule, data-nosnippet on specific sections or a max-snippet limit. These also shrink your regular search listing, so for most businesses the cost is higher than the benefit.",
      },
      {
        p: "Want to know if your site is ready for AI search? [Run a free audit](/) to check crawlability, structured data and AI crawler access in one go. For ChatGPT, see [how to get your website on ChatGPT search](/blog/how-to-get-your-website-on-chatgpt).",
      },
    ],
    faq: [
      [
        "Do I need to rank number one to appear in an AI Overview?",
        "No. AI Overviews cite passages that answer the question well, and these can come from pages that rank lower down. Ranking well still improves your chances.",
      ],
      [
        "Do AI Overviews reduce clicks to websites?",
        "Many publishers report fewer clicks on searches that show an AI Overview, especially simple factual ones. The clicks that remain tend to come from people who want more depth, which favours detailed, original pages.",
      ],
      [
        "Does llms.txt help with Google AI Overviews?",
        "Google has said it doesn't use llms.txt for Search or AI Overviews. It may still be useful for other AI tools. See our guide to what llms.txt is.",
      ],
      [
        "How long does it take to show up in AI Overviews?",
        "There's no set time. Once a page is indexed and Google has recrawled your changes, it becomes eligible straight away. Whether it's cited depends on the query and the competing pages.",
      ],
      [
        "Is optimising for AI Overviews different from SEO?",
        "Mostly no. Google says the same SEO best practices apply. The main difference is in how you write: clearer, more direct answers that work as standalone passages.",
      ],
    ],
    related: ["what-is-geo-generative-engine-optimisation", "what-is-llms-txt"],
  },

  {
    slug: "robots-txt-for-ai-crawlers",
    tag: "GEO",
    title: "Robots.txt for AI Crawlers: GPTBot & OAI-SearchBot Examples",
    description:
      "Copy-paste robots.txt examples to allow or block GPTBot and OAI-SearchBot, plus what ClaudeBot, PerplexityBot and Google-Extended do and which to keep.",
    h1: "Robots.txt for AI crawlers: what to allow and what to block.",
    lead: "AI companies send different bots to train models and to answer questions. Block the wrong one and you can disappear from AI search without meaning to.",
    keywords: [
      "robots.txt AI crawlers",
      "GPTBot robots.txt",
      "OAI-SearchBot robots.txt",
      "block GPTBot",
      "allow GPTBot",
      "ClaudeBot robots.txt",
      "Google-Extended",
      "block AI bots",
      "OAI-SearchBot",
    ],
    body: [
      { h2: "What is robots.txt?" },
      {
        p: "robots.txt is a plain text file at the root of your website, for example yourdomain.com/robots.txt. It tells crawlers which parts of your site they may visit. Each group of rules starts with a **User-agent** line naming the crawler, followed by **Allow** and **Disallow** lines.",
      },
      {
        p: "It's a polite request, not a lock. Reputable crawlers follow it. Badly behaved scrapers ignore it, so anything truly private belongs behind a login.",
      },
      { h2: "GPTBot robots.txt examples" },
      {
        p: "GPTBot is OpenAI's training crawler. Its user-agent token in robots.txt is **GPTBot**. Add one of these groups anywhere in your robots.txt. Order doesn't matter: a crawler follows the group that names it, and ignores the general rules for every other bot.",
      },
      { h3: "Block GPTBot (stop training on your site)" },
      { code: "User-agent: GPTBot\nDisallow: /" },
      { h3: "Allow GPTBot" },
      { code: "User-agent: GPTBot\nAllow: /" },
      { h3: "Block GPTBot from one folder only" },
      { code: "User-agent: GPTBot\nDisallow: /members/\nAllow: /" },
      {
        tip: "Blocking GPTBot does not remove you from ChatGPT search. That's a different bot, OAI-SearchBot, below.",
      },
      { h2: "OAI-SearchBot robots.txt example" },
      {
        p: "OAI-SearchBot is the crawler OpenAI uses to find pages for ChatGPT search answers and their citations. If you want ChatGPT to link to you, allow it, even if you block GPTBot:",
      },
      { code: "# Cited in ChatGPT search, not used for training\nUser-agent: OAI-SearchBot\nAllow: /\n\nUser-agent: GPTBot\nDisallow: /" },
      {
        p: "Changes to robots.txt can take about a day to reach OpenAI's systems. Check what each bot can reach with the free [AI bot checker](/tools/ai-bot-checker).",
      },
      { h2: "The main AI crawlers and what they do" },
      {
        p: "Most big AI companies now run separate bots for **training** their models and for **search**, meaning fetching pages to answer a user's question with a citation. That split is what makes a sensible policy possible.",
      },
      {
        ul: [
          "**GPTBot (OpenAI):** collects content that may be used to train OpenAI's models.",
          "**OAI-SearchBot (OpenAI):** finds pages for ChatGPT search results. Block it and you're unlikely to be cited there. See [how to get your website on ChatGPT search](/blog/how-to-get-your-website-on-chatgpt).",
          "**ChatGPT-User (OpenAI):** fetches a page when someone asks ChatGPT to look at it.",
          "**ClaudeBot (Anthropic):** collects content that may be used to train Claude models.",
          "**Claude-SearchBot and Claude-User (Anthropic):** search indexing and pages fetched at a user's request.",
          "**PerplexityBot and Perplexity-User:** Perplexity's search index and user-requested fetches.",
          "**Google-Extended:** not a separate crawler but a robots.txt token. It controls whether Google may use your content for Gemini models. It does not affect Google Search or AI Overviews.",
          "**Applebot-Extended:** a similar token for Apple's AI training.",
          "**CCBot (Common Crawl):** builds an open web archive that many AI models are trained on.",
        ],
      },
      {
        tip: "Crawler names change and new ones appear. Check each company's own crawler documentation before you rely on any list, including this one.",
      },
      { h2: "Should I block AI crawlers?" },
      {
        p: "It depends on what you want from AI tools:",
      },
      {
        ul: [
          "**You want AI assistants to recommend you** (most businesses): allow the search and user bots. Allowing training bots is your choice, and it may help AI models know your brand.",
          "**You publish original content and don't want it used for training:** block the training bots but keep the search bots, so you can still be cited.",
          "**Private or paid content:** don't rely on robots.txt at all. Put it behind a login.",
        ],
      },
      { h2: "Example: allow all AI search, block training" },
      {
        code: "# Search and user-requested fetches: allowed\nUser-agent: OAI-SearchBot\nUser-agent: ChatGPT-User\nUser-agent: Claude-SearchBot\nUser-agent: Claude-User\nUser-agent: PerplexityBot\nUser-agent: Perplexity-User\nAllow: /\n\n# Model training: blocked\nUser-agent: GPTBot\nUser-agent: ClaudeBot\nUser-agent: Google-Extended\nUser-agent: Applebot-Extended\nUser-agent: CCBot\nDisallow: /\n\n# Everyone else, including Googlebot\nUser-agent: *\nAllow: /\n\nSitemap: https://yourdomain.com/sitemap.xml",
      },
      { h2: "Example: welcome every AI crawler" },
      {
        p: "If you want maximum visibility, you don't need AI-specific rules at all. A site with no rules that block them is open to every crawler. The simplest version is:",
      },
      {
        code: "User-agent: *\nAllow: /\n\nSitemap: https://yourdomain.com/sitemap.xml",
      },
      {
        p: "To build your own file without writing it by hand, use the free [robots.txt generator](/tools/robots-txt-generator): choose which search and AI crawlers may visit, then download it.",
      },
      { h2: "How to check you're not blocking AI crawlers by accident" },
      {
        p: "Many sites block AI bots without anyone deciding to. Common causes are security plugins, a CDN or hosting setting that blocks AI bots with one click, and old robots.txt rules copied from a template. Check three places:",
      },
      {
        ol: [
          "Open yourdomain.com/robots.txt and read every User-agent group.",
          "Look at your CDN or firewall settings for bot-blocking or AI-blocking options.",
          "Check your server logs for AI bot visits that get a 403 (forbidden) response.",
        ],
      },
      {
        p: "Pagelyt's [GEO check](/features/geo) reads your robots.txt and flags AI crawlers that are blocked. Test a single rule with the free [robots.txt tester](/tools/robots-txt-tester), see which bots can reach you with the [AI bot checker](/tools/ai-bot-checker), read [how to unblock AI crawlers](/fix/ai-blocked), or [run a free Pagelyt scan](/) to check the whole site.",
      },
    ],
    faq: [
      [
        "Does blocking GPTBot remove my site from ChatGPT?",
        "Blocking GPTBot stops your content being collected for training. ChatGPT search uses a different bot, OAI-SearchBot, so allow that one if you want to be cited in ChatGPT search.",
      ],
      [
        "Does blocking Google-Extended affect my Google rankings?",
        "No. Google-Extended only controls whether your content is used for Gemini models. It has no effect on Google Search rankings or on AI Overviews.",
      ],
      [
        "Do AI crawlers respect robots.txt?",
        "The major AI companies say their automated crawlers follow robots.txt. User-triggered fetches may be treated differently, and some lesser-known scrapers ignore it, so use firewall rules if you need a hard block.",
      ],
      [
        "Where does the robots.txt file go?",
        "At the root of each host, for example yourdomain.com/robots.txt. Subdomains such as shop.yourdomain.com need their own file.",
      ],
      [
        "Can robots.txt remove a page from Google?",
        "No. Blocking crawling doesn't remove a page that's already indexed. Use a noindex tag instead, and leave the page crawlable so Google can see the tag.",
      ],
    ],
    related: ["what-is-llms-txt", "how-to-get-cited-in-google-ai-overviews"],
  },

  {
    slug: "what-is-llms-txt",
    tag: "GEO",
    title: "What Is llms.txt? Example, Format and Whether You Need One",
    description:
      "What is llms.txt? The proposed file that summarises your site for AI assistants: the format, a full example, who reads it today and whether you need one.",
    h1: "What is llms.txt, and does your website need one?",
    lead: "llms.txt is a short Markdown file that points AI tools to your most useful pages. Here's how it works, how to write one and what it can and can't do.",
    keywords: [
      "what is llms.txt",
      "llms.txt example",
      "how to create llms.txt",
      "llms-full.txt",
      "does Google use llms.txt",
      "llms.txt SEO",
    ],
    body: [
      { h2: "What is llms.txt?" },
      {
        p: "llms.txt is a proposed standard, first suggested in 2024, for a Markdown file at **yourdomain.com/llms.txt**. It gives large language models a short summary of your website and a curated list of links to your most useful pages, in a format that's much easier for a machine to read than a full web page with menus, scripts and adverts.",
      },
      {
        p: "Think of it as a hand-written map of your site for AI tools, where a sitemap is a complete list of every URL.",
      },
      { h2: "What does an llms.txt file look like?" },
      {
        p: "The format is simple Markdown: your site's name as a heading, a one-line summary in a quote, then sections of links with a short description of each.",
      },
      {
        code: "# Acme Plumbing\n\n> Emergency and planned plumbing for homes and small businesses in Leeds, with 24/7 call-outs.\n\n## Services\n- [Boiler repair](https://acme.example/boiler-repair): Same-day boiler repairs and servicing\n- [Emergency plumber](https://acme.example/emergency): 24/7 call-outs, typical arrival times and prices\n\n## Help\n- [Prices](https://acme.example/prices): Call-out fees and hourly rates\n- [FAQs](https://acme.example/faq): Guarantees, payment and booking questions\n\n## Optional\n- [About us](https://acme.example/about): Team, history and accreditations",
      },
      {
        p: "A section called **Optional** marks links an AI tool can skip if it needs to keep things short.",
      },
      { h2: "llms.txt vs robots.txt vs sitemap.xml" },
      {
        ul: [
          "**robots.txt** says which crawlers may visit which parts of your site. It's about access.",
          "**sitemap.xml** lists every URL you want search engines to find. It's about completeness.",
          "**llms.txt** summarises your site and highlights the pages that matter most. It's about understanding.",
        ],
      },
      { h2: "Does llms.txt actually work?" },
      {
        p: "Here's the honest answer. Google has said it doesn't use llms.txt for Search or for AI Overviews, and that the file won't help or hurt your rankings. Adoption studies suggest only around one in ten websites has one. No major AI search engine has confirmed it uses the file when choosing which sources to cite.",
      },
      {
        p: "Where it does help today is with AI tools and agents that are pointed at a site directly, such as coding assistants reading developer documentation, and tools that specifically look for the file. It's a small, low-risk bet on where AI browsing is heading.",
      },
      {
        tip: "Do the basics first. [Letting AI crawlers in](/blog/can-chatgpt-see-my-website), writing clear answers and adding structured data matter far more than llms.txt.",
      },
      { h2: "How to create an llms.txt file" },
      {
        ol: [
          "Write a one-line summary of what your business does, for whom and where.",
          "Pick the 5 to 20 pages that answer the questions customers ask most: services, prices, FAQs, policies.",
          "Give each link a short, plain-English description.",
          "Save it as llms.txt and upload it to the root of your site so it loads at yourdomain.com/llms.txt.",
          "Update it when you add or remove important pages.",
        ],
      },
      {
        p: "If you don't want the file itself showing up in search results, you can send an X-Robots-Tag: noindex header for it. See our [llms.txt fix guide](/fix/no-llms) for platform-specific steps.",
      },
      { h2: "What is llms-full.txt?" },
      {
        p: "llms-full.txt is an optional companion file that contains the full text of your key pages in one Markdown document, so an AI tool can read everything in one request. It's mostly used by documentation sites. Most small business websites don't need one.",
      },
      {
        p: "Pagelyt checks whether your site has an llms.txt file as part of its [GEO score](/features/geo). Make one in a minute with the free [llms.txt generator](/tools/llms-txt-generator), make sure AI crawlers can reach it with the [robots.txt guide for AI crawlers](/blog/robots-txt-for-ai-crawlers), or [run a free Pagelyt scan](/) to see where you stand.",
      },
    ],
    faq: [
      [
        "Is llms.txt an official standard?",
        "No. It's a community proposal, not a standard from a body like the W3C or IETF. Support depends on each AI tool choosing to read it.",
      ],
      [
        "Does Google use llms.txt?",
        "Google has said it doesn't use llms.txt for Google Search or AI Overviews, and that having one won't help or hurt your rankings.",
      ],
      [
        "Will adding llms.txt hurt my SEO?",
        "No. It's a separate file that search engines don't use for ranking. The only cost is the time it takes to write and maintain.",
      ],
      [
        "Where should I put my llms.txt file?",
        "At the root of your domain, so it loads at yourdomain.com/llms.txt, the same place as robots.txt.",
      ],
      [
        "Can llms.txt stop AI using my content?",
        "No. llms.txt is a guide, not access control. To control which AI crawlers can visit your site, use robots.txt or firewall rules.",
      ],
    ],
    related: ["robots-txt-for-ai-crawlers", "what-is-geo-generative-engine-optimisation"],
  },

  {
    slug: "schema-markup-guide",
    tag: "SEO",
    title: "What Is Schema Markup? A Beginner's Guide to JSON-LD",
    description:
      "What is schema markup? A beginner's guide to structured data: how JSON-LD works, which types most sites need, rich results and how to test your markup.",
    h1: "Schema markup explained: a beginner's guide to structured data.",
    lead: "Schema markup is a small block of code that tells search engines and AI tools exactly what your page is about. Here's what to add and how.",
    keywords: [
      "what is schema markup",
      "structured data SEO",
      "JSON-LD",
      "local business schema",
      "FAQ schema",
      "rich results",
    ],
    body: [
      { h2: "What is schema markup?" },
      {
        p: "Schema markup, also called structured data, is code that describes your page in a vocabulary search engines agree on, published at schema.org. Instead of Google guessing that '4.8' next to some stars is a rating, your markup says so explicitly: this is a product, this is its price, this is its average rating from 212 reviews.",
      },
      { h2: "Why does schema markup matter?" },
      {
        ul: [
          "**Rich results:** it can make your listing eligible for extras like review stars, prices, breadcrumbs and event dates, which stand out and can earn more clicks.",
          "**Understanding:** it helps Google connect your pages to real things, such as your business, its address, your products and your authors.",
          "**AI search:** AI tools can read the same markup, which makes facts about your business easier to extract correctly.",
        ],
      },
      { h2: "JSON-LD, Microdata or RDFa?" },
      {
        p: "There are three ways to write structured data. Use **JSON-LD**. Google recommends it, it sits in one script block instead of being woven through your HTML, and it's the easiest to add and maintain.",
      },
      { h2: "A JSON-LD example for a local business" },
      {
        code: '<script type="application/ld+json">\n{\n  "@context": "https://schema.org",\n  "@type": "Plumber",\n  "name": "Acme Plumbing",\n  "url": "https://acme.example",\n  "telephone": "+44 113 000 0000",\n  "address": {\n    "@type": "PostalAddress",\n    "streetAddress": "12 High Street",\n    "addressLocality": "Leeds",\n    "postalCode": "LS1 1AA",\n    "addressCountry": "GB"\n  },\n  "openingHours": "Mo-Su 00:00-23:59"\n}\n</script>',
      },
      {
        p: "Plumber is a more specific type of LocalBusiness. Always pick the most specific type that's accurate.",
      },
      { h2: "Which schema types should you use?" },
      {
        ul: [
          "**Organization** on your home page: name, logo, social profiles and contact details.",
          "**LocalBusiness** (or a more specific type) if customers visit you or you serve an area.",
          "**Product** with Offer and AggregateRating for things you sell.",
          "**Article** or BlogPosting for blog posts and news, including the author.",
          "**BreadcrumbList** to show your site structure in search results.",
          "**Event**, Recipe, VideoObject and JobPosting where they genuinely apply.",
        ],
      },
      { h2: "What happened to FAQ rich results?" },
      {
        p: "Google has steadily cut back FAQ rich results, the expandable questions that used to appear under a listing. In 2023 it limited them to a small set of authoritative government and health websites, and in 2026 it stopped showing them altogether. HowTo rich results were removed in 2023.",
      },
      {
        p: "FAQPage markup itself isn't invalid. Google has said it can still use it to understand a page, and other search engines and AI tools can read it too. If your page genuinely has a questions-and-answers section, keeping the markup is fine. Just don't add it expecting extra space in Google's results.",
      },
      { h2: "How to add schema markup" },
      {
        ol: [
          "**Use your platform.** SEO plugins for WordPress, and built-in settings on Shopify, Wix and Squarespace, add common types for you.",
          "**Use a generator** for anything extra, then paste the JSON-LD into your page's head or body.",
          "**Write it by hand** if you're comfortable with code. It's just JSON.",
        ],
      },
      {
        p: "Then test it. Google's **Rich Results Test** shows which rich results a page is eligible for, and the **Schema Markup Validator** at validator.schema.org checks any schema.org type. See our [structured data fix guide](/fix/no-structured-data) for more detail.",
      },
      { h2: "Common schema markup mistakes" },
      {
        ul: [
          "Marking up content that isn't visible on the page, such as reviews or FAQs that only exist in the code.",
          "Self-written or fake reviews in AggregateRating. Google can issue a manual action for this.",
          "Choosing the wrong type, or leaving out required properties such as a product's price.",
          "Several conflicting Organization blocks added by different plugins.",
          "Letting it go stale, such as old prices, opening hours or event dates.",
        ],
      },
      {
        p: "Pagelyt checks every page it scans for structured data. Write your first block with the free [schema markup generator](/tools/schema-markup-generator), check many pages at once with the [bulk schema checker](/tools/bulk-schema-checker), follow the fix guide for [missing structured data](/fix/no-structured-data), or [run a free Pagelyt audit](/) to see what your site is missing.",
      },
    ],
    faq: [
      [
        "Does schema markup improve rankings?",
        "Not directly. Google says structured data isn't a general ranking factor. It helps Google understand your page and can make you eligible for rich results, which can improve click-through rate.",
      ],
      [
        "What is the difference between schema markup and structured data?",
        "In everyday use they mean the same thing. Structured data is the general idea of machine-readable information, and schema.org is the vocabulary most websites use to write it.",
      ],
      [
        "Where do I put JSON-LD on my page?",
        "Anywhere in the HTML, usually in the head. Google reads JSON-LD in the head or body, including when it's added by JavaScript.",
      ],
      [
        "Should I still use FAQ schema?",
        "Use it only where the page genuinely has a visible questions-and-answers section. Google no longer shows FAQ rich results, but the markup can still help search engines and AI tools understand the page.",
      ],
      [
        "How long does it take for rich results to appear?",
        "After Google recrawls the page, often within days to a few weeks. Valid markup makes a page eligible, but Google doesn't guarantee to show rich results.",
      ],
    ],
    related: ["technical-seo-checklist", "how-to-get-cited-in-google-ai-overviews"],
  },

  {
    slug: "pagespeed-insights-score-explained",
    tag: "Performance",
    title: "PageSpeed Insights Score Explained: What Is a Good Score?",
    description:
      "What a PageSpeed Insights score means, what counts as good, why it changes between runs, and how lab data differs from the field data Google ranks on.",
    h1: "PageSpeed Insights explained: what is a good score, and why does it keep changing?",
    lead: "You run PageSpeed Insights twice and get two different scores, and mobile is always worse. Here's what the numbers actually mean and which ones matter.",
    keywords: [
      "PageSpeed Insights score",
      "what is a good PageSpeed score",
      "why does my PageSpeed score change",
      "lab data vs field data",
      "Lighthouse performance score",
      "improve PageSpeed score mobile",
    ],
    body: [
      {
        p: "Once the basics validate, add the recommended fields too, such as image, dates, address and price. See [how to complete your structured data](/fix/schema-recommended).",
      },
      { h2: "What is PageSpeed Insights?" },
      {
        p: "PageSpeed Insights is Google's free tool for measuring how fast a page loads. It shows two very different kinds of data on one screen, and mixing them up causes most of the confusion:",
      },
      {
        ul: [
          "**Field data** (the top section) comes from real Chrome users who visited your site over the last 28 days, through the Chrome User Experience Report. This is what Google uses for Core Web Vitals in search.",
          "**Lab data** (the score out of 100) comes from Lighthouse running one simulated test, right now, on an emulated mid-range phone with a throttled connection.",
        ],
      },
      { h2: "What is a good PageSpeed Insights score?" },
      {
        ul: [
          "**90 to 100:** good (green).",
          "**50 to 89:** needs improvement (orange).",
          "**0 to 49:** poor (red).",
        ],
      },
      {
        p: "But the score out of 100 is a lab number. Google's ranking signal uses your **field** Core Web Vitals, not the Lighthouse score. A site can score 65 in the lab and still pass Core Web Vitals for real users.",
      },
      { h2: "Why does my PageSpeed score change every time I test?" },
      {
        p: "Each lab test is a fresh run, and lots of things vary between runs:",
      },
      {
        ul: [
          "How quickly your server responds at that moment.",
          "Third-party scripts, adverts and chat widgets that load differently each time.",
          "Whether your CDN cache was warm or cold.",
          "Load on Google's own test machines.",
          "Updates to Lighthouse, which can shift scores across the board overnight.",
        ],
      },
      {
        p: "A swing of a few points either way is normal. Run the test three to five times and use the middle result, and compare before and after with the same tool and settings.",
      },
      { h2: "Why is my mobile score so much lower than desktop?" },
      {
        p: "The mobile test deliberately simulates a slower phone on a slower connection, because that's what many real visitors use. Your page has to do the same work with less processing power and less bandwidth, so heavy JavaScript and large images hurt far more. A low mobile score with a good desktop score is very common.",
      },
      { h2: "Lab data vs field data: which matters more?" },
      {
        p: "**Field data** tells you what real visitors experience and is what Google uses for ranking. **Lab data** is a repeatable test that's best for diagnosing problems and checking fixes. When they disagree, trust the field data for 'how are we doing?' and use the lab data for 'what should we fix?'",
      },
      {
        p: "If the field section says there isn't enough data, your site doesn't get enough Chrome traffic to be included yet. That's normal for smaller sites. Use the lab data as your guide.",
      },
      { h2: "What does 'Core Web Vitals Assessment: Failed' mean?" },
      {
        p: "At least one of the three Core Web Vitals, measured at the 75th percentile of real visits, is outside the 'good' range. The thresholds are LCP (loading) at 2.5 seconds or less, INP (responsiveness) at 200 milliseconds or less, and CLS (visual stability) at 0.1 or less. Read [Core Web Vitals explained](/blog/core-web-vitals-explained) for what each one means.",
      },
      { h2: "How is the performance score calculated?" },
      {
        p: "The lab score is a weighted mix of five metrics. In current versions of Lighthouse, Total Blocking Time and Largest Contentful Paint carry the most weight, followed by Cumulative Layout Shift, with First Contentful Paint and Speed Index making up the rest. That's why heavy JavaScript, which drives Total Blocking Time, drags mobile scores down so much.",
      },
      { h2: "How to improve your PageSpeed score" },
      {
        ol: [
          "Resize and compress images, and serve WebP or AVIF. See our [image optimisation guide](/blog/image-optimisation-for-website-speed).",
          "Lazy-load images below the fold, but never the main hero image. See [lazy loading](/fix/no-lazy).",
          "Turn on Gzip or Brotli compression. See [enabling compression](/fix/no-compression).",
          "Cut server response time with caching and better hosting. See [slow server response](/fix/slow-response).",
          "Remove third-party scripts you don't need, and delay the rest until after the page loads.",
          "Set width and height on images and embeds so the layout doesn't jump.",
        ],
      },
      {
        tip: "Chasing 100 is rarely worth it. Aim to pass Core Web Vitals in field data, and get the lab score into the green or high orange. Pagelyt's [speed check](/features/performance) runs the same Lighthouse tests and ranks each fix by impact, so you know what to do first.",
      },
    ],
    faq: [
      [
        "Is a PageSpeed score of 50 bad?",
        "It means there's room to improve, especially on mobile. But the score is a lab test. What matters for Google rankings is whether your real-user Core Web Vitals pass.",
      ],
      [
        "Does PageSpeed Insights score affect SEO?",
        "Not directly. Google uses Core Web Vitals from real users as a ranking signal, not the Lighthouse score. Improving the score usually improves real-user speed too, though.",
      ],
      [
        "Why is my field data different from my lab data?",
        "Field data reflects many real visitors on different devices and networks over 28 days. Lab data is one simulated test on a slow phone. Real visitors are often faster than the lab simulation.",
      ],
      [
        "Why does PageSpeed Insights say there isn't enough real-world data?",
        "Your site doesn't yet have enough Chrome visitors to be included in the Chrome User Experience Report. Use the lab data instead, or measure real users with your own monitoring.",
      ],
      [
        "Can I get a 100 PageSpeed score on mobile?",
        "Yes, on a simple, lightweight page. Sites with adverts, chat widgets and lots of tracking scripts rarely reach it, and usually don't need to.",
      ],
    ],
    related: ["core-web-vitals-explained", "image-optimisation-for-website-speed"],
  },

  {
    slug: "spf-dkim-dmarc-explained",
    tag: "Security",
    title: "SPF, DKIM and DMARC Explained: Stop Emails Going to Spam",
    description:
      "SPF, DKIM and DMARC explained: what each email record does, example records, Gmail's sender rules and how to move DMARC from p=none to reject safely.",
    h1: "SPF, DKIM and DMARC explained: stop your emails going to spam.",
    lead: "Three DNS records decide whether Gmail and Outlook trust email from your domain. Here's what each one does and how to set them up without breaking anything.",
    keywords: [
      "SPF DKIM DMARC explained",
      "what is DMARC",
      "how to set up DMARC",
      "SPF record example",
      "emails going to spam",
      "Gmail sender requirements",
      "DMARC p=none",
    ],
    body: [
      { h2: "Why your emails are going to spam" },
      {
        p: "Email was designed with no way to prove who sent a message, which is why spoofing and phishing are so easy. SPF, DKIM and DMARC fix that. Gmail, Yahoo and Microsoft Outlook now require them for anyone sending in bulk (roughly 5,000 or more messages a day to their users), and they treat unauthenticated mail with suspicion even from small senders. Since late 2025, Gmail has been rejecting non-compliant bulk mail outright rather than just sending it to spam.",
      },
      { h2: "What is SPF?" },
      {
        p: "**SPF (Sender Policy Framework)** is a DNS TXT record that lists the servers allowed to send email for your domain. When a message arrives, the receiving server checks whether it came from one of those servers.",
      },
      {
        code: "v=spf1 include:_spf.google.com include:sendgrid.net ~all",
      },
      {
        ul: [
          "Each **include** adds a service that sends for you, such as your mailbox provider, newsletter tool or invoicing software.",
          "**~all** (soft fail) marks anything else as suspicious. **-all** (hard fail) says reject it. Never use **+all**, which lets anyone send as you; see [how to fix an SPF record that ends in +all](/fix/spf-open).",
          "You can only have **one** SPF record per domain. Merge services into one line rather than adding a second record.",
          "SPF allows at most 10 DNS lookups. Too many includes break it silently.",
        ],
      },
      { h2: "What is DKIM?" },
      {
        p: "**DKIM (DomainKeys Identified Mail)** adds a digital signature to every email. Your email provider signs outgoing messages with a private key, and you publish the matching public key in DNS. Receivers check the signature to confirm the message really came from your domain and wasn't altered on the way.",
      },
      {
        p: "You don't write DKIM records yourself. Each sending service (Google Workspace, Microsoft 365, Mailchimp and so on) gives you a record to add, usually at an address like selector._domainkey.yourdomain.com. Our guide to [setting up DKIM](/fix/no-dkim) covers the main providers. Turn it on in **every** service that sends as your domain.",
      },
      { h2: "What is DMARC?" },
      {
        p: "**DMARC** ties SPF and DKIM together. It tells receivers what to do when a message claiming to be from your domain fails those checks, and where to send reports about it. Crucially, it requires **alignment**: the domain that passes SPF or DKIM must match the domain in the From address people see.",
      },
      {
        code: "v=DMARC1; p=none; rua=mailto:dmarc-reports@yourdomain.com",
      },
      {
        p: "This record lives at _dmarc.yourdomain.com. The **p** value is your policy: none (monitor only), quarantine (send failures to spam) or reject (block them).",
      },
      { h2: "How to set up DMARC safely" },
      {
        ol: [
          "Publish a DMARC record with **p=none** and a reporting address. Nothing is blocked yet.",
          "Read the reports for two to four weeks. A DMARC reporting tool makes them readable. You'll find every service sending as your domain, including ones you'd forgotten, such as your CRM, booking system or website contact form.",
          "Fix SPF and DKIM for each legitimate sender until they all pass and align.",
          "Move to **p=quarantine**, and watch for problems.",
          "Once everything is clean, move to **p=reject**. Now nobody can send convincing email pretending to be you.",
        ],
      },
      {
        tip: "Jumping straight to p=reject can block your own invoices and newsletters. Always start with p=none and work up. When your reports look clean, follow [how to move DMARC beyond p=none](/fix/dmarc-none).",
      },
      { h2: "Do I need these if I don't send email from my domain?" },
      {
        p: "Yes. Unused domains are a favourite target for spoofing because nobody is watching them. For a domain that never sends email, publish an SPF record of **v=spf1 -all** and a DMARC record with **p=reject**. That tells every receiver that any email claiming to be from this domain is fake.",
      },
      { h2: "How to check your SPF, DKIM and DMARC" },
      {
        p: "Send an email to a Gmail address, open it, and choose **Show original**. Gmail shows PASS or FAIL for SPF, DKIM and DMARC. Pagelyt's security check also looks up your SPF and DMARC records on every scan. See [how to add SPF](/fix/no-spf) and [how to add DMARC](/fix/no-dmarc), or [run a free scan](/).",
      },
    ],
    faq: [
      [
        "Can I have two SPF records?",
        "No. Two SPF records make SPF fail completely. Combine all your sending services into a single record with several include entries.",
      ],
      [
        "What is the difference between ~all and -all in SPF?",
        "~all is a soft fail: unlisted senders are treated as suspicious. -all is a hard fail: they should be rejected. Most domains start with ~all and rely on DMARC to set the final policy.",
      ],
      [
        "Does DMARC stop spam in my inbox?",
        "No. DMARC stops other people sending email that pretends to be from your domain. It doesn't filter the email you receive.",
      ],
      [
        "Is p=none enough for Gmail and Yahoo?",
        "For their bulk sender rules, a DMARC record with p=none is the minimum. It doesn't protect your domain from spoofing, though, so plan to move to quarantine or reject.",
      ],
      [
        "How long do SPF, DKIM and DMARC changes take to work?",
        "DNS changes usually take effect within minutes to a few hours, and can take up to 48 hours depending on your DNS settings.",
      ],
    ],
    related: ["website-security-checklist", "free-website-audit-what-to-check"],
  },

  {
    slug: "image-optimisation-for-website-speed",
    tag: "Performance",
    title: "Image Optimisation for the Web: Formats, Sizes, Lazy Loading",
    description:
      "How to optimise images for the web: WebP vs AVIF, the right sizes, compression, responsive images, lazy loading and the LCP image. The biggest speed win.",
    h1: "How to optimise images for a faster website.",
    lead: "Images are usually the heaviest part of a web page and often the slowest thing to appear. Get them right and most speed problems shrink with them.",
    keywords: [
      "image optimisation for web",
      "WebP vs AVIF",
      "how to compress images for website",
      "best image size for website",
      "lazy loading images",
      "LCP image",
      "image SEO",
    ],
    body: [
      { h2: "Why image optimisation matters" },
      {
        p: "On most websites, images make up more of the page weight than anything else. The biggest image, usually the hero banner or a product photo, is very often the element Google measures for **Largest Contentful Paint (LCP)**, the loading part of Core Web Vitals. Slow images mean a slow-feeling site and a worse Core Web Vitals score.",
      },
      { h2: "Which image format should I use?" },
      {
        ul: [
          "**AVIF:** usually the smallest files for photos. Supported by all major current browsers, though slower to create.",
          "**WebP:** slightly larger than AVIF but still much smaller than JPEG, with near-universal browser support. The safe default.",
          "**JPEG:** the fallback for photos when you can't use the formats above.",
          "**PNG:** only for screenshots or graphics that need transparency and sharp edges. Never for photos.",
          "**SVG:** for logos, icons and simple illustrations. Tiny files that stay sharp at any size.",
        ],
      },
      {
        p: "The best approach is to serve AVIF where it's supported, with WebP or JPEG as a fallback. Many image CDNs and website platforms do this for you automatically; our guide to [serving images as WebP or AVIF](/fix/img-legacy-format) has the setting for WordPress, Shopify, Cloudflare and Next.js. By hand, it looks like this:",
      },
      {
        code: '<picture>\n  <source srcset="hero.avif" type="image/avif">\n  <source srcset="hero.webp" type="image/webp">\n  <img src="hero.jpg" alt="Plumber fixing a boiler"\n       width="1600" height="900" fetchpriority="high">\n</picture>',
      },
      { h2: "What size should website images be?" },
      {
        p: "Never upload a 5,000-pixel photo straight from a camera or phone to show it 800 pixels wide. Resize images to roughly the largest size they're displayed at, or about twice that for sharp results on high-resolution screens.",
      },
      {
        ul: [
          "Full-width hero images: around 1,600 to 2,000 pixels wide.",
          "Content and blog images: around 1,200 pixels wide.",
          "Thumbnails and cards: the displayed size, times two.",
        ],
      },
      {
        p: "Use **srcset** and **sizes** so phones download a smaller version than desktops. As a rule of thumb, aim for most images to be well under 200 KB.",
      },
      { h2: "How to compress images" },
      {
        p: "Compression removes data you can't see. A quality setting around 70 to 80 usually looks identical to the original at a fraction of the size. Good options include free tools like Squoosh, an image compression plugin for your CMS, or an image CDN that compresses and converts on the fly.",
      },
      { h2: "Lazy loading: what it is and when to use it" },
      {
        p: "Lazy loading tells the browser to wait before downloading images until the visitor scrolls near them. Add **loading=\"lazy\"** to images below the fold and the first view of the page loads faster. See [how to add lazy loading](/fix/no-lazy).",
      },
      {
        tip: "Never lazy-load the main image at the top of the page. It delays your LCP and makes your Core Web Vitals worse, not better.",
      },
      { h2: "How to speed up your LCP image" },
      {
        ol: [
          "Add **fetchpriority=\"high\"** to the main above-the-fold image, and only that one image.",
          "Make sure it isn't lazy-loaded.",
          "If it's a CSS background image, preload it with a link rel=\"preload\" tag, because the browser finds background images late.",
          "Serve it from your own domain or a fast CDN, at the right size and in a modern format.",
        ],
      },
      { h2: "Stop images making the page jump" },
      {
        p: "Always set **width** and **height** on images, or give their container a CSS aspect-ratio. The browser then reserves the right space before the image arrives, so text doesn't jump down the page. That jumping is what Cumulative Layout Shift (CLS) measures.",
      },
      { h2: "Image SEO basics" },
      {
        ul: [
          "Use descriptive file names, such as boiler-repair-leeds.webp rather than IMG_2041.jpg.",
          "Write alt text that describes the image for people who can't see it. See [how to write alt text](/fix/a11y-alt).",
          "Put images near related text, so search engines understand the context.",
        ],
      },
      {
        p: "Want to see which of your images are slowing you down? [Run a free scan](/) and Pagelyt lists your page weight, LCP and missing lazy loading.",
      },
    ],
    faq: [
      [
        "Is WebP or AVIF better?",
        "AVIF usually makes smaller files, while WebP has slightly wider support and is faster to create. Serving AVIF with a WebP or JPEG fallback gives you the best of both.",
      ],
      [
        "What is the best image size for a website?",
        "Resize each image to about the largest size it's displayed at, or twice that for sharp screens. Around 1,600 to 2,000 pixels wide is plenty for a full-width hero image.",
      ],
      [
        "Does image compression reduce quality?",
        "Lossy compression removes some data, but at quality settings around 70 to 80 the difference is usually invisible while the file is much smaller.",
      ],
      [
        "Should I lazy-load all images?",
        "No. Lazy-load images below the fold, but load the main image at the top of the page straight away, ideally with fetchpriority set to high.",
      ],
      [
        "Do images affect SEO?",
        "Yes, in two ways. Heavy images slow your page and hurt Core Web Vitals, and good file names and alt text help your images appear in image search.",
      ],
    ],
    related: ["pagespeed-insights-score-explained", "why-is-my-website-slow"],
  },

  {
    slug: "meta-title-and-description-guide",
    tag: "SEO",
    title: "How to Write a Meta Description (and Title Tag) for Clicks",
    description:
      "How to write a meta description and title tag that get clicks: ideal lengths, examples, what to include and why Google sometimes rewrites them.",
    h1: "How to write title tags and meta descriptions that get clicks.",
    lead: "Your title and description are your advert in Google's results. Here's how long they should be, what to put in them, and why Google sometimes ignores them.",
    keywords: [
      "title tag length",
      "meta description length",
      "how to write a meta description",
      "SEO title tag",
      "why Google changes my title",
      "meta title best practices",
      "meta description character limit",
      "meta description examples",
      "contact us meta description",
    ],
    body: [
      { h2: "What are title tags and meta descriptions?" },
      {
        p: "The **title tag** is the page's name in the HTML. Google usually shows it as the clickable blue headline in search results, and browsers show it in the tab. The **meta description** is a short summary that Google often, but not always, shows underneath.",
      },
      {
        p: "The title tag is one of the clearest signals of what a page is about. The meta description doesn't affect rankings directly, but a good one can earn more clicks.",
      },
      { h2: "How long should a title tag be?" },
      {
        p: "Google cuts titles off by pixel width, at roughly 600 pixels on desktop. In practice that's about **50 to 60 characters**. There's no penalty for longer titles, but the end gets cut off and long titles are more likely to be rewritten. See how yours will look with the free [search preview tool](/tools/serp-preview).",
      },
      { h2: "How to write a good title tag" },
      {
        ol: [
          "Put the main topic or keyword near the start.",
          "Make it unique. Every page needs its own title.",
          "Match what the searcher wants, such as a price, a guide, a location or a comparison.",
          "Put your brand at the end, after a separator, if there's room.",
          "Write for people. Don't stuff it with keyword variations.",
          "Keep it consistent with the page's main heading (H1).",
        ],
      },
      {
        ul: [
          "**Weak:** Home | Welcome to Our Website",
          "**Stuffed:** Plumber Leeds, Leeds Plumber, Plumbing Leeds, Cheap Plumber",
          "**Good:** Emergency Plumber in Leeds, 24/7 Call-Outs | Acme Plumbing",
        ],
      },
      { h2: "Why does Google change my title?" },
      {
        p: "Google builds the headline it shows (it calls it a 'title link') mainly from your title tag, but it can also use your H1, other headings, link text pointing to the page and more. Studies have estimated that Google changes the title for anywhere from a third to over three quarters of results, depending on how they were measured. Google has also tested AI-written titles in search results.",
      },
      {
        p: "Rewrites are more likely when a title is too long, stuffed with keywords, the same boilerplate on every page, or doesn't match what the page is about. Concise, accurate titles that match the H1 get rewritten least.",
      },
      { h2: "How long should a meta description be?" },
      {
        p: "Aim for about **140 to 160 characters**. Google truncates longer descriptions, and shows less on mobile, so put the most important words first.",
      },
      {
        p: "Google rewrites meta descriptions even more often than titles. One large study found it showed its own snippet in most cases, pulling text from the page that better matches the search. Writing a good description still pays off: it's used for many searches, and social networks and AI tools read it too.",
      },
      { h2: "How to write a meta description that gets clicks" },
      {
        ol: [
          "Summarise what the page offers in one or two sentences.",
          "Answer the searcher's likely question, or promise the answer.",
          "Include the main keyword naturally. Google often bolds words that match the search.",
          "Give a reason to click: a price, a guarantee, a free tool, a time saving.",
          "Make it unique for every page.",
        ],
      },
      {
        tip: "Don't copy the same description onto every page. A missing description is better than a duplicated one, because Google will at least pick relevant text from the page.",
      },
      { h2: "Meta description examples by page type" },
      {
        p: "Each type of page answers a different question, so its description should too. Swap in your own business, place and offer; each example is about 140–155 characters.",
      },
      { h3: "Homepage" },
      {
        p: "Say what you do, who for and where, plus one reason to choose you: \"Family-run plumbers in Leeds fixing leaks, boilers and blocked drains since 2009. Same-day callouts, fixed prices and a 12-month guarantee.\"",
      },
      { h3: "About page" },
      {
        p: "Lead with the people and the proof: \"Meet the team behind Brightside Dental: six dentists, 20 years in Bristol and over 4,000 patients. Read our story and how we care for nervous patients.\"",
      },
      { h3: "Contact page" },
      {
        p: "Contact pages are searched by people ready to act, so give them the ways to reach you and when: \"Contact Greenway Accountants by phone, email or the form below. Offices in Leeds and York, open Mon–Fri 9am–5:30pm. We reply within one working day.\"",
      },
      { h3: "Product page" },
      {
        p: "Name the product, the key spec and the buying reasons: \"Oak 6-seater dining table, 180 cm, solid FSC oak with a matt oil finish. Free UK delivery in 5 days and a 10-year frame guarantee.\"",
      },
      { h3: "Service page" },
      {
        p: "State the service, the result and the next step: \"Boiler servicing in Manchester from £75. Gas Safe engineers check safety, efficiency and warranty compliance in under an hour. Book online today.\"",
      },
      { h3: "Blog post" },
      {
        p: "Promise the answer the reader searched for: \"Why is your website slow? The 10 most common causes, from heavy images to slow hosting, and how to fix each one, with free tools to test it.\"",
      },
      {
        p: "Titles matter most for pages just off page one: see [how to move a page from page 2 to page 1](/blog/page-2-to-page-1-google), and [how to choose keywords](/blog/how-to-choose-keywords) for the wording to use.",
      },
      { h2: "Check your titles and descriptions" },
      {
        p: "Pagelyt flags missing titles, missing descriptions and missing social sharing tags on every scan. See how to fix a [missing title](/fix/no-title), a [missing meta description](/fix/no-description) and [missing Open Graph tags](/fix/no-og), or [run a free audit](/).",
      },
    ],
    faq: [
      [
        "What is the ideal title tag length?",
        "About 50 to 60 characters, or under roughly 600 pixels wide. Longer titles aren't penalised, but they get cut off in search results and are more likely to be rewritten.",
      ],
      [
        "What is the ideal meta description length?",
        "About 140 to 160 characters. Put the most important information first, because mobile results show less.",
      ],
      [
        "Do meta descriptions affect SEO rankings?",
        "Not directly. Google doesn't use the meta description as a ranking factor, but a compelling one can increase clicks from search results.",
      ],
      [
        "Why is Google not showing my meta description?",
        "Google shows its own snippet when it thinks text from your page better matches the search. This is common and isn't an error. Make sure your description accurately summarises the page.",
      ],
      [
        "Should the title tag and H1 be the same?",
        "They don't have to be identical, but they should describe the same topic. Consistency makes it less likely that Google rewrites your title.",
      ],
    ],
    related: ["technical-seo-checklist", "schema-markup-guide"],
  },

  {
    slug: "crawled-currently-not-indexed",
    tag: "SEO",
    title: "Crawled – Currently Not Indexed: What It Means and How to Fix It",
    description: "What \"Crawled – currently not indexed\" and \"Discovered – currently not indexed\" mean in Google Search Console, which URLs to ignore, and how to get the rest indexed.",
    h1: "Crawled – currently not indexed: what it means and how to fix it",
    lead: "Search Console says Google has seen your page but left it out of search. Here's what that status really means, when it's fine to ignore, and what gets a page indexed.",
    keywords: [
      "crawled currently not indexed",
      "discovered currently not indexed",
      "crawled not indexed fix",
      "page not indexed Google Search Console",
      "request indexing",
    ],
    body: [
      { p: "In Search Console's Page indexing report, \"Crawled – currently not indexed\" means Google visited the page, read it, and decided not to add it to its index for now. It isn't an error or a penalty, and there's no setting that switches it off. It's Google's judgement that the page isn't worth showing in search yet. Google may index it later on its own, or never." },
      { h2: "Crawled vs Discovered – currently not indexed" },
      { ul: [
        "**Discovered – currently not indexed:** Google knows the URL exists, usually from your sitemap or a link, but hasn't visited it yet. On a new or small site this is mostly a queue: Google crawls only so many pages a day.",
        "**Crawled – currently not indexed:** Google has visited the page and chose not to index it. This is a judgement about the page itself, usually how much it adds.",
      ] },
      { p: "Discovered is about crawl priority. Crawled is about value. They need different fixes." },
      { h2: "First, check which URLs are listed" },
      { p: "Many URLs in these reports are fine to leave out of the index:" },
      { ul: [
        "Images and generated files, such as opengraph-image or feed URLs. They aren't pages.",
        "URLs with parameters, like ?sort= or ?page=2, that show the same content as another page.",
        "Old http:// addresses and redirected pages.",
        "Thank-you pages, login pages and internal search results.",
      ] },
      { p: "Only worry about pages you want people to find in Google: your main pages, blog posts, guides and products. Export the list from Search Console and mark those." },
      { h2: "Why Google crawls a page but doesn't index it" },
      { ol: [
        "**Thin content.** Too little text to answer a search. See [how to fix thin content](/fix/crawl-thin-content).",
        "**Duplicate or near-duplicate content.** The page repeats what another page, on your site or elsewhere, already says, so Google indexes only one version.",
        "**Weak internal linking.** Pages linked only from the sitemap or a footer look unimportant. Pages linked from your main content look important.",
        "**A young site with little authority.** Google indexes more of a site once other sites link to it and people visit it.",
        "**Content that needs JavaScript to appear.** If the main text only appears after scripts run, Google may first see an almost empty page. [Compare the raw and rendered HTML](/tools/raw-vs-rendered-html) to check.",
        "**Mixed signals.** A canonical tag pointing elsewhere, a noindex that was added and removed, or a page missing from the sitemap. Check the [canonical tag](/fix/no-canonical).",
      ] },
      { h2: "How to fix Crawled – currently not indexed" },
      { ol: [
        "Make the page clearly useful: answer the question in the first paragraph, add the specifics a searcher needs (steps, examples, prices, screenshots) and cut repeated boilerplate.",
        "Make it different: if two pages cover the same thing, merge them and redirect one to the other.",
        "Link to it from related pages with descriptive link text, not only from menus.",
        "Check the basics: the page returns 200, is in your sitemap, has a self-referencing canonical and no noindex. The [Google index checker](/tools/google-index-checker) shows whether a URL is indexed.",
        "Request indexing in Search Console: URL Inspection, paste the URL, then Request indexing.",
      ] },
      { h2: "How to fix Discovered – currently not indexed" },
      { p: "Here Google hasn't visited yet, so content changes can't help until it does. Make the pages easier to reach, and signal that they matter:" },
      { ul: [
        "Link to them from pages that are already indexed and get visits, such as your home page or a popular post.",
        "Submit your sitemap in Search Console and keep its dates accurate. The [sitemap generator](/tools/sitemap-generator) builds one.",
        "Request indexing for the most important pages, about 10 a day.",
        "Check your server: slow responses and errors make Google crawl less. See [how to fix a slow server response](/fix/slow-response).",
      ] },
      { tip: "Requesting indexing puts a page in a priority queue. It doesn't guarantee indexing. If a page is still \"Crawled – currently not indexed\" weeks after a request, the page itself needs work." },
      { h2: "How long does it take?" },
      { p: "After a request, Google usually crawls the page within a few days. Indexing after real improvements often takes one to four weeks. The Page indexing report lags a few days behind, so use URL Inspection to see the live status of a single page." },
      { h2: "Check your site" },
      { p: "Pagelyt's free scan crawls your pages and flags the usual causes: thin pages, canonical problems, noindex tags, a missing sitemap and slow responses. [Run a free audit](/), or read [why your website isn't showing on Google](/blog/why-is-my-website-not-showing-on-google) for the wider picture." },
    ],
    faq: [
      [
        "Is \"Crawled – currently not indexed\" an error?",
        "No. It's a status, not an error or a penalty. Google saw the page and chose not to index it for now, usually because it doesn't add enough compared with other pages.",
      ],
      [
        "Will Google index the page on its own?",
        "Sometimes. Google looks at pages again when it recrawls them. Improving the page and linking to it from related pages makes indexing much more likely.",
      ],
      [
        "Does requesting indexing again help?",
        "Once after each real change is enough. Repeated requests for an unchanged page don't change Google's decision.",
      ],
      [
        "Should I delete pages that aren't indexed?",
        "Not automatically. Improve the pages that matter, merge near-duplicates and leave non-page URLs such as images and parameters alone. Delete only pages nobody needs, and redirect any that have links.",
      ],
      [
        "How many pages can I request indexing for each day?",
        "Search Console allows roughly 10 requests a day per property. Use them on your most important pages and rely on your sitemap and internal links for the rest.",
      ],
    ],
    related: ["why-is-my-website-not-showing-on-google", "technical-seo-checklist", "google-search-console-setup-guide"],
  },

  {
    slug: "http-security-headers-explained",
    tag: "Security",
    title: "What Are HTTP Security Headers? The 6 Every Website Needs",
    description: "HTTP security headers explained: what HSTS, CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy and Permissions-Policy do, with a copy-paste example.",
    h1: "What are HTTP security headers, and which ones does your site need?",
    lead: "Security headers are a few lines your server sends with every page that tell the browser to block whole classes of attack. Here's what each one does and how to add them.",
    keywords: [
      "HTTP security headers",
      "what are security headers",
      "security headers explained",
      "recommended security headers",
      "how to add security headers",
    ],
    body: [
      { p: "Every time a browser loads a page, the server sends response headers with it: instructions the visitor never sees. Security headers are the ones that switch on protections built into the browser, such as always using HTTPS, refusing to run injected scripts, or refusing to show your site inside someone else's frame. They cost nothing, need no change to your pages and take minutes to add." },
      { h2: "The 6 headers and what each one stops" },
      { h3: "1. Strict-Transport-Security (HSTS)" },
      { p: "Tells browsers to always use HTTPS for your domain, even if someone types http:// or follows an old link. It closes the gap where a visitor's first request could be intercepted on public Wi-Fi. [How to add HSTS](/fix/hsts)." },
      { h3: "2. Content-Security-Policy (CSP)" },
      { p: "Lists where scripts, styles, images and frames may load from. If an attacker manages to inject a script, the browser refuses to run it because its source isn't on the list. It's the strongest protection against cross-site scripting (XSS), and the one that takes most care to set up. [How to add a Content-Security-Policy](/fix/csp)." },
      { h3: "3. X-Frame-Options" },
      { p: "Stops other sites loading your pages inside an invisible frame and tricking visitors into clicking buttons they can't see, an attack known as clickjacking. CSP's frame-ancestors directive does the same job in modern browsers. [How to prevent clickjacking](/fix/clickjacking)." },
      { h3: "4. X-Content-Type-Options" },
      { p: "Its only value, nosniff, tells the browser to trust the file type your server declares instead of guessing. That stops an uploaded text or image file being run as a script. [How to add X-Content-Type-Options](/fix/nosniff)." },
      { h3: "5. Referrer-Policy" },
      { p: "Controls how much of the current address is passed to other sites when a visitor clicks a link. strict-origin-when-cross-origin keeps full paths, which can contain search terms, tokens or order numbers, inside your own site. [How to set a Referrer-Policy](/fix/referrer)." },
      { h3: "6. Permissions-Policy" },
      { p: "Switches off browser features your site doesn't use, such as the camera, microphone and location, so an embedded or compromised script can't ask for them." },
      { h2: "A safe starting set" },
      { p: "These values work for most sites. Add a Content-Security-Policy separately once you've listed what your pages load, ideally in report-only mode first." },
      { code: "Strict-Transport-Security: max-age=31536000; includeSubDomains\nX-Frame-Options: SAMEORIGIN\nX-Content-Type-Options: nosniff\nReferrer-Policy: strict-origin-when-cross-origin\nPermissions-Policy: camera=(), microphone=(), geolocation=()" },
      { tip: "Start HSTS with a short max-age such as 300 seconds, check that every subdomain works over HTTPS, then raise it to a year. Browsers remember HSTS, so a mistake is slow to undo." },
      { h2: "Where to add security headers" },
      { ul: [
        "**Nginx or Apache:** add_header lines in the server block, or Header set lines in .htaccess.",
        "**Cloudflare:** a Response Header Transform Rule that applies to every request.",
        "**Vercel, Netlify and Next.js:** a headers section in vercel.json, a _headers file, or headers() in next.config.",
        "**WordPress:** a security plugin, or your host's or CDN's header settings.",
        "**Shopify, Wix and Squarespace:** the platform sets most headers itself, and you can't change them.",
      ] },
      { p: "The [security headers generator](/tools/security-headers-generator) writes the exact config for your server, and the [security headers checker](/tools/security-headers-checker) shows which headers any site sends." },
      { h2: "Headers you can drop" },
      { ul: [
        "**X-XSS-Protection:** modern browsers removed the filter it controlled. Leave it out, or set it to 0.",
        "**Expect-CT and Public-Key-Pins:** both are retired. Remove them if your config still has them.",
        "**Feature-Policy:** renamed to Permissions-Policy.",
      ] },
      { h2: "Do security headers help SEO?" },
      { p: "Not directly. Google doesn't rank pages on headers, apart from HTTPS itself being a light signal. They protect your visitors and your reputation, and help stop an injected script turning your site into a spam or malware page, which does hurt rankings." },
      { h2: "Check your headers" },
      { p: "A free Pagelyt scan checks all of these headers on your site and links each missing one to its fix guide. For the rest of the security basics, see the [website security checklist](/blog/website-security-checklist), or [run a free audit](/)." },
    ],
    faq: [
      [
        "Which security headers are most important?",
        "HSTS and Content-Security-Policy give the most protection. X-Content-Type-Options, X-Frame-Options and Referrer-Policy are one line each and safe to add straight away.",
      ],
      [
        "Can security headers break my website?",
        "A Content-Security-Policy can, if it blocks a script or font your pages need, which is why it's best tested in report-only mode first. HSTS can lock visitors out of a subdomain without HTTPS. The others are very unlikely to break anything.",
      ],
      [
        "Do I need X-Frame-Options if I have a CSP?",
        "CSP's frame-ancestors directive replaces it in modern browsers. Sending both is harmless and covers older browsers.",
      ],
      [
        "How do I see a website's security headers?",
        "Open developer tools, go to the Network tab, reload, click the first request and read the Response Headers. Or paste the address into a security headers checker.",
      ],
      [
        "Do Shopify and Wix set security headers?",
        "They set their own, and you generally can't add or change them. Focus on what you control, such as apps, third-party scripts and your email records.",
      ],
    ],
    related: ["website-security-checklist", "spf-dkim-dmarc-explained", "free-website-audit-what-to-check"],
  },

  {
    slug: "wcag-colour-contrast-explained",
    tag: "Accessibility",
    title: "WCAG Colour Contrast Explained: Ratios, Checks and Fixes",
    description: "WCAG colour contrast explained: the 4.5:1 and 3:1 ratios, what counts as large text, how to check contrast for free and how to fix colours that fail.",
    h1: "WCAG colour contrast explained: what ratio do you need?",
    lead: "Low contrast is one of the most common accessibility failures on the web, and one of the easiest to fix. Here's what WCAG asks for and how to check your colours.",
    keywords: [
      "WCAG colour contrast",
      "colour contrast ratio",
      "WCAG contrast requirements",
      "4.5:1 contrast ratio",
      "color contrast accessibility",
    ],
    body: [
      { p: "Colour contrast is how different the text colour is from the colour behind it. WCAG, the Web Content Accessibility Guidelines that most accessibility laws point to, measures it as a ratio from 1:1 (the same colour) to 21:1 (black on white). Too little contrast makes text hard to read for people with low vision or colour blindness, for older visitors, and for anyone reading a phone in sunlight." },
      { h2: "The WCAG contrast ratios" },
      { ul: [
        "**Normal text, level AA:** at least 4.5:1.",
        "**Large text, level AA:** at least 3:1. Large means at least 24px regular, or about 18.7px bold.",
        "**Icons, form field borders and focus outlines, level AA:** at least 3:1 against the colours next to them (WCAG 1.4.11, Non-text Contrast).",
        "**Level AAA:** 7:1 for normal text and 4.5:1 for large text. Few sites aim for AAA everywhere.",
      ] },
      { p: "Level AA is the target in most laws and policies, including the European Accessibility Act, the UK public sector regulations and most ADA cases in the US." },
      { h2: "What the rules don't cover" },
      { p: "Logos and brand names, purely decorative text and text on disabled controls are exempt. Placeholder text, links, hover states and text over images are not, and that's where most failures hide." },
      { h2: "Common colours that fail, and darker ones that pass" },
      { p: "All ratios below are against a white background:" },
      { ul: [
        "Light grey #999999 is 2.85:1 and fails. #767676 is 4.54:1, the lightest grey that passes for normal text, and #595959 reaches 7:1.",
        "Bright orange #FF9900 is 2.14:1. A darker #B35900 passes at 4.83:1.",
        "Flat green #27AE60 is 2.87:1. #1E7E45 passes at 5.09:1.",
        "Sky blue #2E86DE is 3.76:1, enough only for large text. #1A6BB8 passes at 5.47:1, and works for white text on a blue button too.",
        "Red #E74C3C is 3.82:1. #C0392B passes at 5.44:1.",
      ] },
      { h2: "How to check contrast" },
      { ol: [
        "**Browser developer tools:** in Chrome, right-click the text, choose Inspect, then click the colour swatch next to color. The picker shows the ratio and whether it passes AA and AAA.",
        "**Lighthouse:** Chrome DevTools → Lighthouse → Accessibility lists every element that fails, with its colours.",
        "**A contrast checker:** enter two hex codes in any free WCAG contrast checker.",
        "**A full scan:** Pagelyt's scan runs the same automated test on your rendered page and lists the failing elements.",
      ] },
      { tip: "Automated tools can't judge text over photos or gradients. Check those by eye, and put a solid or dark semi-transparent panel behind the text." },
      { h2: "How to fix contrast that fails" },
      { ol: [
        "Change colours where they're defined, in your theme settings or CSS variables, so every page updates at once.",
        "Keep the bright brand colour for large headings, buttons and decoration, and use a darker shade of it for body text and links.",
        "Check every state: hover, focus, visited links, placeholders and error messages.",
        "Give text over images a solid or semi-transparent dark background.",
      ] },
      { code: ":root {\n  --text: #1f1f1f;        /* 16.5:1 on white */\n  --text-muted: #595959;  /* 7:1, replaces #999999 at 2.85:1 */\n  --link: #1a6bb8;        /* 5.47:1 */\n  --error: #c0392b;       /* 5.44:1 */\n}" },
      { p: "Step-by-step instructions for WordPress, Shopify and plain CSS are in the guide to [fixing low colour contrast](/fix/lh-color-contrast)." },
      { h2: "Contrast is one part of accessibility" },
      { p: "Contrast sits alongside [alt text](/fix/a11y-alt), [form labels](/fix/form-labels) and keyboard access such as a [skip to content link](/fix/no-skip-link). The [website accessibility checklist](/blog/website-accessibility-checklist) covers the rest, or [run a free audit](/) to test your site." },
    ],
    faq: [
      [
        "What is a good colour contrast ratio?",
        "At least 4.5:1 for normal text and 3:1 for large text meets WCAG level AA, the usual legal target. 7:1 meets the stricter AAA level.",
      ],
      [
        "Does WCAG contrast apply to buttons?",
        "Yes, in two ways. The button's text needs 4.5:1 against the button colour, and the button's edge needs 3:1 against the page if that's the only thing showing it's a button.",
      ],
      [
        "Is #767676 accessible on white?",
        "Yes. At 4.54:1 it's the lightest grey that passes level AA for normal text on pure white.",
      ],
      [
        "Does dark mode need contrast checks too?",
        "Yes. Each colour scheme is checked separately, and dark grey text on black is a common dark-mode failure.",
      ],
      [
        "Does colour contrast affect SEO?",
        "Not directly. Lighthouse includes it in the accessibility score, and readable pages keep visitors longer, but contrast isn't a ranking factor on its own.",
      ],
    ],
    related: ["website-accessibility-checklist", "free-website-audit-what-to-check"],
  },

  {
    slug: "seo-vs-geo",
    tag: "GEO",
    title: "SEO vs GEO: What's the Difference and Do You Need Both?",
    description: "SEO vs GEO explained: how ranking in Google differs from being cited by ChatGPT, Perplexity and AI Overviews, where they overlap, and what to do first.",
    h1: "SEO vs GEO: what's the difference, and do you need both?",
    lead: "SEO gets your pages ranked in Google. GEO gets them read and cited by AI assistants. They overlap more than the hype suggests. Here's where they really differ.",
    keywords: [
      "SEO vs GEO",
      "GEO vs SEO",
      "difference between SEO and GEO",
      "generative engine optimisation vs SEO",
      "do I need GEO",
    ],
    body: [
      { p: "SEO (search engine optimisation) is about ranking in a list of links on Google or Bing. GEO (generative engine optimisation) is about being one of the sources an AI assistant such as ChatGPT, Perplexity, Gemini or Google's AI Overviews reads, quotes and links to when it writes an answer. If the term is new to you, start with [what GEO is](/blog/what-is-geo-generative-engine-optimisation)." },
      { h2: "The short answer" },
      { p: "GEO builds on SEO rather than replacing it. Most AI answers are built from pages that a search engine has already found and indexed, so a page that can't be crawled or indexed is rarely cited. Do SEO first, then add the few things AI systems need on top." },
      { h2: "SEO vs GEO at a glance" },
      { ul: [
        "**Goal:** SEO aims for a high position in search results. GEO aims to be quoted or linked inside an AI answer.",
        "**Who reads your page:** for SEO, Googlebot and Bingbot. For GEO, those plus AI crawlers such as GPTBot, OAI-SearchBot, ClaudeBot and PerplexityBot.",
        "**What wins:** SEO rewards relevance, links and a good page experience. GEO rewards clear, specific facts that are easy to lift out of a page.",
        "**How you measure it:** SEO has rankings, impressions and clicks in Search Console. GEO has AI referral traffic in analytics, and checking what assistants say about you.",
        "**Time to results:** both take weeks to months. AI answers can change faster, because they're generated fresh each time.",
      ] },
      { h2: "What SEO and GEO share" },
      { ul: [
        "Pages must be crawlable and indexable: no accidental noindex, robots.txt blocks or broken canonicals.",
        "The content must be in the HTML, not only added by JavaScript.",
        "Clear structure: one topic per page, descriptive headings and a direct answer near the top.",
        "Trust: who runs the site, named authors, dates, and the same facts about you across the web.",
        "Structured data, which describes your business and content in a format machines read without guessing.",
      ] },
      { h2: "What's different about GEO" },
      { h3: "1. AI crawlers need their own access" },
      { p: "Your robots.txt may allow Googlebot but block GPTBot or ClaudeBot, sometimes through a CDN or security setting you never chose. Check with the [AI bot checker](/tools/ai-bot-checker), and see [robots.txt for AI crawlers](/blog/robots-txt-for-ai-crawlers)." },
      { h3: "2. JavaScript matters more" },
      { p: "Google renders JavaScript, but most AI crawlers don't. A page that looks complete in a browser can be nearly empty to an AI crawler. [Compare the raw and rendered HTML](/tools/raw-vs-rendered-html), and read [whether AI crawlers render JavaScript](/blog/javascript-ai-crawlers)." },
      { h3: "3. Quotable beats long" },
      { p: "AI answers lift sentences. A paragraph that states a fact plainly, with a number, a date or a definition, is easier to cite than a long introduction. Put the answer first, then the detail." },
      { h3: "4. Mentions count, not just links" },
      { p: "Assistants learn about a business from mentions across the web: reviews, directories, forums and articles. Using the same name, address and description everywhere helps them describe you correctly." },
      { h3: "5. Extras such as llms.txt" },
      { p: "An [llms.txt file](/blog/what-is-llms-txt) gives AI tools a map of your key pages. It's cheap to add, but no major assistant has said it uses the file to choose sources, so treat it as a nice-to-have, not a lever." },
      { h2: "What to do first" },
      { ol: [
        "Fix the SEO basics: indexing, titles, descriptions, speed and structured data. The [technical SEO checklist](/blog/technical-seo-checklist) covers them.",
        "Make sure AI crawlers aren't blocked and your main content is in the raw HTML.",
        "Rewrite your key pages so the first paragraph answers the main question directly.",
        "Add Organization and FAQ structured data where it fits. See [how to add structured data](/fix/no-structured-data).",
        "Ask ChatGPT, Perplexity and Google about your business and your topic, and note where you're missing.",
      ] },
      { tip: "Be wary of anyone selling guaranteed AI citations. Nobody controls what an assistant chooses to quote. You can only make your pages easy to find, read and trust." },
      { h2: "Check both at once" },
      { p: "A free Pagelyt scan checks the SEO basics and the GEO ones side by side: crawler access, raw HTML, structured data, llms.txt and more. [Run a free audit](/)." },
    ],
    faq: [
      [
        "Is GEO replacing SEO?",
        "No. AI answers mostly draw on pages that search engines have indexed, and for most sites Google search still sends far more visitors than AI assistants. GEO is an extra layer on top of SEO.",
      ],
      [
        "What does GEO stand for?",
        "Generative engine optimisation: making your content easy for AI systems that write answers, such as ChatGPT, Perplexity, Gemini and Google AI Overviews, to find, understand and cite.",
      ],
      [
        "Is GEO the same as AEO or AI SEO?",
        "Mostly. Answer engine optimisation (AEO), AI SEO and LLM optimisation are different names for the same goal: being a source that AI answers use.",
      ],
      [
        "Can I appear in AI answers without ranking in Google?",
        "Sometimes, because assistants such as ChatGPT also use Bing and their own crawlers. But pages that rank well in search are much more likely to be cited.",
      ],
      [
        "How do I know if AI assistants send me visitors?",
        "In Google Analytics 4, look at referral traffic from chatgpt.com, perplexity.ai, gemini.google.com and copilot.microsoft.com. Clicks from Google AI Overviews and AI Mode are counted with normal Google search traffic.",
      ],
    ],
    related: ["what-is-geo-generative-engine-optimisation", "how-to-get-your-website-on-chatgpt", "technical-seo-checklist"],
  },

  {
    slug: "why-did-my-google-rankings-drop",
    tag: "Google rankings",
    title: "Why Did My Google Rankings Drop? 9 Causes and What to Do",
    description: "Why your Google rankings dropped: core updates, technical mistakes, lost links, competitors, AI Overviews and more, with a step-by-step way to find the cause.",
    h1: "Why did my Google rankings drop?",
    lead: "Your traffic fell and you don't know why. Before changing anything, find the cause. Here are the nine usual reasons and the order to check them in.",
    keywords: [
      "why did my Google rankings drop",
      "Google rankings dropped",
      "website traffic dropped",
      "sudden drop in Google rankings",
      "lost Google rankings",
    ],
    body: [
      { p: "Rankings move every day, and a single rank check can mislead you. A real drop shows up in Google Search Console as fewer clicks and impressions across several days, compared with the same period before. Confirm that first, then work through the causes below from the quickest to check to the slowest." },
      { h2: "Step 1: confirm the drop" },
      { ol: [
        "In Search Console, open Performance and compare the last 28 days with the 28 days before (Date → Compare).",
        "Switch to the Pages tab and sort by the clicks difference to see which pages lost the most.",
        "Click the worst page, then the Queries tab, to see which searches it lost.",
        "Check whether impressions fell too. Fewer clicks with steady impressions is a click-through problem, not a ranking one.",
      ] },
      { p: "If you haven't used the report before, see [the Search Console Performance report explained](/blog/search-console-performance-report)." },
      { h2: "The 9 most common causes" },
      { h3: "1. Tracking or a measurement change" },
      { p: "If only Google Analytics dropped and Search Console didn't, your rankings are fine and the tracking changed: a new consent banner, a removed tag or a redesign. See [why GA4 and Search Console numbers don't match](/blog/ga4-vs-search-console-data)." },
      { h3: "2. Seasonal demand" },
      { p: "Fewer people search for some things at some times of year. Compare with the same weeks last year in Search Console (it keeps 16 months). If impressions fell but your average position didn't, demand fell, not your ranking." },
      { h3: "3. A Google core update" },
      { p: "Google changes its ranking systems several times a year. If your drop starts within the dates of an update listed on the Google Search Status Dashboard, the update is the likely cause. Updates reassess content quality across the web; there's no single thing to fix." },
      { h3: "4. A technical mistake" },
      { p: "A noindex tag left on after a redesign, a robots.txt that blocks Google, broken redirects or changed URLs. Use URL Inspection on a page that dropped, and run a site scan. See [why your website isn't showing on Google](/blog/why-is-my-website-not-showing-on-google)." },
      { h3: "5. A site move or redesign" },
      { p: "New URLs without 301 redirects from the old ones lose their rankings. So do pages whose content or headings were cut back in a redesign." },
      { h3: "6. Lost links" },
      { p: "If an important site that linked to you removed the link, pages can slip. Check Links in Search Console for changes in your top linking sites." },
      { h3: "7. Competitors improved" },
      { p: "Sometimes nothing changed on your side. Search the query yourself and look at what now ranks above you: newer, more complete or more specific pages." },
      { h3: "8. New features above the results" },
      { p: "AI Overviews, maps, videos and People also ask can push the first normal result down the page. Your position may hold while clicks fall. This shows as steady impressions and a lower CTR." },
      { h3: "9. A manual action or security issue" },
      { p: "Rare, but serious. Check Security & Manual Actions in Search Console. If there's an action, it explains what Google found and how to request a review." },
      { tip: "During a core update, don't rush big changes. Updates take about two weeks to roll out, and rankings often move back and forth until they finish." },
      { h2: "How to recover" },
      { ol: [
        "Fix any technical cause first: it's the fastest to recover from once Google recrawls the page.",
        "For quality-related drops, compare your page with those now above you and improve what's missing: answers, detail, examples, freshness.",
        "Update the pages that matter most rather than publishing new ones.",
        "Track the affected searches with a [rank checker](/tools/google-rank-checker) and judge changes after four weeks, not daily.",
      ] },
      { h2: "Check for technical causes now" },
      { p: "A free Pagelyt scan checks the technical causes in minutes: noindex tags, robots.txt, redirects, broken links, speed and more. With [Search Console connected](/features/google-integrations), it also shows which pages are losing clicks. [Run a free audit](/)." },
    ],
    faq: [
      [
        "How long does it take to recover from a Google ranking drop?",
        "Technical problems can recover within days to weeks of the fix, once Google recrawls the pages. Drops after a core update often don't recover until the next core update, months later, and only if the pages improved.",
      ],
      [
        "Is my site penalised by Google?",
        "Probably not. Real penalties are manual actions, which appear in Search Console under Security & Manual Actions. Most drops come from updates, technical issues or competitors, not penalties.",
      ],
      [
        "Why did my rankings drop after I updated a page?",
        "Removing content, headings or internal links that the page ranked for, or changing its URL without a redirect, can cause a drop. Compare the old and new versions for what went missing.",
      ],
      [
        "Do rankings fluctuate normally?",
        "Yes. Positions move a little every day as Google tests results and competitors change. Judge trends over weeks, not single checks.",
      ],
      [
        "Should I delete pages that lost rankings?",
        "Usually no. Improve them first. Delete or merge only pages that are thin or duplicate, and redirect anything with links or traffic.",
      ],
    ],
    related: ["why-is-my-website-not-showing-on-google", "search-console-performance-report", "page-2-to-page-1-google"],
  },

  {
    slug: "why-is-my-google-ranking-different",
    tag: "Google rankings",
    title: "Why Is My Google Ranking Different for Me Than for Others?",
    description: "Why your Google position changes by device, location and account, why Search Console shows a different number, and how to check your real ranking.",
    h1: "Why is my Google ranking different for me than for others?",
    lead: "You see your site in third place; a colleague sees it on page two. Both of you are right. Here's why Google shows different results to different people, and how to check fairly.",
    keywords: [
      "why is my Google ranking different",
      "Google ranking different on different devices",
      "Google results different locations",
      "why do I rank differently on Google",
      "check Google ranking without personalisation",
    ],
    body: [
      { p: "There isn't one single Google ranking. Google tailors results to the searcher's location, device, language and, to a smaller extent, their search history. So your position can genuinely differ between you, your customers and a rank-checking tool, without anything being wrong." },
      { h2: "The 6 reasons rankings differ" },
      { ol: [
        "**Location.** The country matters most: google.com in India and in the UK show different results. City and neighbourhood matter too, especially for local businesses and anything with \"near me\" intent.",
        "**Device.** Mobile and desktop results differ, and mobile shows more features such as maps and People also ask, which move normal results down.",
        "**Your own history.** If you visit your site often, Google may show it slightly higher to you when you're signed in. This effect is smaller than most people think, but it's real.",
        "**Language.** Your browser and Google account languages change which pages Google prefers.",
        "**Tests and updates.** Google constantly tests small changes, and different data centres can return slightly different results at the same moment.",
        "**Time.** Rankings move daily. A check this morning and one this afternoon can differ.",
      ] },
      { h2: "Why Search Console shows another number again" },
      { p: "Search Console's average position isn't a single check. It's the average of your highest position across every impression, from every searcher, place and device, over your chosen dates. If you rank 2nd in one city and 40th elsewhere, Search Console shows something in between. See [the Search Console Performance report explained](/blog/search-console-performance-report)." },
      { h2: "How to check your ranking fairly" },
      { ul: [
        "**Use a rank checker set to a country.** The [Google rank checker](/tools/google-rank-checker) checks live Google results for the country you choose, without your personal history.",
        "**Use a private window.** It removes most personalisation, but not your location.",
        "**Check mobile separately.** Most searches happen on phones, so mobile is usually the ranking that matters.",
        "**Track over time.** Record the same searches weekly, in the same way, and look at the trend.",
      ] },
      { tip: "For a local business, search as your customers would, for example \"plumber in Leeds\", and check the map results as well as the normal ones. The map pack often gets more clicks than the first normal result." },
      { h2: "Which ranking should you trust?" },
      { p: "Use Search Console for the overall picture, because it reflects real searchers. Use a rank checker for specific searches in a specific country, because it's repeatable. Ignore the position you see in your own browser." },
      { h2: "Check where you rank" },
      { p: "Pagelyt's free [rank checker](/tools/google-rank-checker) shows where your site sits in Google's top 30 for any search in 40 countries. If your rankings recently fell, read [why Google rankings drop](/blog/why-did-my-google-rankings-drop)." },
    ],
    faq: [
      [
        "Does a private or incognito window show my true ranking?",
        "It's closer, because it removes your signed-in history, but Google still uses your location and device. A rank checker set to a country is more consistent.",
      ],
      [
        "Why does my site rank higher on my phone than on my computer?",
        "Mobile and desktop results are ranked separately, and mobile pages can be judged differently on speed and layout. Features shown on mobile also change which positions are visible.",
      ],
      [
        "Why does my business show in the map for me but not for customers?",
        "Map results depend heavily on distance from the searcher. Near your premises you may rank first; a few kilometres away, competitors closer to the customer appear instead.",
      ],
      [
        "Can I see what Google shows in another country?",
        "Yes. Use a rank checker that lets you pick the country, such as Pagelyt's free rank checker, or Google's own Ad Preview tool.",
      ],
      [
        "Why is my Search Console position worse than my rank check?",
        "Search Console averages every impression, including searches where you appear much lower. A rank check looks at one search, in one place, at one moment.",
      ],
    ],
    related: ["why-did-my-google-rankings-drop", "search-console-performance-report", "page-2-to-page-1-google"],
  },

  {
    slug: "page-2-to-page-1-google",
    tag: "Google rankings",
    title: "How to Move a Page From Page 2 to Page 1 of Google",
    description: "A step-by-step method to move pages from page 2 to page 1 of Google: find striking-distance searches in Search Console, improve the page, add internal links and measure.",
    h1: "How to move a page from page 2 to page 1 of Google",
    lead: "Pages on page two get almost no clicks, but they're the easiest to move. Google already thinks they're relevant. Here's the method we use, step by step.",
    keywords: [
      "page 2 to page 1 Google",
      "striking distance keywords",
      "how to get on the first page of Google",
      "improve Google ranking of a page",
      "rank higher on Google",
    ],
    body: [
      { p: "A page in positions 11 to 20 is on page two of Google, where very few people click. But it's close: Google already sees the page as relevant to the search. Moving it onto page one is usually faster than ranking a brand new page, and it's where a small improvement brings the biggest gain in clicks." },
      { h2: "Step 1: find your striking-distance searches" },
      { ol: [
        "In Search Console, open Performance, set the dates to the last 3 months and switch on Average position.",
        "Open the Queries tab and filter by position: greater than 8 and less than 21.",
        "Sort by impressions. Keep the searches with enough impressions to matter and that match what you offer.",
        "Click each one, then the Pages tab, to see which page ranks for it.",
      ] },
      { p: "New to the report? See [the Search Console Performance report explained](/blog/search-console-performance-report)." },
      { tip: "If two of your pages appear for the same search, Google is unsure which to rank. Pick one, strengthen it and link to it from the other, or merge them." },
      { h2: "Step 2: check what page one looks like" },
      { p: "Search the query in a private window or with a [rank checker](/tools/google-rank-checker) and study the top five results. What kind of page are they: guides, product pages, lists, tools? What do they cover that yours doesn't? Your page has to answer the same need at least as well." },
      { h2: "Step 3: improve the page for that search" },
      { ul: [
        "**Put the search in the title tag**, near the start, worded naturally. See [how to write title tags](/blog/meta-title-and-description-guide).",
        "**Answer the question in the first paragraph.** Don't make searchers scroll for it.",
        "**Add the missing section** as an H2 that uses the searcher's words, with real detail: steps, examples, numbers, screenshots.",
        "**Add an FAQ** for the related questions you saw under People also ask.",
        "**Update outdated facts and dates.**",
      ] },
      { h2: "Step 4: point internal links at it" },
      { p: "Links from your own pages are the quickest signal you control. Add two or three links from related pages that already get traffic, with link text that describes the topic, such as \"how to fix slow LCP\" rather than \"click here\"." },
      { h2: "Step 5: fix anything technical" },
      { p: "Make sure the page loads quickly on mobile, has no noindex, has a correct canonical and is in your sitemap. A [free site audit](/) checks all of these." },
      { h2: "Step 6: request indexing and wait" },
      { p: "Use URL Inspection → Request indexing so Google sees the changes sooner. Then leave the page alone for four weeks and compare the query's position and clicks with the period before. Keep a simple log of what you changed and when, so you can tell which changes worked." },
      { h2: "What if it doesn't move?" },
      { ul: [
        "The pages above you may have much stronger links. Then the page needs links from other sites, not just better content.",
        "The search may want a different kind of page, such as a tool or a category page instead of an article.",
        "You may be targeting a search that's too broad. A more specific search often moves first.",
      ] },
      { h2: "Find your page-two searches automatically" },
      { p: "Pagelyt's [Google data dashboard](/features/google-integrations) lists your searches close to page one from Search Console, next to the issues on each page. Track the result with the free [rank checker](/tools/google-rank-checker)." },
    ],
    faq: [
      [
        "What are striking-distance keywords?",
        "Searches where your page already ranks just off page one, usually positions 8 to 20. They're the quickest wins because Google already sees the page as relevant.",
      ],
      [
        "How long does it take to move from page 2 to page 1?",
        "Often two to six weeks after Google recrawls the improved page. Competitive searches can take longer, and some need links from other sites as well.",
      ],
      [
        "Should I create a new page for the keyword instead?",
        "Usually no. A new page starts from zero and can compete with your existing one. Improving the page that already ranks is faster.",
      ],
      [
        "How many internal links should I add?",
        "Two or three relevant links from pages that get traffic are usually enough. Use descriptive link text, and don't add sitewide footer links just for this.",
      ],
      [
        "Does changing the title tag help rankings?",
        "It can. Including the exact search wording in a clear title helps Google and searchers see the match, and a better title also raises click-through rate.",
      ],
    ],
    related: ["search-console-performance-report", "why-did-my-google-rankings-drop", "how-to-choose-keywords"],
  },

  {
    slug: "how-to-choose-keywords",
    tag: "Google rankings",
    title: "How to Choose Keywords for a Small Business Website",
    description: "How to choose keywords for your website: start from customers' words, judge intent and competition, prefer specific searches, and map one keyword to each page.",
    h1: "How to choose keywords for your website",
    lead: "The right keywords are the searches your customers actually make, where a small site can win. Here's a simple way to find them and decide which page targets which.",
    keywords: [
      "how to choose keywords",
      "choose keywords for website",
      "keywords for small business",
      "long-tail keywords",
      "keyword intent",
    ],
    body: [
      { p: "A keyword is simply a search someone types into Google. Choosing keywords means deciding which searches each page of your site should appear for. The goal isn't the biggest searches; it's the ones your customers make, that match what you offer, and where you have a realistic chance of reaching page one." },
      { h2: "Step 1: start with your customers' words" },
      { p: "Write down how customers describe their problem, not how you describe your service. A customer searches \"leaking tap won't stop\", not \"plumbing maintenance solutions\". Good sources are customer emails, sales calls, reviews and the questions people ask you most." },
      { h2: "Step 2: expand the list" },
      { ul: [
        "Type each phrase into Google and note the autocomplete suggestions.",
        "Open People also ask and the related searches at the bottom of the results.",
        "Look at the searches you already appear for in Search Console's Queries tab.",
        "Use a [keyword research tool](/tools/keyword-research) to gather suggestions, questions and related searches in one place.",
      ] },
      { h2: "Step 3: judge the intent" },
      { p: "Every search has a purpose. Match each one to the right kind of page:" },
      { ul: [
        "**Informational** (\"how to fix a slow website\"): a guide or blog post.",
        "**Commercial** (\"best website audit tool\"): a comparison or feature page.",
        "**Transactional** (\"free website audit\"): a page where they can act straight away.",
        "**Local** (\"web designer in Pune\"): a location or service page, plus your Google Business Profile.",
      ] },
      { h2: "Step 4: check the competition" },
      { p: "Search each keyword and look at page one. If it's all huge brands and government sites, a small site will struggle. If you see small businesses, forums or thin pages, you can compete. Longer, more specific searches, often called long-tail keywords, are usually easier and convert better." },
      { tip: "A search with 50 monthly visitors who all want exactly what you sell is worth more than one with 5,000 visitors who don't." },
      { h2: "Step 5: map one main keyword to each page" },
      { p: "Give every important page one main keyword and a few close variations. Two pages targeting the same search compete with each other, so if you find overlap, merge them or point one at a different search. Keep the map in a simple spreadsheet: page, main keyword, variations." },
      { h2: "Step 6: use the keyword properly" },
      { ul: [
        "In the title tag and the H1, worded naturally. See [how to write title tags and meta descriptions](/blog/meta-title-and-description-guide).",
        "In the first paragraph, answering the search directly.",
        "In headings for the related questions.",
        "In the link text when you link to the page from elsewhere on your site.",
      ] },
      { h2: "Then measure" },
      { p: "After a month, check the page in Search Console and with the [rank checker](/tools/google-rank-checker). Pages that land on page two are ready for the next step: [moving them from page 2 to page 1](/blog/page-2-to-page-1-google)." },
    ],
    faq: [
      [
        "How many keywords should I target per page?",
        "One main keyword and a handful of close variations. A page about many unrelated searches usually ranks well for none of them.",
      ],
      [
        "Are long-tail keywords better for a small business?",
        "Usually, yes. They have less competition, and the people searching them know more precisely what they want, so they're more likely to enquire or buy.",
      ],
      [
        "Do I need a paid keyword tool?",
        "Not to start. Google's own suggestions, People also ask, Search Console and free keyword tools give a small business plenty to work with.",
      ],
      [
        "Should I use the exact keyword everywhere?",
        "No. Use it naturally in the title, H1 and first paragraph, then write normally. Google understands variations and synonyms, and repetition makes pages worse to read.",
      ],
      [
        "How do I know if a keyword is too competitive?",
        "Look at page one. If every result is a large, well-known site with a page dedicated to exactly that search, choose a more specific variation first.",
      ],
    ],
    related: ["page-2-to-page-1-google", "meta-title-and-description-guide", "why-is-my-website-not-showing-on-google"],
  },
];
