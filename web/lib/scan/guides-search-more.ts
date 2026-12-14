import type { GuidePlatform, GuideSearch } from "./guides-search";

/* Phase 2 of the search-facing guide layer (see guides-search.ts for what each field is for): AI search, SEO, site
   health, speed, accessibility, privacy and code security. Merged into GUIDE_SEARCH there. */

/* ---- shared tabs for redirects (broken links) ---- */

const REDIRECT_TABS: GuidePlatform[] = [
  {
    name: "WordPress",
    where: "Install the free Redirection plugin, then Tools → Redirection → Add new redirection.",
    code: "Source URL: /old-page\nTarget URL: /new-page\nHTTP code: 301 Moved Permanently",
    note: "Rank Math and Yoast SEO Premium have their own redirect managers, so you may not need another plugin.",
  },
  {
    name: "Shopify",
    where: "Online Store → Navigation → View URL redirects → Create URL redirect.",
    code: "Redirect from: /old-page\nRedirect to: /new-page",
    note: "Shopify redirects are permanent (301). They only apply when no page exists at the old address.",
  },
  {
    name: "Nginx",
    where: "Inside the server { } block, then reload Nginx.",
    code: "location = /old-page {\n    return 301 /new-page;\n}",
  },
  {
    name: "Apache",
    where: "In .htaccess at the site root.",
    code: "Redirect 301 /old-page /new-page",
  },
  {
    name: "Netlify",
    where: "In a file named _redirects in your publish folder.",
    code: "/old-page  /new-page  301",
  },
  {
    name: "Vercel",
    where: "In vercel.json, then redeploy (or redirects() in next.config for Next.js).",
    code: '{\n  "redirects": [\n    { "source": "/old-page", "destination": "/new-page", "permanent": true }\n  ]\n}',
    note: "permanent: true sends a 308, which search engines treat the same as a 301.",
  },
  {
    name: "Cloudflare",
    where: "Rules → Redirect Rules for one address, or Bulk Redirects for a list of them.",
    code: "When: URI Path equals /old-page\nThen: Static, URL /new-page, status code 301",
  },
];

