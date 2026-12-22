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

const list = (r: any[]) => Response.json({ results: r, has_more: false });
const authed = async () => ({ Authorization: `Bearer ${await seal({ access: "a", refresh: "r" }, env.SESSION_KEY)}` });
const isPages = (i: RequestInit) => JSON.parse(i.body as string).filter?.value === "page";
const parentPage = { id: "pg", parent: { type: "workspace" }, properties: { title: { type: "title", title: [{ plain_text: "服の管理" }] } } };

test("DB探し：検索に出なくても、許可したページの中のDBをたどる", async () => {
  mock((u, i) => {
    if (u.endsWith("/search")) return list(isPages(i) ? [parentPage] : []);
    if (u.includes("/blocks/pg/children")) return list([{ id: "t", type: "paragraph" }, { id: "db2", type: "child_database" }, { id: "db1", type: "child_database" }]);
    if (u.endsWith("/databases/db2")) return Response.json({ data_sources: [{ id: "ds2" }] });
    if (u.endsWith("/databases/db1")) return Response.json({ data_sources: [{ id: "ds1" }] });
    if (u.endsWith("/data_sources/ds2")) return Response.json({ id: "ds2", title: [{ plain_text: "理想の型" }], properties: { 役割: {} } });
    if (u.endsWith("/data_sources/ds1")) return Response.json({ id: "ds1", title: [], properties: props });
    if (u.endsWith("/data_sources/ds1/query")) return list([page("a")]);
    return new Response("", { status: 404 });
  });
  const j = (await (await get("/clothes", await authed())).json()) as any;
  assert.equal(j.noDatabase, undefined);
  assert.equal(j.clothes.length, 1);
});
test("DB探し：服1着のページだけ見えるときは、親のDBを使う", async () => {
  mock((u, i) => u.endsWith("/search") ? list(isPages(i) ? [{ ...page("a"), parent: { type: "data_source_id", data_source_id: "ds1" } }] : [])
    : u.endsWith("/data_sources/ds1") ? Response.json({ id: "ds1", properties: props }) : list([page("a")]));
  assert.equal(((await (await get("/clothes", await authed())).json()) as any).clothes.length, 1);
});
test("DB探し：見つからなければ、見えたものと足りない項目を返す", async () => {
  mock((u, i) => u.endsWith("/search") ? list(isPages(i) ? [parentPage] : [{ id: "x", title: [{ plain_text: "服リスト" }], properties: { 名前: {} } }]) : list([]));
  const j = (await (await get("/clothes", await authed())).json()) as any;
  assert.equal(j.noDatabase, true);
  assert.deepEqual(j.seen, [{ name: "服リスト", missing: ["カテゴリ", "洗い方"] }, { name: "服の管理", missing: null }]);
});
test("DB探し：ページが多くても、外に出る回数は50回を超えない", async () => {
  let n = 0;
  mock((u, i) => { n++; return u.endsWith("/search") ? list(isPages(i) ? Array.from({ length: 50 }, (_, k) => ({ ...parentPage, id: "p" + k })) : []) : list([{ id: "d" + n, type: "child_database" }]); });
  await get("/clothes", await authed());
  assert.ok(n < 50, String(n));
});
