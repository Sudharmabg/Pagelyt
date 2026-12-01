import { GoogleError, gJson } from "./oauth";
import type { GtmData, GtmTag, GtmTagKind } from "./gtm-insights";

/* Server only. Google Tag Manager API v2 (tagmanager.readonly): the web containers the connected account can read,
   matching one to a site, and reading its live (published) version and unpublished workspace changes. */

const B = "https://tagmanager.googleapis.com/tagmanager/v2";

type Param = { type?: string; key?: string; value?: string; list?: Param[]; map?: Param[] };
type ApiContainer = { path: string; containerId: string; name: string; publicId: string; domainName?: string[]; usageContext?: string[] };
type ApiTag = { tagId: string; name: string; type: string; parameter?: Param[]; firingTriggerId?: string[]; paused?: boolean; consentSettings?: { consentStatus?: string } };
type ApiVar = { name: string; type: string; parameter?: Param[] };
type ApiVersion = { containerVersionId?: string; name?: string; fingerprint?: string; tag?: ApiTag[]; trigger?: unknown[]; variable?: ApiVar[] };

export type GtmContainer = { path: string; publicId: string; name: string; account: string; domains: string[] };

/** Every web container the account can read (first 20 Tag Manager accounts). */
export async function listGtmContainers(access: string): Promise<GtmContainer[]> {
  const a = await gJson<{ account?: { path: string; name: string }[] }>(access, `${B}/accounts`);
  const lists = await Promise.all(
    (a.account ?? []).slice(0, 20).map((ac) =>
      gJson<{ container?: ApiContainer[] }>(access, `${B}/${ac.path}/containers`).then(
        (r) => (r.container ?? []).filter((c) => !c.usageContext?.length || c.usageContext.includes("web")).map((c) => ({ path: c.path, publicId: c.publicId, name: c.name, account: ac.name, domains: c.domainName ?? [] })),
        () => [] as GtmContainer[]
      )
    )
  );
  return lists.flat();
}

const bare = (h: string) => h.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/[/:].*$/, "");

/** The container for a site: the one the scan found on the homepage, else the only one whose domains or name
    match the host. null when it isn't clear (the owner then picks). */
export function matchGtmContainer(host: string, list: GtmContainer[], onPage: string[] = []): GtmContainer | null {
  const byId = list.find((c) => onPage.includes(c.publicId));
  if (byId) return byId;
  const h = bare(host);
  const dom = list.filter((c) => c.domains.some((d) => bare(d) === h));
  if (dom.length === 1) return dom[0];
  const named = list.filter((c) => c.name.toLowerCase().includes(h));
  return named.length === 1 ? named[0] : null;
}

const param = (ps: Param[] | undefined, key: string) => ps?.find((p) => p.key === key)?.value ?? null;

