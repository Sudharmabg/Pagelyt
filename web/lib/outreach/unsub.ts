/* Unsubscribe links for outreach emails. The token is the email address plus an HMAC-SHA256 signature
   (OUTREACH_UNSUB_SECRET), so nobody can unsubscribe someone else's address by guessing. Web Crypto, so it runs on
   Workers and in Node. */

const enc = new TextEncoder();
const b64url = (buf: ArrayBuffer | Uint8Array) => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const fromB64url = (s: string) => {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

export const unsubOn = () => (process.env.OUTREACH_UNSUB_SECRET ?? "").length >= 16;

async function sign(value: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(process.env.OUTREACH_UNSUB_SECRET ?? ""), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", key, enc.encode(`unsub:${value}`)));
}

/** A token for one email address (lower-cased). */
export async function unsubToken(email: string): Promise<string> {
  const v = email.trim().toLowerCase();
  return `${b64url(enc.encode(v))}.${await sign(v)}`;
}

/** The email address a token was made for, or null when it is malformed or the signature doesn't match. */
export async function readUnsubToken(token: string): Promise<string | null> {
  if (!unsubOn()) return null;
  const [a, s] = String(token || "").split(".");
  if (!a || !s || a.length > 400) return null;
  let email: string;
  try {
    email = new TextDecoder().decode(fromB64url(a));
  } catch {
    return null;
  }
  const want = await sign(email);
  if (want.length !== s.length) return null;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ s.charCodeAt(i);
  return diff === 0 && email.includes("@") ? email : null;
}
