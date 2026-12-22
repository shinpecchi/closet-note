import { useEffect, useRef } from "react";
import type { Cloth } from "./types";
import { GarmentArt } from "./GarmentArt";
import { lookOf } from "./garment";
import { TONE, WASH_LABEL, daysSince, splitName, washGroup } from "./closetLogic";

export function Detail({ cloth: c, onClose }: { cloth: Cloth; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  const { title, colorName } = splitName(c);
  const group = washGroup(c);
  const days = daysSince(c.lastWorn);
  const facts: [string, string | null][] = [
    ["乾燥機", c.dryer], ["置き場所", c.place], ["色", colorName], ["種類", c.category.join("・") || null], ["季節", c.season.join("・") || null],
    ["最後に着た日", days === null ? null : days <= 0 ? "今日" : `${days}日前`],
  ];
  return (
    <dialog ref={ref} className="detail" aria-labelledby="detail-title" onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
      <div className="detail-in">
        <div className="detail-art"><GarmentArt look={lookOf(c)} label="" /></div>
        <h2 id="detail-title">{title}</h2>
        <p className={`wash wash-${TONE[group]}`}>{WASH_LABEL[group]}</p>
        {c.wash.length > 0 && <ul className="tags">{c.wash.map((w) => <li key={w}>{w}</li>)}</ul>}
        {c.washNote && <p className="wash-note">{c.washNote}</p>}
        <dl className="facts">
          {facts.filter(([, v]) => v !== null).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
        <div className="detail-actions">
          {c.notionUrl && <a className="primary" href={c.notionUrl} target="_blank" rel="noreferrer">Notionで直す</a>}
          <button type="button" className="secondary" onClick={() => ref.current?.close()}>閉じる</button>
        </div>
      </div>
    </dialog>
  );
}
