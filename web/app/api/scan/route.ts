import { clientIp, isAdmin, userFromRequest, verifyTurnstile } from "@/lib/auth";
import { rootDomain } from "@/lib/domain";
import { authConfigured } from "@/lib/gotrue";
import { claimDomain, ownerOf } from "@/lib/owners";
import { ScanError, TOTAL_STAGES, checkUrl } from "@/lib/scan";
import { isPaid } from "@/lib/scan/agency";
import { createScan, getSite, latestScanForHost, live, rateLimit, recentScanId, saveLead, validateLead } from "@/lib/scan/store";
import { checkTicket } from "@/lib/ticket";
import { GUEST_PER_HOUR, newGuestKey } from "@/lib/scan/guest";

/** Scans an hour: per account when signed in (or just signed up), per IP for anyone signed out, and an overall
    ceiling per IP so an office or school sharing one address can still scan from several accounts. */
const PER_HOUR = 10;
const PER_IP_HOUR = 30;
const CACHE_SECONDS = 600;

/* Starts a scan: validates, rate-limits, checks who may scan this website, records the lead and creates the row.
   The work itself happens in POST /api/scan/:id/step, one stage per request.

   With accounts switched on, every scan belongs to an account: a signed-in user, or a brand-new sign-up carrying
   the ticket from /api/auth/signup. A website (root domain) belongs to one account, because pricing is per
   website: anyone else is refused with code "not_owner" and can prove ownership at /claim.
   Competitor scans (`purpose: "compare"`, paid plans) are the one exception: they read a rival's site
   without taking it.

   Guest scans (`guest: true`, home page, not signed in): a human check, 3 an hour per IP, never served from cache,
   and refused up front for a website another account owns. The answer carries `guestKey`, the private key only this
   browser holds; the report stays a glimpse until this browser signs in and claims it (POST /api/scan/:id/guest). */
