import { useCallback, useEffect, useRef, useState } from "react";
import type { ClosetData, ClothChange } from "./types";
import { ApiError, connect, disconnect, finishLogin, isConnected, isReady, loadCloset, saveCloth } from "./api";
import { sample } from "./sample";
import { GarmentArt } from "./GarmentArt";
import { lookOf } from "./garment";
import { Home } from "./Home";
import { fukuerabiLink } from "./links";
import { asText, leaveNote, removeNote } from "./handoff";
import { Closet } from "./Closet";
import { Detail, type SaveState } from "./Detail";
import { NO_FILTER, type Filters } from "./closetLogic";

const MESSAGES: Record<string, string> = {
  denied: "Notionとの接続を取りやめました。つなぐときは、もう一度ボタンを押してください。",
  state: "ログインの確認ができませんでした。もう一度「Notionとつなぐ」を押してください。",
  login: "Notionにログインできませんでした。少し待ってから、もう一度試してください。",
  login_required: "Notionとの接続が切れました。もう一度つないでください。",
  busy: "Notionが混み合っています。1分ほど待ってから、もう一度試してください。",
  no_write: "Notionに書き込む許可がないため、保存できませんでした。",
  offline: "通信できませんでした。電波の状態を確かめて、もう一度試してください。",
};
const messageOf = (code: string) => MESSAGES[code] ?? "Notionから服を読み込めませんでした。少し待ってから、もう一度更新してください。";
const loginError = finishLogin(); // 画面を描く前に、URLに付いてきたログイン結果を受け取る

type Tab = "home" | "closet";
const tabOf = (): Tab => (location.hash === "#closet" ? "closet" : "home"); // スマホの「戻る」が効くようにURLで切り替える
type Mode = "start" | "notion" | "sample";

