import { requireNativeModule } from "expo";
type Reply = { status: number; body: string; cacheable: boolean };
type Pending = { key: string; result: Promise<Reply>; users: number };
const transport = requireNativeModule<{
  publicPage(key: string, url: string, agent: string): Promise<Reply>;
  cancelPage(key: string): Promise<void>;
  cacheHit(host: string): Promise<void>;
}>("ManhuaguiAccount");
const pending = new Map<string, Pending>();
let serial = 0;

// Only anonymous GETs share a response. Each caller owns its cancellation.
export async function publicPage(
  url: string,
  options: {
    signal: AbortSignal;
    headers: { "User-Agent": string };
    credentials: "omit";
  },
) {
  const signal = options.signal;
  if (signal.aborted) throw Error("Cancelled");
  let entry = pending.get(url);
  if (!entry) {
    const key = String(++serial);
    entry = {
      key,
      result: transport.publicPage(key, url, options.headers["User-Agent"]),
      users: 0,
    };
    pending.set(url, entry);
  }
  const current = entry;
  current.users++;
  let cancel: () => void = () => {};
  try {
    const reply = await Promise.race([
      current.result,
      new Promise<never>((_, reject) => {
        cancel = () => reject(Error("Cancelled"));
        signal.addEventListener("abort", cancel);
      }),
    ]);
    return {
      ok: reply.status >= 200 && reply.status < 300,
      status: reply.status,
      cacheable: reply.cacheable,
      text: async () => reply.body,
      json: async () => JSON.parse(reply.body),
    };
  } finally {
    signal.removeEventListener("abort", cancel);
    if (--current.users === 0) {
      pending.delete(url);
      if (signal.aborted)
        void transport.cancelPage(current.key).catch(() => {});
    }
  }
}

// Keep only successfully parsed, public details in memory. Do not cache challenges.
const details = new Map<string, { expires: number; value: unknown }>();
export async function comicDetails<T extends { sections: unknown[] }>(
  url: string,
  signal: AbortSignal,
  headers: { "User-Agent": string },
  parse: (html: string) => Promise<T>,
) {
  const cached = details.get(url);
  if (cached && cached.expires > Date.now()) {
    void transport.cacheHit(url.split("/")[2]).catch(() => {});
    return cached.value as T;
  }
  details.delete(url);
  const response = await publicPage(url, {
    signal,
    headers,
    credentials: "omit",
  });
  if (!response.ok) throw Error("HTTP " + response.status);
  const replyText = await response.text();
  const value = await parse(replyText);
  if (
    response.cacheable &&
    value.sections.length &&
    !signal.aborted &&
    !/\bblock_cc["\']?\s*:/.test(replyText)
  ) {
    if (details.size >= 12) details.delete(details.keys().next().value!);
    details.set(url, { value, expires: Date.now() + 60000 });
  }
  return value;
}
