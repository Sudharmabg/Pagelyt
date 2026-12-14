import { GUIDE_SEARCH_MORE } from "./guides-search-more";

/* The search-facing layer of a fix guide, written from what people type into Google and ask AI assistants: the problem
   phrased the way they search it (`searchTitle`, used for <title>, Open Graph and the article headline; the page H1 stays
   the friendly `title` in guides.ts), a short answer an assistant can quote (`whatIs`), the warning texts scanners show
   (`seenAs`), and the fix for each common setup (`platforms`). Optional per guide: guides without an entry use the
   plain title and the single developer snippet. */

export type GuidePlatform = {
  /** Tab label: the server, host, CMS or provider. */
  name: string;
  /** Where the setting lives, in plain words (menu path or file). */
  where?: string;
  /** What to paste. Left out when the platform needs no change. */
  code?: string;
  /** One caveat that matters on this platform. */
  note?: string;
};

export type GuideSearch = {
  searchTitle: string;
  whatIs: string;
  seenAs: string[];
  platforms?: GuidePlatform[];
};

/* ---- shared tabs for response headers ---- */

const SHOPIFY_HEADERS: GuidePlatform = {
  name: "Shopify",
  note: "Shopify sets the response headers for Online Store themes and does not let you add your own. Storefronts already send HTTPS-only and anti-framing headers. If you need custom headers, they are possible on a Hydrogen storefront, not on a theme.",
};

/** Nginx, Apache, Cloudflare, WordPress, Vercel, Netlify and Shopify tabs for one response header. */
function headerTabs(header: string, value: string, cloudflare?: GuidePlatform): GuidePlatform[] {
  const php = value.includes('"') ? `'${header}: ${value}'` : `"${header}: ${value}"`;
  return [
    {
      name: "Nginx",
      where: "Inside the server { } block that listens on 443, then reload Nginx (nginx -t && systemctl reload nginx).",
      code: `add_header ${header} "${value}" always;`,
      note: "Keep always so the header is also sent on error pages. An add_header inside a location { } block replaces every add_header from the server block, so repeat it there if you use one.",
    },
    {
      name: "Apache",
      where: "In .htaccess at the site root, or in the <VirtualHost *:443> block. Needs mod_headers (a2enmod headers).",
      code: `Header always set ${header} "${value}"`,
    },
    cloudflare ?? {
      name: "Cloudflare",
      where: "Dashboard → your domain → Rules → Overview → Create rule → Response Header Transform Rule. Apply it to all incoming requests.",
      code: `Operation: Set static\nHeader name: ${header}\nValue: ${value}`,
      note: "Cloudflare adds the header at its edge, so it works whatever your origin server is.",
    },
    {
      name: "WordPress",
      where: "In your child theme's functions.php, or as a snippet in the Code Snippets plugin.",
      code: `add_action( 'send_headers', function () {\n\theader( ${php} );\n} );`,
      note: "Page caching on many hosts serves pages without running PHP, so the header can go missing on cached pages. If a rescan still flags it, set it at your host, in Nginx/Apache or in Cloudflare instead.",
    },
    {
      name: "Vercel",
      where: "In vercel.json at the project root, then redeploy. For Next.js you can return the same list from headers() in next.config.",
      code: `{\n  "headers": [\n    {\n      "source": "/(.*)",\n      "headers": [\n        { "key": "${header}", "value": "${value.replace(/"/g, '\\"')}" }\n      ]\n    }\n  ]\n}`,
    },
    {
      name: "Netlify",
      where: "In a file named _headers inside your publish folder (for example public/ or dist/), then redeploy.",
      code: `/*\n  ${header}: ${value}`,
    },
    SHOPIFY_HEADERS,
  ];
}

/* ---- shared tabs for email records ---- */

