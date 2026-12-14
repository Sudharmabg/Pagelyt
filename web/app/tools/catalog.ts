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
  | "raw-vs-rendered-html"
  | "spf-checker"
  | "dmarc-checker"
  | "llms-txt-validator"
  | "security-headers-checker"
  | "open-graph-checker"
  | "broken-link-checker"
  | "google-rank-checker"
  | "keyword-research"
  | "google-title-checker"
  | "google-index-checker";

export type ToolCategory = "AI visibility" | "Crawling & indexing" | "Search appearance" | "Email security" | "Security & domain" | "Local business";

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
  /** Fix guides this tool helps with beyond the ones whose own tool link points here (checkers of a generator's topic). */
  guides?: string[];
};

export const CATEGORIES: { name: ToolCategory; id: string; text: string; intro: string }[] = [
  {
    name: "AI visibility",
    id: "ai-visibility",
    text: "Make sure ChatGPT, Claude, Perplexity and Gemini can read and recommend your site.",
    intro: "Make sure ChatGPT, Claude, Perplexity and Gemini can read and recommend your site. Check which AI crawlers your robots.txt and firewall let in, then generate and validate an llms.txt guide to your key pages.",
  },
  {
    name: "Crawling & indexing",
    id: "crawling-indexing",
    text: "Check what search engines are allowed to crawl, and in which language.",
    intro: "Free technical SEO checkers for what search engines can crawl and index. Test and generate robots.txt, build an XML sitemap, find broken links across your site, validate hreflang for each language, and see whether your content needs JavaScript to show up.",
  },
  {
    name: "Search appearance",
    id: "search-appearance",
    text: "Control how your pages look in Google's results and when shared.",
    intro: "Control how your pages look in Google's results. Preview your title and meta description, check how links look when shared with the Open Graph checker, generate JSON-LD schema markup, and check structured data across many pages for missing fields.",
  },
  {
    name: "Email security",
    id: "email-security",
    text: "Stop scammers sending email as you, and keep your own mail out of spam.",
    intro: "Free email authentication checkers. Look up a domain's SPF record and count its DNS lookups, and check its DMARC policy and report addresses, so scammers can't send mail as you and your own mail stays out of spam.",
  },
  {
    name: "Security & domain",
    id: "security-domain",
    text: "Protect visitors and keep your domain in good standing.",
    intro: "Protect visitors and keep your domain in good standing. Check and grade the HTTP security headers a page sends, generate the missing ones for your host, and look up a domain's age, expiry date and registrar.",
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
    slug: "llms-txt-validator",
    name: "llms.txt validator",
    category: "AI visibility",
    kind: "checker",
    blurb: "Free llms.txt validator: check your file follows the format AI assistants expect and test every link in it.",
    title: "llms.txt Validator: Check Your llms.txt File Format",
    description: "Free llms.txt validator. Check that your llms.txt follows the format AI assistants expect: title, summary, sections and working links.",
    h1: "llms.txt validator",
    lead: "Load your live /llms.txt (or paste one) and see, line by line, whether it follows the format and whether its links work.",
    about: [
      "An llms.txt file only helps if AI tools can read it: a single title line, a short summary, then sections of links. A missing title, links written as plain text or addresses that 404 make the file far less useful.",
      "This validator reads your file the way the llmstxt.org format describes it, points to the exact line of each problem, checks the file is served as text rather than a web page, and opens each link to confirm it loads.",
    ],
    faq: [
      ["Is there an official llms.txt specification?", "Yes, a proposal published at llmstxt.org. It defines the H1 title, the > summary line, H2 sections of Markdown links and a special Optional section. This validator follows it."],
      ["Does llms.txt have to be Markdown?", "Yes. It's plain Markdown served as text, ideally with a text/plain or text/markdown content type. A file that returns an HTML page isn't read as llms.txt."],
      ["What is llms-full.txt?", "An optional companion file with the full text of your key pages in one place, for tools that want everything at once. llms.txt stays short and links out."],
      ["Why do some of my links fail?", "The page moved, was deleted or now redirects. Assistants follow these links, so update each one to the page's current address."],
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
      ["How many pages can it crawl?", "Up to 1,000 pages, free."],
    ],
  },
  {
    slug: "google-index-checker",
    name: "Is my page on Google?",
    category: "Crawling & indexing",
    kind: "checker",
    blurb: "Check whether a page shows up on Google, what could be keeping it out, and which of your pages Google shows.",
    title: "Google Index Checker: Is My Page on Google?",
    description: "Free Google index checker. See whether a page appears in Google's results, check for noindex and canonical problems, and see Search Console's own index status when connected.",
    h1: "Is my page on Google?",
    lead: "Check whether a page appears in Google's results, and if not, what might be keeping it out.",
    about: [
      "A page that isn't in Google's index can't rank for anything, however good it is. New pages, pages set to noindex by mistake and pages whose canonical points elsewhere are the usual reasons.",
      "We search Google for your page's address with a site: search, then load the page to check that it answers, isn't set to noindex and doesn't point its canonical somewhere else. If your site is connected to Search Console, we add Google's own verdict for the page and when it was last crawled. You also see the other pages of your site that Google shows.",
      "Search Console sorts pages that aren't indexed into reasons. Discovered, currently not indexed means Google knows the address but hasn't crawled it yet, which is common on new sites with few links. Crawled, currently not indexed means Google read the page and decided not to add it for now, usually because it looks thin or too close to another page. Excluded by noindex and Alternate page with canonical are settings on your side, and this checker shows both.",
      "If the page is missing, work through it in order: make sure it loads with a 200 status, remove any noindex, point the canonical at the page itself, link to it from pages that are already on Google, add it to your sitemap, then request indexing with URL Inspection in Search Console. Give it a week or two before checking again.",
    ],
    faq: [
      ["Is a site: search exact?", "No. It's a quick sample of what Google has, and it can miss pages that are indexed. Search Console's URL Inspection is the only exact answer, which is why we add it when your site is connected."],
      ["My page is new. How long until it's on Google?", "Usually days to a few weeks. Add it to your sitemap, link to it from pages already on Google, and request indexing in Search Console."],
      ["What does a canonical pointing elsewhere mean?", "The page tells Google another address is the main version, so Google indexes that one instead. That's right for duplicates, but a mistake on a page you want found."],
      ["Why would a page be set to noindex?", "Often a leftover from a staging site, a plugin setting or a theme option. Remove the noindex tag or header and request indexing again."],
      ["What does Discovered, currently not indexed mean?", "Google has found the address, usually in your sitemap or a link, but hasn't crawled it yet. Add links to it from pages already on Google and request indexing; on new sites it often clears on its own."],
      ["What does Crawled, currently not indexed mean?", "Google read the page and chose not to index it for now. Make the page more useful and clearly different from your other pages, link to it, then request indexing again."],
    ],
  },
  {
    slug: "broken-link-checker",
    name: "Broken link checker",
    category: "Crawling & indexing",
    kind: "checker",
    guides: ["broken-links"],
    blurb: "Free broken link checker: crawl your site and find every dead link and missing image, with the page each one is on.",
    title: "Broken Link Checker: Find Dead Links on Your Website",
    description: "Free broken link checker. Crawls your website, tests every internal and external link and image, and lists each broken one with the page it's on. Up to 25 pages free.",
    h1: "Broken link checker",
    lead: "We crawl your site, test every link and image on every page, and list each broken one with where to find it.",
    about: [
      "A broken link sends a visitor to an error page instead of what they clicked for. Search engines waste time on them too, and a link to a removed page throws away the ranking that page had earned. They build up quietly as pages move and other sites change.",
      "This checker follows the links between your pages like a search engine, then tests every address those pages link to, on your site and others, including images. It separates real breakages (404, 410, server errors, no answer) from redirects and from sites that simply refuse automated checks, and shows the page and link text for each, so you know exactly what to edit.",
    ],
    faq: [
      ["How many pages and links can it check?", "Up to 500 pages and 5,000 links per run, free. You can stop at any time and see the results so far."],
      ["What counts as a broken link?", "An address that returns 404 (not found), 410 (gone), a 5xx server error, or doesn't answer at all. Redirects work, so they're listed separately."],
      ["Why are some links marked \"couldn't verify\"?", "Some sites, such as LinkedIn and Instagram, or sites behind a firewall, turn away automated checkers with 403 or 999. They usually work for visitors; open them yourself to be sure."],
      ["Does it check images too?", "Yes. Every <img> on the crawled pages is tested along with the links, and marked as an image in the results."],
      ["How do I fix a broken link?", "Update it to the page's new address, or remove it. For an old page of your own that others still link to, redirect it (301) to the closest matching page."],
    ],
  },
  {
    slug: "google-rank-checker",
    name: "Google rank checker",
    category: "Search appearance",
    kind: "checker",
    blurb: "Type any search and see where your website ranks on Google, who's above you and why they rank higher.",
    title: "Check My Website Ranking on Google: Free Rank Checker",
    description: "Check your website's Google ranking for any search, free. Pick from 40 countries, see your position in the top 30 and what the sites above you do differently.",
    h1: "Check your website's ranking on Google",
    lead: "Type any search your customers use and see where your website ranks on Google, who is above you, and what their pages do differently.",
    about: [
      "Knowing your position for the searches that matter tells you whether people can find you, and which pages to improve first. Page one gets almost all the clicks, and the top three get most of those.",
      "We read Google's live results from a signed-out browser in the country you pick, page by page up to the top 30, and find your site's best result. You also see what else Google shows for the search, such as an AI Overview, map results or People also ask, and you can compare your page with the results above it: words, headings, whether they use the search in their title and H1, and their structured data.",
      "To check your website's ranking on Google by hand, you'd open a private browser window, search, and scroll through each page of results looking for your address. That's slow, and it's skewed by where you are. This checker does the same thing from a clean browser and stops at your first result, so you get an exact position in seconds.",
      "Rankings differ by country, so pick the one your customers are in. You can check your Google ranking in Australia, the UK, India, the US and 36 other countries, which matters when you sell abroad or a competitor ranks only in one market.",
      "A position on its own doesn't tell you what to change. If you're on page two or three, compare your page with the results above you: most often they answer the search more directly in their title and first heading, cover the topic more fully, or have more sites linking to them. Fix what's on your page first, then check again after Google recrawls it.",
    ],
    faq: [
      ["How do I check my website's ranking on Google for free?", "Type the search and your website address into this checker and pick a country. It reads Google's live top 30 and shows where your site appears, at no cost."],
      ["Can I check my Google ranking in another country?", "Yes. Choose from 40 countries, including Australia, the UK, India, the US and Canada. Results are read from a browser in that country, as a local searcher would see them."],
      ["Why is my rank different when I search myself?", "Google personalises results by location, past searches and whether you're signed in. We check from a clean, signed-out browser in the country you pick, which is closer to what a new customer sees."],
      ["How deep does it check?", "The top 30 results (pages one to three). Beyond that, people very rarely click, so it says \"not in the top 30\"."],
      ["How often are results updated?", "Results for a search are saved for 7 days and shared, so checking the same search again within a week shows the saved result with its date."],
      ["Does it use Search Console?", "If your site is connected to Google Search Console in Pagelyt, we add Google's own average position, clicks and impressions for that search over the last 28 days."],
      ["Why do the sites above me rank higher?", "Press \"Compare with them\" and we read your page and the results above it, then point out what they do that yours doesn't: using the search's words in the title and main heading, fuller content, clear subheadings and structured data such as FAQ markup."],
    ],
  },
  {
    slug: "keyword-research",
    name: "Keyword research + blog ideas",
    category: "Search appearance",
    kind: "checker",
    blurb: "Find what people search around your topic, how hard page one is, and AI blog ideas built to beat it.",
    title: "Free Keyword Research Tool with AI Blog Ideas",
    description: "Free keyword research: related searches and questions from Google, a difficulty estimate from page one, the searches you already show up for, and AI blog post ideas with outlines and JSON-LD.",
    h1: "Keyword research and blog ideas",
    lead: "Type a topic and see what people search around it, how hard page one looks, and blog posts you could write to rank for it.",
    about: [
      "Writing about what people actually search for, in the words they use, is the surest way to earn search traffic. Each related search is a heading, a section or a post waiting to be written.",
      "We collect Google's own autocomplete suggestions, related searches and People also ask questions for your topic and sort them by what the searcher wants: to learn, to compare, to buy or to find somewhere nearby. We estimate how hard page one is from who holds it and what Google shows there, and, if your site is connected to Search Console, list the searches you already show up for. Then AI plans blog posts that cover what page one covers plus what it misses, each with an outline, FAQ, meta description and Article JSON-LD to paste.",
    ],
    faq: [
      ["Does it show monthly search volume?", "No. Volume numbers come from paid data. We show what Google itself suggests, which is a reliable sign that people search for it, plus Search Console's numbers for searches your site already appears in when it's connected."],
      ["How is difficulty worked out?", "It's our own estimate from page one: how many results come from big, well-known sites, how many pages are written for that exact search, and whether Google adds an AI Overview, featured snippet or map results. Easy means a focused page from a smaller site has a real chance."],
      ["Where do the blog ideas come from?", "AI reads page one, the People also ask questions and the related searches, then plans posts that answer the same questions plus a gap the current results leave. Check every fact and price before you publish."],
      ["What do I do with the tags?", "Paste them into the new post's <head>: the title, meta description, canonical link, and Article and FAQ structured data. Replace the date and image placeholders."],
    ],
  },
  {
    slug: "google-title-checker",
    name: "Google title & snippet checker",
    category: "Search appearance",
    kind: "checker",
    blurb: "See the title and description Google really shows for your page, and whether it rewrote them.",
    title: "Google Title Rewrite Checker: What Google Really Shows",
    description: "Free checker that finds your page on Google and compares the title and snippet Google shows with your own title tag and meta description, and explains why Google rewrote them.",
    h1: "Google title and snippet checker",
    lead: "Find out whether Google shows your title and meta description as you wrote them, cuts them short, or replaces them with its own.",
    about: [
      "Google rewrites a large share of page titles and most meta descriptions. When it does, the words you chose to win the click aren't the ones searchers see.",
      "We look your page up on Google with a site: search, read the title and snippet it shows, and compare them with your page's title tag, meta description and main heading. You see whether the title is used as written, has your site's name added, is cut off or rewritten (and whether Google borrowed your H1), and whether the snippet is your description, a mix, or page text, with what to change.",
      "Google usually takes a rewritten title from the page's main heading, from the anchor text of links pointing to it, or from text near the top of the page. That's why the fix is rarely a trick: write one clear, specific title for each page, keep it around 50–60 characters, and make the H1 say the same thing in different words.",
      "Snippets work differently. Google picks the text that best matches each search, so the same page can show different snippets for different searches. A description that sums up the page well, mentions the main topic early and differs from every other page on your site is shown more often. Use this checker after you change a title or description, once Google has recrawled the page, to see whether the new version is the one searchers get.",
    ],
    faq: [
      ["Why does Google rewrite titles?", "When a title is vague, too long, stuffed with keywords, the same on many pages, or doesn't match what the page is about. Google then often uses the page's main heading (H1) or other prominent text."],
      ["Why does Google ignore my meta description?", "Google picks the text that best answers each search. If your description is generic or doesn't match what people search for, it shows a passage from the page. It can differ from one search to another, so some rewriting is normal."],
      ["How soon will Google show my new title?", "After it recrawls the page, often within a few days to a few weeks. Requesting indexing in Search Console can speed it up."],
      ["Is a site name added to my title a problem?", "No. Google often adds the site's name to the end of a title; that's normal and helps people recognise you."],
      ["Where does Google get the replacement title from?", "Most often from the page's H1, then from other headings, link text pointing at the page, or the first lines of content. If your H1 and title agree, the rewrite is usually close to what you wrote."],
      ["Why does my snippet differ from my meta description?", "Google chooses the snippet for each search. If another passage matches the search better, it shows that. A specific, unique description is used more often."],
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
    slug: "open-graph-checker",
    name: "Open Graph checker",
    category: "Search appearance",
    kind: "checker",
    guides: ["no-og"],
    blurb: "Free Open Graph checker: preview how a link looks on Facebook, X, LinkedIn and WhatsApp, and fix missing or broken og tags.",
    title: "Open Graph Checker: Preview and Test Your OG Tags",
    description: "Free Open Graph checker. See how any page looks when shared on Facebook, X, LinkedIn and WhatsApp, test the og:image size and get the tags to fix it.",
    h1: "Open Graph checker",
    lead: "Enter a page to see how its link looks when shared on Facebook, X, LinkedIn and WhatsApp, and what to fix in its og tags.",
    about: [
      "Open Graph tags (og:title, og:description, og:image) decide the headline, text and picture people see when your link is shared in a feed or a chat. Without them, apps guess, and shares show a bare address or a random image.",
      "This checker reads the page like a social app, previews the card on four apps, loads the og:image to check it opens, is a real image and is big enough (1200 × 630 is the safe size), and compares og:url with your canonical. Where something is missing, it gives you the full tag block to paste.",
    ],
    faq: [
      ["What size should an og:image be?", "1200 × 630 pixels (about 1.91:1), under 1 MB, as a JPG or PNG. Smaller than 600 pixels wide shows as a small thumbnail; under 200 × 200 most apps don't show it at all."],
      ["Why does my old image still show after I changed it?", "Facebook, LinkedIn, X and WhatsApp cache previews. Use Facebook's Sharing Debugger or LinkedIn's Post Inspector to fetch the page again; WhatsApp refreshes on its own after a while."],
      ["Do I need Twitter card tags as well?", "X reads og:title, og:description and og:image, but it needs twitter:card set to summary_large_image to show a large picture."],
      ["Do Open Graph tags help SEO?", "Not as a ranking factor. They make shared links look trustworthy and clickable, which brings more visits and, over time, more links."],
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
      "Free bulk schema checker. Paste up to 50 URLs or load your sitemap, and see each page's JSON-LD types, invalid blocks and missing required fields.",
    h1: "Bulk schema checker",
    lead: "Check the structured data on many pages in one go: which types each page has, broken JSON, and the fields Google needs.",
    about: [
      "Structured data earns rich results such as stars, prices and FAQs, and gives AI assistants facts they can quote. One missing required field can make Google ignore a whole block.",
      "This checker reads every JSON-LD block on each page and checks Product, Article, LocalBusiness, Organization, FAQ, Event, Recipe and Breadcrumb data against the fields Google documents. Load your sitemap to check a whole section at once.",
      "Bulk checking matters because structured data usually comes from templates. A bug in one product or blog template breaks the same field on every page built from it, and checking pages one at a time won't show the pattern. Here you see the types per page side by side, so a page that's missing its Product or Article block stands out, and the same missing field across many pages points straight at the template to fix.",
      "Errors fall into three kinds: JSON that doesn't parse at all (often a stray comma or an unescaped quote), a required field that's missing, such as a Product with no offers, review or rating, and recommended fields that are left out. Fix the first two first. After a fix, run the check again here, then use Google's Rich Results Test on one page to confirm Google reads it the same way.",
    ],
    faq: [
      ["What's the difference between required and recommended?", "Without a required field Google won't show the rich result at all. Recommended fields make it more complete and more likely to be shown."],
      ["Does it check microdata?", "We count microdata (itemtype attributes) so you know it's there, but only validate JSON-LD, the format Google recommends."],
      ["How many pages can I check?", "Up to 50 URLs at a time, free."],
      ["Is this a bulk schema validator?", "Yes. It validates each JSON-LD block on every URL you give it, checks that the JSON parses, and lists missing required and recommended fields for the types Google supports."],
      ["Why does one bad field affect so many pages?", "Most structured data is generated by a page template, so one template bug repeats on every page that uses it. Fix the template once and every page is fixed."],
    ],
  },
  {
    slug: "spf-checker",
    name: "SPF checker",
    category: "Email security",
    kind: "checker",
    guides: ["spf-open"],
    blurb: "Free SPF checker: look up any domain's SPF record, count its DNS lookups and catch errors before mail lands in spam.",
    title: "SPF Checker: Look Up and Validate Your SPF Record",
    description: "Free SPF checker. Look up a domain's SPF record, count DNS lookups against the limit of 10, and catch errors that send your email to spam.",
    h1: "SPF record checker",
    lead: "Enter a domain or email address to see its SPF record, every include it relies on and how many of the 10 allowed DNS lookups it uses.",
    about: [
      "SPF (Sender Policy Framework) is a DNS record listing the servers allowed to send email for your domain. Gmail, Yahoo and Outlook check it on every message, and since 2024 bulk senders must have it.",
      "Small mistakes break SPF silently: two records, a typo in an include, +all, or more than 10 DNS lookups once every service's own includes are counted. This checker follows each include the way mail servers do and tells you exactly what to change.",
    ],
    faq: [
      ["What is the SPF 10-lookup limit?", "Receivers stop after 10 DNS lookups (each include, a, mx, ptr, exists and redirect counts, including those inside included records). Past 10, SPF fails with a permanent error and your mail can be treated as unauthenticated."],
      ["Should I use ~all or -all?", "~all (soft fail) marks unlisted senders as suspicious; -all (fail) asks receivers to reject them. Start with ~all, and move to -all once DMARC reports show every service you use is listed."],
      ["Do I need SPF if my domain doesn't send email?", "Yes: publish v=spf1 -all so nobody can send mail that passes SPF as your domain. Add a DMARC record with p=reject too."],
      ["Why does my domain have two SPF records?", "Usually a new email or marketing service asked you to add a record and the old one stayed. A domain may only have one, so merge their include: parts into a single record."],
    ],
  },
  {
    slug: "dmarc-checker",
    name: "DMARC checker",
    category: "Email security",
    kind: "checker",
    guides: ["dmarc-none", "no-dkim"],
    blurb: "Free DMARC checker: see a domain's DMARC policy, report addresses and how close it is to p=reject.",
    title: "DMARC Checker: Look Up and Test Your DMARC Record",
    description: "Free DMARC checker. Look up a domain's DMARC record, see its policy and report addresses, and learn how to move safely from p=none to p=reject.",
    h1: "DMARC record checker",
    lead: "Enter a domain or email address to see its DMARC policy, what every tag means, where reports go, and the next safe step towards p=reject.",
    about: [
      "DMARC tells receiving mail servers what to do with mail that claims to be from your domain but fails SPF and DKIM: deliver it, send it to spam or refuse it. It's what actually stops scammers emailing your customers in your name.",
      "Many domains publish DMARC and stop at p=none, which only monitors. This checker reads your record tag by tag, checks report addresses can receive reports, looks for a DKIM key, and shows where you are on the path from none to reject.",
    ],
    faq: [
      ["What's the difference between p=none, quarantine and reject?", "none only sends you reports; quarantine asks receivers to put failing mail in spam; reject asks them to refuse it. Move up one step at a time once reports show your own services pass."],
      ["What are rua reports?", "Daily summaries from Gmail, Microsoft, Yahoo and others listing every server that sent mail as your domain and whether it passed. They're how you find services you forgot to add to SPF or DKIM."],
      ["Do Gmail and Yahoo require DMARC?", "Yes, for anyone sending more than 5,000 messages a day to their users, at least p=none. A policy also helps smaller senders' mail look trustworthy."],
      ["Why does my subdomain show the main domain's policy?", "If a subdomain has no _dmarc record of its own, receivers use the main domain's record (and its sp= subdomain policy if set)."],
    ],
  },
  {
    slug: "security-headers-checker",
    name: "Security headers checker",
    category: "Security & domain",
    kind: "checker",
    guides: ["hsts", "csp", "clickjacking", "nosniff", "referrer"],
    blurb: "Free security headers checker: grade a page's HSTS, CSP, X-Frame-Options and other headers, with the fix for each.",
    title: "Security Headers Checker: Scan HSTS, CSP and More",
    description: "Free security headers checker. See which of HSTS, CSP, X-Frame-Options and other headers your site sends, with a grade and the fix for each.",
    h1: "Security headers checker",
    lead: "Enter a page to see which security headers it sends, how well each one is set, and a grade from A+ to F.",
    about: [
      "Security headers are instructions your server sends with every page: always use HTTPS, only run scripts from these places, don't let other sites frame this page. They block whole classes of attack and cost nothing to add.",
      "This checker requests the page like a browser, then grades seven headers on whether they're present and set well (a one-day HSTS or a policy that allows any inline script counts as weak), flags headers that leak software versions, and links to the generator for the fix.",
    ],
    faq: [
      ["Which security headers matter most?", "Strict-Transport-Security and Content-Security-Policy carry the most weight, then X-Frame-Options (or CSP frame-ancestors), X-Content-Type-Options, Referrer-Policy and Permissions-Policy."],
      ["Why is my Content-Security-Policy marked weak?", "It allows 'unsafe-inline', 'unsafe-eval' or a wildcard source for scripts, so an injected script can still run. Move inline scripts into files, or use nonces, and list exact domains."],
      ["Should I preload HSTS?", "Only once every subdomain works on HTTPS for good. Preloading is hard to undo; a one-year max-age with includeSubDomains already gives most of the benefit."],
      ["Do headers differ from page to page?", "They can. Hosts and CDNs often set them site-wide, but an app or a single page can override them, so check your login, checkout and key landing pages too."],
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
