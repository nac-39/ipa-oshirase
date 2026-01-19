export interface Env {
  STATE: KVNamespace;
  NOTIFY_WEBHOOK: string;
}

const TARGET_URL = "https://www.ipa.go.jp/shiken/2026/ap_koudo_sc-cbt.html";
const STATE_KEY = "latest-hash";

async function hashContent(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function notify(webhook: string, message: string) {
  const payload = { text: message };
  await fetch(webhook, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

async function checkAndNotify(env: Env): Promise<string> {
  const res = await fetch(TARGET_URL, { headers: { "User-Agent": "ipa-oshirase-bot" } });
  if (!res.ok) throw new Error(`Failed to fetch ${TARGET_URL}: ${res.status}`);

  const body = await res.text();
  const currentHash = await hashContent(body);
  const previousHash = await env.STATE.get(STATE_KEY);

  if (!previousHash) {
    await env.STATE.put(STATE_KEY, currentHash);
    return "Initialized hash";
  }

  if (previousHash === currentHash) {
    return "No change";
  }

  await env.STATE.put(STATE_KEY, currentHash);
  const message = `IPA試験ページが更新されました: ${TARGET_URL}`;
  await notify(env.NOTIFY_WEBHOOK, message);
  return "Change detected and notification sent";
}

export default {
  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(checkAndNotify(env));
  },
  async fetch(_req: Request, env: Env): Promise<Response> {
    try {
      const result = await checkAndNotify(env);
      return new Response(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      return new Response(message, { status: 500 });
    }
  },
};
