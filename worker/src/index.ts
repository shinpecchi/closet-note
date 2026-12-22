/**
 * 中継役（Cloudflare Workers）
 *   画面（GitHub Pages）と Notion の間で、ログインとデータの受け渡しだけをする。
 *   服のデータもトークンも、ここには保存しない。
 *   トークンは暗号にして利用者のブラウザに渡す（ブラウザ側では中身を読めない）。
 *
 *   GET  /login     Notion の許可画面へ送る
 *   GET  /callback  許可のあと戻ってくる場所
 *   GET  /clothes   服の一覧を返す
 */
import type { Cloth, ClosetData, Seen } from "../../src/types";

export interface Env {
  APP_URL: string; // 画面のURL（最後は / で終える）
  NOTION_CLIENT_ID: string;
  NOTION_CLIENT_SECRET: string; // 秘密
  SESSION_KEY: string; // 秘密。トークンを暗号にするための、長いでたらめな文字列
  NOTION_API?: string; // テスト用
}
interface Tokens { access: string; refresh: string }

const NOTION_VERSION = "2026-03-11";
const STATE_COOKIE = "__Host-closet_state";
const REQUIRED = ["名前", "カテゴリ", "洗い方"]; // これが揃った表を「服のDB」とみなす

class HttpError extends Error {
  constructor(public status: number, public code: string) { super(code); }
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const cors = {
      "Access-Control-Allow-Origin": new URL(env.APP_URL).origin,
      "Access-Control-Allow-Headers": "Authorization",
      "Access-Control-Expose-Headers": "X-New-Session",
      "Access-Control-Max-Age": "86400",
      Vary: "Origin",
      "Cache-Control": "no-store",
    };
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (req.method !== "GET") return Response.json({ error: "not_found" }, { status: 404, headers: cors });
    try {
      if (url.pathname === "/login") return login(url, env);
      if (url.pathname === "/callback") return await callback(req, url, env);
      if (url.pathname === "/clothes") {
        const { data, newSession } = await clothes(req, env);
        return Response.json(data, { headers: { ...cors, ...(newSession && { "X-New-Session": newSession }) } });
      }
      throw new HttpError(404, "not_found");
    } catch (e) {
      const known = e instanceof HttpError;
      if (!known) console.error("unexpected", e instanceof Error ? e.message : "error");
      return Response.json({ error: known ? e.code : "server_error" }, { status: known ? e.status : 500, headers: cors });
    }
  },
};

// ---------- ログイン ----------

const callbackUrl = (url: URL) => `${url.origin}/callback`;

function login(url: URL, env: Env): Response {
  // nonce は画面が作った使い捨ての値。戻ったときに「自分が始めたログインか」を画面が確かめる
  const nonce = url.searchParams.get("nonce") ?? "";
  if (!/^[\w-]{16,64}$/.test(nonce)) throw new HttpError(400, "bad_request");
  const state = `${crypto.randomUUID()}.${nonce}`;
  const to = new URL(`${env.NOTION_API ?? "https://api.notion.com"}/v1/oauth/authorize`);
  to.search = new URLSearchParams({
    client_id: env.NOTION_CLIENT_ID, redirect_uri: callbackUrl(url), response_type: "code", owner: "user", state,
  }).toString();
  return new Response(null, {
    status: 302,
    headers: {
      Location: to.toString(),
      "Set-Cookie": `${STATE_COOKIE}=${state}; Path=/; Max-Age=600; HttpOnly; Secure; SameSite=Lax`,
      "Cache-Control": "no-store",
    },
  });
}

