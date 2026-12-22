import type { Cloth } from "./types";
import { GarmentArt } from "./GarmentArt";
import { lookOf } from "./garment";
import { fukuerabiLink } from "./links";
import {
  ARCHIVED, NO_FILTER, PLACES, canHang, currentSeason, daysSince, inSeason, splitName, washGroup, type Filters,
} from "./closetLogic";

const LONG_UNWORN = 60; // この日数より長く着ていない服を「見直す」に出す

export function Home({ clothes, onOpen, onCloset }: {
  clothes: Cloth[]; onOpen: (c: Cloth) => void; onCloset: (f: Filters) => void;
}) {
  const today = new Date();
  const season = currentSeason(today);
  const own = clothes.filter((c) => c.decision !== ARCHIVED);
  const now = own.filter((c) => inSeason(c, season));
  const rail = now.filter(canHang);
  const count = (f: (c: Cloth) => boolean) => own.filter(f).length;
  const go = (part: Partial<Filters>) => onCloset({ ...NO_FILTER, ...part });

  const machine = count((c) => washGroup(c) === "洗濯機で洗える");
  const care = count((c) => washGroup(c) === "手洗い・店に出す");
  const unknown = count((c) => washGroup(c) === "未登録");
  const places = PLACES.slice(1).map((p) => ({ name: p, n: count((c) => c.place === p) }));
  const noPlace = count((c) => c.place === null);
  const review = own.filter((c) => c.decision === "手放す候補" || (inSeason(c, season) && (daysSince(c.lastWorn) ?? 0) > LONG_UNWORN)).slice(0, 4);

  return (
    <div className="home">
      <section className="rack" aria-labelledby="rack-title">
        <div className="rack-head">
          <p className="date">{today.toLocaleDateString("ja-JP", { month: "long", day: "numeric", weekday: "short" })}</p>
          <h2 id="rack-title">{season}に着る服は{now.length}着</h2>
        </div>
        {rail.length > 0 ? (
          <div className="rail">
            <ul>
              {rail.map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => onOpen(c)} aria-label={c.name}><GarmentArt look={lookOf(c)} label="" hanger /></button>
                </li>
              ))}
            </ul>
          </div>
        ) : <p className="rack-empty">Notionの「季節」に「{season}」を入れると、ここに並びます。</p>}
        <div className="rack-actions">
          <a className="primary" {...fukuerabiLink}>今日の服を選ぶ<span className="sr-only">（新しいタブで開く）</span></a>
          <button type="button" className="on-rack" onClick={() => go({ season })}>{season}の服を一覧で見る</button>
        </div>
      </section>

      <section className="panel" aria-labelledby="wash-title">
        <h2 id="wash-title">洗う前に確かめる</h2>
        <div className="wash-split">
          <button type="button" className="ws ws-ok" onClick={() => go({ wash: "洗濯機で洗える" })}><b>{machine}<small>着</small></b><span>洗濯機で洗える</span></button>
          <button type="button" className="ws ws-care" onClick={() => go({ wash: "手洗い・店に出す" })}><b>{care}<small>着</small></b><span>手洗い・店に出す</span></button>
        </div>
        {unknown > 0 && <button type="button" className="row" onClick={() => go({ wash: "未登録" })}><span>洗い方がまだ分からない服</span><b>{unknown}着</b></button>}
      </section>

      <section className="panel" aria-labelledby="place-title">
        <h2 id="place-title">どこにある？</h2>
        {places.map((p) => (
          <button type="button" className="row" key={p.name} onClick={() => go({ place: p.name })} disabled={p.n === 0}><span>{p.name}</span><b>{p.n}着</b></button>
        ))}
        {noPlace > 0 && <p className="meta">ほかに、場所を入れていない服が{noPlace}着あります。</p>}
      </section>

      {review.length > 0 && (
        <section className="panel" aria-labelledby="review-title">
          <h2 id="review-title">見直したい服</h2>
          {review.map((c) => {
            const d = daysSince(c.lastWorn);
            return (
              <button type="button" className="row row-art" key={c.id} onClick={() => onOpen(c)}>
                <GarmentArt look={lookOf(c)} label="" />
                <span>{splitName(c).title}<small>{c.decision === "手放す候補" ? "手放す候補" : `${d}日着ていません`}</small></span>
              </button>
            );
          })}
        </section>
      )}
    </div>
  );
}
