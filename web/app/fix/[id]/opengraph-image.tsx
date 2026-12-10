import { GUIDES } from "@/lib/scan/guides";
import { MODULE_NAMES, type ModuleKey } from "@/lib/scan/types";
import { OG_SIZE, ogCard } from "../../og-card";

export const alt = "Pagelyt fix guide";
export const size = OG_SIZE;
export const contentType = "image/png";

/** Each area's tone, the same as the .ga-* colours on the guide pages. */
const AREA_TONE: Record<ModuleKey, string> = {
  health: "#13704b",
  performance: "#b33c12",
  seo: "#1f56b0",
  geo: "#6a30bd",
  security: "#8a5300",
  accessibility: "#0f6a78",
  domain: "#45507a",
  privacy: "#a3245a",
  code: "#3f3cbb",
};

export function generateStaticParams() {
  return Object.keys(GUIDES).map((id) => ({ id }));
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const g = GUIDES[(await params).id];
  if (!g) return ogCard({ kind: "Fix guide", title: "Website fix guides", sub: "Step-by-step help for common website issues." });
  return ogCard({ kind: `Fix guide · ${MODULE_NAMES[g.module]}`, title: g.title, sub: g.summary, color: AREA_TONE[g.module] });
}
