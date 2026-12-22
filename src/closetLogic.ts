import type { Cloth } from "./types";
import { lookOf } from "./garment";

export const CATEGORIES = ["すべて", "トップス", "中間着", "アウター", "ボトムス", "靴", "靴下", "下着"];
export const PLACES = ["すべて", "クローゼット", "自分の部屋", "別の場所（しまった）"];
export const ARCHIVED = "アーカイブ（手放した）";
export const WASH_FILTERS = ["すべて", "洗濯機で洗える", "手洗い・店に出す", "未登録"] as const;
export type WashFilter = (typeof WASH_FILTERS)[number];

export function washGroup(c: Cloth): Exclude<WashFilter, "すべて"> {
  const has = (v: string) => c.wash.includes(v);
  if (has("家で洗えない")) return "手洗い・店に出す"; // 食い違う登録があれば安全な側に寄せる
  if (has("洗濯機")) return "洗濯機で洗える";
  if (has("手洗い") || has("クリーニング")) return "手洗い・店に出す";
  return "未登録"; // 「陰干し」などだけで、洗い方そのものが無い場合も含む
}

export function daysSince(date: string | null): number | null {
  if (!date) return null;
  return Math.floor((Date.now() - new Date(date).getTime()) / 86_400_000);
}

// 「シャツ（サックスブルー）」→ 名前と色に分ける
export function splitName(c: Cloth): { title: string; colorName: string | null } {
  const m = c.name.match(/^(.*?)（([^）]+)）$/);
  return m ? { title: m[1]!, colorName: m[2]! } : { title: c.name, colorName: c.color };
}


export type Season = "春" | "夏" | "秋" | "冬";
export function currentSeason(d = new Date()): Season {
  const m = d.getMonth() + 1;
  return m >= 3 && m <= 5 ? "春" : m >= 6 && m <= 8 ? "夏" : m >= 9 && m <= 11 ? "秋" : "冬";
}
export const inSeason = (c: Cloth, s: Season) => c.season.includes(s) || c.season.includes("オールシーズン");
/** ハンガーに掛けて見せる服（靴・靴下・下着は掛けない） */
export const canHang = (c: Cloth) => !["shoes", "socks", "boxers"].includes(lookOf(c).shape);

/** 一覧を開くときの絞り込み */
export interface Filters { category: string; wash: WashFilter; place: string; season: string }
export const NO_FILTER: Filters = { category: "すべて", wash: "すべて", place: "すべて", season: "すべて" };

type Group = Exclude<WashFilter, "すべて">;
export const TONE: Record<Group, string> = { "洗濯機で洗える": "ok", "手洗い・店に出す": "care", "未登録": "none" };
export const WASH_LABEL: Record<Group, string> = { "洗濯機で洗える": "洗濯機で洗える", "手洗い・店に出す": "手洗い・店に出す", "未登録": "洗い方はまだ未登録" };
