import { parseOpenAI, type Raw } from "./parse";

/* AI visibility asks ChatGPT only (OpenAI Responses API with web search). It is switched on when
   OPENAI_API_KEY is set as a server secret. Results vary by model, prompt, location and time, and
   the API is not identical to the consumer app, so the product always presents them as samples. */

export const PROVIDER = { id: "openai", label: "ChatGPT" } as const;

/** Earlier runs may hold other providers; every view counts ChatGPT runs only. */
export const isTracked = (provider: string) => provider === PROVIDER.id;

/* Local dev without a key: dev-mock sets OPENAI_MOCK_URL, and its fake OpenAI answers instead. */
const mockBase = () => (process.env.OPENAI_API_KEY ? "" : process.env.OPENAI_MOCK_URL || "");
export const configuredProviders = () => (process.env.OPENAI_API_KEY || mockBase() ? [{ ...PROVIDER }] : []);
export const providerLabel = (id: string) => (id === PROVIDER.id ? PROVIDER.label : id);

export async function askChatGpt(prompt: string): Promise<Raw> {
  const key = process.env.OPENAI_API_KEY || (mockBase() ? "mock" : "");
  if (!key) throw new Error("OPENAI_API_KEY is not set.");
  const base = (mockBase() || "https://api.openai.com").replace(/\/$/, "");
  // gpt-4.1-mini shuts down on 14 Jan 2027; gpt-6-luna is OpenAI's replacement. Low reasoning keeps a check quick.
  const model = process.env.OPENAI_MODEL || "gpt-6-luna";
  const reasoning = /^(gpt-[5-9]|o\d)/.test(model) ? { reasoning: { effort: "low" } } : {};
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 45_000);
  try {
    const r = await fetch(`${base}/v1/responses`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({ model, tools: [{ type: "web_search" }], input: prompt, ...reasoning }),
      signal: ctl.signal,
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}: ${(await r.text()).slice(0, 160)}`);
    return parseOpenAI((await r.json()) as Record<string, unknown>);
  } finally {
    clearTimeout(t);
  }
}
