import type { Cloth, ClosetData } from "./types";
import { localDate } from "./closetLogic";

// 「見本を見る」で出す架空のデータ
const c = (id: string, name: string, category: string, wash: string[], more: Partial<Cloth> = {}): Cloth => ({
  id, name, category: [category], season: ["秋", "冬"], color: null, decision: "継続", lastWorn: null, wash, dryer: wash.length ? "使えない" : null,
  washNote: null, place: "クローゼット", notionUrl: null, ...more,
});
const ago = (days: number) => localDate(new Date(Date.now() - days * 86_400_000));
export const sample: ClosetData = {
  updatedAt: new Date().toISOString(),
  clothes: [
    c("1", "ボタンダウン長袖シャツ（ネイビーストライプ）", "トップス", ["洗濯機", "ネット使用", "陰干し"], { lastWorn: ago(2) }),
    c("2", "ハーフジップスウェット（チャコールグレー）", "中間着", ["洗濯機", "裏返す"], { place: "自分の部屋", lastWorn: ago(1) }),
    c("9", "ボタンダウン長袖シャツ（サックスブルー）", "トップス", ["洗濯機", "ネット使用"], { lastWorn: ago(5) }),
    c("4", "デニムパンツ（ダークネイビー）", "ボトムス", ["洗濯機", "裏返す", "分けて洗う"], { season: ["オールシーズン"], lastWorn: ago(3) }),
    c("3", "カーディガン（黒）", "中間着", ["手洗い", "分けて洗う", "平干し"], { washNote: "色移りしやすいので単独で洗う", lastWorn: ago(74) }),
    c("10", "長袖Tシャツ（黒ボーダー）", "トップス", ["洗濯機"], { lastWorn: ago(8) }),
    c("7", "ダウンジャケット（ネイビー）", "アウター", ["家で洗えない", "クリーニング"], { season: ["冬"], lastWorn: ago(4) }),
    c("11", "ワッフル編みセーター（ベージュ）", "中間着", [], { place: "自分の部屋", lastWorn: ago(6) }),
    c("5", "半袖Tシャツ（ライトブルーボーダー）", "トップス", ["洗濯機"], { place: "別の場所（しまった）", season: ["夏"], lastWorn: ago(96) }),
    c("12", "半袖ポロ（スモーキーブルー）", "トップス", ["洗濯機", "ネット使用"], { place: "別の場所（しまった）", season: ["夏"], decision: "手放す候補", lastWorn: ago(110) }),
    c("6", "スニーカー（黒）", "靴", [], { season: ["オールシーズン"], lastWorn: ago(1) }),
    c("8", "長袖Tシャツ（白）", "トップス", ["洗濯機"], { decision: "アーカイブ（手放した）", place: null }),
  ],
};
