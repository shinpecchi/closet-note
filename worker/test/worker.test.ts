import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import worker, { seal, unseal, type Env } from "../src/index";

const env: Env = { APP_URL: "https://example.github.io/app/", NOTION_CLIENT_ID: "id", NOTION_CLIENT_SECRET: "secret", SESSION_KEY: "k".repeat(40) };
const W = "https://w.example";
const NONCE = "n".repeat(20);
const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });
const mock = (f: (url: string, init: RequestInit) => Response) => { globalThis.fetch = (async (u: any, i: any) => f(String(u), i)) as typeof fetch; };
const get = (path: string, headers: Record<string, string> = {}) => worker.fetch(new Request(W + path, { headers }), env);
const props = { 名前: {}, カテゴリ: {}, 洗い方: {} };
const page = (id: string) => ({ id, url: "https://notion/" + id, properties: { 名前: { title: [{ plain_text: "シャツ" }] }, カテゴリ: { multi_select: [{ name: "トップス" }] }, 洗い方: { multi_select: [{ name: "洗濯機" }, { name: "陰干し" }] }, 価格: { number: 2990 } } });
const begin = async () => {
  const r = await get(`/login?nonce=${NONCE}`);
  return { state: new URL(r.headers.get("Location")!).searchParams.get("state")!, cookie: r.headers.get("Set-Cookie")!.split(";")[0]! };
};
const hashOf = (r: Response) => new URLSearchParams(new URL(r.headers.get("Location")!).hash.slice(1));

test("ログイン：トークンは暗号のまま画面に渡る", async () => {
  const { state, cookie } = await begin();
  mock(() => Response.json({ access_token: "ACCESS", refresh_token: "REFRESH" }));
  const r = await get(`/callback?code=c&state=${state}`, { Cookie: cookie });
  assert.ok(r.headers.get("Location")!.startsWith(env.APP_URL + "#"));
  assert.ok(!r.headers.get("Location")!.includes("ACCESS"));
  assert.equal(hashOf(r).get("nonce"), NONCE);
  assert.deepEqual(await unseal(hashOf(r).get("session")!, env.SESSION_KEY), { access: "ACCESS", refresh: "REFRESH" });
});
test("ログイン：state が違えばトークンを取りに行かない", async () => {
  const { cookie } = await begin();
  mock(() => { throw new Error("呼ばれてはいけない"); });
  assert.equal(hashOf(await get("/callback?code=c&state=fake", { Cookie: cookie })).get("error"), "state");
  const { state } = await begin();
  assert.equal(hashOf(await get(`/callback?code=c&state=${state}`)).get("error"), "state");
});
test("一覧：続きのページまで取り、価格は返さない", async () => {
  mock((u, i) => u.endsWith("/search") ? Response.json({ results: [{ id: "x", properties: {} }, { id: "ds", properties: props }] })
    : JSON.parse(i.body as string).start_cursor ? Response.json({ results: [page("b")], has_more: false })
    : Response.json({ results: [page("a")], has_more: true, next_cursor: "n" }));
  const r = await get("/clothes", { Authorization: `Bearer ${await seal({ access: "a", refresh: "r" }, env.SESSION_KEY)}` });
  const t = await r.text();
  assert.equal(JSON.parse(t).clothes.length, 2);
  assert.deepEqual(JSON.parse(t).clothes[0].wash, ["洗濯機", "陰干し"]);
  assert.ok(!t.includes("2990"));
  assert.equal(r.headers.get("Access-Control-Allow-Origin"), "https://example.github.io");
});
test("一覧：期限切れなら更新し、新しいセッションを返す", async () => {
  mock((u, i) => u.endsWith("/oauth/token") ? Response.json({ access_token: "NEW", refresh_token: "NEW2" })
    : (i.headers as any).Authorization !== "Bearer NEW" ? new Response("", { status: 401 }) : Response.json({ results: [] }));
  const r = await get("/clothes", { Authorization: `Bearer ${await seal({ access: "old", refresh: "r" }, env.SESSION_KEY)}` });
  assert.equal(r.status, 200);
  assert.equal(((await r.json()) as any).noDatabase, true);
  assert.equal((await unseal(r.headers.get("X-New-Session")!, env.SESSION_KEY))?.access, "NEW");
});
test("一覧：でたらめなセッションは断る", async () => {
  assert.equal((await get("/clothes", { Authorization: "Bearer xxx" })).status, 401);
  assert.equal((await get("/clothes")).status, 401);
});