export const GUIDE_SEARCH_MORE: Record<string, GuideSearch> = {
  /* ---------------- GEO readiness ---------------- */
  "no-llms": {
    searchTitle: "What Is llms.txt and How Do I Add One to My Website?",
    whatIs:
      "llms.txt is a plain-text file at yoursite.com/llms.txt, written in Markdown, that tells AI assistants what your site is about and links to your most useful pages. It was proposed in 2024 as a guide for large language models, much as robots.txt guides crawlers. Support differs between AI tools, so treat it as a cheap helper: it takes minutes, and any assistant that reads it gets accurate facts.",
    seenAs: ["No llms.txt file found", "llms.txt missing", "/llms.txt returns 404"],
    platforms: [
      {
        name: "Any site",
        where: "Save this as llms.txt and upload it to the root folder of your site, next to robots.txt.",
        code: "# Your Business Name\n\n> One sentence: what you do, for whom, and where.\n\n## Key pages\n- [Services](https://yoursite.com/services): what you offer and prices\n- [About](https://yoursite.com/about): who runs the business\n- [Contact](https://yoursite.com/contact): how to reach you",
      },
      {
        name: "WordPress",
        where: "Yoast SEO → Settings → Site features → llms.txt: switch it on. Yoast writes the file and keeps it up to date.",
        note: "Without Yoast, a plugin such as Website LLMs.txt does the same, or upload the file by FTP or your host's file manager to the folder that holds wp-config.php.",
      },
      {
        name: "Shopify",
        where: "Shopify doesn't let you upload files to the root of your store. The Yoast SEO for Shopify app can publish one: Yoast SEO → Settings → Advanced → llms.txt.",
        note: "If you already redirect /llms.txt to a page, Yoast leaves that redirect in place.",
      },
      {
        name: "Vercel, Netlify, Next.js",
        where: "Put llms.txt in your public/ (static) folder and redeploy. It is served at /llms.txt.",
      },
    ],
  },
  "ai-blocked": {
    searchTitle: "Is robots.txt Blocking ChatGPT, Claude or Perplexity? How to Allow AI Crawlers",
    whatIs:
      "AI assistants read the web with their own crawlers: OAI-SearchBot and GPTBot for ChatGPT, Claude-SearchBot and ClaudeBot for Claude, PerplexityBot for Perplexity. If robots.txt says Disallow: / for them, or a security service blocks them, the assistant can't read your pages and recommends sites it can read instead. Most owners allow the search crawlers and decide separately about training crawlers such as GPTBot.",
    seenAs: ["GPTBot is blocked by robots.txt", "AI crawlers are blocked", "User-agent: GPTBot / Disallow: /", "Blocked by AI bot protection at the CDN"],
    platforms: [
      {
        name: "Any site (robots.txt)",
        where: "In robots.txt at the root of your site. Remove any group that says Disallow: / for these bots, then add:",
        code: "User-agent: OAI-SearchBot\nUser-agent: ChatGPT-User\nUser-agent: GPTBot\nUser-agent: Claude-SearchBot\nUser-agent: Claude-User\nUser-agent: ClaudeBot\nUser-agent: PerplexityBot\nUser-agent: Google-Extended\nAllow: /\n\nSitemap: https://yoursite.com/sitemap.xml",
        note: "To be cited but stay out of AI training, move GPTBot, ClaudeBot and Google-Extended into their own group with Disallow: /. Google-Extended doesn't affect Google Search or AI Overviews.",
      },
      {
        name: "Cloudflare",
        where: "Dashboard → your domain → AI Crawl Control (or the bot settings under Security). Set the crawlers you want to Allow, and check whether Cloudflare's managed robots.txt is adding Disallow rules for them.",
        note: "Cloudflare can block AI crawlers by default, especially on newer domains, even when your own robots.txt allows them. The block happens before the request reaches your site, so check here first.",
      },
      {
        name: "WordPress",
        where: "Yoast SEO → Tools → File editor, or Rank Math → General Settings → Edit robots.txt.",
        note: "If a real robots.txt file sits in your site's root folder, it overrides the one WordPress and the plugins generate, so edit that file instead. Security plugins can also block bots; check their settings.",
      },
      {
        name: "Shopify",
        where: "Online Store → Themes → ⋯ → Edit code → Templates → Add a new template → robots.txt. This creates robots.txt.liquid, where you can change the rules.",
        note: "Shopify's default robots.txt doesn't block AI crawlers, so a block usually comes from an earlier edit or an app.",
      },
      {
        name: "Squarespace",
        where: "Settings → Crawlers: turn off the option that blocks known artificial intelligence crawlers.",
      },
      {
        name: "Wix",
        where: "SEO settings → Robots.txt editor. Remove any Disallow rules for the AI crawlers.",
      },
    ],
  },
  "no-structured-data": {
    searchTitle: "No Structured Data Found? How to Add JSON-LD Schema to Your Site",
    whatIs:
      "Structured data is a small block of JSON-LD code in your page that states facts in a form machines read without guessing: your business name, logo, address, products, prices or articles. Google uses it for rich results such as prices, review stars and breadcrumbs, and AI systems use it to get facts about you right. Start with Organization, or LocalBusiness, on your home page.",
    seenAs: ["No structured data found", "No items detected", "Missing schema markup", "No JSON-LD found on the page"],
    platforms: [
      {
        name: "HTML",
        where: "Paste into the <head> of your home page and change the values:",
        code: '<script type="application/ld+json">\n{\n  "@context": "https://schema.org",\n  "@type": "Organization",\n  "name": "Your Business",\n  "url": "https://yoursite.com",\n  "logo": "https://yoursite.com/logo.png",\n  "sameAs": ["https://www.linkedin.com/company/yourbusiness"]\n}\n</script>',
      },
      {
        name: "WordPress",
        where: "Yoast SEO → Settings → Site representation: choose Organization and add your name and logo. Rank Math: Titles & Meta → Local SEO.",
        note: "Both add Organization, WebSite and Article markup for you. Run only one SEO plugin, or the markup is duplicated.",
      },
      {
        name: "Shopify",
        where: "Most current themes already output Product and Organization markup. Test a product page; if nothing is found, add the JSON-LD to theme.liquid (Online Store → Themes → Edit code) or use an SEO app.",
      },
      {
        name: "Wix",
        where: "Page settings → SEO → Advanced SEO → Structured data markup. Wix adds basic markup to many page types, and you can paste your own JSON-LD here.",
      },
      {
        name: "Next.js",
        where: "Render it in the page component:",
        code: 'export default function Page() {\n  const jsonLd = {\n    "@context": "https://schema.org",\n    "@type": "Organization",\n    name: "Your Business",\n    url: "https://yoursite.com",\n  };\n  return (\n    <script\n      type="application/ld+json"\n      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\\\u003c") }}\n    />\n  );\n}',
      },
    ],
  },
  "no-faq": {
    searchTitle: "How to Add FAQs to Your Website That Google and AI Assistants Quote",
    whatIs:
      "An FAQ is a set of real customer questions on your page, each as a heading with a short, direct answer underneath. AI assistants and Google's AI answers often lift exactly this kind of text. FAQPage markup (JSON-LD) labels the same questions for machines. Google stopped showing FAQ drop-downs in search results in 2026 but still reads the markup, and the visible answers are what get quoted.",
    seenAs: ["No FAQ content found", "No FAQPage structured data", "Missing FAQ schema"],
    platforms: [
      {
        name: "HTML",
        where: "The visible question and answer, plus the same text as FAQPage markup:",
        code: '<h2>Do you deliver on weekends?</h2>\n<p>Yes. We deliver on Saturdays from 9am to 5pm, free on orders over 50.</p>\n\n<script type="application/ld+json">\n{\n  "@context": "https://schema.org",\n  "@type": "FAQPage",\n  "mainEntity": [{\n    "@type": "Question",\n    "name": "Do you deliver on weekends?",\n    "acceptedAnswer": {\n      "@type": "Answer",\n      "text": "Yes. We deliver on Saturdays from 9am to 5pm, free on orders over 50."\n    }\n  }]\n}\n</script>',
      },
      {
        name: "WordPress",
        where: "In the block editor, add the Yoast FAQ block (or Rank Math's FAQ block) and type each question and answer. The plugin adds the FAQPage markup.",
      },
      {
        name: "Shopify",
        where: "Add a collapsible content or FAQ section in the theme editor for the visible text.",
        note: "Collapsible sections don't add markup by themselves. Add the JSON-LD in the theme code or with an SEO app.",
      },
    ],
  },

  /* ---------------- Website health ---------------- */
  "no-sitemap": {
    searchTitle: "Sitemap Not Found? How to Create and Submit an XML Sitemap",
    whatIs:
      "An XML sitemap is a file, usually at yoursite.com/sitemap.xml, that lists the pages you want search engines to find and when each last changed. Most platforms create one automatically. \"Sitemap not found\" usually means it's switched off, lives at another address, or isn't listed in robots.txt. Submit it in Google Search Console and Bing Webmaster Tools so new pages are found sooner.",
    seenAs: ["Sitemap not found", "No sitemap.xml found", "Sitemap not listed in robots.txt", "Couldn't fetch (Search Console)"],
    platforms: [
      {
        name: "WordPress",
        where: "Built in since WordPress 5.5 at /wp-sitemap.xml. With Yoast SEO or Rank Math it moves to /sitemap_index.xml (Yoast: Settings → Site features → XML sitemaps).",
        code: "Sitemap: https://yoursite.com/sitemap_index.xml",
        note: "Add that line to robots.txt and submit the same address in Search Console.",
      },
      {
        name: "Shopify",
        where: "Created automatically at /sitemap.xml; there is nothing to switch on.",
        code: "https://yourstore.com/sitemap.xml",
        note: "Submit it in Search Console under your primary domain, not the myshopify.com address.",
      },
      { name: "Wix", where: "Created automatically at /sitemap.xml once the site is published and set to be indexed in SEO settings." },
      { name: "Squarespace", where: "Created automatically at /sitemap.xml and updated as you add pages." },
      {
        name: "Next.js",
        where: "Add app/sitemap.ts; it is served at /sitemap.xml.",
        code: 'import type { MetadataRoute } from "next";\n\nexport default function sitemap(): MetadataRoute.Sitemap {\n  return [\n    { url: "https://yoursite.com", lastModified: new Date("2026-12-01") },\n    { url: "https://yoursite.com/about", lastModified: new Date("2026-11-20") },\n  ];\n}',
        note: "Use each page's real last-changed date, not new Date() on every request.",
      },
      {
        name: "Any site",
        where: "Add this line anywhere in robots.txt, using your sitemap's real address:",
        code: "Sitemap: https://yoursite.com/sitemap.xml",
      },
    ],
  },
  "broken-links": {
    searchTitle: "Broken Links (404s) on Your Site? How to Find and Fix Them",
    whatIs:
      "A broken link points to a page that no longer exists, so the visitor gets a 404 error instead of what they clicked for. Broken links appear when a page is renamed, moved or deleted, or when a site you link to changes. Fix each one by updating the link to the right address, or, when the old page is gone for good, 301-redirect its address to the closest relevant page.",
    seenAs: ["Broken links found", "404 Not Found", "Not found (404) in Search Console", "Soft 404"],
    platforms: REDIRECT_TABS,
  },

  /* ---------------- SEO ---------------- */
  "no-description": {
    searchTitle: "Missing Meta Description? How to Write One That Gets Clicks",
    whatIs:
      "A meta description is a short summary of a page in its HTML head, which search engines often show as the grey text under your title in results. It doesn't directly change rankings, but a clear one wins more clicks. Write one or two sentences, about 70 to 160 characters, unique to each page. Google may still rewrite it when other text on the page matches a search better.",
    seenAs: ["Missing meta description", "Document doesn't have a meta description", "Meta description is empty", "Duplicate meta descriptions"],
    platforms: [
      { name: "WordPress", where: "Edit the page → Yoast SEO box below the editor → Meta description. Rank Math: Edit Snippet → Description." },
      { name: "Shopify", where: "Home page: Online Store → Preferences → Meta description. Products, collections and pages: open the item → Search engine listing → Edit." },
      { name: "Wix", where: "Pages menu → ⋯ next to the page → SEO basics → Meta description." },
      { name: "Squarespace", where: "Pages → gear icon next to the page → SEO → SEO description." },
      {
        name: "Next.js",
        where: "In the page's page.tsx or layout.tsx (use generateMetadata for pages built from data):",
        code: 'export const metadata = {\n  description: "What this page offers, and why to choose you.",\n};',
      },
      { name: "HTML", where: "In the <head>:", code: '<meta name="description" content="What this page offers, and why to choose you.">' },
    ],
  },
  "no-title": {
    searchTitle: "Missing or Duplicate Page Title? How to Write a Title Tag That Ranks",
    whatIs:
      "The title tag is the <title> element in a page's HTML head. It's the clickable headline in search results, the text on the browser tab and the default name when the page is bookmarked or shared. Put the main topic first and your brand last, keep it to roughly 30 to 60 characters so it isn't cut off, and give every page its own title.",
    seenAs: ["Missing title tag", "Document doesn't have a <title> element", "Duplicate title tags", "Title tag is empty"],
    platforms: [
      { name: "WordPress", where: "Edit the page → Yoast SEO box → SEO title. Rank Math: Edit Snippet → Title. Without a plugin, WordPress uses the page title and site name." },
      { name: "Shopify", where: "Home page: Online Store → Preferences → Home page title. Products, collections and pages: Search engine listing → Edit → Page title." },
      { name: "Wix", where: "Pages menu → ⋯ next to the page → SEO basics → Title tag." },
      { name: "Squarespace", where: "Pages → gear icon next to the page → SEO → SEO title." },
      {
        name: "Next.js",
        where: "Set a template once in the root layout, then a title per page:",
        code: '// app/layout.tsx\nexport const metadata = { title: { default: "Your Brand", template: "%s | Your Brand" } };\n\n// app/services/page.tsx\nexport const metadata = { title: "Plumbing Services in Leeds" };',
      },
      { name: "HTML", where: "In the <head>:", code: "<title>Main topic | Your brand</title>" },
    ],
  },
  "no-canonical": {
    searchTitle: "Missing Canonical Tag? How to Add rel=canonical the Right Way",
    whatIs:
      "A canonical tag, <link rel=\"canonical\" href=\"…\">, tells search engines which address is the main version of a page when the same content can be reached at several, for example with and without www, or with ?utm_ tracking codes. Without it, search engines choose for themselves and may split signals between the copies. Each page usually points to its own clean, full https address.",
    seenAs: ["Missing canonical tag", "Document doesn't have a valid rel=canonical", "Duplicate without user-selected canonical (Search Console)", "Canonical points to a different URL"],
    platforms: [
      { name: "WordPress", where: "WordPress adds a canonical to posts and pages automatically. To point one elsewhere: Yoast SEO box → Advanced → Canonical URL (Rank Math: Advanced tab)." },
      {
        name: "Shopify",
        where: "Themes include this line in layout/theme.liquid. If a scan says it's missing, check it's still there (Online Store → Themes → Edit code):",
        code: '<link rel="canonical" href="{{ canonical_url }}">',
      },
      { name: "Wix", where: "Added automatically. To change one: page SEO settings → Advanced SEO → Canonical URL." },
      { name: "Squarespace", where: "Added automatically to every page; there is nothing to set." },
      {
        name: "Next.js",
        where: "Set metadataBase once in the root layout, then a canonical per page:",
        code: '// app/layout.tsx\nexport const metadata = { metadataBase: new URL("https://yoursite.com") };\n\n// app/services/page.tsx\nexport const metadata = { alternates: { canonical: "/services" } };',
      },
      { name: "HTML", where: "In the <head>, with the page's own full address:", code: '<link rel="canonical" href="https://yoursite.com/page">' },
    ],
  },
  "no-og": {
    searchTitle: "No Preview When You Share a Link? How to Add Open Graph Tags",
    whatIs:
      "Open Graph tags are meta tags in your page head, such as og:title, og:description and og:image, that WhatsApp, LinkedIn, Facebook, Slack and iMessage read to build a link preview. Without them, apps show a bare address or pick a random image. Use an image of about 1200 by 630 pixels at a full https address. Apps cache previews, so changes can take a while to appear.",
    seenAs: ["Missing Open Graph tags", "og:image not found", "The 'og:image' property should be explicitly provided", "No link preview on WhatsApp or LinkedIn"],
    platforms: [
      { name: "WordPress", where: "Yoast SEO and Rank Math add Open Graph tags automatically. Set the image per page in the Yoast SEO box → Social tab (Rank Math: Edit Snippet → Social), and a default one in the plugin's settings." },
      { name: "Shopify", where: "Themes output Open Graph tags. Set the default sharing image in Online Store → Preferences → Social sharing image; products use their first image." },
      { name: "Wix", where: "Page SEO settings → Social share: set the image, title and description." },
      { name: "Squarespace", where: "Pages → gear icon next to the page → Social Image. Set a site-wide fallback in the site's social sharing settings." },
      {
        name: "Next.js",
        where: "Set openGraph in metadata, or add an opengraph-image file next to page.tsx to have the image added for you:",
        code: 'export const metadata = {\n  openGraph: {\n    title: "Page title",\n    description: "One-line summary",\n    url: "/page",\n    images: ["/share.jpg"],\n  },\n};',
        note: "Next.js merges metadata shallowly: an openGraph object on a page replaces the layout's whole openGraph, so repeat the fields you need.",
      },
      {
        name: "HTML",
        where: "In the <head>:",
        code: '<meta property="og:title" content="Page title">\n<meta property="og:description" content="One-line summary">\n<meta property="og:image" content="https://yoursite.com/share.jpg">\n<meta property="og:url" content="https://yoursite.com/page">\n<meta name="twitter:card" content="summary_large_image">',
      },
    ],
  },

  /* ---------------- Accessibility ---------------- */
  "a11y-alt": {
    searchTitle: "Images Missing Alt Text? How to Write Good Alt Text, With Examples",
    whatIs:
      "Alt text is the alt attribute on an image: a short description that screen readers read aloud, and that shows if the image fails to load. Search engines use it to understand images too. Describe what matters about the image in its context, ideally in under about 125 characters, without \"image of\". Purely decorative images get an empty alt=\"\" so screen readers skip them.",
    seenAs: ["Images missing alt text", "Image elements do not have [alt] attributes", "WCAG 1.1.1 Non-text Content", "Missing alternative text"],
    platforms: [
      { name: "HTML", where: "On every <img>:", code: '<img src="team.jpg" alt="Our three-person team outside the shop">\n<img src="divider.svg" alt="">' },
      {
        name: "WordPress",
        where: "Select the image block and fill in Alternative text in the sidebar, or Media → Library → click the image → Alternative Text.",
        note: "Alt text set in the Media Library applies when you next insert the image. Copies already in posts keep their old alt until you edit them.",
      },
      { name: "Shopify", where: "Products → open the product → click an image → Add alt text. For images in theme sections, set it in the theme editor or on the file in Content → Files." },
      { name: "Wix", where: "Click the image → Settings → \"What's in the image? Tell Google\"." },
      { name: "Squarespace", where: "Edit the image block and fill in its alt text field (for some blocks Squarespace uses the image's filename or caption, so check each one)." },
    ],
  },
  "form-labels": {
    searchTitle: "Form Fields Missing Labels? How to Label Inputs for Accessibility",
    whatIs:
      "Every form field needs a label: text that says what to type, connected to the field so screen readers announce it. Use a <label> element whose for attribute matches the input's id, or wrap the input inside the label. Placeholder text isn't a label; it disappears as soon as someone types and some screen readers skip it. Connected labels also make the tap target bigger on phones.",
    seenAs: ["Form elements do not have associated labels", "Missing form label", "WCAG 3.3.2 Labels or Instructions", "Form field has no accessible name"],
  },

  /* ---------------- Privacy & compliance ---------------- */
  "no-privacy-policy": {
    searchTitle: "Does My Website Need a Privacy Policy? How to Add One",
    whatIs:
      "A privacy policy is a page explaining what personal data your site collects, why, who you share it with, how long you keep it and how people can ask for it to be deleted. If you collect anything personal, even an email address from a contact form or analytics cookies, laws like the GDPR and many US state laws expect one, and Google Ads and app stores require one. Link it from every page's footer.",
    seenAs: ["No privacy policy found", "Privacy policy link missing", "Missing privacy policy (ad platform policy)"],
    platforms: [
      { name: "WordPress", where: "Settings → Privacy: create a privacy policy page or pick an existing one. WordPress starts you with a template and guidance; edit it to match what your site really collects." },
      { name: "Shopify", where: "Settings → Policies → Privacy policy. Shopify can create and keep one up to date for you, and links it at checkout; also add it to your footer menu (Online Store → Navigation)." },
      { name: "Any site", where: "Publish the policy at /privacy and link it in the footer of every page and next to any form:", code: '<a href="/privacy">Privacy policy</a>' },
    ],
  },
  "no-cookie-consent": {
    searchTitle: "Do I Need a Cookie Banner? How to Add Cookie Consent the Right Way",
    whatIs:
      "A cookie consent banner asks visitors before your site sets non-essential cookies such as analytics and advertising. It's a legal requirement in the EU and UK, and several US states have similar opt-out rules. The banner must actually hold back those scripts until someone accepts, not just show a notice. If you use Google Analytics or Google Ads, connect it to Consent Mode v2 so Google's tags respect the choice.",
    seenAs: ["No cookie consent banner found", "Cookies set before consent", "Consent Mode not detected", "Analytics cookies set before consent"],
    platforms: [
      {
        name: "Any site (Consent Mode)",
        where: "Put this before your Google tag (gtag.js or Tag Manager). Your consent tool then sends an update when the visitor chooses.",
        code: "<script>\n  window.dataLayer = window.dataLayer || [];\n  function gtag(){dataLayer.push(arguments);}\n  gtag('consent', 'default', {\n    ad_storage: 'denied',\n    ad_user_data: 'denied',\n    ad_personalization: 'denied',\n    analytics_storage: 'denied'\n  });\n</script>",
      },
      { name: "WordPress", where: "Use a consent plugin such as Complianz or CookieYes. Both block scripts until consent and support Google Consent Mode v2." },
      { name: "Shopify", where: "Settings → Customer privacy → Cookie banner: turn it on for the regions you sell to. Shopify's own apps and those built on its Customer Privacy API respect the choice." },
      { name: "Wix", where: "Settings → Privacy & Cookies → Cookie banner: turn it on and choose which cookie types need consent." },
      { name: "Squarespace", where: "Settings → Cookies & visitor data: turn on the cookie banner and choose opt-in, so visitors must accept before tracking starts." },
    ],
  },

  /* ---------------- Performance ---------------- */
  "slow-response": {
    searchTitle: "Slow Server Response Time (TTFB)? How to Reduce It",
    whatIs:
      "Server response time, often called Time to First Byte (TTFB), is how long your server takes to start sending a page after the browser asks for it. Nothing else can load until it arrives. Google's guidance treats 0.8 seconds or less as good; under 0.6 is a sensible aim. The biggest wins are page caching, a CDN close to your visitors, and removing slow plugins, database queries or hosting bottlenecks.",
    seenAs: ["Reduce initial server response time", "Document request latency", "High Time to First Byte (TTFB)", "Server responded slowly"],
    platforms: [
      {
        name: "WordPress",
        where: "Turn on page caching: your host's built-in cache, or one plugin such as WP Super Cache, LiteSpeed Cache (on LiteSpeed servers) or WP Rocket.",
        note: "Use one caching plugin, not several. The free Query Monitor plugin shows which plugin or database query is slow.",
      },
      {
        name: "Cloudflare",
        where: "Cloudflare caches images, CSS and JavaScript by default, but not HTML. To cache pages, add a Cache Rule (Caching → Cache Rules) set to Eligible for cache, and bypass it when a login or cart cookie is present.",
        note: "For WordPress, Automatic Platform Optimization does this for you (a paid add-on on the Free plan).",
      },
      {
        name: "Next.js",
        where: "Cache pages that don't change per visitor:",
        code: '// With Cache Components on (Next.js 16)\nimport { cacheLife } from "next/cache";\n\nexport default async function Page() {\n  "use cache";\n  cacheLife("hours");\n  // …\n}\n\n// Without Cache Components\nexport const revalidate = 3600;',
        note: "Pages that read cookies or headers render on every request. Move the personal parts into a client component or a separate route.",
      },
      {
        name: "Shopify",
        where: "Shopify hosts and caches your store, so slow responses usually come from apps and heavy theme code. Remove apps you no longer use, and profile the theme with Shopify's Theme Inspector for Chrome.",
      },
    ],
  },
  "no-compression": {
    searchTitle: "Text Compression Not Enabled? How to Turn On Gzip or Brotli",
    whatIs:
      "Compression shrinks text files (HTML, CSS, JavaScript, JSON and SVG) before the server sends them, and the browser unpacks them instantly. Gzip and Brotli typically cut these files by 60 to 80 percent, so pages load faster, especially on mobile. Most hosts and CDNs do it automatically; when a scan says it's off, it's usually one server setting. Check for content-encoding: gzip or br in the response headers.",
    seenAs: ["Enable text compression", "Compression not enabled", "No content-encoding header", "Gzip compression is not enabled"],
    platforms: [
      {
        name: "Nginx",
        where: "In the http { } block of nginx.conf, then reload Nginx.",
        code: "gzip on;\ngzip_comp_level 5;\ngzip_min_length 256;\ngzip_types text/css text/plain text/xml application/javascript application/json application/xml image/svg+xml;",
        note: "HTML is always compressed once gzip is on, so don't list text/html. Brotli needs the ngx_brotli module.",
      },
      {
        name: "Apache",
        where: "In .htaccess or the server config. Needs mod_deflate (a2enmod deflate).",
        code: "<IfModule mod_deflate.c>\n  AddOutputFilterByType DEFLATE text/html text/css text/plain text/xml application/javascript application/json application/xml image/svg+xml\n</IfModule>",
      },
      {
        name: "Cloudflare",
        where: "Cloudflare compresses text for visitors with Brotli or gzip automatically. If a scan still flags it, look for a Compression Rule that turns it off, or files served with an unusual content type.",
      },
      {
        name: "Vercel, Netlify",
        where: "Both compress automatically with Brotli and gzip. If a file isn't compressed, it's usually served with a content type they skip, or from a function that sets its own content-encoding.",
      },
      {
        name: "WordPress",
        where: "Compression is a server setting, and most hosts turn it on. If yours hasn't, add the Apache rule to .htaccess, ask your host, or use a caching plugin that adds it.",
      },
    ],
  },
  "no-lazy": {
    searchTitle: "Defer Offscreen Images? How to Lazy-Load Images Without Hurting LCP",
    whatIs:
      "Lazy loading tells the browser to wait before downloading images below the visible part of the page, fetching each one as the visitor scrolls near it. In modern browsers it's one attribute: loading=\"lazy\". It speeds up the first view and saves mobile data. Never lazy-load the main image at the top of the page, because that delays Largest Contentful Paint, one of the speed measures Google uses.",
    seenAs: ["Defer offscreen images", "Images are not lazy-loaded", "Largest Contentful Paint image was lazily loaded"],
    platforms: [
      {
        name: "HTML",
        where: "On images and embeds below the first screen:",
        code: '<img src="photo.jpg" alt="…" width="800" height="600" loading="lazy">\n<iframe src="https://www.youtube.com/embed/VIDEO_ID" title="…" loading="lazy"></iframe>',
      },
      {
        name: "WordPress",
        where: "WordPress adds loading=\"lazy\" to images and iframes in your content automatically, and leaves the first large image to load straight away.",
        note: "Images added by page builders, sliders or theme code may not get it; use the builder's own lazy-load setting.",
      },
      {
        name: "Shopify",
        where: "In theme code, pass loading to image_tag:",
        code: "{{ section.settings.image | image_url: width: 1200 | image_tag: loading: 'lazy', widths: '400, 800, 1200' }}",
        note: "Leave loading out, or set it to 'eager', for the first image on the page.",
      },
      {
        name: "Next.js",
        where: "next/image lazy-loads by default. Load the main image at the top straight away:",
        code: 'import Image from "next/image";\n\n// below the fold: lazy by default\n<Image src={photo} alt="…" />\n\n// the main image at the top\n<Image src={hero} alt="…" loading="eager" fetchPriority="high" />',
        note: "On Next.js 15 and older, use priority on the top image instead.",
      },
    ],
  },

  /* ---------------- Code security ---------------- */
  "img-legacy-format": {
    searchTitle: "Serve Images in Next-Gen Formats? How to Convert Images to WebP or AVIF",
    whatIs:
      "WebP and AVIF are modern image formats that store photos in much smaller files than JPEG or PNG at the same visual quality, typically 25 to 35% smaller for WebP and often more for AVIF. Every current browser shows WebP. PageSpeed Insights flags JPEG and PNG as \"Serve images in next-gen formats\". The fix is to convert your images, or let your CDN, image plugin or framework convert them automatically.",
    seenAs: ["Serve images in next-gen formats", "Images are served as JPEG/PNG instead of WebP or AVIF", "Improve image delivery"],
    platforms: [
      {
        name: "HTML",
        where: "Serve the modern formats first and keep a JPEG fallback:",
        code: '<picture>\n  <source srcset="hero.avif" type="image/avif">\n  <source srcset="hero.webp" type="image/webp">\n  <img src="hero.jpg" alt="…" width="1200" height="600">\n</picture>',
      },
      {
        name: "Command line",
        where: "Convert files with Google's cwebp, or ImageMagick for a whole folder:",
        code: "cwebp -q 80 photo.jpg -o photo.webp\n\n# every JPEG in a folder\nmagick mogrify -format webp -quality 80 *.jpg",
        note: "Quality 75 to 82 is usually indistinguishable from the original. For a handful of images, the free Squoosh web app does the same in the browser.",
      },
      {
        name: "WordPress",
        where: "WordPress accepts WebP uploads (and AVIF from version 6.5). To convert your existing library, use an image optimisation plugin with WebP or AVIF conversion, or your host's image CDN.",
        note: "Clear your page cache after converting, so pages link the new files.",
      },
      {
        name: "Shopify",
        where: "Images uploaded to Shopify and shown with the image_url filter are served as WebP or AVIF automatically to browsers that support them.",
        code: "{{ product.featured_image | image_url: width: 1200 | image_tag: widths: '400, 800, 1200' }}",
        note: "If the scan still flags images, they're usually linked directly as theme assets or from another site. Upload them to Shopify and use image_url instead.",
      },
      {
        name: "Cloudflare",
        where: "Speed → Optimization → Image Optimization → Polish: Lossy, and switch on WebP. Polish is on Pro plans and above.",
        note: "Cloudflare serves WebP only when it's smaller than the original and the browser supports it.",
      },
      {
        name: "Next.js",
        where: "next/image serves WebP automatically. To serve AVIF first, add this to next.config:",
        code: "images: {\n  formats: ['image/avif', 'image/webp'],\n},",
      },
    ],
  },
  "code-vuln-lib": {
    searchTitle: "Vulnerable JavaScript Library Detected? How to Update jQuery and Others Safely",
    whatIs:
      "Scanners read the version of libraries like jQuery, Bootstrap or Lodash from the files your pages load and compare it with public vulnerability lists (CVEs). An old version with known flaws gives attackers a ready-made way in, usually cross-site scripting. The fix is to update to a version without the flaw, which often means updating the theme or plugin that bundles it, then testing the pages that use it.",
    seenAs: ["Vulnerable JS library", "Includes front-end JavaScript libraries with known security vulnerabilities", "jQuery version is vulnerable (CVE-2020-11022)", "Vulnerable and outdated components (OWASP Top 10)"],
    platforms: [
      {
        name: "npm (your build)",
        where: "In your project folder:",
        code: "npm outdated\nnpm audit\nnpm install jquery@latest",
        note: "Read the release notes before jumping a major version (for example jQuery 1.x to 3.x). The jQuery Migrate plugin logs what breaks.",
      },
      {
        name: "WordPress",
        where: "Dashboard → Updates: update WordPress, your theme and every plugin.",
        note: "WordPress ships a current jQuery, so an old copy usually comes from a theme or plugin loading its own. Update or replace that one.",
      },
      {
        name: "Script tag (CDN)",
        where: "Change the version in the URL, and copy a fresh integrity hash for the new file:",
        code: '<script src="https://cdn.jsdelivr.net/npm/jquery@3.7.1/dist/jquery.min.js" integrity="sha384-…" crossorigin="anonymous"></script>',
      },
      {
        name: "Shopify",
        where: "An old jQuery usually comes from the theme or an app. Update the theme to its latest version (Online Store → Themes), or ask the app's developer to update it.",
      },
    ],
  },
  "code-eol-lib": {
    searchTitle: "End-of-Life JavaScript Library? How to Replace AngularJS, Old jQuery and Others",
    whatIs:
      "A library reaches end of life (EOL) when its maintainers stop releasing fixes. AngularJS (1.x) support ended at the close of 2021, and old major versions of jQuery and Bootstrap no longer get security patches. The code keeps working, but every flaw found from now on stays open. The fix is a planned move to a supported version or a replacement, with a Content-Security-Policy to limit the risk meanwhile.",
    seenAs: ["End-of-life library detected", "Unsupported JavaScript library", "AngularJS is end of life", "Outdated component that is no longer maintained"],
    platforms: [
      {
        name: "AngularJS",
        where: "Move to Angular, React, Vue or plain JavaScript, a page or feature at a time. If you need longer, paid extended security support for AngularJS is available from third-party vendors.",
      },
      {
        name: "jQuery 1.x or 2.x",
        where: "Load jQuery 3 with the Migrate plugin, which restores removed features and logs a console warning for each:",
        code: '<script src="https://code.jquery.com/jquery-3.7.1.min.js"></script>\n<script src="https://code.jquery.com/jquery-migrate-3.5.2.min.js"></script>',
        note: "Fix each warning, then remove Migrate.",
      },
      {
        name: "Bootstrap 3 or 4",
        where: "Upgrade to Bootstrap 5, which no longer needs jQuery. Some class names changed (for example ml-* became ms-*), so check each layout.",
      },
    ],
  },
  "code-secret": {
    searchTitle: "API Key Exposed in JavaScript? What to Do Right Now",
    whatIs:
      "A secret key, such as a Stripe secret key, an AWS access key or a database password, was found in a JavaScript file your site sends to every visitor. Anyone can read it, and bots scan websites for keys around the clock. Revoke or rotate the key first, then move the code that uses it to your server. Keys designed for browsers, like a Stripe publishable key, are fine to leave.",
    seenAs: ["Hardcoded API key found", "Secret exposed in client-side code", "Sensitive information in JavaScript", "Leaked credentials"],
  },
  "code-source-map": {
    searchTitle: "Source Maps Exposed in Production? How to Turn Them Off",
    whatIs:
      "A source map is a .map file that links minified JavaScript back to the original source, for debugging. When it's public, anyone can rebuild your code, comments and file structure in their browser's developer tools. Turn source maps off for production builds, or build hidden ones and upload them privately to your error tracker so stack traces stay readable.",
    seenAs: ["Source map file exposed", "JavaScript source map disclosure", "sourceMappingURL found in a production script"],
    platforms: [
      {
        name: "Next.js",
        where: "Browser source maps are off by default; make sure nothing turns them on:",
        code: "// next.config.ts\nconst nextConfig = {\n  productionBrowserSourceMaps: false,\n};\nexport default nextConfig;",
        note: "If you use Sentry, its Next.js plugin can upload the maps and delete them from the build (sourcemaps.deleteSourcemapsAfterUpload).",
      },
      {
        name: "Vite",
        where: "In vite.config:",
        code: 'export default defineConfig({\n  build: { sourcemap: "hidden" }, // or false\n});',
        note: "hidden still writes .map files but drops the comment that points to them. Upload them to your error tracker, then delete them before deploying.",
      },
      {
        name: "webpack",
        where: "In webpack.config.js:",
        code: 'module.exports = {\n  mode: "production",\n  devtool: false, // or "hidden-source-map"\n};',
      },
      {
        name: "Nginx",
        where: "Block any .map files that are already deployed:",
        code: "location ~* \\.map$ {\n    return 404;\n}",
      },
    ],
  },
  "code-no-sri": {
    searchTitle: "Missing Subresource Integrity (SRI)? How to Add integrity to CDN Scripts",
    whatIs:
      "Subresource Integrity (SRI) adds an integrity attribute, a cryptographic hash, to a <script> or <link> tag that loads a file from another domain such as a CDN. The browser checks the downloaded file against the hash and refuses to use it if it has changed. That protects your visitors if the CDN is ever compromised. It needs a fixed version in the URL, because the hash matches one exact file.",
    seenAs: ["Sub Resource Integrity attribute missing", "Missing integrity attribute on an external script", "Third-party script loaded without SRI"],
  },
  "code-dom-xss": {
    searchTitle: "DOM-Based XSS From location.hash? How to Fix innerHTML Safely",
    whatIs:
      "DOM-based cross-site scripting happens when JavaScript copies part of the address, such as location.hash or a query parameter, into the page as HTML with innerHTML, document.write or similar. An attacker can then send a link whose address contains a script, and it runs on your site for whoever clicks. The fix is to insert the value as text with textContent, or clean real HTML with DOMPurify.",
    seenAs: ["Cross Site Scripting (DOM Based)", "DOM-based XSS", "location.hash written to innerHTML", "Untrusted data flows into a dangerous sink"],
  },
  "code-risky": {
    searchTitle: "eval(), document.write() or Inline onclick Found? How to Replace Them",
    whatIs:
      "eval() runs a string as code, document.write() inserts raw HTML while the page loads, and inline handlers like onclick=\"…\" put JavaScript inside HTML. None is a hole on its own, but each makes injected code easier to run and stops you using a strict Content-Security-Policy without 'unsafe-inline' or 'unsafe-eval'. Lighthouse also flags document.write because it slows pages on slow connections.",
    seenAs: ["Uses document.write()", "Avoid eval()", "Inline event handlers found", "CSP requires 'unsafe-inline' or 'unsafe-eval'"],
  },
  "code-form-http": {
    searchTitle: "Form Not Secure Warning? How to Make Forms Submit Over HTTPS",
    whatIs:
      "A form on an HTTPS page whose action points to an http:// address sends what visitors type unencrypted, even though the page shows a padlock. Chrome and Firefox warn that the information you're about to submit is not secure before sending, and many people give up. Change the action to https:// or a relative path like /contact, and make sure the address it posts to works over HTTPS.",
    seenAs: ["The information you're about to submit is not secure", "Form submits to an insecure (HTTP) address", "Mixed content: insecure form action", "Insecure form submission"],
  },
};
