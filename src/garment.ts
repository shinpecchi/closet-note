import type { Cloth } from "./types";

// 服の名前と種類から「どの形・色・柄のイラストを描くか」を決める。
// 思った絵にならない服があれば、下の表にことばを足す。

export type Shape =
  | "tee" | "longTee" | "shirt" | "standShirt" | "polo" | "sweat" | "halfZip" | "knit"
  | "cardigan" | "hoodie" | "jacket" | "down" | "pants" | "denim" | "shoes" | "socks" | "boxers";
export type Pattern = "plain" | "border" | "stripe";
export interface Look { shape: Shape; color: string; pattern: Pattern }

// 上から順に見て、最初に当てはまったものを使う
const SHAPES: [RegExp, Shape][] = [
  [/デニム|ジーンズ/, "denim"],
  [/パンツ|チノ|スラックス/, "pants"],
  [/靴下|ソックス/, "socks"],
  [/シューズ|スニーカー|靴/, "shoes"],
  [/ダウン(?!シャツ|長袖|半袖)(?<!ボタンダウン)/, "down"],
  [/ハーフジップ/, "halfZip"],
  [/パーカー|フーディ/, "hoodie"],
  [/カーディガン/, "cardigan"],
  [/ブルゾン|ジャケット|コート|アウター/, "jacket"],
  [/ポロ/, "polo"],
  [/スタンドカラー/, "standShirt"],
  [/ボタンダウン|ブロード|オックス|洗いざらし/, "shirt"],
  [/スウェット/, "sweat"],
  [/セーター|ニット|フリース/, "knit"],
  [/長袖T|ロンT/, "longTee"],
  [/Tシャツ|カットソー/, "tee"],
  [/シャツ/, "shirt"],
];
const BY_CATEGORY: Record<string, Shape> = {
  ボトムス: "pants", 靴: "shoes", 靴下: "socks", 下着: "boxers", アウター: "jacket", 中間着: "cardigan", トップス: "longTee",
};

// 名前に入っている細かい色を優先し、無ければ Notion の「色」を使う
const COLORS: [RegExp, string][] = [
  [/スモーキーブルー/, "#8098aa"],
  [/サックス/, "#a9c6de"],
  [/ライトブルー/, "#b5d3e6"],
  [/ダークネイビー|インディゴ/, "#28324a"],
  [/ネイビー/, "#33415f"],
  [/チャコール/, "#55575b"],
  [/ダークグレー/, "#65676b"],
  [/ライトグレー/, "#c9c9c6"],
  [/グレー/, "#96989b"],
  [/黒|ブラック/, "#303033"],
  [/ベージュ/, "#d3bf9f"],
  [/白|ホワイト|生成/, "#f6f4ee"],
];
const UNKNOWN_COLOR = "#cfc8bc";

export function lookOf(c: Cloth): Look {
  const shape =
    SHAPES.find(([re]) => re.test(c.name))?.[1] ??
    c.category.map((k) => BY_CATEGORY[k]).find(Boolean) ??
    "longTee";
  const color =
    COLORS.find(([re]) => re.test(c.name))?.[1] ??
    COLORS.find(([re]) => c.color !== null && re.test(c.color))?.[1] ??
    UNKNOWN_COLOR;
  const pattern: Pattern = /ボーダー/.test(c.name) ? "border" : /ストライプ/.test(c.name) ? "stripe" : "plain";
  return { shape, color, pattern };
}

export function isDark(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 < 130;
}
