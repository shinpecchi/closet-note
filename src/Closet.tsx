import { useMemo, useState } from "react";
import type { Cloth } from "./types";
import { GarmentArt } from "./GarmentArt";
import { lookOf } from "./garment";
import {
  ARCHIVED, CATEGORIES, NO_FILTER, PLACES, TONE, WASHING, WASH_FILTERS, WASH_LABEL, inSeason, splitName, washGroup,
  type Filters, type Season, type WashFilter,
} from "./closetLogic";

export function Closet({ clothes, filters, onFilters, onOpen }: {
  clothes: Cloth[]; filters: Filters; onFilters: (f: Filters) => void; onOpen: (c: Cloth) => void;
}) {
  const { category, wash, place, season } = filters;
  const set = (part: Partial<Filters>) => onFilters({ ...filters, ...part });
  const [showArchived, setShowArchived] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false); // スマホでは畳んでおく

  const shown = useMemo(() => clothes.filter(
    (c) =>
      (c.decision === ARCHIVED) === showArchived &&
      (season === "すべて" || inSeason(c, season as Season)) &&
      (place === "すべて" || c.place === place) &&
      (category === "すべて" || c.category.includes(category)) &&
      (wash === "すべて" || washGroup(c) === wash),
  ), [clothes, category, wash, place, season, showArchived]);
  const active = [season === "すべて" ? season : `${season}に着る服`, category, wash, place].filter((v) => v !== "すべて");

  return (
    <div className="closet">
      <button type="button" className="filter-toggle" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)}>
        {filtersOpen ? "絞り込みを閉じる" : active.length ? `絞り込み中：${active.join("・")}` : "絞り込む"}
      </button>
      <section className={filtersOpen ? "filters is-open" : "filters"} aria-label="絞り込み">
        <FilterRow label="種類" options={CATEGORIES} value={category} onChange={(v) => set({ category: v })} />
        <FilterRow label="季節" options={["すべて", "春", "夏", "秋", "冬"]} value={season} onChange={(v) => set({ season: v })} />
        <FilterRow label="洗濯" options={[...WASH_FILTERS]} value={wash} onChange={(v) => set({ wash: v as WashFilter })} />
        <FilterRow label="場所" options={PLACES} value={place} onChange={(v) => set({ place: v })} />
        <label className="archive-toggle">
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
          手放した服（アーカイブ）を見る
        </label>
      </section>

      <main>
      <p className="count">{shown.length}着を表示中</p>

      <ul className="list">
        {shown.map((c) => (
          <ClothCard key={c.id} cloth={c} onOpen={onOpen} />
        ))}
      </ul>
      {shown.length === 0 && <p className="empty">この条件に合う服はありません。<button type="button" className="secondary" onClick={() => onFilters(NO_FILTER)}>絞り込みを外す</button></p>}
      </main>
    </div>
  );
}

function FilterRow(props: { label: string; options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="filter-row">
      <span className="filter-label">{props.label}</span>
      <div className="chips">
        {props.options.map((o) => (
          <button
            key={o}
            type="button"
            className={o === props.value ? "chip is-on" : "chip"}
            aria-pressed={o === props.value}
            onClick={() => props.onChange(o)}
          >
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

function ClothCard({ cloth: c, onOpen }: { cloth: Cloth; onOpen: (c: Cloth) => void }) {
  const { title, colorName } = splitName(c);
  const look = lookOf(c);
  const group = washGroup(c);
  return (
    <li>
      <button type="button" className="card" onClick={() => onOpen(c)}>
        <span className="art-box"><GarmentArt look={look} label="" />{c.place === WASHING && <span className="badge">洗濯中</span>}</span>
        <span className="card-name">{title}</span>
        {colorName && <span className="color"><span className="swatch" style={{ background: look.color }} />{colorName}</span>}
        <span className={`wash wash-${TONE[group]}`}>{WASH_LABEL[group]}</span>
      </button>
    </li>
  );
}
