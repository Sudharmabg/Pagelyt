/* Every free tool: its own page at /tools/<slug>, grouped on the /tools directory.
   Plain data, used by the server pages (titles, copy, FAQ) and the client (names, links). */

export type ToolSlug =
  | "llms-txt-generator"
  | "ai-bot-checker"
  | "robots-txt-generator"
  | "robots-txt-tester"
  | "hreflang-checker"
  | "serp-preview"
  | "schema-markup-generator"
  | "security-headers-generator"
  | "domain-age-checker"
  | "google-review-link-generator"
  | "bulk-schema-checker"
  | "sitemap-generator"
  | "raw-vs-rendered-html";

export type ToolCategory = "AI visibility" | "Crawling & indexing" | "Search appearance" | "Security & domain" | "Local business";

export type ToolInfo = {
  slug: ToolSlug;
  name: string;
  category: ToolCategory;
  /** One line for cards. */
  blurb: string;
  /** <title> and meta description. */
  title: string;
  description: string;
  h1: string;
  lead: string;
  /** Short "why it matters / how it works" paragraphs under the tool. */
  about: string[];
  faq: [string, string][];
  /** Runs entirely in the browser (generators) or asks our server to fetch a site (checkers). */
  kind: "generator" | "checker";
  /** Paid plans only (it spends Browser Rendering time). The page stays public. */
  paid?: boolean;
};

export const CATEGORIES: { name: ToolCategory; id: string; text: string; intro: string }[] = [
  {
    name: "AI visibility",
    id: "ai-visibility",
    text: "Make sure ChatGPT, Claude, Perplexity and Gemini can read and recommend your site.",
    intro: "Make sure ChatGPT, Claude, Perplexity and Gemini can read and recommend your site. Check which AI crawlers your robots.txt and firewall let in, and give AI assistants an llms.txt guide to your key pages.",
  },
  {
    name: "Crawling & indexing",
    id: "crawling-indexing",
    text: "Check what search engines are allowed to crawl, and in which language.",
    intro: "Free technical SEO checkers for what search engines can crawl and index. Test and generate robots.txt, build an XML sitemap, validate hreflang for each language, and see whether your content needs JavaScript to show up.",
  },
  {
    name: "Search appearance",
    id: "search-appearance",
    text: "Control how your pages look in Google's results.",
    intro: "Control how your pages look in Google's results. Preview your title and meta description, generate JSON-LD schema markup, and check structured data across many pages for missing fields.",
  },
  {
    name: "Security & domain",
    id: "security-domain",
    text: "Protect visitors and keep your domain in good standing.",
    intro: "Protect visitors and keep your domain in good standing. Generate HTTP security headers for your host, and look up a domain's age, expiry date and registrar.",
  },
  {
    name: "Local business",
    id: "local-business",
    text: "Small tools for businesses that serve customers in person.",
    intro: "Small tools for businesses that serve customers in person. Make it easy for happy customers to leave a Google review.",
  },
];

