# Pagelyt code map

This is a quick lookup of where things live, so you don't have to search the whole tree. Paths are relative to `web/`. Update this file whenever you add, move or rename a file.

**Stack:**
- Next.js 16 (App Router; see AGENTS.md, since APIs differ from older versions) with React 19.
- Runs on Cloudflare Workers through OpenNext (`wrangler.jsonc`, `open-next.config.ts`).
- Supabase handles Auth (GoTrue) and the database (PostgREST with RLS).
- Resend sends email.

**Commands:**

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run dev:mock` | Runs against a fake in-memory Supabase and Resend (`scripts/`) |
| `npm run lint` | ESLint |
| `npx tsc --noEmit` | Type check |
| `npm run cf:deploy` | Build and deploy to Cloudflare |

Tests sit next to the code as `lib/**/*.test.ts`. Run them all with `node --import ./scripts/test-resolve.mjs --experimental-strip-types --test "lib/**/*.test.ts"` (`scripts/test-resolve.mjs` adds the missing `.ts` extensions and the `@/` alias). The Claude preview servers are configured in `../.claude/launch.json`.

**Docs:**
- `DEPLOY.md`: secrets, environment variables, the email switch and the deploy steps.
- `../product_roadmap.md`: product positioning and roadmap.
- `../admin_panel.md`: design of the admin panel.

---

## Scan engine (`lib/scan/`)

A scan runs as short stages, one HTTP request each, because a Worker request has only about 50 subrequests. `index.ts` defines `advanceScan`. Every scan start (`POST /api/scan`) opens `/dashboard/<id>` straight away. The dashboard's live view drives the stages through `lib/run-scan.ts` (`stepScan`), which calls `POST /api/scan/[id]/step`. Each step returns `areas`: the area scores that are already final (see `AREA_DONE_AT`).

| File | Key exports | Purpose |
|---|---|---|
| `index.ts` | `advanceScan`, `checkUrl`, `ScanError`, `Progress` | Stage orchestrator |
| `labels.ts` | `STAGE_LABELS`, `TOTAL_STAGES`, `AREA_DONE_AT` | Stage names, and after how many stages each area's score is final (client-safe) |
| `types.ts` | `ScanResult`, `Finding` (optional `pages`: every affected page, as a `PageTable`), `evidenceText` (full evidence for copy/CSV), `Severity`, `ModuleKey`, `MODULE_NAMES`, `Vitals`, `CrawlSummary` (optional `stop`: a `CrawlStop` saying why the crawl stopped), `DomainInfo`, `ChangeInfo` | Shared scan types |
| `fetcher.ts` | `safeFetch`, `normaliseUrl`, `isPrivateIp` | Edge-safe fetch with SSRF guards; the `range` option sends a Range header and skips the body |
| `html.ts` | `lighten`, `loadFast` | Cheap parsing for crawl/image reads: empties non-JSON-LD inline scripts and parses with htmlparser2 (~3x less CPU than parse5); keeps heavy pages under the Worker CPU limit |
| `checks.ts` | `runChecks`, `Ctx` | Main static page checks (robots, meta, SEO and more) |
| `checks-extra.ts` | `extraChecks` | ARIA and keyboard, content and privacy checks |
| `seo-deep.ts` | `schemaFindings`, `hreflangChecks`, `paginationChecks`, `crawlDeepFindings` | Structured data, hreflang and pagination |
| `crawl.ts` | `crawlBatch` (also returns `missed`: pages that didn't answer in time), `crawlQueue` (`{ queue, found }`), `crawlSummary`, `crawlFindings`, `MAX_PAGES` | Multi-page crawl. `index.ts` records pages found, homepage links, unvisited links, timeouts and the sitemap kind (none / index / list) into `crawl.stop`; `crawl` is now kept even for a one-page crawl |
| `crawl-why.ts` | `crawlWhy`, `CRAWL_LIMIT`, `CRAWL_WAIT_S` | Browser-safe: why the crawl stopped and what would find more pages (exact for newer scans, a best guess for older ones). Used by `CrawlWhyPanel` |
| `images.ts` | `imageList`, `ownScripts`, `imagesInCode`, `probeImages`, `mergeRendered`, `imageFindings` | Image audit: images from the homepage HTML (lazy-load attributes before placeholder `src`, srcset, `<picture>`, `<noscript>`, backgrounds, preloads); when the HTML has fewer than `FEW_IMAGES` (a JavaScript-built app), stagePage also reads up to 3 of the site's own script files for image paths. Up to 16 are checked with a one-byte ranged GET (size from Content-Range; a non-image reply, such as an app's HTML fallback, counts as missing); `imagesIn` also runs on every crawled page (`crawl.ts`), so the count covers the whole crawl (up to 600) and `spreadSample` picks 24 more to check, spread across pages, during the PageSpeed stage; plus the images Lighthouse saw on the rendered homepage. Each checked image records the `page` it was on (Images panel: Found on) |
| `sitemap-existing.ts` | `existingSitemap` | URLs a site already lists in its sitemaps (robots.txt Sitemap lines, then /sitemap.xml; indexes followed one level). Used by the sitemap generator and the Search Console indexing check, because a scan crawls only 30 pages |
| `guides-extra.ts` | `GUIDE_EXTRA`, `guidesForArea`, `guidesForTool` | The part of each fix guide that is its own: time, common mistakes, two questions, hand-picked related guides. Shown on `/fix/[id]` (with FAQ markup); `guidesForArea` / `guidesForTool` feed the "Fix guide" cards that `TopicLinks` shows on blog, feature and tool pages. Tested in `guides-extra.test.ts` |
| `tech-catalog.ts` | `TECH_CATALOG` | Grouped list of every technology the scan can detect, shown in the dashboard "What we detect" modal (keep in step with `RULES` in `extras.ts`) |
| `extras.ts` | `domainIntel`, `exposedFiles`, `securityTxt`, `checkLinks`, `detectTech` | DNS and email records, domain expiry, broken links, tech stack |
| `vitals.ts` | `fetchVitals`, `vitalsFindings`, `Shot`, `RenderedImage` | Core Web Vitals through the PageSpeed Insights API; also returns the images and the script files the rendered page loaded (`network-requests`; scripts feed Code security) |
| `a11y.ts` | `parseA11y`, `a11yFindings` | Lighthouse accessibility (axe) results |
| `code.ts` | `codeInput`, `pickScripts`, `codeFindings`, `libsFromUrl`, `libsFromBody`, `findSecrets`, `mask`, `riskyIn`, `sourceMapOf`, `isOwn`, `MAX_CODE_FILES`, `MAX_FILE_BYTES` | Code security area (`code`, weight 1.2, all plans): basic checks of what browsers receive, URL only. Stage 1 gathers the HTML side (`codeInput`: script srcs, CDN files without SRI, inline scripts, inline handlers, CSP, forms posting to http); stage 7 (`stageCode` in index.ts) reads up to 8 of the scripts the rendered page loaded (Lighthouse list, HTML fallback; own files first) and `codeFindings` reports old libraries with CVEs, secret keys (own files only, masked; public browser keys skipped), source maps (comment only, never fetched), missing SRI, eval/document.write/inline handlers and DOM XSS only when there is no CSP, and http form actions. Stores `result.code` (`CodeSummary`). Tests in `code.test.ts` |
| `code-libs.ts` | `LIBS`, `affected`, `cmpVersion`, `Lib`, `LibRule` | Bundled list of about 20 browser libraries with known CVEs (jQuery, jQuery UI, Bootstrap, AngularJS, Lodash, DOMPurify…): URL and banner patterns, affected version ranges, fixed version, end-of-life lines |
| `wcag.ts` | `CRITERIA`, `criteriaOf`, `wcagTag`, `testedCriteria`, `wcagSummary`, `criterionUrl`, `wcagCsvRows`, `WCAG_NEW_UNTIL` | Client-safe. WCAG 2.2 A/AA criteria, mapped from finding ids (static checks and Lighthouse audit ids), so old reports get tagged too. The scan stores `result.wcag.tested`; `wcagSummary` gives each criterion fail / pass (tested, nothing found) / manual |
| `wcag-about.ts` | `WCAG_ABOUT` | Client-safe. A one- or two-sentence plain-English meaning for each of the 55 WCAG 2.2 A/AA criteria, shown in the dashboard checklist table |
| `visual.ts` | `visualDiff`, `textDiff`, `compareSnapshots`, `isBigChange`, `defacementChecks` | Visual change and defacement monitoring |
| `score.ts` | `scoreModules`, `overallScore`, `finishedAreas`, `WEIGHTS`, `PENALTY`, `findingKey` | Scoring, including the area scores so far in a running scan (client-safe) |
| `effort.ts` | `effortOf`, `quickWins` | Effort to fix each finding, and "quick wins" |
| `guides.ts` | `GUIDES`, `GUIDE_AREAS`, `GUIDE_ORDER` | Fix guides keyed by finding id (why, steps, verify, dev snippet, tool link); area order and display order for `/fix` |
| `history.ts` | `siteHistory`, `previousSnap`, `toSnap` | Score history per saved site |
| `alerts.ts` | `alertAfterScan` | Emails the owner when the score drops, a new high-severity issue appears, or the site changes |
| `store.ts` | `live`, `rest`, `createScan`, `getScanRow`, `updateScan`, `inviteLocked` (an admin’s shared scan nobody has signed in to), `saveLead`, `claimScansByEmail`, `saveSite`, `dueSites`, `scheduleSiteScan`, `setScanFixed`, `rateLimit` | Scans, leads and sites storage (Supabase REST) |
| `store-ext.ts` | `getPlan`, `canWhiteLabel`, `canTrackAi`, `BILLING_ON`, `getBrand`, `createShare`, `getShare`, `loadSharedReport`, AI prompt and run functions | White-label sharing, plan checks and AI visibility data |
| `agency.ts` | `getAccount`, `setAccountType`, `isPaid`, `sitesOverview`, `createComparison`, `getComparison` | Agency account type, multi-site overview, competitor comparisons |
| `admin.ts` | `startSiteRescan`, `runSiteAi`, `adminOverview`, `pingUptime`, `authUsers` | Operator actions (admin panel and cron) |
| `analytics.ts` | `adminAnalytics`, `Analytics`, `UserRow`, `ScanLogRow`, `LeadRow`, `StuckRow`, `FeatureRow` | Admin usage numbers for 7/30/90 days or all time (`days` 0), plus the rows behind them (users, scan log, leads, stuck sign-ups, feature use) |
| `admin-data.ts` | `adminWebsites`, `adminHostDetail`, `adminInvites` | Admin lists: every scanned website with its emails and latest score, one website’s area scores and past scans, and the scans admins made to share |
| `report-props.ts` | `reportProps`, `ReportProps`, `teaserOf`, `Teaser` | What `Dashboard` needs for a finished report (shared by the report page and `/api/admin/report`), and the scores-only teaser of a shared scan |
| `tools-context.ts` | `toolContext`, `TOOL_FIXES` | Data the free tools pre-fill from a scan |

## Free tool checks (`lib/tools/`)

| File | Key exports | Purpose |
|---|---|---|
| `robots.ts` | `parseRobots`, `robotsVerdict`, `pathMatches`, `robotsPath` | RFC 9309 robots.txt parsing and matching (no regex, so hostile patterns stay fast). Runs on the server and in the browser. Tests in `robots.test.ts` |
| `ai-bots.ts` | `AI_BOTS`, `checkAiBots` | 14 AI crawlers: robots.txt verdict, plus a request with each bot's user agent compared with a normal browser request |
| `hreflang.ts` | `checkHreflang` | Language codes, then opens up to 12 alternates for status, return links and canonicals |
| `domain-age.ts` | `cleanDomain`, `domainAge` | Registration, expiry and registrar from RDAP (rdap.org) |
| `limits.ts` | `BULK_SCHEMA`, `SITEMAP`, `SITEMAP_RENDER` | Free and paid limits and batch sizes for the bulk tools (shared by the API and the browser). `SITEMAP_RENDER` caps pages loaded in a real browser for JavaScript-built sites |
| `bulk-schema.ts` | `checkSchemaPage`, `schemaOf`, `SchemaPage` | One page's JSON-LD: types, invalid blocks, microdata count, and missing fields by the scan's rules (`schemaIssues`) |
| `sitemap.ts` | `existingSitemap`, `crawlPages`, `renderPages`, `CrawledPage` | Reads the current sitemap (robots.txt lines, then /sitemap.xml; indexes one level deep), and crawls one batch of pages, deciding if each belongs in a sitemap (not a redirect, error, noindex or canonicalised page) (`judge`). `renderPages` does the same in one Browser Rendering session, collecting links that only exist after JavaScript runs (`/api/tools` `sitemap-render`) |
| `sitemap-xml.ts` | `sitemapXml` | Builds sitemap.xml text in the browser (loc and lastmod only) |
| `rendered.ts` | `compareHtml`, `RenderReport` | Pure compare of raw and rendered HTML: key SEO tags, word counts and text that only appears after JavaScript. Tests in `rendered.test.ts` |
| `rendered-live.ts` | `compareRendered` | Fetches the raw HTML and renders the page with Browser Rendering (images, media and fonts skipped), then `compareHtml` |

## AI visibility (`lib/ai/`)

| File | Purpose |
|---|---|
| `providers.ts` | `PROVIDER`, `isTracked`, `configuredProviders`, `askChatGpt`: AI visibility asks ChatGPT only (OpenAI Responses API with web search), on when `OPENAI_API_KEY` is set (or, in dev-mock, `OPENAI_MOCK_URL`, whose fake OpenAI answers). Older runs from other providers are hidden |
| `parse.ts` | `parseOpenAI`: turns the OpenAI response into `{answer, citations}` |
| `analyse.ts` | `analyse`, `visibilityScore`: was the brand named or cited, and at what rank |
| `run.ts` | `runPrompts`: asks ChatGPT every prompt and stores the runs |
| `chat-knowledge.ts` | Pure: `rankDocs` (keyword match of guides and blog posts), `reportBrief` (report as text for the model), `cleanTurns`, `CHAT_LIMITS`. Tests in `chat-knowledge.test.ts` |
| `chat-store.ts` | Saved Ask Pagelyt chats (`chat_threads`, `chat_messages`): `listThreads`, `getThread`, `createThread`, `touchThread`, `deleteThread`, `listMessages`, `addMessage`, `deleteMessage`, `setFeedback`, `titleFrom`, `validUuid`. In-memory fallback without Supabase |
| `chat.ts` | Pagelyt Assistant: `buildInstructions` (scope rules, report, source index, best-matching sources), `streamAnswer` (OpenAI streaming to plain text), `chatModel` (`OPENAI_CHAT_MODEL`, default `gpt-5`) |

## Google integrations (`lib/google/`)

Search Console, Analytics (GA4) and Google Ads. Setup and design notes in DEPLOY.md (Google integrations).

| File | Key exports | Purpose |
|---|---|---|
| `crypto.ts` | `sealToken`, `openToken`, `makeState`, `readState`, `pkceChallenge`, `signPrint`, `readPrint` | Server only. AES-GCM for stored refresh tokens, the signed OAuth `state` (product `p`: gsc, ga4 or ads; PKCE verifier derived from it) and the 15-minute print pass that lets `/print/[id]?g=` show the Analytics and Google Ads sections, keyed from `GOOGLE_TOKEN_KEY`. Tests in `crypto.test.ts` |
| `oauth.ts` | `SCOPES`, `googleOn`, `authUrl`, `exchangeCode`, `refreshAccess`, `revoke`, `gJson`, `GoogleError`, `gUrl` | Server only. OAuth web flow with incremental consent, and fetch for Google APIs. `GOOGLE_MOCK_URL` sends every call to the dev mock |
| `gsc.ts` | `listProperties`, `matchProperty`, `fetchGsc`, `ranges` | Server only. Search Analytics (28 days and the 28 before: pages, query+page, dates, totals) and URL Inspection in batches: `candidates` (homepage, busiest pages, pages with issues, then every crawled page, up to 500) and `inspectNext` (15 never-checked pages per refresh, in groups of 5 within a 20-second budget, earlier answers kept, then re-checks non-indexed ones) |
| `gsc-insights.ts` | `GscData` (`inspectTotal` = pages known to ask Google about), `Traffic`, `pageKey`, `trafficFor`, `trafficMap`, `byTraffic`, `strikingDistance`, `lowCtr`, `drops`, `findingsOn`, `notIndexed`, `gscBrief` | Client-safe. The cached data shape and every calculation on it (clicks per finding, near page one, low click rate, drops, the assistant's summary). Tests in `gsc-insights.test.ts` |
| `ga4.ts` | `listGa4Properties`, `matchGa4Property`, `fetchGa4`, `ga4Ranges` | Server only. GA4 Admin API (properties, web streams to match the site) and one Data API `batchRunReports` (totals, daily, pages, channels, page × channel; 28 days and the 28 before) |
| `ga4-insights.ts` | `Ga4Data`, `Ga4Ai`, `Ga4Insight`, `gaPath`, `visitsFor`, `visitsMap`, `byVisits`, `ga4Drops`, `findingsOnPath`, `lowEngagement`, `channelRows`, `ga4Brief` | Client-safe. Analytics data shape and calculations (visits per finding, drop detective, low engagement, channels, the assistant's summary). Tests in `ga4-insights.test.ts` |
| `ga4-ai.ts` | `analyseGa4`, `analyseOn`, `analysePrompt`, `cleanInsights`, `askJson`, `SCHEMA`, `schemaFor`, `FORMAT`, `cleanList`, `ga4PagesTable` | Server only. "Analyse with AI": OpenAI Responses API with a strict JSON schema (`chatModel()`), reply re-checked so only real paths and finding ids stay (max 6). `FORMAT` / `schemaFor` / `cleanList` are the insight format all four analyses share: key metric (`METRICS` in ga4-insights), current number (`now`), estimated gain, 2–3 `steps`, pages and findings (plus `sources` for the combined one), biggest gain first; old cached insights with only `action` still show. `OPENAI_MOCK_URL` for the dev mock. Tests in `ga4-ai.test.ts` | Each insight also carries a step-by-step `plan` (4 to 7 steps: title, how, example wording) plus `time`, `effort` and `check`; insights cached before this have only `steps`.
| `ads.ts` | `adsOn`, `AdsTokenError`, `AdsAccount`, `listAdsAccounts`, `matchAdsAccount`, `fetchAds` | Server only. Google Ads REST API (GAQL `googleAds:search`, no developer token: access comes from the OAuth client's Cloud project, version from `GOOGLE_ADS_API_VERSION`, default v26): accessible accounts plus manager clients, the account whose ads land on the site, and 7 queries for the 28-day numbers (totals by day, campaigns, landing pages, keywords with landing-page rating, ad final URLs, search terms). Read only |
| `ads-insights.ts` | `AdsData`, `AdsAi`, `AdsInsight`, `AdSpend`, `money`, `cpa`, `cpc`, `spendFor`, `spendMap`, `findingsOnUrl`, `landingHealth`, `weakLanding`, `paidOrganicOverlap`, `organicValue`, `campaignRows`, `wastedTerms`, `adsBrief` | Client-safe. Ads data shape and calculations (spend on pages with issues and per finding, below-average landing pages, paid vs organic top 3, organic clicks priced as ads, wasted searches, the assistant's summary). Tests in `ads-insights.test.ts` |
| `gsc-ai.ts` | `GscAi`, `analyseGsc`, `gscPrompt`, `cleanGscInsights` | Server only. "Analyse with AI" on the Search Console tab (reuses `askJson`), checked so only real page paths and finding ids stay; cached as `gsc_ai`. Tests in `gsc-ai.test.ts` |
| `ads-ai.ts` | `analyseAds`, `adsPrompt`, `cleanAdsInsights`, `adsLandingTable` | Server only. "Analyse with AI" on the Ads tab (reuses `askJson`), checked so only real landing paths and finding ids stay. Tests in `ads-ai.test.ts` |
| `all-ai.ts` | `AllAi`, `AllInput`, `allBasis`, `productsIn`, `journeyTable`, `allPrompt`, `cleanAllInsights`, `analyseAll` | Server only. The Combined AI insights: two or more connected products read together through the PAGE JOURNEY table (per path: search clicks and position, visits and engaged share, ad spend and conversions, report issues). Cached as `all_ai`; `basedOn` is `allBasis` (each product's fetch time), so it shows as out of date when any of them refreshes. Tests in `all-ai.test.ts` |
| `store.ts` | `canUseGoogle`, `getConnection`, `saveConnection`, `disconnect`, `accessFor`, `ownSite`, `siteForHost`, `getLink`, `setGscProperty`, `setGa4Property`, `setAdsAccount`, `getCache`, `putCache`, `refreshGsc`, `refreshGa4`, `refreshAds`, `isStale`, `STALE_MS` | Server only. `google_connections`, `google_links`, `google_cache` (migrations 0010–0013; cache sources gsc, ga4, ads with `_7` / `_90` date windows, plus gsc_ai, ga4_ai, ads_ai, all_ai (0019); setting any property deletes all_ai) and the 24-hour refresh; `refreshGsc` / `refreshGa4` / `refreshAds` take `days` (7, 28 or 90) |

## Auth, ownership, limits (`lib/`)

| File | Key exports | Purpose |
|---|---|---|
| `analytics.ts` | `track`, `trackPageView`, `readConsent`, `saveConsent`, `openCookieSettings`, `GA_ID`, `dl`, `pageInfo`, `pushPageContext`, `pushScanContext`, `hashId`, `GTM_ID` | GA4 for our own site behind Consent Mode v2 (`NEXT_PUBLIC_GA_ID`, `pl_consent` cookie); no-op on /admin and /print. Also the dataLayer: `page_context` (page type/section/slug, referrer, user logged_in + hashed id + account age, consent, device/theme) on each route, and `scan_context` (score, band, issue counts, area scores) from the dashboard. No PII. `NEXT_PUBLIC_GTM_ID` loads Google Tag Manager beside gtag.js (same consent defaults; GA4 stays gtag-only) |
| `auth.ts` | `userFromRequest`, `adminFromRequest`, `isAdmin`, `verifyTurnstile`, `clientIp`, `AuthUser` | Server-side auth helpers (Bearer token) |
| `gotrue.ts` | `signUp`, `signInWithPassword`, `verifyEmailCode`, `verifyRecoveryCode`, `setPassword`, `resendConfirmation`, `recover`, `exchangeCode`, `userWithIdentities`, `deleteUser`, `updateUserMeta`, `OAuthUser`, `reply`, `NO_STORE` | Supabase Auth calls. `recover` returns `"sent" \| "limited" \| "failed"` and logs Supabase's status and error code. `exchangeCode` swaps a Google/GitHub PKCE code for a session; `deleteUser` / `updateUserMeta` use the admin API (service key) |
| `oauth.ts` | `startOAuth`, `takePending`, `enabledProviders`, `PROVIDER_NAMES`, `Provider`, `OAuthPending` | Browser: "Continue with Google / GitHub" with hand-made PKCE (the shared client stays on the implicit flow the email links use). Keeps the verifier and what the person was doing (`next`, `scanUrl`, `intent`) in sessionStorage. Buttons show only for providers in `NEXT_PUBLIC_OAUTH_PROVIDERS` |
| `session-age.ts` | `SESSION_DAYS` (7), `sessionFresh`, `signedInAt` | Hard 7-day session limit |
| `supabase-browser.ts` | `supabaseBrowser` | Browser client (anon key) |
| `use-signed-in.ts` | `useSignedInUser`, `useSignedIn`, `firstName` | Client hook for the signed-in user |
| `use-latest-report.ts` | `useLatestReport`, `fetchLatestReport` | Client hook for the signed-in person's newest report (one shared request per page view) |
| `pending.ts` | `rememberVerifyEmail`, `useVerifyEmail`, `adoptSession`, `claimAndFindReport` | Browser helpers for the email-code flow |
| `ticket.ts` | `issueTicket`, `checkTicket` | Short-lived proof that the visitor passed the human check |
| `validate.ts` | `checkName`, `checkEmail`, `checkPassword`, `checkCode`, `checkLead`, `LIMITS` | Input rules (pure; shared by client and server) |
| `disposable.ts` | `isDisposable` | Blocklist of throwaway email domains |
| `domain.ts` | `rootDomain` | Registrable root domain, the unit a site is owned by |
| `owners.ts` | `ownerOf`, `claimDomain`, `setOwner`, `confirmOwner`, `claimToken`, `dropClaims` | One owner per site (`site_owners`, `site_claims`) |
| `ownership-proof.ts` | `provesOwnership`, `META_NAME` | Ownership proof via a meta tag or DNS TXT record |
| `ratelimit.ts` | `guard`, `digest`, `LIMITS`, `Rule` | Rate limits for auth, email and the tools (`tool`, `toolBatch` for batched tools, `render` for Browser Rendering, `renderBatch` for sitemap rendering batches) |
| `email.ts` | `emailsOn`, `sendEmail` (with attachments), `headerName`, `escapeHtml`, `notifyPasswordChanged`, `whenText`, `sendBookingToVisitor`, `sendBookingToFounder` | Resend; on only when `EMAILS_ON=1` and `RESEND_API_KEY` are set. Booking emails carry an `.ics` file |
| `booking.ts` | `BookingSettings`, `Booking`, `Block`, `DEFAULT_SETTINGS`, `sessionOf`, `zoned`, `dayIn`, `tzOffset`, `freeSlots`, `checkSettings`, `availability`, `getSettings`, `saveSettings`, `listBlocks`, `setBlock`, `listBookings`, `getBooking`, `insertBooking`, `updateBooking`, `newToken`, `sameToken`, `bookingIcs` | Consultation booking: weekly hours (default every day 9:00–22:00 IST), notice, horizon and buffer, free 30-minute-step slots, storage (`booking_settings`, `booking_blocks`, `bookings`; in memory without Supabase) and the calendar file. Tests in `booking.test.ts` |
| `requests.ts` | `checkRequest`, `saveRequest`, `listRequests`, `setRequestStatus` | Consultation and contact requests |
| `pdf.ts` | `renderPdf`, `withBrowser`, `openForHtml`, `NoBrowser` | Server PDF through Cloudflare Browser Rendering (opens `/print/[id]`). `withBrowser` reuses an idle browser session when one is free (else launches one kept warm for 60 s) and closes the pages it opened. `openForHtml` loads a page for its HTML with images, fonts, CSS and trackers blocked, waiting at most a couple of seconds after load (raw vs rendered, sitemap render) |
| `download-pdf.ts` | `downloadPdf`, `preparePdf`, `fullReportPrintUrl` | Client: fetch the PDF (`preparePdf` starts it when the Export menu opens; the click reuses it), or fall back to printing (`printUrl`: the dashboard opens `/print/[id]?auto=1`, so every issue is in it; `&g=` adds the owner's Analytics section) |
| `run-scan.ts` | `beginScan` (start only; `fresh` skips the 10-min cache), `runScan`, `stepScan` (callback gets `StepInfo` with `areas`) | Starts scans and drives their stages from the browser |

## MCP server (`lib/mcp/`)

Customers connect AI apps to their own account at `/api/mcp` in one of two ways. Claude.ai, ChatGPT and other connector apps use OAuth: they find us from the 401, register themselves and send the person to `/oauth/authorize` to approve. Claude Code, Cursor, VS Code and Claude Desktop (through mcp-remote) can instead use a personal API key. Both give the same access (read + start scans) and limits on every plan.

| File | Key exports | Purpose |
|---|---|---|
| `keys.ts` | `newKey`, `hashKey`, `looksLikeKey`, `cleanName`, `listKeys`, `createKey`, `revokeKey`, `userFromKey`, `MAX_KEYS` (10), `ApiKey` | Server only. `pl_` + 43 characters; only the SHA-256 hash and an 11-character `prefix` are stored (`api_keys`, migration 0021). `userFromKey` loads the account through the admin API (`adminUser` in gotrue.ts) and writes `last_used_at` at most every 5 minutes. In-memory without Supabase |
| `tools.ts` | `TOOLS`, `toolByName`, `ToolError`, `hostOf` | The tools: `list_sites`, `get_report`, `get_findings` (area / severity / include_fixed / limit), `get_fix_steps` (from `GUIDES`), `get_google_insights` (cached GSC/GA4/Ads briefs and saved AI insights; never calls Google), `start_scan` (same rules as a signed-in `POST /api/scan`: 10 an hour per account, one owner per domain, admins excepted, 10-minute reuse unless `fresh`), `get_scan_status` (runs one stage per call with `advanceScan`; when done, saves the site to the account like `/api/account/claim`). Only the key owner's reports |
| `server.ts` | `handle`, `isRequest`, `isNotification`, `negotiate`, `PROTOCOL_VERSIONS`, `SERVER_INFO`, `ERR`, `rpcError` | JSON-RPC side: `initialize` (version negotiation, tools capability, instructions), `ping`, `tools/list`, `tools/call` (tool failures come back as `isError` results), empty `resources/list` / `prompts/list`. Tests in `server.test.ts` |
| `oauth.ts` | `authServerMetadata`, `resourceMetadata`, `resourceMetadataUrl`, `mcpResource`, `originOf`, `validRedirect`, `redirectMatches`, `checkAuthorize`, `AuthorizeError`, `OAuthError`, `registerClient`, `getClient`, `approve`, `exchangeCode`, `refreshTokens`, `userFromAccessToken`, `revokeToken`, `listGrants`, `revokeGrant`, `s256`, `ACCESS_TTL`, `REFRESH_TTL` | Server only. OAuth 2.1 server for connectors: public clients only (PKCE S256, no secrets), dynamic registration, `resource` bound to our `/api/mcp` (RFC 8707), `iss` on the redirect. A grant is one app connected to one account (`oauth_grants`); its codes (`mcpcode_`, 10 min, once), access tokens (`plat_`, 1 hour) and refresh tokens (`plrt_`, rotated, 30 days) are stored as SHA-256 hashes in `oauth_tokens`. A code used twice, or a spent refresh token reused after a 2-minute grace, revokes the grant. Apps stay connected until unused for 30 days (an exception to the 7-day browser session). Redirects: https, http on loopback (any port), or an app's own scheme. In-memory without Supabase. Tests in `oauth.test.ts` |
| `oauth-http.ts` | `CORS`, `preflight`, `oauthJson`, `oauthFail`, `readBody` | Shared bits of the OAuth endpoints: CORS for browser-based clients, no-store JSON, RFC error bodies, form or JSON bodies up to 16 KB |

OAuth routes: `/.well-known/oauth-authorization-server` (and `/.well-known/openid-configuration`, same metadata), `/.well-known/oauth-protected-resource/[[...path]]`, `/oauth/register` (POST, 300 an hour per IP), `/oauth/token` (authorization_code and refresh_token; client_id in the body or HTTP Basic; 600 an hour per IP), `/oauth/revoke` (always 200), and the consent page `/oauth/authorize` (`page.tsx` + `consent.tsx`, noindex). The consent page keeps the request in sessionStorage (`pl_oauth_request`), so signing in (`?resume=1`) doesn't lose it, and asks `/api/oauth/authorize` to check, approve or deny. A session the server no longer accepts signs out locally and shows Sign in.

## API routes (`app/api/`)

| Route | Purpose |
|---|---|
| `scan` POST | Start a scan: validation, limits, site-ownership check, lead, row. A finished scan of the same URL from the last 10 minutes is reused, unless `siteId` is given or a signed-in user sends `fresh: true`. A bearer token the server no longer accepts gets 401 `code: "signed_out"` (the homepage then signs out locally and shows the form) |
| `scan/[id]/step` POST | Run the next stage. Returns `{stage, done, label, areas}` |
| `scan/[id]/fixed` PUT | Owner marks findings as fixed |
| `scan/[id]/invite` POST | An admin’s shared scan: marks the link as opened, and gives the report (and the website, if free) to the first signed-in person who is not an admin. Answers `state`: signin, admin, yours, taken, wait, unverified |
| `auth/signup`, `auth/login`, `auth/verify`, `auth/resend` | Sign-up, password sign-in, 6-digit code check, resend the code |
| `auth/forgot`, `auth/reset` | Forgot password: email a 6-digit reset code, then code + new password (signs out other sessions, signs this browser in, emails a notice). `auth/forgot` answers 429 when Supabase rate-limits the email and 503 when it can't send (SMTP not set up), without saying whether the account exists |
| `auth/password` POST | Change password from the account page (current password checked first). With `set: true`, a Google/GitHub-only account adds its first password (allowed once: no email identity and no `app_metadata.password_set`) |
| `auth/oauth` POST | Finishes Google/GitHub sign-in: code + PKCE verifier → session. A brand-new account is deleted when it has a throwaway inbox, its inbox already has an account under another spelling (`inbox_has_other_account`, migration 0018), or it came from the log-in form of a site registered to someone else (`code: "known"`). No verified email → `no_email`. Puts back the chosen name (`app_metadata.name`) if the provider overwrote it; `needsName` when there is none |
| `auth/name` POST | Saves the name from the "What should we call you?" step (user_metadata and app_metadata) |
| `auth/site` POST | Asks whether a site is already registered (a known site forces login) |
| `sites/claim` POST | Ownership proof for a site registered to another account |
| `account/claim` | Save a report to the account and make it the saved site's latest scan. Changes the schedule, uptime and email alerts only when `cadence` / `uptime` / `alerts` are sent; a brand-new site starts on weekly rescans |
| `account/claim-leads` | After confirmation, attach earlier scans made with that email |
| `account/sites` | Agency overview data |
| `account/keys` GET, POST, DELETE | API keys for the MCP server (signed-in session only): list the working keys, make one (`{name}`, shown in full once; 10 an hour, at most 10 keys, confirmed email), revoke (`?id=`) |
| `account/apps` GET, DELETE | Apps connected through OAuth (signed-in session only): list them (name, redirect host, connected, last used), disconnect one (`?id=`), which ends its tokens at once. `?summary=1` returns just `{apps: names, keys: count}` for the dashboard's MCP card |
| `oauth/authorize` POST | The consent page's backend: `{params, decision}`. `check` validates the request and returns the app's name and redirect host; `deny` returns the redirect with `access_denied`; `approve` (signed in, confirmed email, 30 an hour) returns the redirect with the code. A bad client or redirect URI is shown on our page and never redirected |
| `account/type` | Plan, and the "are you an agency?" answer |
| `account/tools-context` | Data the free tools pre-fill from |
| `tools` POST | The free checkers that fetch another site: `ai-bots`, `hreflang`, `robots` (returns the file; testing runs in the browser), `domain-age` (up to 10), `plan` (the caller's limits), `sitemap-urls` (current sitemap; `for: "schema"` caps it at the schema limit), `schema-bulk` and `sitemap-crawl` (one batch each, driven by the browser), `rendered` (paid only; 503 where Browser Rendering is off). Signed-in only (open without Supabase). Single checks: 40 per account and 60 per IP per 15 minutes; batches 150/200; rendered 20/30 per hour |
| `share` POST | Branded client link, plus an optional email to the client (20 a day per account, 3 a day per address) |
| `report/pdf` POST | Branded PDF (paid plans); kept 30 min in the Workers Cache API, keyed on report + branding |
| `compare` POST | Save a competitor comparison |
| `ai/run` | List AI providers (GET) and run visibility prompts (POST) |
| `ai/suggest` | AI visibility: ChatGPT suggests customer questions from what the site offers (POST, nothing saved; the owner picks which to add) |
| `google/connect` POST, `google/callback` GET | Connect Google for a saved site (`product`: gsc, ga4 or ads): returns Google's consent URL; the callback stores the encrypted token, matches the Search Console or GA4 property or the Ads account and returns to `?view=google&google=<status>` (`&gtab=analytics&google=ga4<status>` for Analytics, `&gtab=ads&google=ads<status>` for Ads) |
| `google/status` GET | Connection, the site's properties and cached data, plus the AI insights (`?siteId=`; `&props=1` / `&ga4props=1` / `&adsprops=1` list the account's properties or Ads accounts; `&scanId=` adds a `printToken` for the owner's PDF). Without `siteId`: the connection only (account page) |
| `google/link` POST, `google/refresh` POST, `google/disconnect` POST | Pick the property or Ads account (`product`: gsc, ga4 or ads; checked against Google's list), refetch when older than 24 hours (`force`: 6 an hour per site and product), revoke and delete everything |
| `google/analyse` POST | "Analyse with AI" on the Analytics data (`{siteId, scanId, force?}`): cached 24 hours in `google_cache` (`ga4_ai`) while the Analytics data is unchanged; 4 a day per site, 20 per account; not part of the chat quota. `product: "all"` is the Combined analysis (needs 2+ products with data, else 409; cached as `all_ai`; 4 a day per site, 20 per account). `product: "ads"` does the same for the Google Ads data (`ads_ai`, its own caps) |
| `chat` POST | Pagelyt Assistant: signed in, own report only; streams plain text, sources in the `x-chat-sources` header. 6 a minute; 10 a day free, 100 paid. Takes `threadId`, `finding`, `replace` (regenerate); saves both turns and returns `x-chat-thread` / `x-chat-answer` |
| `mcp` POST | The MCP server (Streamable HTTP, plain JSON answers, no sessions). `Authorization: Bearer plat_…` (OAuth access token) or `pl_…` (API key), else 401 with `WWW-Authenticate` naming `resource_metadata` so connectors can start OAuth; 60 calls a minute per account; checks `Origin` (none, our site or localhost) and `MCP-Protocol-Version`; no batches; notifications get 202. GET / DELETE answer 405 |
| `chat/threads` GET | Saved chats for a report's site (`?scanId=`), newest first |
| `chat/threads/[id]` GET, DELETE | One saved chat with its messages; delete it |
| `chat/feedback` POST | Thumbs up/down on an answer (`{messageId, value: 1, -1 or 0}`), 60 a minute |
| `request` POST | Contact form (and the old consultation request) |
| `booking` GET, POST | Free start times for a 30/60/90-minute session; book one (no sign-in, Turnstile; 409 when taken), emails both sides |
| `booking/manage` GET, POST | The visitor's link from the email (`id` + secret `t`): show the booking, cancel it |
| `admin/*` | `ai`, `analytics` (numbers and rows; `days` 0 = all time), `booking` (settings, days off, cancel, done, call link, move), `report` (any finished report in full, without claiming it), `requests`, `scan` (`siteId`: rescan a saved site; `url`: scan any website to share), `sites`, `uptime`, `websites` (all scanned websites; `?host=` one website’s scores; `?shared=1` the shared scans); admin only (`admins` table) |
| `internal/*` | `due`, `start`, `ai-due`, `ai-run`; for the cron Worker |

## Pages and components (`app/`)

**Core flow:**
- `page.tsx` / `home.tsx`: the homepage; `home.tsx` runs the scan and then opens the dashboard. `page.tsx` passes slim blog data (`guides`) for the guides carousel.
- `lead-modal.tsx` (`LeadModal`): the scan modal. The URL decides between login and signup. Also defines `ScanStart` and `ScanProblem`. After submitting, it only says "Opening your dashboard…"; the scan runs on the dashboard. With the `tool` prop it is the tool sign-in modal: login if a session was saved before, otherwise signup, with no website lookup, and it hands back to the tool instead of opening the dashboard.
- `code-form.tsx`: the 6-digit code form (uses `OtpInput`).
- `otp-input.tsx`: `OtpInput`, six code boxes drawn over one real input (typing, paste and one-time-code autofill work); shakes when `error` changes. Also used for the password reset code in `login/login-form.tsx`.
- `login/`: password sign-in, the fallback page for email links and modifier-clicks. `login-form.tsx` `LoginForm` (`next`, `startForgot`, `onSignedIn`, `title`, `bare`, `email`) and `landing` (where to go after signing in) are shared with the sign-in modal.
- `sign-in-modal.tsx`: `SignInHost` (rendered once in `layout.tsx`: the sign-in and forgot-password modal, `.si-modal`), `openSignIn(opts)` (fires `pagelyt:signin`) and `SignInLink` (a Link to `/login?next=` that opens the modal instead; `stay` reloads the page after signing in, used by page gates; without it the header and footer go to `next` or the dashboard; `forgot` opens the reset step; `email` prefills it). Every Sign in button uses `SignInLink`.
- `check-email/`: entering the code later.
- `auth/verified`, `auth/reset`: landing pages for email links.
- `auth/callback`: where Google/GitHub send the person back. Posts to `/api/auth/oauth`, signs in, asks for a name if needed, then starts the scan from the scan modal (`beginScan`) or opens `next`.
- `oauth-buttons.tsx`: `OAuthButtons` (`next`, `scanUrl`, `intent`, `source`; without `next` it comes back to the current page) and `ICONS`. Used in `LoginForm` (login page and sign-in modal) and `LeadModal` (scan, claim, tool and invite modes). Styles `.oa*`.
- `claim/`: ownership-proof UI (meta tag or DNS record).
- `auth-link.tsx`: account control in the header.

**Dashboard (`dashboard/`):**
- `invite-gate.tsx` (`InviteGate`): a scan an admin shared, before anyone has signed in to it. The server sends only the scores (`teaserOf`); this shows them with "Sign in to see the full report" (`LeadModal` with `tool` + `unlock`). The first person to sign in gets the report through `POST /api/scan/[id]/invite` and the page reloads as their dashboard; an admin sees the whole report here (`/api/admin/report`) without taking it. `/print/[id]` answers 404 while it is unclaimed.
- `[id]/page.tsx`: server page. It shows `PendingDashboard` while the scan runs or the email code is missing, and `Dashboard` once the scan is done. `?new=1` means a signed-in visitor's fresh scan of a site they have no report for, saved to their account when it finishes. `?scan=<newId>` on an existing report means a rescan is running behind it (see `rescan.tsx`).
- `pending.tsx` (`PendingDashboard`): the live scan in the dashboard layout. Area cards and sidebar go from "Checking…" to ✓ with their score, the overall ring builds from the finished areas, and a step list shows progress. It drives `stepScan`. While locked, the email code is asked for in a modal (`CodeModal`) over the live scan that cannot be closed.
- `dashboard.tsx` (`Dashboard`): the main report.
- `banner-fx.tsx` `BannerFx`: the drifting light, grid and sparks behind every animated banner (`.bn-fx`).
  - The open section is `?view=` in the URL, via `history.pushState` and `useSearchParams`. Values: `overview`, `all`, the area keys, the scan details (`INSIGHTS`: `speed`, `pages`, `images`, `tech`, `changes`), the star features (`monitor`, `ai`, `compare`, `share`), `tools` (all tools grid) and each tool slug (`?view=<slug>`; the old `?view=tools&tool=<slug>` still works).
  - `INSIGHTS`, `STAR` and `ALL_TOOLS` define the sections. The sidebar reads Overview, All findings, ★ Star features (`.nav-star`), Tools (the `MAIN_TOOLS` = 5 with the most missing items, `toolsByNeed` order, plus the open tool if it isn't one of them), then More tools (`.nav-more`, the all tools grid). The scan details are not in the sidebar. Areas and scan details open from the Overview cards and Ctrl K. There are no back buttons or Previous / Next cards; ← / → step through the sidebar order (`useShortcuts` `step`).
  - Animated banners (`.bn`, decoration from `BannerFx`; all motion off with reduced motion, plain in print): the Website Intelligence Score (`.bn-score`), Do more (`.bn-more`), the tools (`ToolsBanner`, `.bn-tools`, also the heading of the All tools page) and each tool page (`.bn-tool`, in its category colour).
  - Overview order: score banner; 13 cards in one grid (`.dash-cards-13`: 8 area rings, then 5 scan-detail cards `.dc-ins` styled like the area cards, with the key number in a ring `.dc-stat`, three per row on desktop). The light dashboard background is the homepage's `--cream`; Top fixes; Quick wins; Do more (`.star-strip`: banner, then the star feature cards two per row); the tools banner; How scores work.
  - A tool view shows its banner and `DashTool`. The Pages crawled view shows `CrawlWhyPanel`, then the crawl table when there are two or more pages.
  - Sidebar (1440px page, 256px sidebar that scrolls on its own): Overview, All findings, then foldable groups Score areas, From this scan, Star features, Tools (`navGroup`, folded state in localStorage via `useNavGroups`; the group with the open page stays open). On phones the groups flatten into the bottom bar.
  - Header: Search, Rescan, Share, Export, More. Share, Export and More each open an `ActionModal` (`action-modal.tsx`) of option tiles; Share also shows the report link with a Copy button.
  - Dashboard CTAs use the site's "Analyse My Website" lilac (`--cta`, `--cta-h` in the "Dashboard CTAs" block of globals.css): primary buttons at rest, every button on hover. The same lilac is the main colour for fills (`--d-main`, `--d-main-tint`, `--d-grad` in the "Main colour" block): active nav item, tabs, badges, icon tiles, always with dark ink. Small text keeps the deeper `--d-accent`.
  - The Overview has a "From this scan" card per insight section (five cards, laid out 3 + 2) (headline number from `sectionStats`). `pitchFor` writes each star card's headline, short line and button verb from this report. Insight and area headers show `sectionStats` as a stat row, with Why it matters folded (`WhyItMatters`). Colours come from the `--d-*` tokens on `.dash` (redefined for `.dash.dark`), in the "Dashboard refresh" block at the end of globals.css.
  - `useSiteId` finds the saved site, so the AI visibility view can show the whole `Visibility` tool (embedded).
  - Star features (`STAR`) open with a full animated banner (`starBanner`: `.bn .bn-tool .bn-star`, the feature's colour from `STAR_ART` as `--tc`, `BannerFx`, live chips from `starChips`, a button that scrolls to and focuses the feature (`#star-body`), Why it matters and an orbit of related icons `.bn-star-art`). The feature itself sits in `.star-body`, where left and right cards stretch to the same height (`.mon`, `.rv`, `.vis-layout`) and side cards lift on hover; all motion stops under reduced motion. `.star-body` carries `data-star` and `--tc` (the banner colour): Google data, AI visibility, Compare and Brand & share use the shared card kit at the end of globals.css (Avara-style `.sc-head` / `.sc-ic` / `.sc-items` item rows / `.sc-foot`, `.sg-tile` stat tiles, a `--tc` strip on top of each panel, 20px gaps, stagger in via `--i`).
  - Star feature **Ask Pagelyt** (`?view=assistant`, owner only) renders `Assistant`; a floating Ask button (`.asst-fab`) opens it from other views.
- Star feature **Google data** (`?view=google`, owner only, paid badge): `google-data.tsx` `GoogleData` (connect card, property picker, totals with sparkline, issues ranked by traffic, near page one, seen but not clicked, pages that lost clicks, indexing check ("X of Y pages checked" and `CheckMore`, the modal with a progress bar, the not-indexed pages and a Check 30 more button), footer with Refresh now / Change property; `Skeleton` placeholder and `Busy` spinner with label (`.gd-busy`) while numbers or properties load; `?google=<status>` after the consent screen shows a notice). `use-google.ts` `useGoogle` loads the status once per report and refreshes stale data; the dashboard passes its `traffic` map to `Findings` (a "Google clicks" badge, `.trf`), `FindingsExplorer` ("Most Google clicks" sort) and Top fixes (`byTraffic`). Styles in the "Google data" block at the end of globals.css. The account page shows the connection and Disconnect.
- Google data has four tabs (`.gd-bar`; `gTab` state in the dashboard, default `overview`; `?gtab=search|analytics|ads` open the others) and a 7/28/90-day `RangePicker` (`useGoogle` `setDays`, other windows load on demand into `inRange`; finding badges always use the 28-day data). `ai-insights.tsx`: `AiButton` (the "AI insights" button in the Google data header bar, with the insight count) and `AiInsightsModal` (rendered into `.dash` through a portal; always shows all four tabs (Combined, Search Console, Analytics, Google Ads); a tab with no data shows a `ConnectCard` with a Connect button; swipe or arrow keys move between tabs; a full-screen sheet on phones), `InsightCard` (metric chip, priority, sources, now → possible gain, why it matters, a collapsible step-by-step plan with example wording, time, effort and how to check it worked, page and finding links), `METRIC`, `aiTabs`, `allInsights`; the dashboard's `gAi` state opens it (`"any"` or a tab). `google-overview.tsx` `GoogleOverview`: per-product status cards (`.gd-status-wrap`, number + delta + sparkline), KPIs as `StatTiles`, `Trend` (small-multiple daily chart with toggles, hover crosshair, scan-date line and a table view), `FixFirst` (issues ranked by clicks + visits + ad clicks) and `AiTeaser` (the top 3 insights with their gain, opening the modal). `GscTab` (Search Console with its own Analyse with AI), `analytics-data.tsx` `AnalyticsTab` and `ads-data.tsx` `AdsTab` share `google-kit.tsx`: `DataTable` (sortable, show all, Download CSV), `SplitBars` (device and country), `StatTiles` (`.gd-tiles` in a container query wrapper: 1 / 2 / 3 / 4 columns by width, each with icon, value, `DeltaBadge`, `Spark`),  `PageLink` / `FindingLink` (via the `GoogleNav` context), `GUIDES` / `GuideLink` (each tab's setup guide, on its connect card and in its footer). `PanelHead` (icon tile + title + note card header, `.sc-head` kit) and `AiMark` (sparkle tile on AI insight cards) head every card in the three tabs; their CSS is the `data-star="google"` block in globals.css (stat grid tiles, framed tables, device/country mini cards, AI callout). `page-drill.tsx` `PageDrill` is the side panel for one page (searches, visits, channels, ad spend, its issues). `Steps` and `Skeleton` cover setup and loading. `AiOverviewCard` shows the top 3 Analytics insights on the Overview and opens the modal. `ProductTabs` (pill tabs `.gd-tabs` / `.gd-tab` under the AI button and range picker, each with a live number `.gd-tab-badge`; arrow keys move; a sticky sideways-scrolling strip on phones) replaced the old left menu; the active tab renders into `.gd-body`. The AI button and the modal header (`.gd-aim-top`) use the blue Google banner look (`.gd-bn` + `BannerFx` from `banner-fx.tsx`, which the dashboard banners also use). The `AiTeaser` wins are gradient cards (`.gd-win`) that open the modal on their tab. The dashboard passes `visitsMap` / `spendMap` to `Findings` / `FindingsExplorer` (`.trf.vis`, `.trf.ads` badges) and `openFinding` to jump from Google data to an issue (`.fnd-flash`).
- `assistant.tsx`: `Assistant`, the chat: header with site and score, grouped starter questions from this report, streamed answers with a small safe markdown renderer (only `/` and `https:` links), source chips, Copy, follow-up suggestions, auto-growing input, Stop and New chat, and a jump-to-newest button. Chats are saved to the account per site (History dropdown: Today / Yesterday / Earlier, New chat, delete; the last chat reopens) and cached in sessionStorage. Also: coloured starter cards, thumbs up/down, regenerate, times, a "Finding" picker to ask about one finding (a bottom sheet on phones) and voice input (browser speech recognition). `mini` (with `onExpand`/`onClose`) is the small widget the dashboard's floating Ask button opens (`.asst-pop`: a bottom-right panel, a sheet on phones); it shares the conversation with the full view. Styles in the "Pagelyt Assistant" block of globals.css.
- `wcag-panel.tsx`: the ★ WCAG checklist star feature (`?view=wcag`, free, viewable on shared reports). `WcagPanel` (A/AA tiles, big coloured status tabs Failing / Check by hand / No issues found, and a checklist table: ID, criterion linked to W3C with its plain-English meaning from `lib/scan/wcag-about.ts` clamped to 3 lines, level, issues found; rows become cards on phones), `LevelRing` (A or AA donut), `WcagStarArt` (star grid card), `WcagCardBody` (Overview card), `WcagStrip` (Accessibility area pointer), `NewPill` and `WCAG_IS_NEW` ("New" badge until `WCAG_NEW_UNTIL`).
- `code-panel.tsx`: the Code security area page (the old ★ Code check page is merged in; `?view=codecheck` opens `?view=code`). `CodeAbout` ("What Code security checks": what it is, why it matters, what we read, and the 8 checks marked Found / Clear from the open findings), `CodeRead` ("What we checked" card: files read, libraries found with known-flaw and end-of-life colours, honest limits note; rescan hint for older reports), `codeCounts` (issues, libraries, flawed, secrets, files from the open findings + `scan.code`), `CodeNewPill` and `CODE_IS_NEW`.
- `panels.tsx`: `TechPanel` (technology chips plus `TechCatalogModal`, the "What we detect" modal listing every technology in `lib/scan/tech-catalog.ts` with this site's matches highlighted), `FindingsExplorer` (search, priority chips and a WCAG 2.2 level filter), `ExportTiles` (PDF, checklist, CSV, WCAG checklist CSV and JSON tiles for the Export modal; every export has every issue, most important first, with a summary and where each was found), `VitalsPanel` (plain-English summary, loading timeline, metric cards with a scale that link down to `MeaningStack`, a "What these numbers mean" scroll stack of one sticky card per metric), `useInView`, `CrawlWhyPanel` (pages crawled, why it stopped, how to find more), `CrawlPanel`, `ImagesPanel`, `QuickWins`, `ChangePanel`, `ComparePanel`, `DomainPanel`, `TechPanel`, `HowScores`, `useHistory` (also returns `snaps`). `ComparePanel` shows a `ScoreTimeline` of saved scans; `ChangePanel` uses `ImageCompare` (drag slider over the before and now screenshots) when both exist.
- `activity.tsx`: `ActivityBell`, the bell in the dashboard header: events from saved scans and the homepage change check, unread dots kept per site in localStorage (`pagelyt-seen-<host>`).
- `mcp-card.tsx`: `McpCard`, the "Connect Claude & ChatGPT" card at the end of the "Do more with this report" grid (signed-in owner, all plans). Links to `/account?tab=ai-apps`; after `/api/account/apps?summary=1` finds a connected app or API key it names them and the button becomes Manage. Sends `mcp_card_clicked`.
- `action-modal.tsx`: `ActionModal` (a `<dialog>` with title and tile grid; a bottom sheet on phones) and `Tile`.
- `why-modal.tsx`: `WhyItMatters`, the banner's "Why it matters" button and its modal (the reason, this site's numbers, a jump to the fixes).
- `../modal-close.tsx`: `ModalX` (the × every modal uses) and `onBackdrop` (close on a click outside the dialog's box). Every modal closes with ×, Esc or a click outside, except while busy and the email-code lock in `pending.tsx`.
- `table-modal.tsx`: `TableModal`, the "Show all N" modal (a scrolling `<dialog>` portalled to `.dash`). Used by `DataTable` in `dashboard/google-kit.tsx` (every Google data table) and the pages-affected list in `findings.tsx`; `closeOnPick` closes it when a row's link opens a drill-down.
- `extras.tsx`: `CommandPalette`, `useShortcuts`, `ShortcutHelp`.
- `icons.tsx`: `AreaIcon` and `IconKey`, covering the areas plus the section icons.
- Used inside the sections:
  - `share-report.tsx`: the share modal, with a brand preview and an optional email to the client.
  - `save-site.tsx`: `SaveSite`, the Save & monitor section: a teal status strip (4 tiles: saved, rescans, uptime, alerts) on top, then 4 coloured rescan cards with a 14-day calendar strip and next date, uptime and email-alert switch cards side by side, and a save bar with a summary of the choices; loads the saved site's settings when there is one.
  - `compare-button.tsx`: `CompareButton`, the Compare competitors section on the page (no modal): up to three competitor URLs with progress for each scan, plus a preview of the comparison (`.rv-*` styles).
  - `rescan.tsx`: `RescanButton` runs a fresh scan in the background while the current report stays up (button reads "Scanning…"), saves it to the account, then opens the new report. Also runs a scan the home page started (`?scan=<id>`; `/api/scan` returns `prevId`, from `latestScanForHost` in `lib/scan/store.ts`).
- `brand-share.tsx`: `BrandShare`, the Brand & share section: sub-tabs Share report (`ShareTab`: how it works, the share button, a live preview of the first brand, and this report's share links to copy or withdraw), Brand settings (`BrandEditor embedded`) and Sample report (`/r/demo` in a frame with the owner's first brand). The tab is `?tab=` in the URL.
- `agency-modal.tsx`: the "are you an agency?" question, plus `useAccount` (plan and paid status).

**Reports:**
- `r/[token]`: the white-label shared report.
- `r/report-view.tsx`: presentational part of the report. Lists every issue with a summary; with `showDetails`, the fix and affected pages (`Evidence`). In print, a footer on every page (a `<tfoot>` that repeats) shows "Website report by Pagelyt · pagelyt.dev" and the scanned site's link, white-label included.
- `r/demo`: public sample.
- `print/[id]`: print layout used for the PDF ("Prepared for"). With a valid `?g=` print pass (owner only) it adds the Analytics section (`r/report-analytics.tsx` `ReportAnalytics`: totals, channels, drops, AI insights) and the Google Ads section (`r/report-ads.tsx` `ReportAds`: summary, campaigns, spend on pages with issues, weak landing pages, paid vs organic, organic value, AI insights) before the findings. `?auto=1` opens the print window (`auto-print.tsx`); the dashboard's free "Save as PDF" uses it.
- `compare/[id]`: comparison page.
- `findings.tsx`: plain-language findings list. `traffic` / `visits` / `spend` maps add "Google clicks", "N visits" and "£X ad spend" badges. A finding with `pages` shows them in a table under Technical details (first 10, then "Show all" in a 400px scroll box); older reports show the short evidence text. The title or "How to fix" opens `FindingDrawer`, a modal `<dialog>` side sheet (bottom sheet on phones) with why, fix, pages, copy, guide and Mark as fixed.

**Account:**
- `account/`: plan and account details. `?tab=` opens a tab (sites, reports, plan, google, ai-apps, security) and switching tabs keeps it in the URL. `ai-apps.tsx` `AiApps` is the AI apps tab: how to connect Claude and ChatGPT as connectors, the Connected apps list with Disconnect, then make, list and revoke MCP API keys (a new key shown once), and copy-ready setup for Claude Code, Cursor, VS Code and Claude Desktop with the key filled in.
- `account/brand`: brand editor; lists and revokes share links. `BrandEditor` takes `embedded` (no heading, breadcrumb or back link) for the dashboard.
- `account/sites`: agency multi-site view.
- `account/visibility/[siteId]`: AI visibility. `visibility.tsx` `Visibility({ siteId, embedded })`: "Check all" bar and summary tiles, then the questions beside "who ChatGPT names" and the settings. Each question row has its own Check / Check again button (`checkOne`); questions are added through a guided 3-step card (`.vis-adder`: describe what you offer → pick ChatGPT's suggestions or write your own → check the new ones), which is the empty state when there are no questions. `embedded` is the same tool inside the dashboard's AI visibility view.

**Admin:** `admin/`. `admin.tsx` `AdminPanel` (tabs: Operations, Scan, Websites, Bookings, Requests, Analytics). `kit.tsx`: `Caller`, `DataTable` (search, sortable headers, show more, CSV download with formula-safe cells), `ScoresDialog` (one website’s overall, area and speed scores, issue counts and past scans), `Score`, `fmtDate`. `scan.tsx` `AdminScan` (scan a URL from the tab, copy the link or email it with `SendReport`, list of shared scans with opened / claimed by / emailed to; email sent by `api/admin/scan/email/route.ts` using `scanReportMail` in `lib/email.ts`). `websites.tsx` `AdminWebsites` (every scanned website with its emails). `analytics.tsx` `AdminAnalytics` (number tiles that open their table; no charts). `requests.tsx`, `bookings.tsx`.

**Marketing and content:**
- `content.ts`: copy for nav, plans, FAQs, modules and sessions.
- `features-data.ts`: features and homepage copy. Each feature drives `/features/[slug]`, the /features list, the sitemap and both menus (`wcag-checklist` is the WCAG 2.2 checklist page). Each of the 9 scored areas has its own page, marked with `area` (a `MODULE_NAMES` key): website-health, performance, seo, geo, security, accessibility, domain-email, privacy, code-security. `/features/seo-geo` and `/features/security-accessibility` 301 to `/features/seo` and `/features/security` (`next.config.ts`). A feature's optional `products` (the Google hub: Search Console, GA4, Ads) render as `.gp-cards` on its page, each with `ProductIcon`, its dashboard tab and its setup guide.
- `features/feature-card.tsx`: `MOCKS` (each feature's dashboard mock), `FeatureGains` (the "What you get" numbered colour cards), `FeatureCard` (a related feature with a mini preview of its mock that pans on hover) and `AllFeaturesBanner` (the "See all features" banner). Used by /features and /features/[slug].
- `reveal-host.tsx`: `RevealHost`, mounted once in `layout.tsx`. Adds the `.js` class, gives every `[data-r]` element `.in` when it scrolls into view, and auto-reveals blocks that start below the fold (`main .sec .container > *`, `.dash-main > *`, `.dash-cards > *`, `.star-strip > *`; grid lists reveal item by item) through the `data-rv` attribute ("" waiting, "in" animating, "done"). Skips reduced motion, fixed/sticky elements and elements that already animate. Styles in the "Motion pass" block at the end of globals.css.
- `roll-num.tsx`: `RollNum`, an odometer number whose digits roll to their value when scrolled into view (home stats, step card, stories, bento).
- `home-media.tsx`: `WorksWith` ("works with" platform ticker at the top of #product) and `GuidesCarousel` (scroll-snap row of blog guide cards that turn in 3D with scroll position).
- `cookie-consent.tsx`: `CookieConsent` (mounted in `layout.tsx`): bottom-bar cookie banner (Accept/Reject/Settings), page views on route change, and site-wide click tracking, scroll depth, FAQ opens, outbound links and form start/submit/error (field names only) (`role="tab"` → tab_switch, plan links → upgrade_click, `.btn`/`.dash-btn`/`[data-cta]` → cta_click). `CookieSettingsLink` reopens it (footer).
- `toast.tsx`: `toast(text, {tone, action, ms})` raises a stacking toast; `Toaster` is mounted in `layout.tsx`.
- `tooltip.tsx`: `TooltipHost`, one site-wide tooltip for any `data-tip` element (hover and keyboard focus), mounted in `layout.tsx`.
- `card-fx.tsx`: `CardFx`, pointer tilt and glow for dashboard cards, tool cards, feature tiles, bento tiles and the featured post (mouse only, no reduced motion).
- `flap-num.tsx`: `FlapNum`, a split-flap number; the overview hero score flips when issues are marked fixed.
- `home-motion.tsx`: `HeroCollage` (drifting columns of mini report tiles behind the home hero, wide screens only) and `ReportBento` (the "Inside every report" section: score ring, folder of pages that fans out on hover, a fix stack with Mark fixed, vitals bars, a typed AI answer).
- `reveal.tsx`: `RevealList`, an `<ol>` that gets `.armed` then `.in` when it scrolls into view; each list's CSS sets the animation.
- `blog-data.ts` + `blog-posts-more.ts` + `blog-posts-google.ts`: blog posts. `GOOGLE_POSTS` (tag `Google guides`) are the Search Console, GA4 and Google Ads setup guides (setup, connecting to Pagelyt, uses, tips); the assistant reads every post as a source.
- `blog/`: blog pages, with `rich.tsx` and `toc.tsx`.
- `tools-list.ts`: list of free tools for the Features page, built from `tools/catalog.ts`.
- `.well-known/security.txt/route.ts`: serves /.well-known/security.txt (RFC 9116) with the contact email and page; Expires is always about six months ahead.
- `skip-link.tsx`: `SkipLink`, the first element in the root layout. Focuses the first block in `<main>` after any nav, so pages need no id="main".
- `hire-nudge.tsx`: `HireNudge` (root layout) and `openHire(el)`. After each fresh sign-in (at most weekly per device, never after the account has sent one, never over another open dialog or on admin/auth/print pages) a lilac pill pops in and morphs into the "Work with me" modal. The account menu's "Hire the developer" (`auth-link.tsx`) opens it any time. Signed-out visitors get the pill floating bottom-right on the home page (dismissable per session); their modal asks for name, email and the human check. Loads `hire-modal.tsx` only when needed.
- `hire-modal.tsx`: the "Work with me" modal (lazy-loaded). Service cards from `FREELANCE_SERVICES` (`content.ts`) open to quick-pick chips; "Fix my website" shows the latest report and can attach it; website/repo, timeline and a note. Posts a `freelance` request to `/api/request` (admin Requests tab, migration 0017; emails Sudharma via `sendFreelanceToFounder`).
- `llms.txt/route.ts`: serves /llms.txt (static Markdown guide for AI assistants), built from the same features, tools, blog and fix-guide data as the sitemap.
- `site-config.ts`: name, URL and contact. `PRICING_ON` (false for now) hides every pricing link, drops /pricing from the sitemap and redirects /pricing to the home page.
- Pages: `about`, `pricing`, `faq`, `features`, `fix`, `how-it-works` (its four steps stack as sticky cards on wide screens), `use-cases`, `consultation`, `contact`, `privacy`, `terms`, `tools`, `bot` (what PagelytBot fetches; linked from the scanner user agent).
- `/consultation`: session cards (`sessions.tsx`, "Choose" fires `SESSION_EVENT`), `consultation/booker.tsx` `Booker` (session, day strip and times in the visitor's timezone, details prefilled when signed in, Turnstile when not; pay later by invoice), how booking works, who it's for, founder card and FAQ (FAQPage JSON-LD). `/consultation/manage?id&t` (`manage.tsx` `ManageBooking`) shows and cancels a booking. Styles in the "consultation booking" block of globals.css.
- `/features/google-integrations` is the Google hub (`features-data.ts`); `/features/analytics-integrations` redirects there (`next.config.ts`). `home-google.tsx` `GoogleSection` is the homepage Google section (with an `OverallTraffic` card: totals, trend line, channel bars and AI growth steps); `home-monitor.tsx` `MonitorSection` is the homepage "Continuous monitoring" section (#monitoring, weekly rescans with an animated 4-week score line; the hero `.hero-mon` strip links to it); `tools/google-strip.tsx` `GoogleStrip` (and `hasGoogleNote`) is the promo strip on /tools and related tool pages.
- `/fix` is the fix guides directory (data in `lib/scan/guides.ts`, ItemList JSON-LD). `/fix?area=<module>` preselects an area chip.
  - `fix/guide-browser.tsx`: `GuideBrowser`, search box, area chips (`.ga-*` tone classes) and guide cards per area (filtering only hides cards).
  - `fix/[id]/page.tsx`: one guide: breadcrumb with area tag, "Why it matters", numbered steps, developer snippet, "Check it worked", tool button, related guides in the same area, previous/next. HowTo JSON-LD.
  - `fix/copy-code.tsx`: `CopyCode`, the developer snippet with a copy button.
- `rail-nav.tsx`: `RailNav`, dots and previous/next arrows under a row of cards that swipes one card at a time on phones (homepage tools, comparison and examples); renders nothing when the row doesn't overflow.
- `chip-rail.tsx`: `ChipRail`, the horizontally scrolling filter chip row on /tools and /fix: arrow buttons and edge fades on the side with more, wheel scrolls sideways, mouse drag, keeps the pressed chip in view.
- `/tools` is the directory of free tools, grouped by category. `/tools?scan=<id>` redirects to that report's `?view=tools`.
- `/tools/[slug]` is one page per tool: hero, the tool itself, "What you'll get" with an example result, a "How it works" timeline, "Why it matters" with icons, FAQ with FAQPage JSON-LD, then the scan CTA band (no related tools or all-tools banner). The pages are public; using a tool needs sign-in.
  - `tools/catalog.ts`: `TOOL_LIST`, `TOOLS_BY_SLUG`, `CATEGORIES`, `ToolSlug`. Every tool's slug, category, copy and FAQ. All tools are free (`paid` is unused). Add a tool here first.
  - `tools/tool-browser.tsx`: `ToolBrowser`, the /tools directory: a big search box, sticky category chips, then a coloured header band and `ToolCard`s per category (filtering only hides cards).
  - `tools/icons.tsx`: `ToolIcon` (line icon per tool) and `TONE` (category colour class, `.tc-*`).
  - `tools/tool-view.tsx`: `VIEWS` (each tool's component by slug) and `ToolView`, which picks the tool by slug and always shows it live. Signed out, submitting the form or clicking a `data-gate` button (Copy, Download, Load) opens `LeadModal` with `tool`, then replays that action after sign-in. Signed in, it pre-fills from the latest report.
  - `tools/tool-card.tsx`: `ToolCard` (one tool with its example result; used on the home page, /tools and "More free tools") and `AllToolsBanner` (the "Browse all tools" banner on tool pages).
  - `tools/samples.tsx`: `SAMPLES` and `ToolSample`, an illustrative example result for each tool (rows, a code file or a search snippet). Used by the home featured tools and each tool page.
  - `tools/tool-steps.tsx`: `ToolSteps`, the "How it works" timeline; a line draws across and the steps pop in when it scrolls into view.
  - `tools/tools.tsx`: the five generators (`Llms`, `Robots`, `Schema`, `Serp`, `Headers`, plus `Field`, `Output` (editor-style code box with Copy and Download; `scroll` caps its height)). `Schema` says which pages each type belongs on (`SCHEMA_WHERE`) and how to paste into the `<head>` (`.tplace`). `Headers` has a scrolling header list and `HeaderGuide`, the "Learn about every header" modal (`HDR_INFO`, `.thg`).
  - `tools/dash-tools.tsx`: tools inside the dashboard. `FINDINGS_BY_TOOL` maps each tool to the finding ids it fixes; `missingFor`, `fixableCount`, `toolsByNeed`. `DashTool` shows a "Missing items" table (`.tmiss`) of this scan's findings for that tool, then the tool pre-filled. `DashToolGrid` is the All tools card grid (`?view=<slug>` on click).
  - `tools/checkers.tsx`: `AiBotChecker`, `RobotsTester`, `DomainAgeChecker`, `HreflangChecker`, `ReviewLink`, plus the shared `callTool`, `ErrorNote`, `Chip`, `Verdict` (coloured result banner with icon and big number) and `Working` (spinner and shimmer skeleton while a check runs). Shared tool styles are in the "Free tools: shared polish" block of globals.css.
  - `tools/checkers-bulk.tsx`: `BulkSchemaChecker` (paste URLs or load from sitemap), `SitemapGenerator` (browser-driven crawl with progress and Stop; if the raw HTML yields no links it switches to rendering pages in a real browser, `sitemap-render`), `RenderedChecker` (paid). The bulk ones send batches to `/api/tools` so each request stays inside the Worker subrequest limit.

**Shared UI:**
- `site-chrome.tsx`: nav and footer. The desktop nav's Features item is `FeaturesMenu`, and the phone menu gets the same feature list (`MENU_FEATURES`).
- `features-menu.tsx`: `FeaturesMenu`, the desktop Features mega menu, centred on the header pill (the scan areas in a three-column grid with one-line hints from `AREA_HINT`, an "Also included" row of the other features, a Google data card with product pills, a free-tools card and All features; hover, click and keyboard; closes on Escape, outside click and page change). Also `FeatureIcon`, `MenuFeature` (with `area` and Google `pills`), `splitFeatures`, `areaLabel`, `areaHint` and `GooglePills`, shared with the phone menu.
- `feature-icons.tsx`: `FEATURE_ICON` (lucide icon and colour pair per feature slug, used by both menus) and `NEW_FEATURES` (slugs that get a "New" badge).
- `page-shell.tsx`: hero and CTA band. `PageHero` `words` adds a decorative rotating "Built for …" pill above the H1 (/tools, /features).
- `ui.tsx`: rings (`Ring` text can be any node), sparklines and mock graphics (one `*Mock` per feature page, e.g. `WcagMock`; `features/feature-card.tsx` `MOCKS` needs an entry for every feature slug).
- `home-parts.tsx`, `home-extras.tsx`, `steps.tsx`: homepage sections. `home-extras.tsx` `TrustRow` is the dark band of four promises with glowing icons just above the footer.
- `home-convert.tsx`: homepage conversion sections: `HeroTitle` (rotating keyword, full list as H1 text; each word gets `--len` so long ones like "Google Search Console" shrink to fit on phones), `StatsBar` (product facts, rolling numbers), `ProcessDraw` (timeline: a straight line draws across and three step cards with mini product previews pop in as it reaches them), `Compare` (us vs them table with the Pagelyt column as a raised purple card, ribbon and "Try it free" (`onGo`); one swipeable card per option on phones), `ToolGrid` (every tool as a card with an example result that replays on hover; category chips filter the grid), `Stories` (three illustrative outcome cards (no names or quotes) with before/after score bars that grow in; data in `home-data.ts` `STORIES`), `StickyCta` (phones).
- `home-data.ts`: the copy for those sections (`ROTATOR`, `STATS`, `PROCESS`, `COMPARE`, `REVIEWS`, `FREE_TOOLS`). Pricing and FAQ live only on `/pricing` and `/faq`, not the home page. The reviews are samples: never mark them up as Review schema.
- `art.tsx`, `arcs.tsx`, `arrow.tsx`: decorative art.
- `main-cta.tsx`: `MainCta`, the site's main button. "Analyse My Website" for visitors, "Go to dashboard" (/dashboard) when signed in.
- `home-checks.tsx`: `HomeChecks`, the homepage "What Pagelyt checks" section: stat chips plus a dark showcase with its own tab rail, one tab per scored area (features with `area` in `features-data.ts`: lead, checks list, link, sample score ring and finding); auto-cycles every 6s while on screen until a tab is picked.
- `page-loader.tsx`: `PageLoader`, the full-area wait (Avara orbit loader + text) used for signed-in pages and "Opening your dashboard…".
- `welcome-back.tsx`: `WelcomeBack`, the signed-in bar above the home headline with the latest report and an Open dashboard button.
- `dashboard/page.tsx` + `dashboard/open-latest.tsx`: /dashboard sends signed-in people to their newest report (or /account if none) and visitors to sign in, keeping the query string (`/dashboard?view=google&gtab=ads` opens that tab of the newest report).
- `api/account/latest/route.ts`: GET the signed-in person's newest finished report (id, host, score).
- `nav-mobile.tsx`: phone menu; Features is an accordion with the same groups as the desktop menu (scan areas and Also included as two-column icon grids, the Google card with product pills), plus All features and free tools links.
- `home-wcag.tsx`: `WcagSection`, the homepage WCAG 2.2 checklist section (#wcag, after "Inside every report"): copy, three points, Check my site button and a sample checklist card with A/AA rings that fill in on scroll. Sample numbers; copy never claims conformance.
- `home-code.tsx`: `CodeSection`, the homepage Code security section (#code-security, right after the WCAG section): a sample "What we checked" card (library chips turning red, a masked leaked key, files read) and three points with a Check my site button. Card left on desktop, above the copy on phones. Copy says basic checks, not a full audit.
- `scroll-top.tsx`, `json-ld.tsx`, `use-turnstile.ts`, `request-form.tsx`.
- `counts.ts`: shared numbers for copy, so every page agrees: `AREA_COUNT`, `AREA_NAMES`, `AREA_LIST` (from `MODULE_NAMES`), `TOOL_COUNT`, `inWords`/`capWords`, and `fitTitle` (adds " | Pagelyt" only when the title stays within 60 characters).
- `answers.ts`: `FEATURE_ANSWERS`, `TOOL_ANSWERS`, `POST_ANSWERS`: the ~100-word "what it is and how it helps" answer under every feature, tool and blog title, keyed by slug.
- `topics.ts`: topic map linking posts, tools and feature pages (`postsForFeature`, `toolsForFeature`, `featuresForTool`, `postsForTool`, `featuresForPost`, `toolsForPost`) and `POST_FOCUS`, the one focus keyword each post owns (no two pages target the same phrase).
- `seo-bits.tsx`: `QuickAnswer` (the answer box inside `PageHero`) and `TopicLinks` ("On this topic" cards for guides, free tools and features). Styles `.qa-box`, `.tl-*`.
- `og-card.tsx`: `ogCard` and `OG_SIZE`, the shared 1200×630 Open Graph card (next/og). Used by `features/[slug]/opengraph-image.tsx`, `tools/[slug]/opengraph-image.tsx` and `blog/[slug]/opengraph-image.tsx`.
- JSON-LD per page: features add `WebPage` with a `Service`, tools a free `WebApplication`, blog posts a `BlogPosting` with `about` (focus keyword), `abstract`, `mentions` and `relatedLink`.
- `admin/bookings.tsx`: `AdminBookings`, the admin Bookings tab (upcoming bookings with call link, move, done and cancel; bookable hours, notice, horizon, buffer; days off).
- Styles are all in `globals.css`. Modals reuse `.lead-modal`; the share modal is `.share-modal`.

## Avara UI components (`components/avara/`)

Copied from avaraui.com (shadcn-style registry) and trimmed. They use Tailwind classes on shadcn tokens (`bg-primary`, `text-muted-foreground`…), which the token bridge at the top of `app/globals.css` maps to Pagelyt colours (`:root`, `.dash.dark`, `@theme inline`). `cn` lives in `lib/utils.ts` (clsx + tailwind-merge).
- `Button.tsx`: default export `Button`, variants `slide-icon` (primary calls to action) and `outline` (secondary); `href` renders a next/link; `loading` shows a spinner.
- `CopyButtonBlock.tsx` + `copy-button-hooks.ts`: `CopyButton`, `CopyField`, `useCopyToClipboard` (clipboard API with a textarea fallback).
- `ToggleGroupBlock.tsx` + `toggle-group-theme.ts`: `ToggleGroup`, `ToggleGroupItem` (use `variant="segmented"` for view switches).
- `BreadcrumbBlock.tsx` + `breadcrumb-theme.ts`: `BreadcrumbBlock` (pass `linkComponent={Link}`).
- `VerticalTabs.tsx` + `vertical-tabs-theme.ts`: `VerticalTabs` (tabs with id, label, icon, content; `orientation="vertical"`).
- `LoaderBlock.tsx` + `loader-theme.ts`: `LoaderBlock` (spinner, orbit, bar, dots, pulse, ring).

## Database (`supabase/migrations/`)

| Migration | Tables |
|---|---|
| 0001 | `scans`, `leads`, `sites`, `uptime_checks`, `rate_limits` |
| 0002 | `profiles`, `brands`, `shared_reports`, `ai_prompts`, `ai_runs` |
| 0003 | Alerts and history columns |
| 0004 | Password auth |
| 0005 | `scan_shots` |
| 0006 | `comparisons` |
| 0007 | `admins` |
| 0008 | `requests` |
| 0009 | `site_owners`, `site_claims` |
| 0010 | `google_connections`, `google_links`, `google_cache` |
| 0011 | `google_links.ga4_property`, `ga4_name`; cache sources `ga4`, `ga4_ai`, `ads` |
| 0012 | `google_links.ads_customer`, `ads_login`, `ads_name`; cache source `ads_ai` |
| 0013 | Cache sources for 7/90-day windows and `gsc_ai`; `booking_settings`, `booking_blocks`, `bookings` |
| 0014 | `scans.invite`, `invited_by`, `opened_at`, `claimed_at` (admin scans to share) |
| 0015 | `chat_threads`, `chat_messages` (saved Ask Pagelyt chats, feedback) |
| 0016 | Switches saved sites with no schedule to weekly rescans (first run spread over 7 days) |
| 0018 | `inbox_has_other_account()` for Google/GitHub sign-ups |
| 0019 | `google_cache.source` allows `all_ai` (Combined AI insights) |
| 0020 | `scans.emailed_to`, `emailed_at` (admin shared scan emailed to someone) |
| 0021 | `api_keys` (MCP API keys: hash, prefix, name, last used, revoked) |
| 0022 | `oauth_clients`, `oauth_grants`, `oauth_tokens` (OAuth for MCP connectors: registered apps, one grant per connected app, hashed codes and tokens) |

## Dev mocks (`scripts/`)

- `sitemap-dates.mjs`: `npm run sitemap:dates` writes `app/sitemap-dates.ts` (the real last-changed date of each kind of page, from git history). `app/sitemap.ts` uses it for `lastmod`, so the sitemap no longer says every page changed "now". Run it before a deploy when content changed, and commit the result.
- `dev-mock.mjs`: starts Next against the mock and sets the environment, including `NEXT_PUBLIC_OAUTH_PROVIDERS=google,github`, `RESEND_API_URL` and the `GOOGLE_*` values for the fake Google (plus `OPENAI_MOCK_URL` when there's no `OPENAI_API_KEY`). Setting `EMAILS_ON=1` switches mock emails on.
- `mock-supabase.mjs`: fake Auth, PostgREST, `POST /emails` and a fake Google under `/google/<host>/…` (consent with incremental scopes, tokens, Search Console, GA4 Admin and Data APIs, Google Ads with a manager account; `MOCK_GOOGLE=deny|noscope|empty|adstoken`) and a fake OpenAI `POST /v1/responses` for the Analytics and Ads AI insights. `GET /__state` shows the data, including `log.emails`. "Continue with Google / GitHub" opens a fake consent page (`/auth/v1/authorize`: any email, optional name, "no verified email" box); PKCE and refresh-token grants and the admin user PUT/DELETE are mocked.
