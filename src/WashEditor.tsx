import { useState } from "react";
import type { Cloth, ClothChange } from "./types";

// Notionの「洗い方」の選択肢を、決める順に並べたもの
const GROUPS: [string, string[]][] = [
  ["洗う方法", ["洗濯機", "手洗い", "クリーニング", "家で洗えない"]],
  ["洗うときの注意", ["ネット使用", "弱水流", "分けて洗う", "裏返す"]],
  ["干し方", ["陰干し", "平干し"]],
];
const KNOWN = GROUPS.flatMap(([, o]) => o);

/** 服のタグを見ながら、洗い方・乾燥機・メモをまとめて入れる。変えた項目だけを渡す */
export function WashEditor({ cloth: c, busy, onSave, onCancel }: {
  cloth: Cloth; busy: boolean; onSave: (change: ClothChange) => void; onCancel: () => void;
}) {
  const [wash, setWash] = useState(c.wash);
  const [dryer, setDryer] = useState(c.dryer);
  const [note, setNote] = useState(c.washNote ?? "");
  const others = c.wash.filter((w) => !KNOWN.includes(w)); // Notionで足した選択肢も消さずに出す
  const groups = others.length > 0 ? [...GROUPS, ["そのほか", others] as [string, string[]]] : GROUPS;
  const flip = (w: string) => setWash(wash.includes(w) ? wash.filter((x) => x !== w) : [...wash, w]);
  const clash = wash.includes("家で洗えない") && (wash.includes("洗濯機") || wash.includes("手洗い"));

  const submit = () => onSave({
    ...([...wash].sort().join() !== [...c.wash].sort().join() && { wash }),
    ...(dryer !== c.dryer && { dryer }),
    ...(note.trim() !== (c.washNote ?? "").trim() && { washNote: note.trim() || null }),
  });

  return (
    <div className="editor">
      <p className="meta">服のタグ（洗濯表示）を見ながら選んでください。いくつでも選べます。</p>
      {groups.map(([name, options]) => (
        <div key={name} role="group" aria-label={name}>
          <h3>{name}</h3>
          <div className="chips">
            {options.map((w) => <button key={w} type="button" className={wash.includes(w) ? "chip is-on" : "chip"} aria-pressed={wash.includes(w)} onClick={() => flip(w)}>{w}</button>)}
          </div>
        </div>
      ))}
      <div role="group" aria-label="乾燥機">
        <h3>乾燥機</h3>
        <div className="chips">
          {["使える", "使えない"].map((d) => <button key={d} type="button" className={dryer === d ? "chip is-on" : "chip"} aria-pressed={dryer === d} onClick={() => setDryer(dryer === d ? null : d)}>{d}</button>)}
        </div>
      </div>
      <label>
        <h3>洗濯メモ</h3>
        <textarea rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      {clash && <p className="clash" role="alert">「家で洗えない」と、家で洗う方法が両方選ばれています。どちらかを外してください。</p>}
      <div className="editor-actions">
        <button type="button" className="primary" disabled={busy || clash} onClick={submit}>保存する</button>
        <button type="button" className="secondary" onClick={onCancel}>やめる</button>
      </div>
    </div>
  );
}