export const TOOL_LIST: ToolInfo[] = [
  {
    slug: "ai-bot-checker",
    name: "AI bot access checker",
    category: "AI visibility",
    kind: "checker",
    blurb: "See whether GPTBot, ClaudeBot, PerplexityBot and 11 other AI crawlers can reach your site.",
    title: "AI Bot Checker: Can ChatGPT and Claude Read Your Site?",
    description:
      "Free checker for 14 AI crawlers, including GPTBot, ClaudeBot and PerplexityBot. See what robots.txt allows and whether your server lets each bot in.",
    h1: "Can AI assistants read your website?",
    lead: "Check 14 AI crawlers at once: what your robots.txt tells each one, and how your server really answers when it visits.",
    about: [
      "AI assistants can only recommend pages they are allowed to read. A single line in robots.txt, or a CDN setting such as \"block AI bots\", can quietly keep you out of ChatGPT, Claude and Perplexity answers.",
      "This checker reads your robots.txt the way the bots do (RFC 9309), then requests your page with each bot's name to see whether your server or firewall turns it away. Training bots and answer bots are listed separately, so you can block training while staying visible in answers.",
    ],
    faq: [
      ["Should I block AI bots?", "Blocking training bots (GPTBot, ClaudeBot, CCBot) keeps your content out of future models. Blocking search and user bots (OAI-SearchBot, Claude-User, PerplexityBot) also removes you from AI answers and citations, which most businesses want to avoid."],
      ["Why does the server test differ from robots.txt?", "robots.txt is a request; firewalls enforce rules. Some CDNs block AI user agents outright. Our test uses the bot's name but not its network, so a firewall that verifies real bots may treat the genuine crawler differently."],
    ],
  },
  {
    slug: "llms-txt-generator",
    name: "llms.txt generator",
    category: "AI visibility",
    kind: "generator",
    blurb: "Create an llms.txt file that tells ChatGPT, Claude and Perplexity what your site does and which pages matter.",
    title: "llms.txt Generator: Create llms.txt for AI Assistants",
    description: "Free llms.txt generator. Describe your site and key pages in plain language and download a ready-to-upload llms.txt file. Runs in your browser.",
    h1: "llms.txt generator",
    lead: "Write a plain-language guide to your site that AI assistants can read in one go, then upload it to /llms.txt.",
    about: [
      "llms.txt is a proposed standard: a short Markdown file at the root of your site that tells AI tools what you do and which pages matter most. It saves them guessing from menus and footers.",
      "It doesn't replace good pages or structured data, but it is quick to add and gives assistants a clean summary to quote.",
    ],
    faq: [
      ["Do AI assistants read llms.txt?", "Support is growing but not universal. It costs nothing to publish and does no harm, so it is worth adding alongside a crawlable site."],
      ["Where does the file go?", "At the root of your domain, so it opens at https://yourdomain.com/llms.txt."],
    ],
  },
  {
    slug: "robots-txt-tester",
    name: "robots.txt tester",
    category: "Crawling & indexing",
    kind: "checker",
    blurb: "Test whether robots.txt allows or blocks a URL for Googlebot, Bingbot, GPTBot or any other crawler.",
    title: "robots.txt Tester: Is a URL Blocked for Google or AI Bots?",
    description:
      "Free robots.txt tester. Load your live robots.txt, edit it and test any URL against Googlebot, Bingbot, GPTBot or any user agent, using RFC 9309 rules.",
    h1: "robots.txt tester",
    lead: "Load your live robots.txt, test any URL against any crawler, and try edits safely before you publish them.",
    about: [
      "One wrong Disallow line can hide a whole section of your site from Google. This tester applies the same rules search engines use: the most specific matching rule wins, and Allow wins a tie.",
      "Each result shows the exact line that decided it, so you know what to change. Edits here are only in your browser until you copy them to your site.",
    ],
    faq: [
      ["Does Disallow remove a page from Google?", "No. It stops crawling, not indexing: a blocked page can still appear in results if other sites link to it. Use a noindex tag on a crawlable page to keep it out."],
      ["Which rule wins when two match?", "The one with the longest path. If they are the same length, Allow wins. A bot that has its own User-agent group ignores the * group entirely."],
    ],
  },
  {
    slug: "raw-vs-rendered-html",
    name: "Raw vs rendered HTML",
    category: "Crawling & indexing",
    kind: "checker",
    blurb: "Compare raw HTML with the JavaScript-rendered page to see what Google and AI crawlers may miss.",
    title: "Raw vs Rendered HTML: What Crawlers Without JavaScript Miss",
    description:
      "Compare a page's raw HTML with what a browser renders. See which titles, headings, links and structured data only appear after JavaScript runs.",
    h1: "Raw vs rendered HTML",
    lead: "See what changes when JavaScript runs: titles, headings, links, structured data and text that crawlers without a browser never see.",
    about: [
      "Many sites build their pages with JavaScript. Google renders them, but later and not always fully, and most AI crawlers (GPTBot, ClaudeBot, PerplexityBot) read only the raw HTML. Anything that appears only after JavaScript runs may be invisible to them.",
      "We fetch the page twice: once as plain HTML, once in a real Chrome browser. Then we compare the parts that decide how a page is indexed and list the text that only exists after rendering.",
      "Who needs it: sites built as JavaScript apps (React, Vue or Angular single-page apps, and some Wix, Framer or Webflow pages). If your site runs on WordPress, Shopify or plain HTML, both versions are almost always the same and you can skip this check. A quick test: if your page's title, main text or menu links are missing when you choose View page source in your browser, run this tool.",
    ],
    faq: [
      ["Do I need this tool?", "Only if your site is built with JavaScript. Open your page, choose View page source and search for a sentence from your main text. If it's there, crawlers can read it and you don't need this check. If it's missing, run the tool to see exactly what crawlers miss."],
      ["How long does it take?", "Usually 5 to 15 seconds. We open the page in a real browser in the cloud, so it takes longer than our other tools. We skip images, fonts, styles and trackers to keep it quick."],
      ["Is it free?", "Yes. Like every Pagelyt tool, it is free with a Pagelyt account. Each check opens the page in a real Chrome browser in the cloud, so it is rate limited to keep it fast for everyone."],
      ["What should I do if a lot changes?", "Render the important content on the server: server-side rendering or static generation in frameworks such as Next.js, Nuxt or SvelteKit, or pre-rendering for single-page apps. At least the title, description, canonical, headings and main text should be in the raw HTML."],
    ],
  },
  {
    slug: "robots-txt-generator",
    name: "robots.txt generator",
    category: "Crawling & indexing",
    kind: "generator",
    blurb: "Build a robots.txt file that allows or blocks Googlebot, GPTBot, ClaudeBot and other crawlers.",
    title: "robots.txt Generator: Allow or Block Search and AI Crawlers",
    description: "Free robots.txt generator. Choose which AI crawlers to block, keep private paths out of search, add your sitemap and download a valid robots.txt.",
    h1: "robots.txt generator",
    lead: "Build a clean robots.txt: keep private paths out of crawlers, choose which AI bots may visit, and point to your sitemap.",
    about: [
      "robots.txt is the first file every crawler reads. A short, correct one keeps admin and checkout pages out of search and tells crawlers where your sitemap is.",
      "Test the result with the robots.txt tester before you upload it.",
    ],
    faq: [
      ["Can robots.txt keep a page secret?", "No. The file is public and only polite bots follow it. Protect private pages with a login instead."],
      ["Do I need a robots.txt at all?", "Without one, crawlers assume everything is allowed, which is fine for many sites. Adding one is still the easiest way to list your sitemap."],
    ],
  },
  {
    slug: "hreflang-checker",
    name: "hreflang checker",
    category: "Crawling & indexing",
    kind: "checker",
    blurb: "Check hreflang tags on multilingual sites: valid language codes and return links on every alternate.",
    title: "hreflang Checker: Validate Language Tags and Return Links",
    description:
      "Free hreflang checker. Validate language and region codes, find missing self-references and x-default, and confirm each alternate links back.",
    h1: "hreflang checker",
    lead: "Check a page's language versions: valid codes, a self-reference, x-default, and that every alternate loads and links back.",
    about: [
      "hreflang tells Google which language or country version of a page to show each visitor. It only works when every version lists all the others, including itself, with full URLs and valid codes.",
      "This checker opens up to 12 alternates and checks each one for a return link, a direct 200 response and a canonical that points to itself.",
    ],
    faq: [
      ["Is it en-UK or en-GB?", "en-GB. Region codes follow ISO 3166-1, where the United Kingdom is GB. Google ignores en-UK."],
      ["Do I need x-default?", "It is optional but recommended: it tells search engines which page to show visitors whose language you don't have, usually a language picker or your main version."],
    ],
  },
  {
    slug: "sitemap-generator",
    name: "XML sitemap generator",
    category: "Crawling & indexing",
    kind: "checker",
    blurb: "Crawl your site and generate an XML sitemap with only the pages that should be indexed.",
    title: "XML Sitemap Generator: Crawl and Download sitemap.xml",
    description:
      "Free XML sitemap generator. Crawls your site, leaves out redirects, errors and noindex pages, and gives you a clean sitemap.xml. Up to 100 pages free.",
    h1: "XML sitemap generator",
    lead: "We crawl your site the way a search engine does and build a sitemap with only the pages that should be in Google.",
    about: [
      "A sitemap lists the pages you want search engines to find. It matters most for new sites, large sites and pages that few other pages link to.",
      "A good sitemap lists only real, indexable pages. This generator follows your internal links and your current sitemap, then leaves out anything that redirects, returns an error, is set to noindex or points its canonical elsewhere, and tells you why.",
    ],
    faq: [
      ["Where do I put the file?", "Upload it to the root of your site so it opens at https://yourdomain.com/sitemap.xml, add a Sitemap: line to robots.txt, and submit it in Google Search Console."],
      ["Why are priority and changefreq missing?", "Google ignores both. It does use lastmod when it is accurate, so we add it only when your server reports when a page last changed."],
      ["How many pages can it crawl?", "Up to 100 pages on a free account and 1,000 on paid plans."],
    ],
  },
  {
    slug: "serp-preview",
    name: "Search preview",
    category: "Search appearance",
    kind: "generator",
    blurb: "Preview your title tag and meta description as Google shows them, on desktop and mobile.",
    title: "SERP Preview: See Your Title and Description in Google",
    description: "Free SERP preview. Type a page title and meta description and see how they look in Google's results on desktop and mobile, with length guides.",
    h1: "Search result preview",
    lead: "See how your title and description look in Google on desktop and mobile, and keep them within the length that shows in full.",
    about: [
      "Your title and description are your advert in search results. Clear, specific text that fits without being cut off gets more clicks from the same ranking.",
      "Google sometimes rewrites them, usually when they don't match the page well, so describe what the page really offers.",
    ],
    faq: [
      ["How long should a title be?", "About 50–60 characters. Google cuts by pixel width, so wide letters use more room."],
      ["How long should a meta description be?", "Roughly 120–160 characters. Put the most important words first, since mobile shows less."],
    ],
  },
  {
    slug: "schema-markup-generator",
    name: "Schema markup generator",
    category: "Search appearance",
    kind: "generator",
    blurb: "Generate JSON-LD schema markup for an Organization, LocalBusiness or FAQPage, ready to paste.",
    title: "Schema Markup Generator: Free JSON-LD for Your Website",
    description: "Free schema markup generator. Create valid JSON-LD structured data for an Organization, LocalBusiness or FAQ page and paste it into your site.",
    h1: "Schema markup generator",
    lead: "Create JSON-LD structured data that tells search engines and AI assistants exactly who you are and what you offer.",
    about: [
      "Structured data is a machine-readable summary of a page. It can earn rich results in Google and helps AI assistants state facts about your business correctly.",
      "Paste the generated block into the page it describes, then check it with Google's Rich Results Test.",
    ],
    faq: [
      ["Will schema improve my rankings?", "Not directly, but it can make your result richer and more clickable, and it helps search engines and AI tools understand your business."],
      ["Which type should I use?", "Organization for most companies, LocalBusiness if customers visit you or you serve a local area, and FAQPage on a page that shows questions and answers."],
    ],
  },
  {
    slug: "bulk-schema-checker",
    name: "Bulk schema checker",
    category: "Search appearance",
    kind: "checker",
    blurb: "Check JSON-LD structured data on many pages at once and see which required fields are missing.",
    title: "Bulk Schema Checker: Test JSON-LD on Many Pages at Once",
    description:
      "Free bulk schema checker. Paste up to 10 URLs or load your sitemap, and see each page's JSON-LD types, invalid blocks and missing required fields.",
    h1: "Bulk schema checker",
    lead: "Check the structured data on many pages in one go: which types each page has, broken JSON, and the fields Google needs.",
    about: [
      "Structured data earns rich results such as stars, prices and FAQs, and gives AI assistants facts they can quote. One missing required field can make Google ignore a whole block.",
      "This checker reads every JSON-LD block on each page and checks Product, Article, LocalBusiness, Organization, FAQ, Event, Recipe and Breadcrumb data against the fields Google documents. Load your sitemap to check a whole section at once.",
    ],
    faq: [
      ["What's the difference between required and recommended?", "Without a required field Google won't show the rich result at all. Recommended fields make it more complete and more likely to be shown."],
      ["Does it check microdata?", "We count microdata (itemtype attributes) so you know it's there, but only validate JSON-LD, the format Google recommends."],
      ["How many pages can I check?", "Up to 10 URLs at a time on a free account, and 100 on paid plans."],
    ],
  },
  {
    slug: "security-headers-generator",
    name: "Security headers generator",
    category: "Security & domain",
    kind: "generator",
    blurb: "Generate HSTS, Content-Security-Policy and other security headers for Netlify, Vercel, Nginx or Apache.",
    title: "Security Headers Generator: HSTS, CSP and More for Your Host",
    description: "Free security headers generator. Pick the headers you need and copy ready-made config for Netlify, Vercel, Nginx or Apache.",
    h1: "Security headers generator",
    lead: "Pick the protections you need and copy ready-made configuration for your host.",
    about: [
      "Security headers tell browsers to force HTTPS, refuse to be framed by other sites and stop guessing file types. They block whole classes of attack with a few lines of config.",
      "Turn on HSTS only once every page works on HTTPS, and test a Content-Security-Policy before enforcing it.",
    ],
    faq: [
      ["Can headers break my site?", "A strict Content-Security-Policy can block scripts you rely on, so test it first. The other headers here are safe for almost every site."],
      ["How do I check they work?", "Run a free Pagelyt scan after deploying: the Security area lists any header that is still missing."],
    ],
  },
  {
    slug: "domain-age-checker",
    name: "Domain age checker",
    category: "Security & domain",
    kind: "checker",
    blurb: "Check domain age, registration and expiry dates and registrar for up to 10 domains at once.",
    title: "Domain Age Checker: Registration Date, Expiry and Registrar",
    description: "Free domain age checker. Look up when up to 10 domains were registered, when they expire, their registrar and status, using official RDAP registry data.",
    h1: "Domain age checker",
    lead: "Find out when a domain was registered, when it expires and who it's registered with. Up to 10 at a time.",
    about: [
      "Domain age is a quick trust signal: scam sites are usually days or weeks old. Expiry matters even more for your own domains, because a lapsed domain takes your website and email offline.",
      "We read the registry's own records through RDAP, the official replacement for WHOIS. Some country domains don't publish dates.",
    ],
    faq: [
      ["Does domain age affect SEO?", "Not directly. Google has said age itself isn't a ranking factor, but older sites have usually had more time to earn links and trust."],
      ["Why is a date missing?", "Some registries, especially for country domains, don't publish every date over RDAP, or hide them for privacy."],
    ],
  },
  {
    slug: "google-review-link-generator",
    name: "Google review link generator",
    category: "Local business",
    kind: "generator",
    blurb: "Create a Google review link that opens the review box for your business listing in one tap.",
    title: "Google Review Link Generator: Direct Link to Leave a Review",
    description: "Free Google review link generator. Turn your Place ID into a link that opens the review box for your business, ready for emails, receipts and QR codes.",
    h1: "Google review link generator",
    lead: "Make a link that takes customers straight to the review box for your business on Google.",
    about: [
      "What it is: a web link that opens the \"Rate and review\" box for your business on Google. Customers tap it, pick the stars and write a review, with no searching for your business on Maps first. Every extra step loses reviewers, so a direct link gets you more reviews.",
      "Where to use it: WhatsApp and SMS messages after a sale, email signatures and follow-up emails, invoices and receipts, and a QR code at the counter or on the table. Ask every customer the same way: Google doesn't allow offering discounts or gifts for reviews.",
      "Your business needs a Google Business Profile (the listing that shows on Google Maps) for this to work.",
    ],
    faq: [
      ["How do I find my Place ID?", "1. Open Google's Place ID Finder (linked above the tool). 2. Type your business name in the search box on the map and pick it from the list. 3. A box appears on the map with \"Place ID\" followed by a long code, usually starting with ChIJ. 4. Copy that code and paste it into the tool. Your link appears straight away."],
      ["Is there an easier way?", "If you can sign in to your Google Business Profile: search your business name on Google while signed in, choose \"Ask for reviews\" (or \"Read reviews\", then \"Get more reviews\"), and copy the short link Google gives you. It does the same thing. Use this tool when you can't access the profile, or want the full link."],
      ["How do I check the link works?", "Open it in a private or incognito window. You should see your business name and the star rating box. If you see a different business, the Place ID is wrong."],
      ["Can I make a QR code from it?", "Yes. Copy the link into any free QR code maker, then print the code on receipts, table cards or your shop counter."],
    ],
  },
];

export const TOOLS_BY_SLUG = new Map(TOOL_LIST.map((t) => [t.slug, t]));
