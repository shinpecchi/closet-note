import { useEffect, useRef, useState } from "react";
import type { Cloth, ClothChange } from "./types";
import { GarmentArt } from "./GarmentArt";
import { WashEditor } from "./WashEditor";
import { lookOf } from "./garment";
import { PLACES, TONE, WASH_LABEL, daysSince, localDate, splitName, washGroup } from "./closetLogic";

/** 保存のようす。undo があれば「元に戻す」を出す */
export interface SaveState { id: string; busy?: boolean; message: string; undo?: ClothChange; reconnect?: boolean }

export function Detail({ cloth: c, save, onChange, onReconnect, onClose }: {
  cloth: Cloth; save: SaveState | null; onChange: (change: ClothChange, isUndo?: boolean) => void; onReconnect: () => void; onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  const { title, colorName } = splitName(c);
  const group = washGroup(c);
  const days = daysSince(c.lastWorn);
  const wornToday = c.lastWorn === localDate();
  const [editing, setEditing] = useState(false);
  const busy = save?.busy ?? false;
  const facts: [string, string | null][] = [
    ["色", colorName], ["種類", c.category.join("・") || null], ["季節", c.season.join("・") || null],
    ["最後に着た日", days === null ? null : days <= 0 ? "今日" : `${days}日前`],
  ];
  return (
    <dialog ref={ref} className="detail" aria-labelledby="detail-title" onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
      <div className="detail-in">
        <div className="detail-art"><GarmentArt look={lookOf(c)} label="" /></div>
        <h2 id="detail-title">{title}</h2>
        <button type="button" className="worn" disabled={busy || wornToday} onClick={() => onChange({ lastWorn: localDate() })}>{wornToday ? "今日着ました" : "今日着た"}</button>
        <div className="places" role="group" aria-label="いまある場所">
          {PLACES.slice(1).map((p) => (
            <button key={p} type="button" className={p === c.place ? "chip is-on" : "chip"} aria-pressed={p === c.place} disabled={busy} onClick={() => p !== c.place && onChange({ place: p })}>{p === "別の場所（しまった）" ? "しまった" : p}</button>
          ))}
        </div>
        <div className="save" role="status">
          {save && <span>{save.message}</span>}
          {save?.undo && !busy && <button type="button" onClick={() => onChange(save.undo!, true)}>元に戻す</button>}
          {save?.reconnect && <button type="button" onClick={onReconnect}>Notionとつなぎ直す</button>}
        </div>
        <p className={`wash wash-${TONE[group]}`}>{WASH_LABEL[group]}</p>
        {editing ? (
          <WashEditor cloth={c} busy={busy} onCancel={() => setEditing(false)} onSave={(change) => { setEditing(false); if (Object.keys(change).length > 0) onChange(change); }} />
        ) : (
          <>
            {c.wash.length > 0 && <ul className="tags">{c.wash.map((w) => <li key={w}>{w}</li>)}</ul>}
            <p className="dryer">乾燥機：<b>{c.dryer ?? "まだ未登録"}</b></p>
            {c.washNote && <p className="wash-note">{c.washNote}</p>}
            <button type="button" className="secondary wash-edit" disabled={busy} onClick={() => setEditing(true)}>洗い方と乾燥機を{c.wash.length > 0 || c.dryer ? "直す" : "入れる"}</button>
          </>
        )}
        <dl className="facts">
          {facts.filter(([, v]) => v !== null).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
        <div className="detail-actions">
          {c.notionUrl && <a className="secondary" href={c.notionUrl} target="_blank" rel="noreferrer">Notionで直す</a>}
          <button type="button" className="secondary" onClick={() => ref.current?.close()}>閉じる</button>
        </div>
      </div>
    </dialog>
  );
}