async function callback(req: Request, url: URL, env: Env): Promise<Response> {
  const back = (hash: Record<string, string>) =>
    new Response(null, {
      status: 302,
      headers: {
        Location: `${env.APP_URL}#${new URLSearchParams(hash)}`,
        "Set-Cookie": `${STATE_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`,
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
      },
    });
  const state = url.searchParams.get("state") ?? "";
  const cookie = (req.headers.get("Cookie") ?? "").split(/;\s*/).find((c) => c.startsWith(`${STATE_COOKIE}=`));
  if (!state || cookie?.slice(STATE_COOKIE.length + 1) !== state) return back({ error: "state" });
  if (url.searchParams.has("error")) return back({ error: "denied" });
  const code = url.searchParams.get("code");
  if (!code) return back({ error: "login" });
  const tokens = await requestToken(env, { grant_type: "authorization_code", code, redirect_uri: callbackUrl(url) });
  if (!tokens) return back({ error: "login" });
  return back({ session: await seal(tokens, env.SESSION_KEY), nonce: state.slice(state.indexOf(".") + 1) });
}

async function requestToken(env: Env, body: Record<string, string>): Promise<Tokens | null> {
  const res = await fetch(`${env.NOTION_API ?? "https://api.notion.com"}/v1/oauth/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${btoa(`${env.NOTION_CLIENT_ID}:${env.NOTION_CLIENT_SECRET}`)}`,
      "Content-Type": "application/json", Accept: "application/json", "Notion-Version": NOTION_VERSION,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) { console.error("token request failed", res.status); return null; }
  const j = (await res.json()) as { access_token: string; refresh_token: string };
  return { access: j.access_token, refresh: j.refresh_token };
}

// ---------- 服の一覧 ----------

