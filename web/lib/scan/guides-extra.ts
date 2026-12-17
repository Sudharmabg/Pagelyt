import { GUIDES, GUIDE_ORDER } from "./guides";

/* The part of each fix guide that is specific to it: how long it takes, the mistakes people actually make, the
   questions owners ask (2 to 6), and the guides worth reading next. Kept apart from `guides.ts` (the steps) so each guide
   page has real content of its own rather than only the shared template. `related` is hand-picked, across areas. */
export type GuideExtra = { time: string; mistakes: string[]; faq: [string, string][]; related: string[] };

export const GUIDE_EXTRA: Record<string, GuideExtra> = {
  hsts: {
    time: "About 10 minutes to add, then 1 to 2 weeks to raise the value safely",
    mistakes: [
      "Setting a year-long max-age on day one. If a subdomain still lacks HTTPS, visitors who already saw the header cannot reach it.",
      "Adding includeSubDomains before checking every subdomain, including forgotten ones such as mail or staging.",
      "Submitting to the browser preload list without realising it is slow and hard to undo.",
    ],
    faq: [
      ["Does HSTS slow my site down?", "No. It is one small header, and it saves time on repeat visits because the browser skips the redirect from HTTP to HTTPS."],
      ["Can I undo HSTS?", "Yes, by serving a max-age of 0 over HTTPS. Browsers that stored the old value keep it until it expires, which is why you start with a short max-age."],
      ["Do I need HSTS if I already redirect HTTP to HTTPS?", "Yes. The redirect only happens after the browser has made an unencrypted request, which is the moment an attacker on the same network can step in. HSTS makes the browser go straight to HTTPS on every later visit."],
      ["What max-age should I use?", "Test with 300 seconds, then use 31536000 (one year). Lighthouse and the browser preload list look for at least a year; Lighthouse suggests two years (63072000)."],
      ["Should I add preload?", "Only when every subdomain works over HTTPS for good. Preload builds your domain into browsers so even the first visit is protected, but removal takes months."],
    ],
    related: ["csp", "clickjacking", "code-form-http"],
  },
  csp: {
    time: "1 to 3 hours, plus about a week in report-only mode",
    mistakes: [
      "Skipping report-only mode and breaking analytics, fonts or embedded videos on a live site.",
      "Allowing 'unsafe-inline' and 'unsafe-eval' everywhere, which removes most of the protection.",
      "Allowing a broad source such as https: for scripts, which lets any site's script run.",
    ],
    faq: [
      ["Will a Content-Security-Policy hurt my SEO?", "No. It controls what the browser loads, not what search engines read, as long as the policy does not block your own content."],
      ["Why did my page break after adding it?", "A script, style or font loads from an address the policy does not list. The browser console names each blocked address; allow only the ones you recognise."],
      ["What is report-only mode?", "You send Content-Security-Policy-Report-Only instead of Content-Security-Policy. The browser logs what it would have blocked but blocks nothing, so you can tune the policy on a live site safely."],
      ["How do I allow Google Analytics and Tag Manager?", "Add https://www.googletagmanager.com to script-src and https://*.google-analytics.com to connect-src (plus img-src if you use the image pixel). Every other tag you load through Tag Manager needs its own domain too."],
      ["Is 'unsafe-inline' bad?", "In script-src, yes: it lets injected inline scripts run, which is what a CSP is meant to stop. In style-src it is a much smaller risk and a common compromise. For scripts, use nonces or hashes instead."],
    ],
    related: ["code-risky", "code-no-sri", "hsts"],
  },
  clickjacking: {
    time: "About 5 minutes",
    mistakes: [
      "Using DENY on a page you embed yourself, such as a preview or widget, so your own page stops working.",
      "Adding the header to the homepage only. It belongs on every page, ideally set once for the whole site.",
      "Relying on JavaScript frame-busting, which attackers can get around.",
    ],
    faq: [
      ["SAMEORIGIN or DENY?", "SAMEORIGIN lets your own pages frame each other and blocks everyone else, which suits most sites. DENY blocks all framing."],
      ["Do I still need X-Frame-Options if I have a CSP?", "frame-ancestors in a Content-Security-Policy is the modern replacement. Sending both also covers older browsers."],
      ["Will this break my YouTube, Vimeo or map embeds?", "No. The header controls which sites may frame your pages, not which pages you embed. Your own embeds keep working."],
      ["Is X-Frame-Options deprecated?", "It has been superseded by frame-ancestors in a Content-Security-Policy, but every current browser still honours it. Sending both is the safe choice."],
      ["My site has to appear inside another site, like a partner portal. What then?", "Use frame-ancestors 'self' https://partner.example.com in your CSP and leave X-Frame-Options off. X-Frame-Options can't list a specific outside site."],
    ],
    related: ["csp", "hsts", "code-risky"],
  },
  nosniff: {
    time: "About 5 minutes",
    mistakes: [
      "Adding the header while a stylesheet or script is served with the wrong content type. It then stops working.",
      "Setting it on HTML pages only instead of every response.",
    ],
    faq: [
      ["Can nosniff break my site?", "Only if a file is served with the wrong content type. The browser then refuses to treat it as a script or stylesheet, and fixing the type fixes the page."],
      ["Is it worth doing on a static site?", "Yes. It is one line, and it protects against mistakes with any file that visitors or editors can upload later."],
      ["What does nosniff actually do?", "It stops the browser second-guessing the Content-Type your server sends. A file declared as text or an image is never run as a script or stylesheet, even if its contents look like one."],
      ["Is X-Content-Type-Options still needed?", "Yes. It is still in the OWASP recommended headers and in most security scans, and browsers still use it to block mislabelled scripts and stylesheets."],
      ["What other values can it have?", "None. nosniff is the only valid value; anything else is ignored."],
    ],
    related: ["hsts", "csp", "referrer"],
  },
  referrer: {
    time: "About 5 minutes",
    mistakes: [
      "Choosing no-referrer, which also hides visits between your own subdomains from your analytics.",
      "Leaving the browser default, so full page addresses, sometimes with tokens in them, reach third parties.",
    ],
    faq: [
      ["Which value should I use?", "strict-origin-when-cross-origin is a sensible default: the full address inside your site, only your domain when visitors leave, and nothing when going from HTTPS to HTTP."],
      ["Will it affect my analytics?", "Not for visits to your own site. Other sites will see only your domain as the source, which is what most reports use anyway."],
      ["Don't browsers already do this by default?", "Current Chrome, Firefox, Edge and Safari default to strict-origin-when-cross-origin. Setting it yourself covers older browsers and in-app browsers, and makes your intent explicit to scanners."],
      ["Does Referrer-Policy affect SEO or backlinks?", "No. Search engines don't rely on the referrer header, and the sites you link to still see your domain as the source."],
      ["When would I use no-referrer?", "On pages whose address itself is private, such as password reset or order tracking links. You can set it per page, or per link with rel=\"noreferrer\"."],
    ],
    related: ["hsts", "nosniff", "no-cookie-consent"],
  },
  "no-security-txt": {
    time: "About 10 minutes, plus a yearly update",
    mistakes: [
      "Letting the Expires date pass, which tells researchers the contact may no longer be read.",
      "Using a personal inbox that nobody checks when that person is away.",
      "Putting the file at /security.txt only. The standard location is /.well-known/security.txt.",
    ],
    faq: [
      ["What is security.txt?", "A plain text file at /.well-known/security.txt, defined in the standard RFC 9116, that tells anyone who finds a security problem on your site how to contact you."],
      ["Is security.txt required?", "No law requires it, but security scanners and researchers look for it, and some government and industry guidance recommends it. It takes minutes to add."],
      ["What fields does security.txt need?", "Contact (an email, phone or web address) and Expires (a date, ideally less than a year ahead) are required. Preferred-Languages, Policy, Canonical and Encryption are optional."],
      ["Will I get spam if I publish a security contact?", "A little, so use a dedicated address such as security@ with a filter. Real reports are worth it: the alternative is hearing about a problem after it's public."],
      ["Do I need a bug bounty to have security.txt?", "No. The file is just a contact. You can add a Policy line linking to a page that says how you handle reports and whether you offer rewards."],
    ],
    related: ["csp", "hsts", "code-secret"],
  },
  "no-llms": {
    time: "About 30 minutes",
    mistakes: [
      "Listing every page. llms.txt works best pointing at the 10 to 30 pages that explain the site.",
      "Writing marketing copy instead of plain descriptions of what each page covers.",
      "Expecting it to replace robots.txt or a sitemap. It does neither.",
    ],
    faq: [
      ["Do AI assistants actually read llms.txt?", "Support is still emerging and differs by tool, so treat it as a cheap helper rather than a guarantee."],
      ["Where does the file go?", "At the root of the site, so it opens at yourdomain.com/llms.txt as plain text."],
      ["What should an llms.txt file contain?", "A title with your business name, a one-line summary in a quote block, then short Markdown lists of links to your key pages, each with a few words on what it covers. Keep it factual and short; it isn't a place for keywords."],
      ["Is llms.txt the same as robots.txt?", "No. robots.txt tells crawlers what they may visit. llms.txt is a reading guide that points AI tools at your best pages. It doesn't allow or block anything."],
      ["Does llms.txt help SEO?", "Not for Google rankings; Google has said it doesn't use it. Its value is giving AI assistants that do read it an accurate summary of your site."],
    ],
    related: ["ai-blocked", "no-structured-data", "no-sitemap"],
  },
  "ai-blocked": {
    time: "About 15 minutes",
    mistakes: [
      "Leaving User-agent: * with Disallow: / from a staging site, which blocks every crawler.",
      "Allowing search crawlers but forgetting AI-specific ones such as GPTBot, ClaudeBot or PerplexityBot.",
      "Editing robots.txt on a different host (www versus non-www) from the one visitors use.",
    ],
    faq: [
      ["Should I allow every AI crawler?", "That is your choice. Allowing them lets assistants cite you. Many owners block training crawlers but allow the ones that fetch pages to answer questions."],
      ["How do I test the change?", "Open yourdomain.com/robots.txt and read it, then rescan with Pagelyt or use the robots.txt tester."],
      ["What is the difference between GPTBot and OAI-SearchBot?", "GPTBot collects pages that may be used to train OpenAI's models. OAI-SearchBot fetches pages for ChatGPT search answers and citations. You can block the first and allow the second."],
      ["Does blocking Google-Extended remove me from Google?", "No. Google-Extended only controls whether your content is used for Gemini. Google Search, including AI Overviews, uses the normal Googlebot."],
      ["My robots.txt allows the bots, so why are they still blocked?", "A CDN or security service may be blocking them first. Cloudflare in particular can block AI crawlers by default; check its AI crawler settings, and any security plugin's bot rules."],
    ],
    related: ["no-llms", "no-sitemap", "no-faq"],
  },
  "no-structured-data": {
    time: "30 to 60 minutes",
    mistakes: [
      "Marking up content that is not visible on the page, which can get the markup ignored.",
      "Copying a template without changing the business name, address or URLs.",
      "Leaving invalid code with a trailing comma or a missing quote.",
    ],
    faq: [
      ["Which type should I start with?", "Organization (or LocalBusiness) on the homepage, then Article on posts and Product on product pages."],
      ["How do I check it?", "Paste the page address into Google's Rich Results Test or the Schema Markup Validator and fix any errors it lists."],
      ["Does structured data improve rankings?", "Not directly. It makes pages eligible for rich results such as prices, stars and breadcrumbs, which can lift clicks, and it helps search and AI systems get your facts right."],
      ["JSON-LD, Microdata or RDFa?", "JSON-LD. Google recommends it, it sits in one script block rather than being woven through your HTML, and it is the easiest to maintain."],
      ["Can structured data get me a penalty?", "Only if it describes things that aren't on the page, such as made-up reviews. Keep every fact in the markup visible on the page too."],
    ],
    related: ["no-faq", "no-og", "no-description"],
  },
  "schema-recommended": {
    time: "15 to 30 minutes",
    mistakes: [
      "Adding values that don't appear on the page, such as a rating nobody can see. Google treats that as misleading markup.",
      "Using a relative logo or image path. Use the full https:// address.",
      "Updating dateModified without changing the content, or never updating it at all.",
    ],
    faq: [
      ["What's the difference between required and recommended schema fields?", "Required fields make an item eligible for a rich result at all. Recommended fields add details Google can show, such as price, rating or date, and make a rich result more likely. Missing them gives a warning, not an error."],
      ["Do I need every recommended field?", "No. Add the ones that are true and visible for your page. A missing optional field is far better than an invented one."],
      ["Does structured data improve rankings?", "Not directly. It helps Google understand the page and can earn rich results, which often get more clicks than a plain listing."],
      ["Which sameAs links should an Organization have?", "The official profiles of your business, such as LinkedIn, X, Facebook, Instagram, YouTube or GitHub. They help search engines and AI assistants connect your site with the same business elsewhere."],
      ["How do I test my structured data?", "Google's Rich Results Test shows which rich results a page qualifies for, with errors and warnings. The Schema Markup Validator at validator.schema.org checks the markup against schema.org itself."],
    ],
    related: ["no-structured-data", "no-faq", "no-og"],
  },
  "no-faq": {
    time: "About 1 hour",
    mistakes: [
      "Writing questions nobody asks. Take real ones from emails, chats and search suggestions.",
      "Answers that run to three paragraphs. Assistants quote short, direct answers.",
      "Adding FAQ markup for questions that are not shown on the page.",
    ],
    faq: [
      ["How many questions do I need?", "Five to eight good ones is plenty. Clear answers matter more than the count."],
      ["Do I need FAQ markup?", "It helps machines read the page, but the visible question-and-answer text is what actually gets quoted."],
      ["Does Google still show FAQ rich results?", "No. Google stopped showing FAQ drop-downs in search results in 2026. It still reads FAQPage markup to understand the page, and AI tools still quote clear question-and-answer text."],
      ["Where should the FAQ go on the page?", "Near the bottom of the page it supports, such as a service or product page, with each question as a heading. A separate FAQ page is fine for general questions."],
    ],
    related: ["no-structured-data", "no-llms", "no-title"],
  },
  "no-sitemap": {
    time: "About 15 minutes",
    mistakes: [
      "Listing pages that redirect, are marked noindex or return errors.",
      "Forgetting to tell Google. Submit it in Search Console and add a Sitemap line to robots.txt.",
      "Stamping every page with today's date as lastmod, which teaches search engines to ignore it.",
    ],
    faq: [
      ["Does a sitemap guarantee my pages get indexed?", "No. It helps search engines find pages, but they still decide which are worth indexing."],
      ["How often should it update?", "Automatically whenever you publish or change a page, with the real last-changed date for each."],
      ["Where do I submit my sitemap?", "In Google Search Console under Indexing → Sitemaps, and in Bing Webmaster Tools under Sitemaps. Bing's index also feeds ChatGPT search and Copilot."],
      ["Which pages should be in it?", "Only pages you want in search results: no redirects, no 404s, no pages marked noindex and no duplicate addresses. Each address should be the canonical one."],
      ["Does a sitemap have a size limit?", "Yes: 50,000 addresses or 50 MB uncompressed per file. Larger sites split it into several sitemaps listed in a sitemap index file."],
    ],
    related: ["broken-links", "no-canonical", "ai-blocked"],
  },
  "no-description": {
    time: "About 10 minutes per page",
    mistakes: [
      "Using the same description on every page.",
      "Running past about 155 characters so it is cut off in results.",
      "Stuffing keywords instead of saying what the visitor will get.",
    ],
    faq: [
      ["Does the description affect ranking?", "Not directly, but a clear one lifts the click rate, and people clicking your result is a good sign."],
      ["Will Google always show mine?", "Not always. It sometimes rewrites the text to match the search, but a good description is still shown often."],
      ["Why does Google show different text from my description?", "Google rewrites descriptions when another passage on the page matches the search better. A specific description that matches what the page offers is used more often."],
      ["Should every page have a different description?", "Yes. Duplicate descriptions look alike in results and give Google no reason to use them. Start with your most visited pages."],
      ["Do AI assistants use the meta description?", "Some use it as a short summary of the page when deciding what to read or cite, so a plain, factual description helps there too."],
    ],
    related: ["no-title", "no-og", "no-canonical"],
  },
  "no-title": {
    time: "About 10 minutes per page",
    mistakes: [
      "Starting every title with the brand name, so the topic is pushed out of view.",
      "Titles over about 60 characters, which get cut off.",
      "The same title on several pages.",
    ],
    faq: [
      ["How long should a title be?", "Around 50 to 60 characters so it is not cut off, with the main topic first."],
      ["Should it include my brand?", "Usually at the end, after the topic, separated by a dash or a pipe."],
      ["Why does Google show a different title from mine?", "Google may rewrite titles that are too long, stuffed with keywords, the same across many pages or don't match the page. A clear, unique title close to the page's main heading is usually kept."],
      ["Should the title match the H1?", "They don't have to be identical, but they should be about the same thing. The title is for search results and tabs; the H1 is the heading people see on the page."],
      ["Does changing a title affect rankings?", "It can, because the title is a strong signal of what the page is about. Change titles for pages that underperform, and watch Search Console for a few weeks."],
    ],
    related: ["no-description", "no-canonical", "no-og"],
  },
  "no-canonical": {
    time: "About 15 minutes",
    mistakes: [
      "Pointing the canonical at a different page by copy and paste.",
      "Using a relative address or the http version.",
      "Pointing every page of a paginated list at page one.",
    ],
    faq: [
      ["When do I need a canonical?", "Whenever the same content opens at more than one address: with and without www, with a trailing slash, or with tracking parameters."],
      ["Does it replace a redirect?", "No. A redirect sends visitors away. A canonical only tells search engines which version to prefer."],
      ["Should a page have a canonical pointing to itself?", "Yes. A self-referencing canonical is good practice: it tells search engines which address to use when tracking codes or other parameters create copies."],
      ["Will Google always follow my canonical?", "No. It's a strong hint, not an order. Google may choose another address if your internal links, sitemap and redirects point somewhere else, so keep them consistent."],
      ["Canonical or noindex for duplicate pages?", "Canonical when the copy is the same content you want ranked under another address. noindex when the page shouldn't appear in search at all. Don't use both on the same page."],
    ],
    related: ["no-sitemap", "no-title", "broken-links"],
  },
  "crawl-thin-content": {
    time: "30 to 60 minutes per page you expand",
    mistakes: [
      "Padding pages with generic text to reach a word count. Length without new information doesn't help.",
      "Creating dozens of near-identical location or service pages that differ only by the town name.",
      "Deleting thin pages that have backlinks without redirecting them.",
    ],
    faq: [
      ["What counts as thin content?", "A page with too little useful, original text for its purpose. The scan flags pages under about 150 words, but a short page that fully answers a simple question is fine. Thin means not enough to be useful, not a word count."],
      ["How many words should a page have?", "Google has no minimum. Service and product pages usually need 300 to 800 words to explain what you offer, for whom, the price and the next step. Guides to complex questions are often longer."],
      ["Can thin content hurt my whole site?", "Many low-value pages can pull down how Google judges the site overall. Merging or noindexing them often helps the pages that matter."],
      ["Should I noindex or delete thin pages?", "Noindex pages visitors still need but searchers don't, such as thank-you pages. Delete or merge pages nobody needs, and redirect any that have links or traffic."],
      ["Is thin content why my page is \"Crawled – currently not indexed\"?", "It's one of the most common reasons: Google crawled the page and decided it wasn't worth indexing yet. Making it substantially more useful, and linking to it from related pages, is the fix."],
    ],
    related: ["no-description", "no-title", "no-canonical"],
  },
  "no-og": {
    time: "About 20 minutes",
    mistakes: [
      "Using a small image. Aim for about 1200 by 630 pixels.",
      "A relative image address. It must be a full https:// address.",
      "Not refreshing the preview after a change. Each platform has a sharing debugger that clears its cache.",
    ],
    faq: [
      ["Do Open Graph tags help SEO?", "Not directly, but better-looking shares earn more clicks and links, which do help."],
      ["Do I need Twitter card tags too?", "Most platforms read Open Graph. Add twitter:card if you want a large image on X."],
      ["How do I refresh an old link preview?", "Use the platform's inspector: LinkedIn Post Inspector, Facebook's Sharing Debugger (Scrape Again). WhatsApp and Slack refresh on their own, usually within a day."],
      ["What size should the og:image be?", "1200 by 630 pixels works almost everywhere. Keep important text away from the edges, because some apps crop to a square, and keep the file under a few hundred kilobytes."],
      ["Why is my image not showing?", "Common causes: a relative address instead of a full https URL, an image behind a login or blocked by robots.txt, or a file that is too large."],
    ],
    related: ["no-title", "no-description", "no-structured-data"],
  },
  "a11y-alt": {
    time: "About 5 minutes per image",
    mistakes: [
      "Starting with \"image of\" or \"picture of\". Screen readers already say it is an image.",
      "Stuffing keywords into the text.",
      "Writing long alt text for decorative images. Use an empty alt (alt=\"\") for those.",
    ],
    faq: [
      ["How long should alt text be?", "Usually one short sentence, under about 125 characters, describing what matters about the image."],
      ["What about charts and diagrams?", "Give a short alt, and put the full data or takeaway in the text around the image."],
      ["Do decorative images need alt text?", "They need an empty alt attribute (alt=\"\") so screen readers skip them. Leaving alt out entirely makes many screen readers read the file name."],
      ["Does alt text help SEO?", "Yes, for image search especially. Google uses alt text, along with the surrounding text, to understand what an image shows. Write it for people first, without stuffing keywords."],
      ["Should I use AI to write alt text?", "It can give a first draft, but check each one. Tools describe what is visible, not why the image is on the page, which is what good alt text explains."],
    ],
    related: ["form-labels", "no-lazy", "no-og"],
  },
  "form-labels": {
    time: "About 10 minutes per form",
    mistakes: [
      "Using placeholder text as the only label. It disappears as soon as someone starts typing.",
      "Labels that are not linked to the field with matching for and id values.",
      "Hiding labels with display: none, which hides them from screen readers too.",
    ],
    faq: [
      ["Is a placeholder enough?", "No. It vanishes when the visitor types and is not reliably read out. Use a real label."],
      ["Can I hide a label visually?", "Yes, with a visually-hidden style, but keep it in the page so assistive technology can read it."],
      ["What about aria-label?", "aria-label gives a field an accessible name without visible text. Use it only when a visible label really doesn't fit, such as a single search box with a search button; a visible label helps everyone."],
      ["Do checkboxes and radio buttons need labels?", "Yes, each one. Wrap a group in a fieldset with a legend, so screen readers announce the question as well as each option."],
    ],
    related: ["a11y-alt", "code-form-http", "no-cookie-consent"],
  },
  "lh-color-contrast": {
    time: "15 to 30 minutes if your colours are set in one place",
    mistakes: [
      "Fixing each element by hand instead of changing the theme colour or CSS variable, so the next page fails again.",
      "Checking only the default state and forgetting hover, placeholder text and text over images.",
      "Assuming a colour passes because it looks fine on your own high-quality screen.",
    ],
    faq: [
      ["What contrast ratio does WCAG require?", "Level AA needs 4.5:1 for normal text and 3:1 for large text (about 24px, or 19px bold) and for icons and form borders. Level AAA raises text to 7:1."],
      ["How do I check colour contrast?", "In Chrome DevTools, inspect the text and click the colour swatch next to color: it shows the ratio and a pass or fail. Free contrast checkers online do the same from two hex codes."],
      ["Does colour contrast apply to placeholder text?", "Yes. Placeholder text is still text people need to read, so it needs 4.5:1. Light grey placeholders are one of the most common failures."],
      ["What if my brand colour fails contrast?", "Keep it for large headings, buttons with dark text, or decoration, and use a darker shade of it for body text and links. Many brand guides already include an accessible dark variant."],
      ["Is low contrast a legal problem?", "Contrast is one of the WCAG checks that accessibility laws and lawsuits most often cite, including the European Accessibility Act and ADA cases in the US. Fixing it is usually cheap compared with other issues."],
    ],
    related: ["no-skip-link", "a11y-alt", "form-labels"],
  },
  "no-skip-link": {
    time: "About 10 minutes",
    mistakes: [
      "Hiding the link with display: none or visibility: hidden, which hides it from keyboard users as well.",
      "Pointing it at an id that doesn't exist, so pressing it does nothing.",
      "Putting it after the logo or menu instead of first inside the body.",
    ],
    faq: [
      ["What is a skip to content link?", "A link at the very top of the page, usually invisible until you press Tab, that jumps straight to the main content so keyboard users don't have to tab through the whole menu."],
      ["Is a skip link required by WCAG?", "WCAG 2.4.1 (Level A) requires a way to bypass blocks repeated on every page. A skip link is the most common way to meet it; correct landmark elements such as <main> and <nav> help too."],
      ["Should the skip link be visible?", "It can stay hidden until it receives keyboard focus, but it must then appear clearly on screen. Never hide it permanently."],
      ["Does WordPress add a skip link automatically?", "Block themes get one from WordPress when the template has a main element, and most classic themes include their own. If the scan flags your site, check the header template."],
      ["Why doesn't my skip link move focus?", "Usually the target id is missing or misspelled. Adding tabindex=\"-1\" to the target also helps some browsers move keyboard focus, not just scroll."],
    ],
    related: ["lh-color-contrast", "form-labels", "a11y-alt"],
  },
  "no-privacy-policy": {
    time: "1 to 2 hours, less with a generator",
    mistakes: [
      "Copying another company's policy without checking it matches what you collect.",
      "Hiding the link. Put it in the footer of every page.",
      "Never updating it after adding analytics, ads or a new form.",
    ],
    faq: [
      ["What must a privacy policy include?", "What you collect, why, who you share it with, how long you keep it, and how people can ask to see or delete their data."],
      ["Do I need one if I only have a contact form?", "Yes. Anything that collects personal data, including a contact form or analytics, needs one."],
      ["Can I use a privacy policy generator?", "As a starting point, yes. Edit the result so it matches what your site really collects, including analytics, ads, forms, email tools and payment providers."],
      ["Where should the privacy policy link go?", "In the footer of every page, next to forms that collect personal data, in sign-up and checkout flows, and in your cookie banner."],
      ["How often should I update it?", "Whenever you add a tool that collects data, such as new analytics, chat or advertising, and review it at least once a year. Show the date it was last updated."],
    ],
    related: ["no-cookie-consent", "form-labels", "code-form-http"],
  },
  "no-terms": {
    time: "1 to 2 hours, plus legal review if you sell",
    mistakes: [
      "Copying another company's terms, which may not fit your business or country and can breach their copyright.",
      "Hiding the link, or never asking people to agree at sign-up, which makes the terms harder to rely on.",
      "Combining terms and privacy policy on one page. Keep them separate: they do different jobs.",
    ],
    faq: [
      ["Are terms of use legally required?", "In most countries a general website doesn't need them, unlike a privacy policy. Online shops often must show certain information, such as cancellation and refund rights, and the terms are the usual place for it."],
      ["What's the difference between terms of use and a privacy policy?", "Terms set the rules for using your site and services. A privacy policy explains what personal data you collect and what you do with it. Most sites need both, on separate pages."],
      ["Terms of use, terms of service or terms and conditions?", "They mean the same thing. Use whichever fits; the scan looks for a link containing \"terms\" or \"conditions\"."],
      ["Can I use a free terms template?", "Yes, as a starting point. Read every clause and change it to match what you actually do, and get legal advice if you take payments or host other people's content."],
      ["Does a terms page help SEO?", "Not directly. It's a trust signal for visitors, and part of the who-runs-this-site information that Google's quality guidelines look for."],
    ],
    related: ["no-privacy-policy", "no-cookie-consent", "no-security-txt"],
  },
  "no-cookie-consent": {
    time: "About 1 hour",
    mistakes: [
      "Setting analytics or advertising cookies before the visitor agrees.",
      "Making Reject harder to find than Accept.",
      "A banner that does nothing. Consent has to actually switch the tags off.",
    ],
    faq: [
      ["Do all cookies need consent?", "Strictly necessary ones, such as keeping someone signed in, do not. Analytics and advertising cookies usually do."],
      ["Does this apply outside Europe?", "Many regions have similar rules, so a clear consent choice is the safest approach for an international audience."],
      ["What is Google Consent Mode v2?", "A way for Google tags to adjust to the visitor's choice. Since March 2024 Google requires it for advertisers measuring or personalising ads for visitors in the European Economic Area, and it keeps some modelled measurement when people decline."],
      ["Do I need a banner if I only use Google Analytics?", "In the EU and UK, yes: analytics cookies aren't strictly necessary, so they need consent first. Elsewhere it depends on local law; a banner is the safe default."],
      ["Is a 'by using this site you accept cookies' notice enough?", "Not in the EU or UK. Consent has to be an active choice, with rejecting as easy as accepting, and the cookies must wait until then."],
    ],
    related: ["no-privacy-policy", "referrer", "form-labels"],
  },
  "no-spf": {
    time: "About 15 minutes, plus up to a day for DNS to update",
    mistakes: [
      "Publishing two SPF records. A domain can have only one.",
      "Going over 10 DNS lookups by including too many services.",
      "Ending the record with +all, which lets anyone send as you.",
    ],
    faq: [
      ["How do I know which services to include?", "List everything that sends mail as your domain: your mailbox provider, newsletter, billing and CRM tools."],
      ["~all or -all?", "Start with ~all while you test, then move to -all once you are sure the list is complete."],
      ["Can I have two SPF records?", "No. Two TXT records starting with v=spf1 make SPF fail for every message. Merge them into one record with an include: for each service."],
      ["What is the 10 DNS lookup limit?", "Receivers stop evaluating an SPF record after 10 DNS lookups and treat it as an error. Each include:, a, mx and redirect counts, including nested ones, so remove services you no longer use."],
      ["Is SPF enough on its own?", "No. SPF breaks when mail is forwarded and doesn't protect the From address people see. Pair it with DKIM and DMARC; Gmail and Yahoo expect all three from bulk senders."],
    ],
    related: ["spf-open", "no-dmarc", "no-dkim"],
  },
  "spf-open": {
    time: "About 10 minutes, plus up to a day for DNS to update",
    mistakes: [
      "Switching straight to -all without checking every sending service is listed, so newsletters or invoices start bouncing.",
      "Adding a second SPF record with the fix instead of editing the existing one.",
      "Using ?all instead, which still gives receivers no reason to distrust spoofed mail.",
    ],
    faq: [
      ["Why would a record end in +all?", "Usually it was copied from an old example or a host added it to avoid bounces. It means \"anyone may send as me\", so the record protects nothing."],
      ["Will changing it stop my own mail?", "Not if every service you use is listed with an include: or ip4: entry. Check the include tree in the SPF checker before you switch."],
      ["Is +all ever acceptable?", "No. It tells receivers that every server on the internet is allowed to send as you, which is the opposite of what SPF is for."],
      ["What about ?all?", "?all means neutral: no opinion either way. It is nearly as weak as +all. Use ~all while testing and -all once your list is complete."],
      ["How do I find every service that sends as my domain?", "Add a DMARC record with a rua address and read the reports for a couple of weeks. They list every server sending as you, including tools people forgot about."],
    ],
    related: ["no-spf", "no-dmarc", "dmarc-none"],
  },
  "dmarc-none": {
    time: "10 minutes per change, spread over 4 to 8 weeks",
    mistakes: [
      "Moving to reject without reading reports, so a forgotten service (invoices, help desk) starts bouncing.",
      "Having no rua address, so there are no reports to read and no way to know it's safe to tighten.",
      "Forgetting subdomains: sp= sets their policy, and without it they follow p=.",
    ],
    faq: [
      ["How long should I stay at p=none?", "Two to four weeks of reports is usually enough to find every service that sends mail as you. Busy domains with many tools may need longer."],
      ["Is quarantine enough?", "It sends failing mail to spam, which protects most people. Reject is stronger because the mail never arrives at all."],
      ["Will p=reject block my own email?", "Only mail that fails both SPF and DKIM alignment. That is why you read reports first and fix every real sender before tightening. Reports keep arriving after the change, so a missed tool shows up quickly."],
      ["What does pct= do?", "It applies the policy to that percentage of failing mail; the rest is treated one step softer. pct=25 with quarantine lets you start small and raise it."],
      ["Do Gmail and Yahoo require p=reject?", "No. Their bulk-sender rules need a DMARC record, and p=none meets that. Quarantine or reject is what actually stops people spoofing your domain."],
    ],
    related: ["no-dmarc", "no-dkim", "no-spf"],
  },
  "no-dkim": {
    time: "About 20 minutes per sending service",
    mistakes: [
      "Publishing the DNS record but never switching signing on in the mail provider's console.",
      "Setting up DKIM for your mailbox only, and not for newsletter, billing or help desk tools that send as your domain.",
      "Pasting a long key split across lines with stray quotes or spaces, which breaks the record.",
    ],
    faq: [
      ["What is a DKIM selector?", "The name in front of ._domainkey (such as google or selector1). Providers choose it, so you can have several keys side by side."],
      ["Why does the checker say no key was found when I have one?", "Selectors can't be listed, so we try the common ones. If your provider uses another name, look up that exact selector or check a sent email's headers."],
      ["1024-bit or 2048-bit key?", "2048-bit where your DNS host accepts long TXT records, which almost all do now. 1024-bit keys are considered weak."],
      ["Does every service need its own DKIM?", "Yes. Each service that sends as your domain (mailbox, newsletter, help desk, billing) signs with its own key and selector, so turn it on in each one."],
      ["What is the difference between DKIM and SPF?", "SPF checks which server sent the message; DKIM checks a signature on the message itself. DKIM survives forwarding and SPF doesn't, so DMARC is far more reliable with DKIM on."],
    ],
    related: ["no-dmarc", "dmarc-none", "no-spf"],
  },
  "no-dnssec": {
    time: "About 15 minutes of work, then a few hours for the DS record to spread",
    mistakes: [
      "Turning DNSSEC on at the DNS host but never adding the DS record at the registrar, so nothing is actually protected.",
      "Moving DNS to a new host while the old DS record is still at the registrar. Validating resolvers then reject every answer and the site and email go dark.",
      "Copying the DS record by hand with a typo. Use the registrar's own DNSSEC form and paste the values exactly.",
    ],
    faq: [
      ["What is DNSSEC in simple terms?", "A way of signing DNS records so resolvers can check an answer really came from your domain's DNS host and wasn't changed on the way. It doesn't encrypt anything; it proves the answer is genuine."],
      ["Will DNSSEC slow my website down?", "Not noticeably. Signed answers are a little larger, and validating resolvers cache them like any other DNS answer."],
      ["Does DNSSEC help SEO?", "Not directly. Google doesn't rank sites higher for it. It protects visitors and email from being sent to a fake server, which protects your traffic and reputation."],
      ["What is a DS record?", "A Delegation Signer record. It sits at your registrar (in the .com, .in or .co.uk zone) and points to the key your DNS host signs with, linking your domain into the chain of trust."],
      ["How do I turn DNSSEC off safely?", "Remove the DS record at your registrar first, wait at least a day for caches to expire, then turn signing off at the DNS host. Doing it the other way round breaks resolution."],
    ],
    related: ["no-caa", "no-dmarc", "hsts"],
  },
  "no-caa": {
    time: "About 10 minutes",
    mistakes: [
      "Listing only your own certificate authority and forgetting the ones your CDN uses, so the CDN's next renewal fails.",
      "Adding issue \";\" (allow nobody) on the root domain while a subdomain still needs certificates.",
      "Typing the authority's company name instead of its CAA domain, such as \"Let's Encrypt\" instead of letsencrypt.org.",
    ],
    faq: [
      ["What does a CAA record do?", "It tells certificate authorities which of them may issue certificates for your domain. An authority not on the list must refuse, which blocks mistaken or fraudulent certificates."],
      ["Which CAA value do I need for Let's Encrypt?", "0 issue \"letsencrypt.org\". Add a separate line for each other authority you use, for example \"pki.goog\" for Google Trust Services or \"digicert.com\" for DigiCert."],
      ["Do I need CAA if I use Cloudflare?", "It's optional. If you add any CAA record on a Cloudflare-proxied domain, Cloudflare automatically adds the authorities its own certificates need, so your edge certificates keep renewing."],
      ["Do subdomains need their own CAA records?", "No. Authorities check the exact name first and then walk up to the parent, so a record on yourdomain.com covers every subdomain that has none of its own."],
      ["What happens if I get the CAA record wrong?", "Your existing certificate keeps working, but the next issue or renewal from an authority that isn't listed fails. Fix the record and renew again; nothing visitors see changes until the old certificate expires."],
    ],
    related: ["no-dnssec", "hsts", "no-security-txt"],
  },
  "no-dmarc": {
    time: "About 20 minutes, then a few weeks to tighten",
    mistakes: [
      "Jumping straight to p=reject before SPF and DKIM pass for all your senders.",
      "Not setting a reporting address (rua), so you never see what is failing.",
      "Publishing it at the wrong name. It belongs at _dmarc.yourdomain.com.",
    ],
    faq: [
      ["Which policy should I start with?", "p=none to watch the reports, then quarantine, then reject once all your legitimate mail passes."],
      ["Do I need DMARC if I rarely send email?", "Yes. It also stops other people spoofing your domain."],
      ["What does the 550-5.7.26 bounce mean?", "Gmail rejected the message because it failed authentication: it didn't pass SPF or DKIM in line with your domain, or failed your DMARC policy. Set up SPF and DKIM for the sending service, then add DMARC."],
      ["Does Gmail require DMARC?", "Since February 2024 Gmail and Yahoo require a DMARC record (p=none is enough) from anyone sending more than about 5,000 messages a day to their users. Microsoft brought in similar rules for Outlook.com in 2025. Smaller senders are strongly encouraged to have one."],
      ["Where do DMARC reports go and how do I read them?", "To the address in rua=, as zipped XML files, usually once a day per receiver. A DMARC report reader (several are free) turns them into a list of who sent mail as you and whether it passed."],
    ],
    related: ["no-spf", "dmarc-none", "no-dkim"],
  },
  "broken-links": {
    time: "30 minutes to a few hours",
    mistakes: [
      "Fixing only the links in one report. Scan again after fixing, because new ones appear.",
      "Redirecting every missing page to the homepage instead of the closest match.",
      "Ignoring broken links that point to other websites.",
    ],
    faq: [
      ["Do broken links hurt SEO?", "A few do little harm, but many waste crawl time and frustrate visitors, which hurts both."],
      ["Should I redirect or fix the link?", "If a page moved, fix the link and add a permanent (301) redirect from the old address."],
      ["301 or 302 redirect?", "301 when a page has moved for good, so search engines pass its ranking to the new address. 302 only for short-term moves, such as a page under maintenance."],
      ["How do I find broken links?", "Run a site crawl such as our broken link checker, and look at Search Console → Pages → Not found (404) for addresses Google tried that no longer work."],
      ["Should I redirect every 404 to the home page?", "No. Google treats that as a soft 404, and visitors land somewhere they didn't expect. Redirect to the closest matching page, or let the 404 stand if nothing fits."],
    ],
    related: ["no-sitemap", "no-canonical", "slow-response"],
  },
  "slow-response": {
    time: "1 hour to a day",
    mistakes: [
      "Optimising images first when the server itself takes over a second to answer.",
      "Skipping caching for pages that rarely change.",
      "Running heavy plugins or database queries on every request.",
    ],
    faq: [
      ["What is a good server response time?", "Under about 600 milliseconds for the first byte is a good target."],
      ["Will a CDN fix it?", "Often, for cached pages, because visitors are served from a nearby location instead of your origin server."],
      ["What is TTFB?", "Time to First Byte: the time from the browser asking for a page to the first byte of the reply arriving. It includes the network trip, any redirects and the time your server spends building the page."],
      ["Does TTFB affect Core Web Vitals?", "Indirectly. It isn't one of the three Core Web Vitals, but a slow TTFB delays everything after it, including Largest Contentful Paint."],
      ["Is cheap shared hosting the problem?", "Often. If TTFB stays slow with caching on and little traffic, the server is overloaded or far from your visitors. Better hosting, or a CDN that caches whole pages, fixes that."],
    ],
    related: ["no-compression", "no-lazy", "broken-links"],
  },
  "no-compression": {
    time: "About 10 minutes",
    mistakes: [
      "Compressing images that are already compressed (JPEG, PNG), which gains almost nothing.",
      "Turning compression on at the origin and again at the CDN.",
      "Forgetting to check that CSS and JavaScript files are compressed too.",
    ],
    faq: [
      ["Gzip or Brotli?", "Brotli compresses smaller and modern browsers support it. Most hosts can serve both."],
      ["How do I check it is working?", "Look for content-encoding: br or gzip in the response headers."],
      ["Should I compress images with gzip too?", "No. JPEG, PNG, WebP and AVIF are already compressed, so gzip saves almost nothing and costs CPU. Compress text files: HTML, CSS, JavaScript, JSON, XML and SVG."],
      ["Does compression slow the server down?", "Hardly. Compressing text takes very little CPU at normal levels, and CDNs and many servers cache the compressed version. The download time saved is far bigger."],
    ],
    related: ["slow-response", "no-lazy", "a11y-alt"],
  },
  "no-lazy": {
    time: "About 15 minutes",
    mistakes: [
      "Lazy-loading the main image at the top, which delays the largest paint.",
      "Not setting width and height, so the page jumps as images load in.",
      "Lazy-loading everything, including content in the first screen.",
    ],
    faq: [
      ["Is loading=\"lazy\" enough?", "For most sites, yes. It is built into modern browsers."],
      ["Which images should not be lazy-loaded?", "The first image visitors see, usually the hero, should load straight away."],
      ["Should I lazy-load background images?", "loading=\"lazy\" only works on <img> and <iframe>. Background images in CSS load when the element is styled; switch large ones to <img> if you need them lazy."],
      ["Does lazy loading hurt SEO?", "Not with native loading=\"lazy\". Google renders the page and sees the images. Old JavaScript lazy-loaders that hide the real address in data-src can hide images from crawlers."],
    ],
    related: ["a11y-alt", "no-compression", "slow-response"],
  },
  "img-legacy-format": {
    time: "10 minutes with a CDN or plugin; an hour or two by hand",
    mistakes: [
      "Converting the image but still linking the old JPEG in the page, so nothing changes for visitors.",
      "Turning quality up to 100 on conversion, which throws away most of the saving.",
      "Converting logos and icons to lossy WebP when an SVG would be smaller and sharper.",
    ],
    faq: [
      ["Is WebP better than JPEG?", "For photos on the web, usually yes: the same quality in a file typically 25 to 35% smaller. JPEG is still fine for downloads and email attachments, where compatibility matters more than size."],
      ["Should I use WebP or AVIF?", "WebP is the safe default: every current browser supports it and it encodes quickly. AVIF is often smaller again but slower to create. Serving AVIF with a WebP fallback in a picture element gets you both."],
      ["Do all browsers support WebP and AVIF?", "WebP works in every current version of Chrome, Edge, Firefox and Safari. AVIF works in current Chrome, Edge and Firefox, and in Safari from version 16. A picture element with a JPEG fallback covers anything older."],
      ["Does WebP help SEO?", "Indirectly. Smaller images make pages load faster, which improves Largest Contentful Paint, one of the Core Web Vitals Google uses, and Google Images indexes WebP and AVIF like any other format."],
      ["How do I convert images to WebP for free?", "Use Squoosh in the browser for a few images, Google's cwebp command-line tool for a folder, or turn on automatic conversion in your image plugin, CDN or framework so new uploads are converted too."],
    ],
    related: ["no-lazy", "no-compression", "slow-response"],
  },
  "lcp": {
    time: "30 minutes to find the cause; fixes take from minutes to a day",
    mistakes: [
      "Adding loading=\"lazy\" to the hero image, which delays exactly the element LCP measures.",
      "Testing only on a fast desktop connection. Google and the scan measure mobile on a slower network and CPU.",
      "Swapping the hero image for a carousel or autoplay video, which usually makes LCP worse.",
    ],
    faq: [
      ["What is a good LCP score?", "2.5 seconds or less is good, 2.5 to 4 seconds needs improvement, and over 4 seconds is poor. Google judges it at the 75th percentile of real visits, separately for mobile and desktop."],
      ["Why is my LCP slow on mobile but fine on desktop?", "Mobile tests use a slower CPU and network, so large images and heavy JavaScript cost far more. Phones are also often sent the same full-size hero image as desktop."],
      ["Does LCP affect SEO?", "It is part of Core Web Vitals, which Google uses as a ranking signal, but a light one compared with relevance and content. The bigger effect is on visitors: slow pages lose people before they read anything."],
      ["Why is my LCP element text, not an image?", "If no large image sits in the first screen, the biggest heading or paragraph becomes the LCP element. Then slow web fonts, render-blocking CSS or a slow server are the usual cause."],
      ["How long until Search Console shows the improvement?", "The Core Web Vitals report uses 28 days of real-visitor data, so expect about four weeks after the fix ships. PageSpeed Insights' lab test shows the change straight away."],
    ],
    related: ["img-oversized", "img-legacy-format", "slow-response"],
  },
  "img-oversized": {
    time: "A few minutes per image, or 15 minutes to turn on automatic resizing",
    mistakes: [
      "Shrinking the image with CSS or a width attribute only. The browser still downloads the full file.",
      "Uploading the camera original and relying on the theme to resize it, when the theme links the original.",
      "Compressing at quality 100, which keeps most of the weight.",
    ],
    faq: [
      ["What size should images be for a website?", "Wide enough for the space they fill on a high-resolution screen, usually about twice the displayed width: around 1,600 pixels for a full-width banner and 800 to 1,200 for content images. Most should end up under 200 KB."],
      ["How do I reduce image size without losing quality?", "Resize to the size the image is shown at, then compress at quality 75 to 82 and save as WebP. At normal viewing size the difference can't be seen."],
      ["Why does the scan say my image is over 300 KB when it looks small?", "How big an image looks on screen says nothing about its file size. A 4,000-pixel photo shown in an 800-pixel box still downloads the full file."],
      ["Do large images hurt SEO?", "Indirectly. They slow the page and its Largest Contentful Paint, a Core Web Vital, and Google Images prefers fast, well-sized images."],
      ["What is a free tool to compress images?", "Squoosh in the browser for a few images, or ImageMagick or cwebp for a whole folder. Most platforms and image plugins can also resize and compress new uploads automatically."],
    ],
    related: ["img-legacy-format", "lcp", "no-lazy"],
  },
  "img-dimensions": {
    time: "A few minutes per template",
    mistakes: [
      "Setting width and height without height: auto in CSS, which stretches images on phones.",
      "Giving a width and height in a different ratio from the real image, which squashes it.",
      "Fixing images in the content but not the logo and icons in the header.",
    ],
    faq: [
      ["Do width and height stop images being responsive?", "No. With max-width: 100% and height: auto in CSS, the image still scales. Browsers only use the two numbers to work out the aspect ratio and reserve space."],
      ["What values should I use?", "The image's real size in pixels, such as 1200 and 800. Any pair with the same ratio works, but the real size is simplest."],
      ["What is a good CLS score?", "0.1 or less is good, 0.1 to 0.25 needs improvement and over 0.25 is poor, measured over real visits."],
      ["Do lazy-loaded images need width and height?", "Yes, especially. They load as people scroll, so without reserved space they push the content around while the visitor is reading."],
      ["What about CSS background images?", "Background images don't cause layout shift by themselves, because the element's size comes from CSS. Give the element a height or an aspect-ratio."],
    ],
    related: ["no-lazy", "lcp", "img-oversized"],
  },
  "code-vuln-lib": {
    time: "1 to 4 hours, depending on testing",
    mistakes: [
      "Jumping several major versions at once without testing.",
      "Updating the file but not the CDN link or the lockfile, so the old version still loads.",
      "Skipping the changelog, which lists breaking changes.",
    ],
    faq: [
      ["How do I know the new version is safe?", "Read the release notes, update a copy of the site, test the key pages and forms, then publish."],
      ["What if no fixed version exists?", "Replace the library or apply the vendor's workaround, and add a Content-Security-Policy to limit the damage."],
      ["Is my site hacked if it uses a vulnerable library?", "Not necessarily. It means a known way in exists. Whether it can be used depends on how your pages use the library, but because the flaws are public, it's worth updating soon."],
      ["Can I just hide the version number?", "No. Attackers test the behaviour, not the label, and hiding it leaves the flaw in place. Update the library instead."],
    ],
    related: ["code-eol-lib", "code-no-sri", "csp"],
  },
  "code-eol-lib": {
    time: "A day to a few weeks",
    mistakes: [
      "Waiting until a vulnerability is announced.",
      "Replacing the library without a list of the features you rely on.",
      "Forgetting plugins or themes that bundle their own copy.",
    ],
    faq: [
      ["What does end of life mean?", "The maintainers no longer publish fixes, so any new flaw stays open."],
      ["Can I keep using it for now?", "Short term, with other protections in place, but plan the move because the risk only grows."],
      ["When did AngularJS reach end of life?", "Google ended long-term support for AngularJS on 31 December 2021. No security fixes have been released by Google since."],
      ["Which jQuery versions are still supported?", "Only the current major version gets fixes. jQuery 1.x and 2.x are long out of support, and old 3.x minor versions should be updated to the latest 3.x or later."],
    ],
    related: ["code-vuln-lib", "csp", "code-risky"],
  },
  "code-secret": {
    time: "30 minutes, plus replacing the key",
    mistakes: [
      "Deleting the key from the file but not revoking it. Anyone who already saw it can still use it.",
      "Moving it into another front-end file, where it is still public.",
      "Committing it again through an environment file.",
    ],
    faq: [
      ["What should I do first?", "Revoke or rotate the key with its provider, then remove it from your code."],
      ["Where should secrets live?", "On the server, in environment variables, never in code that is sent to browsers."],
      ["Is a Firebase or Google Maps key in my JavaScript a problem?", "Those keys are designed to be public, but you should restrict them: limit the Maps key to your domains, and protect Firebase data with security rules. Secret keys, like Stripe's sk_live_ keys, must never be public."],
      ["Will deleting the key from my code fix it?", "No. Copies stay in old builds, caches and git history, and bots may already have it. Revoke or rotate it in the service first."],
      ["How do I stop this happening again?", "Keep secrets in server environment variables, add a secret scanner (such as GitHub secret scanning or gitleaks) to your repository, and review what your bundler exposes to the browser."],
    ],
    related: ["code-source-map", "code-form-http", "csp"],
  },
  "code-source-map": {
    time: "About 15 minutes",
    mistakes: [
      "Deleting the .map files but leaving the sourceMappingURL comment in the script.",
      "Turning source maps off entirely, which makes real errors hard to debug.",
      "Publishing them to production when they are only needed during development.",
    ],
    faq: [
      ["Are source maps dangerous?", "They reveal your original code, comments and file names, which makes it easier to find weaknesses."],
      ["Can I keep them for debugging?", "Yes. Upload them to your error-tracking tool instead of serving them publicly."],
      ["How do I check if my site exposes source maps?", "Open one of your JavaScript files and look at the last line for //# sourceMappingURL=. Then try the same address with .map on the end; if it downloads, it's public."],
      ["What are hidden source maps?", "Maps that are built but not referenced from your scripts. Browsers don't find them, and you upload them privately to an error tracker such as Sentry."],
    ],
    related: ["code-secret", "code-vuln-lib", "csp"],
  },
  "code-no-sri": {
    time: "About 20 minutes",
    mistakes: [
      "Adding an integrity hash to an address whose content changes, such as an always-latest link.",
      "Forgetting crossorigin=\"anonymous\", which makes the check fail.",
      "Generating the hash from a different copy of the file than the one the CDN serves.",
    ],
    faq: [
      ["What does Subresource Integrity do?", "The browser checks the downloaded file against your hash and refuses to run it if it was changed."],
      ["What if the CDN updates the file?", "Pin a specific version in the address so the hash always matches."],
      ["How do I generate an integrity hash?", "cdnjs and jsDelivr show a copy-with-SRI option. For your own files, run: openssl dgst -sha384 -binary file.js | openssl base64 -A, and prefix the result with sha384-."],
      ["Why is crossorigin=\"anonymous\" needed?", "The browser can only check the hash of a file from another domain if it is fetched with CORS. Without crossorigin, the check fails and the file is blocked."],
    ],
    related: ["code-vuln-lib", "csp", "code-risky"],
  },
  "code-dom-xss": {
    time: "1 to 3 hours",
    mistakes: [
      "Escaping a few characters by hand instead of writing the value as text.",
      "Trusting values from the address bar, document.referrer or localStorage.",
      "Sanitising on the server only, when the problem happens in the browser.",
    ],
    faq: [
      ["What is the safest fix?", "Write values with textContent or your framework's normal binding, which treats them as text and not as HTML."],
      ["Can a Content-Security-Policy help?", "Yes. A strict policy limits what injected code can do, but fix the code as well."],
      ["Is innerHTML always unsafe?", "No. It's unsafe with text you didn't write, such as the address, form input or data from an API. For your own fixed HTML it's fine; for anything else use textContent or DOMPurify."],
      ["Do frameworks like React protect against this?", "Mostly. React escapes text by default, but dangerouslySetInnerHTML, href=\"javascript:…\" links and direct DOM code can still open the hole."],
    ],
    related: ["code-risky", "csp", "code-vuln-lib"],
  },
  "code-risky": {
    time: "1 to 4 hours",
    mistakes: [
      "Moving inline scripts into one large inline block, which changes nothing.",
      "Replacing eval with new Function, which is just as risky.",
      "Leaving onclick attributes in place, which stop a strict Content-Security-Policy from working.",
    ],
    faq: [
      ["Why are inline handlers a problem?", "They force you to allow inline scripts in your Content-Security-Policy, which weakens it."],
      ["What replaces document.write?", "Create elements and add them with DOM methods such as createElement and append."],
      ["Is eval() always dangerous?", "It's dangerous with any input that someone else can influence, and it forces 'unsafe-eval' in your CSP. There's almost always a safer option, such as JSON.parse for data."],
      ["Third-party scripts use document.write. What can I do?", "Ask the vendor for an async version (most offer one), load the script with async or defer, or replace the tool. You can't fix code you don't control."],
    ],
    related: ["csp", "code-dom-xss", "code-no-sri"],
  },
  "code-form-http": {
    time: "About 15 minutes",
    mistakes: [
      "Fixing the form but leaving the page itself loading over HTTP.",
      "Changing the visible text of a link instead of the form's action.",
      "Missing forms in templates, popups or embedded widgets.",
    ],
    faq: [
      ["Why does it matter if the page itself is HTTPS?", "What visitors type goes to the form's own address, so an HTTP address sends it unencrypted."],
      ["How do I fix it?", "Change the action to an https:// address or a relative path, and add a redirect from HTTP to HTTPS."],
      ["Why does Chrome say the form is not secure when my page has HTTPS?", "Because the form sends its data to an http:// address. The page is encrypted, but the submission isn't, so Chrome warns before sending."],
      ["Does this affect SEO?", "Not directly, but the warning puts people off submitting, so you lose sign-ups and enquiries. It also exposes their data on shared networks."],
    ],
    related: ["hsts", "form-labels", "code-secret"],
  },
};

/** A few guides for an area, starting at a spot chosen by `seed` so different pages link to different guides. */
export function guidesForArea(area: string, seed: string, n = 3): string[] {
  const ids = GUIDE_ORDER.filter((id) => GUIDES[id].module === area);
  if (!ids.length) return [];
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return Array.from({ length: Math.min(n, ids.length) }, (_, i) => ids[(h + i) % ids.length]);
}

/** The guides that point at a free tool (each guide offers the tool that helps with it). */
export const guidesForTool = (slug: string): string[] => Object.keys(GUIDES).filter((id) => GUIDES[id].tool?.href === `/tools/${slug}`);