const SPF_TABS: GuidePlatform[] = [
  {
    name: "Google Workspace",
    where: "One TXT record on your root domain (Name/Host: @).",
    code: "v=spf1 include:_spf.google.com ~all",
  },
  {
    name: "Microsoft 365",
    where: "One TXT record on your root domain (Name/Host: @).",
    code: "v=spf1 include:spf.protection.outlook.com ~all",
    note: "Microsoft's own examples end in -all. Start with ~all while you confirm every sender is listed, then tighten.",
  },
  {
    name: "Zoho Mail",
    where: "One TXT record on your root domain (Name/Host: @).",
    code: "v=spf1 include:zohomail.com ~all",
    note: "Zoho accounts in the EU, India and other regions use a regional include (such as zohomail.eu). Copy the exact value from Zoho's admin console.",
  },
  {
    name: "Several services",
    where: "Still one TXT record: add an include: for each service that sends mail as your domain.",
    code: "v=spf1 include:_spf.google.com include:sendgrid.net include:mailgun.org ~all",
    note: "Never publish two SPF records; receivers then treat SPF as broken. The whole record may trigger at most 10 DNS lookups, and each include: counts, so drop services you no longer use.",
  },
];

const DMARC_RECORD = "v=DMARC1; p=none; rua=mailto:dmarc-reports@yourdomain.com";

