import type { ClosetData } from "./types";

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

export async function loadCloset(): Promise<ClosetData> {
  let res: Response;
  try {
    res = await fetch(`${API}/clothes`, { headers: { Authorization: `Bearer ${session}` } });
  } catch {
    throw new ApiError("offline");
  }
  const renewed = res.headers.get("X-New-Session");
  if (renewed) { session = renewed; set(local, SESSION, renewed); }
  if (res.ok) return (await res.json()) as ClosetData;
  const { error } = (await res.json().catch(() => ({ error: "server_error" }))) as { error: string };
  if (error === "login_required") disconnect();
  throw new ApiError(error);
}
