/* llms.txt validator: a pure parser for the llmstxt.org format, used in the browser so results update as the file is
   edited. Format: an H1 with the site's name (required, first), an optional "> summary" blockquote, optional
   free text, then H2 sections that list links as "- [name](url): notes". A section called "Optional" holds links
   an assistant can skip when it's short on room. */

export type LlmsLevel = "error" | "warn" | "info";
export type LlmsIssue = { level: LlmsLevel; text: string; line?: number };
export type LlmsLink = { name: string; url: string; note: string; line: number };
export type LlmsSection = { name: string; line: number; links: LlmsLink[] };
export type LlmsReport = {
  title: string | null;
  summary: string | null;
  sections: LlmsSection[];
  links: LlmsLink[];
  issues: LlmsIssue[];
  verdict: "ok" | "warn" | "bad";
};

const LINK = /^[-*+]\s+\[([^\]]+)\]\(([^)\s]+)\)\s*(?::\s*(.*))?$/;
/** Over this size the file stops being a quick summary; that's what llms-full.txt is for. */
export const LLMS_BIG = 50 * 1024;

export function parseLlms(text: string, base?: string): LlmsReport {
  const issues: LlmsIssue[] = [];
  const lines = text.replace(/^﻿/, "").split(/\r?\n/);
  let title: string | null = null;
  let summary: string | null = null;
  const sections: LlmsSection[] = [];
  let cur: LlmsSection | null = null;
  let seenContent = false;
  const urls = new Map<string, number>();

  lines.forEach((raw, i) => {
    const n = i + 1;
    const line = raw.trim();
    if (!line) return;
    if (/^#\s/.test(line)) {
      if (title !== null) issues.push({ level: "warn", line: n, text: "A second H1 heading. The file should have exactly one, the site's name, on the first line." });
      else {
        if (seenContent) issues.push({ level: "error", line: n, text: "The H1 heading must be the first line of the file." });
        title = line.replace(/^#\s+/, "").trim();
      }
      seenContent = true;
      return;
    }
    seenContent = true;
    if (/^##\s/.test(line)) {
      cur = { name: line.replace(/^##\s+/, "").trim(), line: n, links: [] };
      sections.push(cur);
      return;
    }
    if (/^#{3,6}\s/.test(line)) {
      issues.push({ level: "info", line: n, text: "Headings below H2 are fine, but links are grouped by their H2 section." });
      return;
    }
    if (line.startsWith(">")) {
      if (summary === null && !sections.length) summary = line.replace(/^>\s?/, "").trim();
      else if (summary !== null && !sections.length) summary += " " + line.replace(/^>\s?/, "").trim();
      return;
    }
    if (/^[-*+]\s/.test(line)) {
      const m = line.match(LINK);
      if (!m) {
        if (cur) issues.push({ level: "warn", line: n, text: "A list item that isn't a link. Use - [Page name](https://…): short note." });
        return;
      }
      const [, name, href, note] = m;
      let url = href;
      if (!/^https?:\/\//i.test(href)) {
        if (base) {
          try {
            url = new URL(href, base).href;
          } catch {
            /* left as written */
          }
        }
        issues.push({ level: "warn", line: n, text: `"${href}" is a relative address. Use the full https:// URL so assistants can open it anywhere.` });
      }
      const link = { name: name.trim(), url, note: (note ?? "").trim(), line: n };
      if (!cur) {
        issues.push({ level: "warn", line: n, text: "A link before the first H2 section. Put links under a ## heading such as ## Docs or ## Services." });
        return;
      }
      if (urls.has(url)) issues.push({ level: "info", line: n, text: `Listed twice (also on line ${urls.get(url)}).` });
      else urls.set(url, n);
      cur.links.push(link);
    }
  });

  if (!lines.some((l) => l.trim())) issues.unshift({ level: "error", text: "The file is empty." });
  else if (title === null) issues.unshift({ level: "error", text: "No H1 heading. The first line should be # followed by your site or project name." });
  else if (!title) issues.unshift({ level: "error", text: "The H1 heading is empty." });
  if (title !== null && summary === null) issues.push({ level: "warn", text: "No summary. Add a line starting with > under the title: one sentence on what the site is and who it's for." });
  if (title !== null && !sections.length) issues.push({ level: "warn", text: "No H2 sections. Group your key pages under ## headings so assistants know where to look." });
  for (const s of sections) if (!s.links.length) issues.push({ level: "info", line: s.line, text: `The "${s.name}" section has no links.` });
  const links = sections.flatMap((s) => s.links);
  if (sections.length && !links.length) issues.push({ level: "warn", text: "No links. The point of llms.txt is to point assistants at your most useful pages." });
  if (text.length > LLMS_BIG) issues.push({ level: "info", text: `The file is ${Math.round(text.length / 1024)} KB. Keep llms.txt short and put full content in llms-full.txt.` });
  const verdict = issues.some((i) => i.level === "error") ? "bad" : issues.some((i) => i.level === "warn") ? "warn" : "ok";
  return { title, summary, sections, links, issues, verdict };
}