async function clothes(req: Request, env: Env): Promise<{ data: ClosetData; newSession?: string }> {
  const sealed = (req.headers.get("Authorization") ?? "").replace(/^Bearer /, "");
  let tokens = await unseal(sealed, env.SESSION_KEY);
  if (!tokens) throw new HttpError(401, "login_required");
  let newSession: string | undefined;

  // body があれば POST、なければ GET
  const notion: Notion = async (path, body, retry = true) => {
    const res = await fetch(`${env.NOTION_API ?? "https://api.notion.com"}/v1/${path}`, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${tokens!.access}`, "Notion-Version": NOTION_VERSION, ...(body && { "Content-Type": "application/json" }) },
      ...(body && { body: JSON.stringify(body) }),
    });
    if (res.status === 401 && retry) {
      // 期限切れなら、更新用トークンで1回だけ取り直す
      const next = await requestToken(env, { grant_type: "refresh_token", refresh_token: tokens!.refresh });
      if (!next) throw new HttpError(401, "login_required");
      tokens = next;
      newSession = await seal(next, env.SESSION_KEY);
      return notion(path, body, false);
    }
    if (res.status === 401) throw new HttpError(401, "login_required");
    if (res.status === 429) throw new HttpError(429, "busy");
    if (!res.ok) { console.error("notion error", res.status); throw new HttpError(502, "notion_error"); }
    return res.json();
  };

  const { source, seen } = await findSource(notion);
  if (!source) {
    // ログインを更新していた場合に備え、エラーでも新しいセッションを捨てない
    return { data: { updatedAt: new Date().toISOString(), clothes: [], noDatabase: true, seen }, newSession };
  }

  const pages: any[] = [];
  let cursor: string | undefined;
  do {
    const r = await notion(`data_sources/${source}/query`, { page_size: 100, ...(cursor && { start_cursor: cursor }) });
    pages.push(...r.results);
    cursor = r.has_more ? r.next_cursor : undefined;
  } while (cursor && pages.length < 2000);
  return { data: { updatedAt: new Date().toISOString(), clothes: pages.map(toCloth) }, newSession };
}

type Notion = (path: string, body?: object, retry?: boolean) => Promise<any>;

/**
 * 許可された範囲から「服のDB」を探す。
 *   1. 検索で出てきたDBを見る
 *   2. 見つからなければ、許可されたページの中にあるDBをたどる
 *      （検索は、許可した直後のDBなどを出さないことがあるため）
 * 見つからなかったときは、見えたものの名前と足りない項目を seen で返す
 */
export async function findSource(notion: Notion): Promise<{ source: string | null; seen: Seen[] }> {
  const seen: Seen[] = [];
  const checked = new Set<string>();
  const matches = (d: any): boolean => {
    checked.add(d.id);
    const missing = REQUIRED.filter((name) => !d.properties?.[name]);
    if (missing.length === 0) return true;
    seen.push({ name: plain(d.title) || "（名前なし）", missing });
    return false;
  };
  const found = await notion("search", { filter: { property: "object", value: "data_source" }, page_size: 100 });
  for (const d of found.results) if (matches(d)) return { source: d.id, seen: [] };

  // 無料枠では1回の処理で外に出られるのが50回までなので、たどる数に上限をつける
  let budget = 30;
  const get = async (path: string): Promise<any | null> => {
    if (budget-- <= 0) return null;
    try { return await notion(path); } catch (e) {
      if (e instanceof HttpError && e.code === "notion_error") return null; // 見えないものは飛ばす
      throw e;
    }
  };
  const tryId = async (id: string): Promise<boolean> => {
    if (checked.has(id)) return false;
    checked.add(id);
    const d = await get(`data_sources/${id}`);
    return d !== null && matches(d);
  };
  const pages = (await notion("search", { filter: { property: "object", value: "page" }, page_size: 50 })).results as any[];
  // 服1着のページが見えていれば、その親がDB
  for (const id of new Set(pages.map((p) => p.parent?.data_source_id).filter(Boolean))) if (await tryId(id)) return { source: id, seen: [] };
  for (const p of pages.filter((p) => !p.parent?.data_source_id)) {
    const title = Object.values<any>(p.properties ?? {}).find((v) => v?.type === "title")?.title;
    seen.push({ name: plain(title) || "（名前なし）", missing: null });
    const blocks = await get(`blocks/${p.id}/children?page_size=100`);
    for (const b of blocks?.results ?? []) {
      if (b.type !== "child_database") continue;
      const db = await get(`databases/${b.id}`);
      for (const d of db?.data_sources ?? []) if (await tryId(d.id)) return { source: d.id, seen: [] };
    }
  }
  return { source: null, seen: seen.slice(0, 10) };
}

const plain = (t: any): string => (t ?? []).map((x: any) => x.plain_text).join("");

export function toCloth(page: any): Cloth {
  const p = page.properties;
  const text = (v: any): string | null => (v?.title ?? v?.rich_text ?? []).map((t: any) => t.plain_text).join("") || null;
  const one = (v: any): string | null => v?.select?.name ?? null;
  const many = (v: any): string[] => (v?.multi_select ?? []).map((o: any) => o.name);
  return {
    id: page.id,
    name: text(p["名前"]) ?? "（名前なし）",
    category: many(p["カテゴリ"]),
    season: many(p["季節"]),
    color: one(p["色"]),
    decision: one(p["判断"]),
    lastWorn: p["最終着用日"]?.date?.start?.slice(0, 10) ?? null,
    wash: many(p["洗い方"]),
    dryer: one(p["乾燥機"]),
    washNote: text(p["洗濯メモ"]),
    place: one(p["置き場所"]),
    notionUrl: page.url ?? null,
  };
}

// ---------- トークンの暗号化（AES-GCM） ----------

async function key(secret: string): Promise<CryptoKey> {
  if (!secret || secret.length < 32) throw new Error("SESSION_KEY must be 32+ characters");
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return crypto.subtle.importKey("raw", hash, "AES-GCM", false, ["encrypt", "decrypt"]);
}
export async function seal(t: Tokens, secret: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const enc = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await key(secret), new TextEncoder().encode(JSON.stringify(t))));
  return btoa(String.fromCharCode(...iv, ...enc)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export async function unseal(s: string, secret: string): Promise<Tokens | null> {
  const k = await key(secret);
  try {
    const raw = Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
    const dec = await crypto.subtle.decrypt({ name: "AES-GCM", iv: raw.slice(0, 12) }, k, raw.slice(12));
    return JSON.parse(new TextDecoder().decode(dec)) as Tokens;
  } catch {
    return null; // 壊れている・別の鍵で作られた
  }
}