export async function POST(req: Request) {
  const ip = clientIp(req);
  const limitHit = () => Response.json({ error: "Free scan limit reached. Please try again in an hour." }, { status: 429, headers: { "retry-after": "3600" } });
  if (!(await rateLimit(`scan:ip:${ip}`, PER_IP_HOUR, 3600))) return limitHit();

  let body: { url?: unknown; lead?: Record<string, unknown>; turnstile?: unknown; ticket?: unknown; siteId?: unknown; purpose?: unknown; fresh?: unknown; guest?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }
  const user = await userFromRequest(req);
  // The browser thinks it is signed in, but the server no longer accepts that session (expired, revoked or the
  // account is gone). Say so, so the page can sign out and show the form, instead of asking for a missing name.
  if (!user && !body.lead && req.headers.get("authorization")) {
    return Response.json({ error: "Your sign-in has expired. Please log in again.", code: "signed_out" }, { status: 401 });
  }
  // Signed-in users are already known to us; a new sign-up sends its name and email with the ticket.
  // A guest scan sends no details at all.
  const v = (user || body.guest === true) && !body.lead ? null : validateLead(body.lead);
  if (v && "error" in v) return Response.json({ error: v.error }, { status: 400 });
  // A signed-in visitor's lead always carries their own account email, whatever the form said.
  if (user?.email && v) v.lead.email = user.email.toLowerCase();
  // A visitor who has just created an account arrives with a signed ticket naming that account.
  const newUserId = !user && v ? await checkTicket(body.ticket, v.lead.email) : null;
  const accounts = live() && authConfigured();
  const guest = accounts && !user && !newUserId && body.guest === true;
  if (guest) {
    if (!(await verifyTurnstile(typeof body.turnstile === "string" ? body.turnstile : undefined, ip))) {
      return Response.json({ error: "We couldn’t confirm you’re human. Please try again.", code: "human" }, { status: 400 });
    }
  } else if (!user && !newUserId) {
    if (accounts) return Response.json({ error: "Please log in or create an account to scan a website.", code: "signin" }, { status: 401 });
    // No accounts here (local development without Supabase): the plain form with a human check.
    if (!(await verifyTurnstile(typeof body.turnstile === "string" ? body.turnstile : undefined, ip))) {
      return Response.json({ error: "Please complete the human check and try again." }, { status: 400 });
    }
  }

  let url: URL;
  try {
    url = checkUrl(String(body.url || "").slice(0, 2048));
  } catch (e) {
    return Response.json({ error: e instanceof ScanError ? e.message : "Invalid address." }, { status: 422 });
  }
  const host = url.hostname.replace(/^www\./, "");
  const domain = rootDomain(host);
  const ownerId = user?.id ?? newUserId;
  if (guest) return startGuest(url, host, domain, ip);
  if (!(await rateLimit(ownerId ? `scan:web:u:${ownerId}` : `scan:anon:${ip}`, PER_HOUR, 3600))) return limitHit();

  // Who may scan this website?
  try {
    const compare = body.purpose === "compare";
    if (compare) {
      if (!user || !(await isPaid(user.id))) return Response.json({ error: "Competitor comparisons are on paid plans." }, { status: 403 });
    } else if (ownerId && accounts && !(user && (await isAdmin(user)))) {
      const owner = await ownerOf(domain);
      if (owner && owner.user_id !== ownerId) {
        return Response.json({ error: `${domain} is registered to another account. Log in with that account, or prove you own the site.`, code: "not_owner", domain }, { status: 403 });
      }
      if (!owner && !(await claimDomain(domain, ownerId, !!user?.verified))) {
        return Response.json({ error: `${domain} was just registered to another account.`, code: "not_owner", domain }, { status: 403 });
      }
    }
  } catch {
    return Response.json({ error: "Reports are temporarily unavailable. Please try again shortly." }, { status: 503 });
  }

  // Rescanning a saved site (agency dashboard): the new report joins that site's history.
  let siteId: string | null = null;
  if (user && typeof body.siteId === "string" && body.siteId) {
    const site = await getSite(body.siteId).catch(() => null);
    if (!site || site.user_id !== user.id) return Response.json({ error: "Site not found." }, { status: 404 });
    siteId = site.id;
  }

  try {
    // A deliberate rescan (a saved site's, or the owner's Rescan button) is never served from cache.
    const cached = siteId || (user && body.fresh === true) ? null : await recentScanId(url.href, CACHE_SECONDS, ownerId);
    const id = cached ?? (await createScan({ url: url.href, host, userId: ownerId, siteId }));
    if (v) await saveLead(id, host, v.lead).catch(() => {}); // a lead-storage failure must not block the report
    // A signed-in person who has scanned this site before keeps their last report on screen while the new one runs.
    const prevId = user && !cached ? await latestScanForHost(user.id, host).catch(() => null) : null;
    return Response.json({ id, host, total: TOTAL_STAGES, done: !!cached, prevId });
  } catch {
    return Response.json({ error: "Reports are temporarily unavailable. Please try again shortly." }, { status: 503 });
  }
}

/** A guest's scan: a website another account owns is refused (same message as for signed-in people), then the
    hourly guest limit, then a fresh row tied to a new browser key. */
async function startGuest(url: URL, host: string, domain: string, ip: string) {
  try {
    if (await ownerOf(domain)) {
      return Response.json({ error: `${domain} is registered to another account. Log in with that account, or prove you own the site.`, code: "not_owner", domain }, { status: 403 });
    }
  } catch {
    return Response.json({ error: "Reports are temporarily unavailable. Please try again shortly." }, { status: 503 });
  }
  if (!(await rateLimit(`scan:guest:${ip}`, GUEST_PER_HOUR, 3600))) {
    return Response.json({ error: `You’ve used your ${GUEST_PER_HOUR} free scans this hour. Sign in to keep scanning.`, code: "guest_limit" }, { status: 429, headers: { "retry-after": "3600" } });
  }
  try {
    const { key, hash } = await newGuestKey();
    const id = await createScan({ url: url.href, host, guestKey: hash });
    return Response.json({ id, host, total: TOTAL_STAGES, done: false, guestKey: key });
  } catch {
    return Response.json({ error: "Reports are temporarily unavailable. Please try again shortly." }, { status: 503 });
  }
}