const KINDS: Record<string, GtmTagKind> = { googtag: "google-tag", gaawc: "google-tag", gaawe: "ga4-event", awct: "ads-conversion", sp: "ads-remarketing", flc: "floodlight", fls: "floodlight", gclidw: "conversion-linker", ua: "ua", html: "html", img: "image" };
const GOOGLE = new Set(["googtag", "gaawc", "gaawe", "awct", "sp", "flc", "fls", "gclidw", "ua", "awud", "awcc", "gcs", "cvt_GOOGLE"]);
const VENDORS: [string, RegExp][] = [
  ["Meta", /fbq\(|connect\.facebook\.net|facebook pixel|meta pixel/i],
  ["LinkedIn", /snap\.licdn\.com|_linkedin_partner|linkedin insight/i],
  ["TikTok", /ttq\.|analytics\.tiktok\.com|tiktok pixel/i],
  ["Microsoft Ads", /bat\.bing\.com|uetq|\bbaut\b|bing ads|microsoft (advertising|ads)/i],
  ["Microsoft Clarity", /clarity\.ms|\bclarity\b/i],
  ["Hotjar", /hotjar|\bhjtc\b/i],
  ["X (Twitter)", /twq\(|ads-twitter\.com|static\.ads-twitter|twitter pixel/i],
  ["Pinterest", /pintrk|pinterest/i],
  ["Reddit", /rdt\(|redditstatic|reddit pixel/i],
  ["Snapchat", /snaptr|sc-static\.net|snap pixel/i],
  ["Criteo", /criteo/i],
  ["HubSpot", /hs-scripts\.com|hubspot/i],
  ["Intercom", /intercom/i],
];

function vendorOf(t: ApiTag): string | null {
  const text = `${t.type} ${t.name} ${param(t.parameter, "html") ?? ""} ${param(t.parameter, "url") ?? ""}`;
  return VENDORS.find(([, re]) => re.test(text))?.[0] ?? null;
}

/** A tag as Pagelyt keeps it. `{{Name}}` values are resolved when the variable is a constant. */
export function toTag(t: ApiTag, constants: Map<string, string>): GtmTag {
  const val = (key: string) => {
    const v = param(t.parameter, key);
    const m = v && /^\{\{(.+)\}\}$/.exec(v.trim());
    return m ? (constants.get(m[1]) ?? v) : v;
  };
  const type = t.type.startsWith("cvt_") ? "cvt" : t.type;
  const kind: GtmTagKind = KINDS[type] ?? (type === "cvt" ? "template" : "other");
  let tagId: string | null = null;
  if (kind === "google-tag") tagId = val("tagId") ?? val("measurementId");
  else if (kind === "ga4-event") tagId = val("measurementIdOverride") ?? val("measurementId");
  else if (kind === "ads-conversion" || kind === "ads-remarketing") tagId = val("conversionId") ? `AW-${val("conversionId")!.replace(/^AW-/, "")}` : null;
  else if (kind === "ua") tagId = val("trackingId");
  if (tagId && !/^(G|GT|AW|UA|DC)-[\w-]+$|^\{\{/.test(tagId)) tagId = null;
  const status = t.consentSettings?.consentStatus;
  return {
    id: t.tagId,
    name: t.name,
    type: t.type,
    kind,
    google: GOOGLE.has(t.type),
    paused: !!t.paused,
    triggers: t.firingTriggerId?.length ?? 0,
    event: kind === "ga4-event" ? val("eventName") : null,
    tagId,
    consent: status === "needed" || status === "notNeeded" ? status : "notSet",
    vendor: GOOGLE.has(t.type) ? null : vendorOf(t),
  };
}

/** The container's live version and how many edits wait unpublished in its workspaces (first 3 workspaces). */
export async function fetchGtm(access: string, c: { path: string; publicId: string; name: string; domains?: string[] }): Promise<GtmData> {
  const [ver, changes] = await Promise.all([
    gJson<ApiVersion>(access, `${B}/${c.path}/versions:live`).catch((e) => {
      // A container that was never published has no live version.
      if (e instanceof GoogleError && /Google 404/.test(e.message)) return null;
      throw e;
    }),
    gJson<{ workspace?: { path: string }[] }>(access, `${B}/${c.path}/workspaces`)
      .then((r) => Promise.all((r.workspace ?? []).slice(0, 3).map((w) => gJson<{ workspaceChange?: unknown[] }>(access, `${B}/${w.path}/status`).then((s) => s.workspaceChange?.length ?? 0))))
      .then((n) => n.reduce((a, b) => a + b, 0))
      .catch(() => null),
  ]);
  const constants = new Map((ver?.variable ?? []).filter((v) => v.type === "c").map((v) => [v.name, param(v.parameter, "value") ?? ""] as [string, string]));
  const at = ver?.fingerprint && /^\d{12,14}$/.test(ver.fingerprint) ? new Date(Number(ver.fingerprint)).toISOString() : null;
  return {
    container: c.path,
    publicId: c.publicId,
    name: c.name,
    domains: c.domains ?? [],
    version: ver ? { id: ver.containerVersionId ?? "?", name: ver.name || null, at } : null,
    tags: (ver?.tag ?? []).slice(0, 500).map((t) => toTag(t, constants)),
    triggers: ver?.trigger?.length ?? 0,
    variables: ver?.variable?.length ?? 0,
    changes,
  };
}
