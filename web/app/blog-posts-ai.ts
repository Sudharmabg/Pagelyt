// AI crawler and international SEO posts (December 2026): checking ChatGPT access, JavaScript and AI crawlers,
// hreflang, and getting into ChatGPT search. Each owns one focus keyword in topics.ts (POST_FOCUS).
import type { Post } from "./blog-data";

export const AI_POSTS: Post[] = [
  {
    slug: "can-chatgpt-see-my-website",
    tag: "GEO",
    title: "Can ChatGPT See My Website? How to Check in 5 Minutes",
    description:
      "Can ChatGPT see your website? Four quick checks: robots.txt, your firewall or CDN, content hidden behind JavaScript, and whether ChatGPT cites you.",
    h1: "Can ChatGPT see your website? How to check.",
    lead: "If ChatGPT can't read your pages, it can't recommend you, even when Google ranks you well. Here are four checks that take about five minutes, and what to do if one fails.",
    keywords: [
      "can ChatGPT see my website",
      "is my website visible to ChatGPT",
      "check if ChatGPT can access my site",
      "OAI-SearchBot",
      "ChatGPT crawler",
      "ChatGPT not showing my website",
    ],
    body: [
      { h2: "The short answer" },
      {
        p: "ChatGPT reads websites through OpenAI's own crawlers. If your robots.txt, your firewall or the way your pages are built keeps those crawlers out, ChatGPT can't read your content or cite it in answers. Most sites that are invisible to ChatGPT never decided to block it. A default setting or an old rule did it for them.",
      },
      { h2: "Which OpenAI bots visit your site" },
      {
        ul: [
          "**OAI-SearchBot** finds pages for ChatGPT search. This is the one that decides whether you can appear in ChatGPT's answers and citations.",
          "**ChatGPT-User** fetches a page when someone asks ChatGPT to open or read it. It isn't used to decide what appears in search.",
          "**GPTBot** collects content to train future models. Blocking it keeps you out of training but doesn't remove you from ChatGPT search.",
        ],
      },
      {
        p: "So you can block training and still be cited: allow OAI-SearchBot, block GPTBot. Our [robots.txt guide for AI crawlers](/blog/robots-txt-for-ai-crawlers) has copy-paste rules for each choice.",
      },
      { h2: "Check 1: your robots.txt" },
      {
        p: "Open yourdomain.com/robots.txt in a browser. Look for a group for **OAI-SearchBot**, or for all bots (User-agent: *), followed by **Disallow: /**. Either one shuts ChatGPT search out of your whole site. Test a specific page with the free [robots.txt tester](/tools/robots-txt-tester), choosing OAI-SearchBot as the crawler.",
      },
      { h2: "Check 2: your firewall, CDN or security plugin" },
      {
        p: "robots.txt is only a request. Firewalls enforce their own rules, and many CDNs and security plugins now offer a one-click setting that blocks AI bots. When that's on, OpenAI's crawlers get an error page however welcoming your robots.txt is. The free [AI bot checker](/tools/ai-bot-checker) requests your page with each AI bot's name and shows which ones your server turns away. Your server logs tell the same story: AI bot visits that get a 403 (forbidden) response.",
      },
      { h2: "Check 3: is your content in the HTML?" },
      {
        p: "A study by Vercel and MERJ found that OpenAI's crawlers download JavaScript files but don't run them. If your text, prices or reviews only appear after a script runs, ChatGPT may see an almost empty page while visitors see everything. Compare the two views with the free [raw vs rendered HTML tool](/tools/raw-vs-rendered-html), and read [why AI crawlers miss JavaScript content](/blog/javascript-ai-crawlers) for the fixes.",
      },
      { h2: "Check 4: does ChatGPT know and cite you?" },
      {
        p: "Ask ChatGPT, with search turned on, about your business by name, then about the service you offer in the area you serve. If it links to your site, you're visible. If it describes you wrongly or cites other sites about you, your pages are reachable but not yet the best source.",
      },
      {
        p: "Also look in your analytics for visits with **utm_source=chatgpt.com**. OpenAI adds this to links that people click in ChatGPT, so any visits at all show ChatGPT is already citing you.",
      },
      {
        tip: "OpenAI says a change to robots.txt can take about 24 hours to reach ChatGPT search, so check again the next day after you unblock it.",
      },
      { h2: "What to do if ChatGPT can't see you" },
      {
        ol: [
          "Allow OAI-SearchBot in robots.txt. See [how to unblock AI crawlers](/fix/ai-blocked).",
          "Turn off any CDN or firewall rule that blocks AI search bots, or add an exception for OAI-SearchBot and ChatGPT-User.",
          "Make sure your key content is in the HTML the server sends, not added later by JavaScript.",
          "Once ChatGPT can read you, work on being the source it picks: see [how to get your website on ChatGPT search](/blog/how-to-get-your-website-on-chatgpt).",
        ],
      },
      {
        p: "Pagelyt's [GEO check](/features/geo) tests AI crawler access, content in the HTML, llms.txt and structured data in one go. [Run a free Pagelyt scan](/) to see where your site stands.",
      },
    ],
    faq: [
      [
        "How do I know if ChatGPT can access my website?",
        "Check that robots.txt doesn't block OAI-SearchBot, that your firewall or CDN doesn't block AI bots, and that your content is in the page's HTML rather than added by JavaScript. Then ask ChatGPT, with search on, about your business and see whether it links to you.",
      ],
      [
        "Does blocking GPTBot remove my site from ChatGPT?",
        "No. GPTBot collects training data. ChatGPT search uses OAI-SearchBot. You can block GPTBot and still appear in ChatGPT search answers, as long as OAI-SearchBot is allowed.",
      ],
      [
        "Why does ChatGPT say it can't open my website?",
        "Usually because a firewall, CDN setting or security plugin blocks ChatGPT-User, or because the page needs JavaScript to show its content. Test with the AI bot checker and the raw vs rendered HTML tool.",
      ],
      [
        "How long does it take ChatGPT to see my site after I unblock it?",
        "OpenAI says robots.txt changes take about 24 hours to reach ChatGPT search. Being cited after that depends on whether your pages answer the question better than other sources.",
      ],
    ],
    related: ["how-to-get-your-website-on-chatgpt", "robots-txt-for-ai-crawlers"],
  },

  {
    slug: "javascript-ai-crawlers",
    tag: "GEO",
    title: "JavaScript SEO for AI Crawlers: Why GPTBot Sees a Blank Page",
    description:
      "Most AI crawlers don't run JavaScript, so content added by scripts can be invisible to ChatGPT, Claude and Perplexity. How to check your site and fix it.",
    h1: "Why AI crawlers can't see JavaScript content, and how to fix it.",
    lead: "Google runs JavaScript before it reads a page. Most AI crawlers don't. If your site builds its content in the browser, ChatGPT, Claude and Perplexity may be reading an empty shell.",
    keywords: [
      "do AI crawlers render JavaScript",
      "JavaScript SEO AI",
      "GPTBot JavaScript",
      "client-side rendering SEO",
      "server-side rendering for AI",
      "AI crawlers JavaScript",
    ],
    body: [
      { h2: "Do AI crawlers run JavaScript?" },
      {
        p: "Mostly, no. A study by Vercel and MERJ, published in December 2024, watched AI crawlers across Vercel's network and found that none of the major ones executed JavaScript. That covered OpenAI's crawlers (GPTBot, OAI-SearchBot and ChatGPT-User), Anthropic's ClaudeBot, PerplexityBot, Meta's crawler and ByteDance's Bytespider. Some of them download JavaScript files, but they don't run them.",
      },
      {
        p: "The exceptions were Google's Gemini, which uses Googlebot's crawling and rendering, and Applebot, which renders pages in a browser much like Googlebot does.",
      },
      {
        tip: "Crawlers change. But content that's already in the HTML works for every crawler, today and later, so it's the safe choice whatever they do next.",
      },
      { h2: "What an AI crawler sees on a JavaScript site" },
      {
        p: "When a page is built in the browser, the server sends a nearly empty HTML file with a script tag. The browser runs the script, which fetches the content and draws the page. A crawler that doesn't run the script only sees the empty file: maybe a title, a loading message and nothing else.",
      },
      {
        code: "<!-- What a crawler that skips JavaScript receives -->\n<html>\n  <head><title>Acme Plumbing</title></head>\n  <body>\n    <div id=\"root\"></div>\n    <script src=\"/app.js\"></script>\n  </body>\n</html>",
      },
      { h2: "Which sites are at risk" },
      {
        ul: [
          "**Single-page apps** built with React, Vue or Angular that render only in the browser.",
          "**Content loaded after the page**, such as reviews, prices, product details or FAQs fetched by a widget.",
          "**Text hidden behind clicks** that's only added to the page when someone opens a tab or accordion.",
          "**Links made with JavaScript** instead of real <a href> links, so crawlers can't follow them to your other pages.",
        ],
      },
      { h2: "How to check your own site" },
      {
        ol: [
          "Open a key page, right-click and choose **View page source**. This shows the raw HTML the server sends. Search it for a sentence from the page. If it's missing, crawlers that skip JavaScript can't see it.",
          "Or compare both views side by side with the free [raw vs rendered HTML tool](/tools/raw-vs-rendered-html). It shows which text, links and headings only appear after JavaScript runs.",
          "Check the pages that matter most for AI answers: your homepage, service or product pages, pricing and FAQs.",
        ],
      },
      { h2: "How to fix it" },
      {
        ul: [
          "**Server-side rendering or static generation.** Frameworks such as Next.js, Nuxt, SvelteKit and Astro can send complete HTML from the server, and the page still becomes interactive in the browser. This is the best fix.",
          "**Prerendering.** If you can't change the framework, a prerendering service or build step can save a finished HTML copy of each page for crawlers.",
          "**Put key facts in the HTML.** At minimum, make sure your business name, what you do, prices, contact details and main answers are in the initial HTML, not fetched later.",
          "**Use real links.** Every page you want found should be reachable through a normal <a href> link.",
          "**Add structured data in the HTML.** JSON-LD that's in the page source is readable by every crawler. See [adding structured data](/fix/no-structured-data).",
        ],
      },
      { h2: "What about Google?" },
      {
        p: "Googlebot does run JavaScript, so a client-rendered site can still rank. But rendering happens in a queue after the first crawl, which can delay indexing, and anything that fails to load is lost. Server-rendered HTML is faster and more reliable for Google too.",
      },
      {
        p: "Pagelyt's [GEO check](/features/geo) compares what crawlers that skip JavaScript see with what a browser shows. See also [can ChatGPT see your website?](/blog/can-chatgpt-see-my-website) for the other checks, or [run a free Pagelyt scan](/).",
      },
    ],
    faq: [
      [
        "Can ChatGPT read JavaScript websites?",
        "Not reliably. A 2024 Vercel and MERJ study found OpenAI's crawlers don't execute JavaScript, so content that only appears after scripts run may be invisible to ChatGPT.",
      ],
      [
        "Does Google render JavaScript?",
        "Yes. Googlebot renders pages with an up-to-date version of Chrome, but rendering can be delayed after the first crawl. Content in the initial HTML is indexed faster and more reliably.",
      ],
      [
        "Is server-side rendering necessary for AI search?",
        "If your important content is added by JavaScript, yes, or a prerendering step that gives crawlers complete HTML. Sites that already send full HTML don't need to change anything.",
      ],
      [
        "Does adding a noscript tag fix it?",
        "Not well. A noscript block only shows a fallback message or copy. It's better to send the real content in the HTML from the start.",
      ],
    ],
    related: ["can-chatgpt-see-my-website", "how-to-get-cited-in-google-ai-overviews"],
  },

  {
    slug: "hreflang-explained",
    tag: "SEO",
    title: "hreflang Explained: Tags, Examples and Common Mistakes",
    description:
      "What hreflang tags are, when you need them, how to write them with examples, the three ways to add them and the mistakes that make Google ignore them.",
    h1: "hreflang explained: how to show the right language to every visitor.",
    lead: "If your site has the same pages in different languages or for different countries, hreflang tells Google which version to show to whom. Here's how to set it up correctly.",
    keywords: [
      "hreflang tags",
      "what is hreflang",
      "hreflang example",
      "x-default hreflang",
      "hreflang return links",
      "hreflang mistakes",
    ],
    body: [
      { h2: "What is hreflang?" },
      {
        p: "hreflang is an attribute that tells search engines a page has versions in other languages or for other regions, and which version is meant for which audience. Google uses it to show a French visitor your French page and a UK visitor your UK page, instead of whichever version happens to rank.",
      },
      {
        p: "It's a hint, not a command. Google can still pick a different version, but correct hreflang makes it far more likely the right page appears.",
      },
      { h2: "Do you need hreflang?" },
      {
        ul: [
          "**Yes**, if you have the same content translated into different languages, such as English, French and German versions of each page.",
          "**Yes**, if you have versions of one language for different countries, such as UK and US pages with different prices, spelling or delivery details.",
          "**No**, if your site is in one language for one market. One version of each page needs no hreflang.",
        ],
      },
      { h2: "How hreflang values work" },
      {
        p: "Each value is a **language code** from ISO 639-1, like en, fr or de, optionally followed by a **region code** from ISO 3166-1 alpha-2, like gb, us or ca. So en-gb means English for the United Kingdom, and fr-ca means French for Canada. The special value **x-default** marks the page to show when no other version matches, often a language picker or your main international page.",
      },
      { h2: "An hreflang example" },
      {
        p: "Every version lists every version, including itself. This block goes in the head of the UK page, and the same block goes on the US and French pages:",
      },
      {
        code: "<link rel=\"alternate\" hreflang=\"en-gb\" href=\"https://example.com/uk/\" />\n<link rel=\"alternate\" hreflang=\"en-us\" href=\"https://example.com/us/\" />\n<link rel=\"alternate\" hreflang=\"fr\" href=\"https://example.com/fr/\" />\n<link rel=\"alternate\" hreflang=\"x-default\" href=\"https://example.com/\" />",
      },
      { h2: "Three ways to add hreflang" },
      {
        ul: [
          "**HTML link tags** in the head of each page, as in the example. The most common choice.",
          "**HTTP headers**, using a Link header. Useful for files that have no HTML head, such as PDFs.",
          "**Your XML sitemap**, listing each URL with its alternates. Handy for large sites, because the tags stay out of the pages.",
        ],
      },
      {
        p: "Pick one method per set of pages. Using two that disagree only confuses search engines.",
      },
      { h2: "The rules Google expects" },
      {
        ol: [
          "**Return links:** if page A lists page B, page B must list page A. Without the link back, Google may ignore both.",
          "**Self-reference:** each page lists itself as well as the others.",
          "**Full URLs:** use absolute URLs, including https://.",
          "**Canonical, indexable pages only:** every URL should return 200, not redirect, not be noindex, and be its own canonical.",
        ],
      },
      { h2: "Common hreflang mistakes" },
      {
        ul: [
          "**en-uk instead of en-gb.** The ISO region code for the United Kingdom is GB.",
          "**A region on its own**, like hreflang=\"gb\". The language code is required; the region is optional.",
          "**Missing return links** because one version was added or moved and the others weren't updated.",
          "**Pointing to redirected or noindex pages**, often left over after a migration.",
          "**A canonical tag pointing to another language.** Each version should be canonical to itself, or Google may drop the others. See [adding canonical tags](/fix/no-canonical).",
          "**Relying on the HTML lang attribute.** Google doesn't use <html lang> to pick language versions. hreflang is what counts.",
        ],
      },
      { h2: "How to check your hreflang" },
      {
        p: "Paste a page into the free [hreflang checker](/tools/hreflang-checker). It validates every language and region code and confirms that each alternate links back. Add every version to your [XML sitemap](/tools/sitemap-generator) too, so search engines find them all. For the rest of the technical basics, see the [technical SEO checklist](/blog/technical-seo-checklist).",
      },
      {
        p: "Pagelyt's [technical SEO check](/features/seo) looks at language tags, canonicals and indexing in every scan. [Run a free Pagelyt scan](/) to see how your site does.",
      },
    ],
    faq: [
      [
        "What is hreflang used for?",
        "hreflang tells search engines which language or regional version of a page to show each visitor, so a French speaker sees your French page and a UK visitor sees your UK page.",
      ],
      [
        "What does x-default mean in hreflang?",
        "x-default marks the page to show visitors whose language or region doesn't match any version you list. It's usually a language picker or your main international page.",
      ],
      [
        "Is it en-gb or en-uk?",
        "en-gb. hreflang uses ISO 3166-1 region codes, and the code for the United Kingdom is GB. en-uk is invalid and is ignored.",
      ],
      [
        "Does hreflang help rankings?",
        "Not directly. It doesn't make a page rank higher, but it helps the right version rank in each country and language, which improves clicks and stops your versions competing with each other.",
      ],
      [
        "Do I need hreflang for a site in one language?",
        "No. hreflang is only for sites with more than one language or regional version of the same pages.",
      ],
    ],
    related: ["technical-seo-checklist", "why-is-my-website-not-showing-on-google"],
  },

  {
    slug: "how-to-get-your-website-on-chatgpt",
    tag: "GEO",
    title: "How to Get Your Website on ChatGPT Search: 7 Steps",
    description:
      "How to get your website mentioned and cited in ChatGPT search: allow OpenAI's crawler, get indexed, write answers it can quote, and track the visits.",
    h1: "How to get your website on ChatGPT search.",
    lead: "ChatGPT now searches the web and links to its sources. These seven steps make your site one it can read, trust and cite, and show you how to measure the visits.",
    keywords: [
      "how to get your website on ChatGPT",
      "ChatGPT search SEO",
      "get cited by ChatGPT",
      "rank in ChatGPT",
      "ChatGPT search optimisation",
      "ChatGPT referral traffic",
    ],
    body: [
      { h2: "How ChatGPT search picks its sources" },
      {
        p: "When a question needs current information, ChatGPT searches the web, reads several pages and writes an answer with links to the pages it used. To be one of those links, your page has to be reachable by OpenAI's crawler, findable through search, and clearly the best answer to the question. There's no form to submit and no way to pay to be included.",
      },
      { h2: "1. Allow OAI-SearchBot" },
      {
        p: "OpenAI says sites that block **OAI-SearchBot** won't be shown in ChatGPT search answers. Check your robots.txt and any CDN or firewall setting that blocks AI bots. You can still block **GPTBot**, the training crawler, without affecting search. Not sure where you stand? Start with [can ChatGPT see your website?](/blog/can-chatgpt-see-my-website)",
      },
      { h2: "2. Get indexed by search engines" },
      {
        p: "ChatGPT search works from search results, so pages that aren't indexed are hard for it to find. Make sure your pages are in Google, and also check Bing: submit your sitemap in Bing Webmaster Tools as well as Google Search Console. Don't have a sitemap? Build one with the free [XML sitemap generator](/tools/sitemap-generator), and see [why a site isn't showing on Google](/blog/why-is-my-website-not-showing-on-google) if pages are missing.",
      },
      { h2: "3. Send your content as HTML" },
      {
        p: "OpenAI's crawlers don't run JavaScript, so text that only appears after a script runs may be invisible to them. Check your key pages with the [raw vs rendered HTML tool](/tools/raw-vs-rendered-html), and see [why AI crawlers miss JavaScript content](/blog/javascript-ai-crawlers) for fixes.",
      },
      { h2: "4. Answer the question near the top" },
      {
        p: "AI answers quote short, direct passages. Under each heading, start with a one- or two-sentence answer, then add the detail. Phrase headings the way people ask, such as \"How much does a boiler service cost?\". Add an FAQ section to your main pages. See [adding an FAQ](/fix/no-faq).",
      },
      { h2: "5. Make the facts about your business clear" },
      {
        ul: [
          "Say plainly who you are, what you do, where and for whom, on your homepage and About page.",
          "Keep your name, address, phone number and prices the same everywhere they appear.",
          "Add Organization or LocalBusiness structured data with the free [schema markup generator](/tools/schema-markup-generator).",
          "Optionally add an [llms.txt file](/blog/what-is-llms-txt) that points AI tools to your key pages.",
        ],
      },
      { h2: "6. Be mentioned on other sites" },
      {
        p: "AI tools lean on what other sources say about you, not just your own pages. Reviews, listings in trusted directories, press coverage, partner pages and genuine answers in forums and communities all help ChatGPT decide you're a credible source. A complete Google Business Profile with recent reviews helps local businesses too.",
      },
      { h2: "7. Track ChatGPT visits" },
      {
        p: "OpenAI adds **utm_source=chatgpt.com** to links people click in ChatGPT. In Google Analytics 4, open the traffic acquisition report and look for that source to see how many visits ChatGPT sends and which pages they land on. Our [Google Analytics 4 setup guide](/blog/google-analytics-4-setup-guide) covers the basics.",
      },
      {
        tip: "Being cited isn't guaranteed, and results change from one question to the next. Fix access first, then improve your answers on the pages that matter most to your business.",
      },
      {
        p: "Pagelyt's [GEO check](/features/geo) covers AI crawler access, content in the HTML, structured data, FAQs and llms.txt, and tells you which fix to do first. For Google's AI answers, see [how to get cited in Google AI Overviews](/blog/how-to-get-cited-in-google-ai-overviews), or [run a free Pagelyt scan](/).",
      },
    ],
    faq: [
      [
        "Can I submit my website to ChatGPT?",
        "No. There's no submission form. ChatGPT finds pages by searching the web and crawling with OAI-SearchBot, so allow that crawler and make sure search engines have indexed your site.",
      ],
      [
        "How does ChatGPT decide which websites to cite?",
        "It searches for the question, reads several pages and cites the ones it used to write the answer. Pages that answer the question clearly, are easy to read and come from credible sources are the most likely to be cited.",
      ],
      [
        "Does ChatGPT use Google or Bing?",
        "OpenAI uses its own crawler, OAI-SearchBot, alongside search results it gets from partners, and doesn't publish exactly which. Being indexed in both Google and Bing gives you the best chance of being found.",
      ],
      [
        "How do I see traffic from ChatGPT?",
        "Look for the source chatgpt.com in your analytics. OpenAI adds utm_source=chatgpt.com to links people click in ChatGPT, so those visits show up as their own source in Google Analytics 4.",
      ],
      [
        "Will blocking GPTBot stop ChatGPT citing me?",
        "No. GPTBot is for training. ChatGPT search uses OAI-SearchBot, so you can block one and allow the other.",
      ],
    ],
    related: ["can-chatgpt-see-my-website", "how-to-get-cited-in-google-ai-overviews"],
  },
];
