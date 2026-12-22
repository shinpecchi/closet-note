import type { ClosetData, ClothChange } from "./types";

// 中継役のURL。GitHub の Variables（VITE_API_URL）か .env で指定する
const API = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");
const SESSION = "closet-note.session";
const NONCE = "closet-note.nonce";

// 保存できない環境（プライベートブラウズなど）でも落ちないようにする
const get = (s: () => Storage, k: string) => { try { return s().getItem(k); } catch { return null; } };
const set = (s: () => Storage, k: string, v: string | null) => {
  try { v === null ? s().removeItem(k) : s().setItem(k, v); } catch { /* 保存できなくても続ける */ }
};
const local = () => localStorage;
const tab = () => sessionStorage;

let session: string | null = get(local, SESSION);

export class ApiError extends Error {}
export const isReady = () => API !== "";
export const isConnected = () => session !== null;

export function connect() {
  const nonce = crypto.randomUUID();
  set(tab, NONCE, nonce);
  location.assign(`${API}/login?nonce=${nonce}`);
}
export function disconnect() {
  session = null;
  set(local, SESSION, null);
}

/** Notion から戻ってきたとき、URLの # の後ろを受け取って消す。問題があれば理由を返す */
export function finishLogin(): string | null {
  const p = new URLSearchParams(location.hash.slice(1));
  const got = p.get("session");
  const error = p.get("error");
  if (!got && !error) return null;
  history.replaceState(null, "", location.pathname + location.search);
  const nonce = get(tab, NONCE);
  set(tab, NONCE, null);
  if (error) return error;
  if (!nonce || nonce !== p.get("nonce")) return "state"; // 他人が作ったリンクから入らされるのを防ぐ
  session = got;
  set(local, SESSION, got);
  return null;
}

export const loadCloset = () => call<ClosetData>("/clothes");
export const saveCloth = (id: string, change: ClothChange) => call<{ ok: true }>(`/clothes/${id}`, change);

// 同時に送ると、ログインの更新が二重になって切れることがあるので、1つずつ順番に送る
let queue: Promise<unknown> = Promise.resolve();
function call<T>(path: string, body?: object): Promise<T> {
  const next = queue.then(() => send<T>(path, body));
  queue = next.catch(() => {});
  return next;
}

async function send<T>(path: string, body?: object): Promise<T> {
  if (session === null) throw new ApiError("login_required");
  let res: Response;
  try {
    res = await fetch(API + path, {
      headers: { Authorization: `Bearer ${session}`, ...(body && { "Content-Type": "application/json" }) },
      ...(body && { method: "POST", body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiError("offline");
  }
  const renewed = res.headers.get("X-New-Session");
  if (renewed) { session = renewed; set(local, SESSION, renewed); }
  if (res.ok) return (await res.json()) as T;
  const { error } = (await res.json().catch(() => ({ error: "server_error" }))) as { error: string };
  if (error === "login_required") disconnect();
  throw new ApiError(error);
}
