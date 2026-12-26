import type { Cloth } from "./types";
import { ARCHIVED } from "./closetLogic";

// ふくえらび（今日の服を選ぶアプリ）へ、手持ちの服を渡す。
// 同じ場所（github.io）で公開しているので、同じブラウザなら localStorage でそのまま読める。
// ホーム画面のアイコンから開いたアプリは保存場所が分かれることがあるので、文字にして貼る方法も用意する。
// 渡すのは服選びに要る項目だけ。形を変えるときは、ふくえらびの src/logic/owned.ts も直す。
const KEY = "closet-note.clothes";

const own = (clothes: Cloth[]) => clothes.filter((c) => c.decision !== ARCHIVED);

export function leaveNote(clothes: Cloth[]) {
  const list = own(clothes).map(({ name, category, season, place, lastWorn }) => ({ name, category, season, place, lastWorn }));
  try { localStorage.setItem(KEY, JSON.stringify({ clothes: list })); } catch { /* 保存できなくても続ける */ }
}
export function removeNote() {
  try { localStorage.removeItem(KEY); } catch { /* 保存できない環境では、もともと残っていない */ }
}

/** ふくえらびの「手持ちの服」に貼る文字。1行に1着で「名前 / 秋・冬」 */
export const asText = (clothes: Cloth[]) =>
  own(clothes).map((c) => c.name + (c.season.length ? ` / ${c.season.includes("オールシーズン") ? "オールシーズン" : c.season.join("・")}` : "")).join("\n");