export function App() {
  const [mode, setMode] = useState<Mode>(isConnected() ? "notion" : import.meta.env.VITE_DEMO ? "sample" : "start");
  const [data, setData] = useState<ClosetData | null>(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(loginError && messageOf(loginError));

  const [tab, setTab] = useState<Tab>(tabOf);
  const [filters, setFilters] = useState<Filters>(NO_FILTER);
  const [openedId, setOpenedId] = useState<string | null>(null);
  const [save, setSave] = useState<SaveState | null>(null);
  const edits = useRef(0); // 書きかえた回数。読み込み中に書きかえたら、古い読み込み結果を捨てる
  useEffect(() => {
    const f = () => { setTab(tabOf()); scrollTo(0, 0); };
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  const goTo = (t: Tab) => { location.hash = t; };

  const reload = useCallback(async (quiet = false) => {
    if (!quiet) { setLoading(true); setNotice(null); }
    const before = edits.current;
    try {
      const next = await loadCloset();
      if (edits.current === before) setData(next);
    } catch (e) {
      if (!quiet || !isConnected()) setNotice(messageOf(e instanceof ApiError ? e.message : ""));
      if (!isConnected()) { setData(null); setMode("start"); }
    } finally {
      if (!quiet) setLoading(false);
    }
  }, []);

  useEffect(() => { if (mode === "notion") void reload(); }, [mode, reload]);

  // ふくえらびで使えるように、服の控えをこのブラウザに置く（見本のデータは置かない）
  useEffect(() => {
    if (mode !== "notion" || !data) return;
    if (data.noDatabase) removeNote(); else leaveNote(data.clothes);
  }, [mode, data]);

  const [copied, setCopied] = useState<string | null>(null);
  const copyClothes = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied("コピーしました。ふくえらびの「設定」→「手持ちの服」に貼ってください。");
    } catch {
      setCopied("コピーできませんでした。もう一度押してください。");
    }
  };

  // Notionで直して戻ってきたら、自動で読み直す（失敗しても、いまの表示はそのまま）
  useEffect(() => {
    if (mode !== "notion") return;
    let leftAt = 0;
    const f = () => {
      if (document.visibilityState === "hidden") leftAt = Date.now();
      else if (leftAt && Date.now() - leftAt > 3000) void reload(true);
    };
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, [mode, reload]);

  // 先に画面を変え、保存できなければ元に戻す
  const [sampleData, setSampleData] = useState(sample);
  const changeCloth = async (id: string, change: ClothChange, isUndo = false) => {
    const isSample = mode === "sample";
    const old = (isSample ? sampleData : data)?.clothes.find((c) => c.id === id);
    if (!old) return;
    const before = Object.fromEntries((Object.keys(change) as (keyof ClothChange)[]).map((k) => [k, old[k]])) as ClothChange;
    const apply = (part: ClothChange) => {
      edits.current++;
      const f = (d: ClosetData) => ({ ...d, clothes: d.clothes.map((c) => (c.id === id ? { ...c, ...part } : c)) });
      if (isSample) setSampleData(f); else setData((d) => d && f(d));
    };
    apply(change);
    setSave({ id, busy: true, message: "保存しています…" });
    try {
      if (!isSample) await saveCloth(id, change);
      const done = isSample ? "見本なので、Notionには保存していません。" : isUndo ? "元に戻しました。" : "Notionに保存しました。";
      setSave({ id, message: done, ...(!isUndo && { undo: before }) });
    } catch (e) {
      apply(before);
      const code = e instanceof ApiError ? e.message : "";
      if (!isConnected()) { setSave(null); setOpenedId(null); setData(null); setNotice(messageOf(code)); setMode("start"); return; }
      const message = code === "no_write" || code === "busy" || code === "offline" ? MESSAGES[code]! : "保存できませんでした。少し待ってから、もう一度押してください。";
      setSave({ id, message, reconnect: code === "no_write" });
    }
  };

  const leave = () => { if (mode === "notion") removeNote(); disconnect(); setCopied(null); setData(null); setNotice(null); setMode("start"); history.replaceState(null, "", location.pathname); setTab("home"); };

  if (mode === "start") return <Start notice={notice} onSample={() => { setNotice(null); setMode("sample"); }} />;

  const shownData = mode === "sample" ? sampleData : data;
  const opened = shownData?.clothes.find((c) => c.id === openedId);
  const tabs: [Tab, string][] = [["home", "ホーム"], ["closet", "クローゼット"]];
  return (
    <div className="page">
      <header className="header">
        <h1>{tab === "home" ? "わたしの服" : "クローゼット"}</h1>
        <nav className="tabs" aria-label="画面の切り替え">
          {tabs.map(([t, name]) => (
            <a key={t} href={`#${t}`} aria-current={tab === t ? "page" : undefined} onClick={() => t === "closet" && setFilters(NO_FILTER)}>{name}</a>
          ))}
          <a {...fukuerabiLink}>ふくえらび<span className="sr-only">（新しいタブで開く）</span></a>
        </nav>
      </header>
      {mode === "sample" && <p className="meta">これは見本です。実際の服ではありません。</p>}
      {notice && <p className="notice" role="alert">{notice}</p>}
      {shownData?.noDatabase ? (
        <div className="notice">
          <p>許可したページの中に、服のデータベースが見つかりませんでした。</p>
          <p>「名前」「カテゴリ」「洗い方」の項目があるデータベースか、それが入ったページを選んでください。選んだばかりのときは、1〜2分待つと見つかることがあります。</p>
          {shownData.seen && shownData.seen.length > 0 ? (
            <>
              <p>いま見えているもの：</p>
              <ul className="seen">
                {shownData.seen.map((s, i) => (
                  <li key={i}><b>{s.name}</b>{s.missing ? `：項目が足りません（${s.missing.join("・")}）` : "（ページ）"}</li>
                ))}
              </ul>
            </>
          ) : <p>いまは、どのページも見えていません。</p>}
          <div className="notice-actions">
            <button type="button" className="primary" onClick={() => void reload()} disabled={loading}>{loading ? "探しています…" : "もう一度探す"}</button>
            <button type="button" className="secondary" onClick={connect}>ページを選び直す</button>
          </div>
        </div>
      ) : shownData ? (
        tab === "home"
          ? <Home clothes={shownData.clothes} onOpen={(c) => setOpenedId(c.id)} onCloset={(f) => { setFilters(f); goTo("closet"); }} />
          : <Closet clothes={shownData.clothes} filters={filters} onFilters={setFilters} onOpen={(c) => setOpenedId(c.id)} />
      ) : loading && <p className="message">服を読み込んでいます…</p>}
      <footer className="foot">
        {mode === "notion" && <button type="button" onClick={() => void reload()} disabled={loading}>{loading ? "読み込み中…" : "Notionから読み直す"}</button>}
        {mode === "notion" && shownData && !shownData.noDatabase && <button type="button" onClick={() => void copyClothes(asText(shownData.clothes))}>ふくえらび用にコピー</button>}
        <button type="button" onClick={leave}>{mode === "sample" ? "見本を閉じる" : "接続をやめる"}</button>
      </footer>
      {copied && <p className="meta" role="status">{copied}</p>}
      {opened && <Detail key={opened.id} cloth={opened} save={save?.id === opened.id ? { ...save } : save?.busy ? { id: opened.id, busy: true, message: "" } : null}
        onChange={(change, isUndo) => void changeCloth(opened.id, change, isUndo)} onReconnect={connect} onClose={() => setOpenedId(null)} />}
    </div>
  );
}

function Start({ notice, onSample }: { notice: string | null; onSample: () => void }) {
  return (
    <div className="start">
      <div className="start-art" aria-hidden="true">
        {[0, 1, 3].map((i) => <GarmentArt key={i} look={lookOf(sample.clothes[i]!)} label="" />)}
      </div>
      <h1>Notionの服を、見やすいクローゼットに。</h1>
      <p>洗い方や置き場所を、絵つきの一覧で確かめられます。</p>
      {notice && <p className="notice" role="alert">{notice}</p>}
      <button type="button" className="primary" onClick={connect} disabled={!isReady()}>Notionとつなぐ</button>
      {!isReady() && <p className="meta">いまは準備中です。見本だけ見られます。</p>}
      <button type="button" className="secondary" onClick={onSample}>見本を見る</button>
      <p className="meta">服のデータはNotionに置いたままです。「ふくえらび」で使うために、服の名前・種類・季節・置き場所・着た日の控えを、このブラウザの中にだけ残します（「接続をやめる」で消えます）。このアプリが書きかえるのは、あなたがボタンを押した服の、置き場所・着た日・洗い方・乾燥機・洗濯メモだけです。</p>
    </div>
  );
}