/** Phase 1: security headers and email authentication. */
const GUIDE_SEARCH_CORE: Record<string, GuideSearch> = {
  hsts: {
    searchTitle: "HSTS Header Missing? How to Add It on Nginx, Apache & Cloudflare",
    whatIs:
      "HSTS (HTTP Strict Transport Security) is a response header that tells browsers to load your site only over HTTPS, for a set time. Scanners flag it as missing when your HTTPS pages don't send Strict-Transport-Security. A redirect from HTTP to HTTPS is not enough on its own, because the first request still goes out unencrypted. One header line fixes it.",
    seenAs: ["HSTS missing from HTTPS server", "Strict-Transport-Security header not set", "Use a strong HSTS policy", "Missing headers: Strict-Transport-Security"],
    platforms: headerTabs("Strict-Transport-Security", "max-age=31536000; includeSubDomains", {
      name: "Cloudflare",
      where: "Dashboard → your domain → SSL/TLS → Edge Certificates → HTTP Strict Transport Security (HSTS) → Enable HSTS.",
      code: "Max Age Header: 12 months\nApply HSTS policy to subdomains: On (only if every subdomain has HTTPS)\nPreload: Off\nNo-Sniff header: On",
      note: "Turn on Always Use HTTPS on the same page first. Don't add the header in Cloudflare and on your server as well, or browsers receive it twice.",
    }),
  },
  csp: {
    searchTitle: "Content-Security-Policy Header Not Set? How to Add a CSP Safely",
    whatIs:
      "A Content-Security-Policy (CSP) is a response header that lists where your pages may load scripts, styles, images and fonts from. Anything else is blocked, so injected code can't run. Scanners flag \"CSP header not set\" when the header is missing. Start in report-only mode: the browser logs what it would block without blocking it, so nothing breaks while you tune the list.",
    seenAs: ["Content Security Policy (CSP) header not set", "Ensure CSP is effective against XSS attacks", "No CSP found in enforcement mode", "Missing headers: Content-Security-Policy"],
    platforms: headerTabs(
      "Content-Security-Policy-Report-Only",
      "default-src 'self'; script-src 'self' https://www.googletagmanager.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https://*.google-analytics.com",
    ),
  },
  clickjacking: {
    searchTitle: "Missing X-Frame-Options Header? How to Prevent Clickjacking",
    whatIs:
      "Clickjacking is when another site loads your page inside an invisible frame and tricks visitors into clicking buttons on it. You stop it with a response header: X-Frame-Options: SAMEORIGIN, or the modern frame-ancestors 'self' rule in a Content-Security-Policy. Scanners report \"missing anti-clickjacking header\" when neither is sent. It only controls who can frame your site; your own YouTube or map embeds keep working.",
    seenAs: ["Missing anti-clickjacking header", "Mitigate clickjacking with XFO or CSP", "X-Frame-Options header not set", "Web application potentially vulnerable to clickjacking"],
    platforms: headerTabs("X-Frame-Options", "SAMEORIGIN"),
  },
  nosniff: {
    searchTitle: "X-Content-Type-Options Header Missing? How to Add nosniff",
    whatIs:
      "X-Content-Type-Options: nosniff is a response header that tells browsers to trust the content type your server declares and never guess it. Without it, a browser may run an uploaded file as a script because it looks like one. Scanners flag the header as missing when it isn't sent. It has one valid value, nosniff, and it only breaks a page if a file is served with the wrong type.",
    seenAs: ["X-Content-Type-Options header missing", "Missing headers: X-Content-Type-Options", "The anti-MIME-sniffing header is not set"],
    platforms: headerTabs("X-Content-Type-Options", "nosniff", {
      name: "Cloudflare",
      where: "Dashboard → your domain → SSL/TLS → Edge Certificates → HTTP Strict Transport Security (HSTS). The same panel has a No-Sniff header switch.",
      code: "No-Sniff header: On",
      note: "If you don't want to turn HSTS on yet, add it with a Response Header Transform Rule instead (Rules → Overview → Create rule).",
    }),
  },
  referrer: {
    searchTitle: "Referrer-Policy Header Missing? Which Value to Use and How to Set It",
    whatIs:
      "Referrer-Policy is a response header that controls how much of your page address is passed to other sites when a visitor clicks a link or loads a third-party file. The usual choice is strict-origin-when-cross-origin: full addresses stay inside your site, other sites see only your domain. Modern browsers already default to it, but scanners flag the header as missing because older browsers and in-app browsers may not.",
    seenAs: ["Referrer-Policy header missing", "Missing headers: Referrer-Policy", "Referrer-Policy header not set"],
    platforms: headerTabs("Referrer-Policy", "strict-origin-when-cross-origin"),
  },
  "no-security-txt": {
    searchTitle: "No security.txt File? How to Create One (with Example)",
    whatIs:
      "security.txt is a plain text file at /.well-known/security.txt that tells security researchers how to report a vulnerability on your site. Defined in RFC 9116, it needs two lines: Contact, an email address or web form, and Expires, a date less than a year ahead. Scanners flag a missing file because, without it, real security reports often get lost or end up published before you hear about them.",
    seenAs: ["No security.txt file", "security.txt not found", "Missing /.well-known/security.txt"],
    platforms: [
      {
        name: "Any server",
        where: "Save this as security.txt in a folder named .well-known at the root of your site, so it opens at https://yourdomain.com/.well-known/security.txt:",
        code: "Contact: mailto:security@yourdomain.com\nExpires: 2027-12-01T00:00:00.000Z\nPreferred-Languages: en\nCanonical: https://yourdomain.com/.well-known/security.txt",
        note: "Nginx and Apache serve .txt files as text/plain already. Some setups hide folders starting with a dot; check the address opens.",
      },
      {
        name: "Cloudflare",
        where: "Dashboard → your domain → Security Center → Security.txt → Add. Fill in the contact and expiry, and Cloudflare serves the file for you.",
      },
      {
        name: "WordPress",
        where: "Upload the file with your host's file manager or SFTP to public_html/.well-known/security.txt. Plugins that create it for you are also available.",
        note: "Security plugins sometimes block /.well-known/. If the address returns 403, allow it in the plugin's settings.",
      },
      {
        name: "Vercel / Next.js",
        where: "Put the file at public/.well-known/security.txt and redeploy.",
      },
      {
        name: "Netlify",
        where: "Put the file at .well-known/security.txt inside your publish folder (for example public/ or dist/) and redeploy.",
      },
      {
        name: "Shopify",
        note: "Shopify themes can't serve files under /.well-known/. Publish your security contact on a page and add a URL redirect from /.well-known/security.txt to it (Online Store → Navigation → URL redirects). Many tools follow it, but the plain file is the standard.",
      },
    ],
  },
  "no-spf": {
    searchTitle: "No SPF Record Found? How to Set Up SPF for Your Domain",
    whatIs:
      "SPF (Sender Policy Framework) is a TXT record in your domain's DNS that lists the services allowed to send email as you, such as Google Workspace, Microsoft 365 or your newsletter tool. Receivers check it on every message. \"No SPF record found\" means your domain has none, so spoofed mail is harder to spot and your real mail is more likely to land in spam. Gmail and Yahoo require SPF or DKIM from every sender.",
    seenAs: ["No SPF record found", "spf=none in the email headers", "550-5.7.26 … Gmail requires all senders to authenticate with either SPF or DKIM", "SPF record missing"],
    platforms: SPF_TABS,
  },
  "spf-open": {
    searchTitle: "SPF Record Ends in +all? How to Fix It Without Breaking Email",
    whatIs:
      "The last part of an SPF record says what to do with mail from servers not on the list. +all means \"let them all pass\", so any server in the world can send mail as your domain and still pass SPF. The fix is to list every service that really sends your mail, then end the record with ~all (soft fail) and later -all (fail). ?all (neutral) is nearly as weak as +all.",
    seenAs: ["SPF record allows any server (+all)", "SPF record is too permissive", "SPF uses +all"],
    platforms: SPF_TABS,
  },
  "no-dmarc": {
    searchTitle: "No DMARC Record Found? How to Set Up DMARC Step by Step",
    whatIs:
      "DMARC is a TXT record at _dmarc.yourdomain.com that tells receivers what to do with mail that claims to be from you but fails SPF and DKIM: deliver it, send it to spam, or reject it. It also asks them to email you daily reports of who is sending as your domain. Gmail and Yahoo require a DMARC record from bulk senders, and p=none is enough to start.",
    seenAs: ["No DMARC record found", "550-5.7.26 Unauthenticated email … blocked by the sender's DMARC policy", "DMARC record missing", "dmarc=fail in the email headers"],
    platforms: [
      {
        name: "Any DNS host",
        where: "Add a TXT record. Name/Host: _dmarc. Value:",
        code: DMARC_RECORD,
        note: "Swap in a mailbox you read. Reports are XML files; a free DMARC report reader makes them readable.",
      },
      {
        name: "Cloudflare",
        where: "Dashboard → your domain → DNS → Records → Add record. Type: TXT, Name: _dmarc, Content:",
        code: DMARC_RECORD,
        note: "Cloudflare's free DMARC Management (under Email) can create the record and read the reports for you.",
      },
      { name: "GoDaddy", where: "My Products → your domain → DNS → Add New Record. Type: TXT, Name: _dmarc, Value:", code: DMARC_RECORD },
      { name: "Namecheap", where: "Domain List → Manage → Advanced DNS → Add New Record → TXT Record. Host: _dmarc, Value:", code: DMARC_RECORD },
      { name: "Squarespace", where: "Domains → your domain → DNS → Custom records → Add record. Type: TXT, Host: _dmarc, Data:", code: DMARC_RECORD },
    ],
  },
  "dmarc-none": {
    searchTitle: "DMARC Policy Not Enabled (p=none)? How to Move to Quarantine and Reject",
    whatIs:
      "A DMARC record with p=none only watches: mail that fails SPF and DKIM is still delivered, so scammers can keep emailing in your name. Scanners report \"DMARC quarantine/reject policy not enabled\". The fix is to read your DMARC reports, make sure every real sender passes, then change the policy to p=quarantine (failing mail goes to spam) and finally p=reject (it isn't delivered).",
    seenAs: ["DMARC quarantine/reject policy not enabled", "DMARC policy is p=none", "DMARC is in monitoring mode only"],
    platforms: [
      {
        name: "Stage 1: quarantine a quarter",
        where: "Edit the TXT record at _dmarc. pct=25 applies the policy to a quarter of failing mail.",
        code: "v=DMARC1; p=quarantine; pct=25; rua=mailto:dmarc-reports@yourdomain.com",
      },
      {
        name: "Stage 2: quarantine all",
        where: "After a week or two of clean reports:",
        code: "v=DMARC1; p=quarantine; pct=100; rua=mailto:dmarc-reports@yourdomain.com",
      },
      {
        name: "Stage 3: reject",
        where: "When quarantine reports stay clean for a few weeks:",
        code: "v=DMARC1; p=reject; rua=mailto:dmarc-reports@yourdomain.com",
        note: "Keep the rua address so reports keep coming; a new tool that sends as you will show up there first.",
      },
    ],
  },
  "no-dkim": {
    searchTitle: "DKIM Not Set Up? How to Enable DKIM in Google Workspace, Microsoft 365 & More",
    whatIs:
      "DKIM (DomainKeys Identified Mail) adds a digital signature to every email you send. Receivers check it against a public key published in your DNS, under a name like google._domainkey.yourdomain.com. A pass proves the message came from your domain and wasn't changed. Unlike SPF, DKIM survives forwarding, which is why DMARC works best when DKIM is on for every service that sends as you.",
    seenAs: ["No DKIM signature found", "dkim=none in the email headers", "DKIM not configured", "550-5.7.26 … authenticate with either SPF or DKIM"],
    platforms: [
      {
        name: "Google Workspace",
        where: "Admin console → Apps → Google Workspace → Gmail → Authenticate email → Generate new record (2048-bit, selector google).",
        code: "Name/Host: google._domainkey\nType: TXT\nValue: v=DKIM1; k=rsa; p=MIIBIjANBgkq… (copy the full value from the Admin console)",
        note: "Once the record is live (allow up to 48 hours), come back and click Start authentication.",
      },
      {
        name: "Microsoft 365",
        where: "Microsoft Defender portal → Email & collaboration → Policies & rules → Threat policies → Email authentication settings → DKIM → your domain.",
        code: "Name/Host: selector1._domainkey   Type: CNAME   Value: (shown in the Defender portal)\nName/Host: selector2._domainkey   Type: CNAME   Value: (shown in the Defender portal)",
        note: "After both CNAMEs resolve, turn on \"Sign messages for this domain with DKIM signatures\".",
      },
      {
        name: "Zoho Mail",
        where: "Mail Admin Console → Domains → your domain → Email Configuration → DKIM → Add a selector.",
        code: "Name/Host: <your selector>._domainkey\nType: TXT\nValue: v=DKIM1; k=rsa; p=… (copy from Zoho)",
        note: "Return to the DKIM page and click Verify, then enable the selector.",
      },
      {
        name: "SendGrid",
        where: "Settings → Sender Authentication → Authenticate Your Domain.",
        code: "Name/Host: s1._domainkey   Type: CNAME   Value: (shown by SendGrid)\nName/Host: s2._domainkey   Type: CNAME   Value: (shown by SendGrid)",
        note: "SendGrid also gives you a CNAME for the return path. Add all three, then click Verify.",
      },
      {
        name: "Mailchimp",
        where: "Account → Domains → Authenticate next to your domain.",
        code: "Name/Host: k2._domainkey   Type: CNAME   Value: dkim2.mcsv.net\nName/Host: k3._domainkey   Type: CNAME   Value: dkim3.mcsv.net",
        note: "Mailchimp also asks for a DMARC record if you don't have one.",
      },
    ],
  },
  "no-dnssec": {
    searchTitle: "DNSSEC Not Enabled? How to Turn On DNSSEC at Your DNS Host and Registrar",
    whatIs:
      "DNSSEC adds digital signatures to your domain's DNS records, so resolvers can check that an answer, such as your website's IP address or mail server, really came from your DNS host and wasn't forged. Turning it on takes two parts: your DNS host signs the zone, and your registrar publishes a DS record that links to it. Many hosts, including Cloudflare, do the first part in one click.",
    seenAs: ["DNSSEC is not enabled", "DNSSEC not configured", "No DS records found", "Domain is not DNSSEC signed"],
    platforms: [
      {
        name: "Cloudflare",
        where: "Dashboard → your domain → DNS → Settings → DNSSEC → Enable DNSSEC. Cloudflare then shows the DS record.",
        note: "If Cloudflare is also your registrar, the DS record is added for you. Otherwise copy it to your registrar.",
      },
      {
        name: "GoDaddy",
        where: "If GoDaddy hosts your DNS, DNSSEC is part of its Premium DNS add-on. If your DNS is elsewhere: My Products → your domain → DNS → DNSSEC → Add, then paste the DS record from your DNS host.",
      },
      {
        name: "Namecheap",
        where: "Domain List → Manage → Advanced DNS → DNSSEC. With Namecheap's own DNS, switch it on. With DNS elsewhere, add the DS record values (key tag, algorithm, digest type, digest) from your DNS host.",
      },
      {
        name: "AWS Route 53",
        where: "Hosted zones → your zone → DNSSEC signing → Enable DNSSEC signing (it creates a key-signing key in AWS KMS), then View information to create DS record, and add it at your registrar.",
      },
      {
        name: "Google Cloud DNS",
        where: "Cloud DNS → your zone → DNSSEC: On. Then open Registrar setup to see the DS record and add it at your registrar.",
      },
      {
        name: "Registrar (DS record)",
        where: "Wherever your domain is registered, find the DNSSEC or DS records section and add the values your DNS host gives you:",
        code: "Key tag: 2371\nAlgorithm: 13 (ECDSAP256SHA256)\nDigest type: 2 (SHA-256)\nDigest: (the long value from your DNS host)",
        note: "The numbers above are an example. Paste your own values exactly.",
      },
    ],
  },
  "no-caa": {
    searchTitle: "No CAA Record? How to Add a CAA DNS Record (Let's Encrypt, Google & More)",
    whatIs:
      "A CAA (Certification Authority Authorization) record is a DNS record that lists which certificate authorities may issue HTTPS certificates for your domain. Authorities must check it before issuing, and refuse if they aren't listed. That stops a mistaken or fraudulent certificate being issued by anyone else. You add one line per authority you use, such as 0 issue \"letsencrypt.org\", and subdomains inherit it.",
    seenAs: ["No CAA record", "CAA record missing", "DNS CAA not configured"],
    platforms: [
      {
        name: "Any DNS host",
        where: "Add a CAA record on the root domain (Name/Host: @) for each authority you use. Common values:",
        code: '0 issue "letsencrypt.org"      (Let\'s Encrypt)\n0 issue "pki.goog"             (Google Trust Services)\n0 issue "digicert.com"         (DigiCert)\n0 issue "sectigo.com"          (Sectigo)\n0 issue "amazon.com"           (AWS Certificate Manager)\n0 iodef "mailto:security@yourdomain.com"',
        note: "Keep only the lines for authorities you actually use. Add issuewild with the same value if you have a wildcard certificate.",
      },
      {
        name: "Cloudflare",
        where: "Dashboard → your domain → DNS → Records → Add record. Type: CAA, Name: @, Tag: Only allow specific hostnames, CA domain name: letsencrypt.org.",
        note: "On proxied domains, Cloudflare automatically adds the authorities its own edge certificates need once you add any CAA record.",
      },
      {
        name: "Vercel",
        where: "Vercel issues certificates with Let's Encrypt. At your DNS host, add:",
        code: '0 issue "letsencrypt.org"',
      },
      {
        name: "Netlify",
        where: "Netlify issues certificates with Let's Encrypt. At your DNS host (or Netlify DNS → your domain → Add new record → CAA), add:",
        code: '0 issue "letsencrypt.org"',
      },
      {
        name: "GoDaddy",
        where: "My Products → your domain → DNS → Add New Record. Type: CAA, Name: @, Flags: 0, Tag: issue, Value: your authority, for example letsencrypt.org.",
      },
    ],
  },
};

/** Every guide's search layer: security and email here, the other areas in guides-search-more.ts. */
export const GUIDE_SEARCH: Record<string, GuideSearch> = { ...GUIDE_SEARCH_CORE, ...GUIDE_SEARCH_MORE };
