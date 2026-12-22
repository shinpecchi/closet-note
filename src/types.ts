// 画面と中継役（worker）の両方で使う、「服1着」のデータの形。
// 価格・購入時期・JANコードは画面に出さないので、中継役の時点で捨てている。
export interface Cloth {
  id: string;
  name: string;
  category: string[];
  season: string[]; // 春・夏・秋・冬・オールシーズン
  color: string | null;
  decision: string | null; // 判断（継続・アーカイブ など）
  lastWorn: string | null; // 最終着用日 (YYYY-MM-DD)
  wash: string[]; // 洗い方（組み合わせ）。空なら未登録
  dryer: string | null;
  washNote: string | null;
  place: string | null;
  notionUrl: string | null;
}

/** 画面から書きかえられる項目。null は空欄に戻す */
export type ClothChange = Partial<Pick<Cloth, "place" | "lastWorn" | "wash" | "dryer" | "washNote">>;

/** 許可された中で見えたもの。missing はDBに足りない項目、ページなら null */
export interface Seen {
  name: string;
  missing: string[] | null;
}

export interface ClosetData {
  updatedAt: string;
  clothes: Cloth[];
  noDatabase?: boolean; // 許可された中に、服のDBが見つからなかった
  seen?: Seen[]; // そのとき見えていたもの（原因を画面で知らせるため）
}
