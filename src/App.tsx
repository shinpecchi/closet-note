import { useCallback, useEffect, useState } from "react";
import type { Cloth, ClosetData } from "./types";
import { ApiError, connect, disconnect, finishLogin, isConnected, isReady, loadCloset } from "./api";
import { sample } from "./sample";
import { GarmentArt } from "./GarmentArt";
import { lookOf } from "./garment";
import { Home } from "./Home";
import { fukuerabiLink } from "./links";
import { Closet } from "./Closet";
import { Detail } from "./Detail";
import { NO_FILTER, type Filters } from "./closetLogic";

const MESSAGES: Record<string, string> = {
  denied: "Notionとの接続を取りやめました。つなぐときは、もう一度ボタンを押してください。",
  state: "ログインの確認ができませんでした。もう一度「Notionとつなぐ」を押してください。",
  login: "Notionにログインできませんでした。少し待ってから、もう一度試してください。",
  login_required: "Notionとの接続が切れました。もう一度つないでください。",
  busy: "Notionが混み合っています。1分ほど待ってから更新してください。",
  offline: "通信できませんでした。電波の状態を確かめて、もう一度更新してください。",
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
  const [opened, setOpened] = useState<Cloth | null>(null);
  useEffect(() => {
    const f = () => { setTab(tabOf()); scrollTo(0, 0); };
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  const goTo = (t: Tab) => { location.hash = t; };

  const reload = useCallback(async () => {
    setLoading(true);
    setNotice(null);
    try {
      setData(await loadCloset());
    } catch (e) {
      setNotice(messageOf(e instanceof ApiError ? e.message : ""));
      if (!isConnected()) { setData(null); setMode("start"); }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (mode === "notion") void reload(); }, [mode, reload]);

  const leave = () => { disconnect(); setData(null); setNotice(null); setMode("start"); history.replaceState(null, "", location.pathname); setTab("home"); };

  if (mode === "start") return <Start notice={notice} onSample={() => { setNotice(null); setMode("sample"); }} />;

  const shownData = mode === "sample" ? sample : data;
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
          ? <Home clothes={shownData.clothes} onOpen={setOpened} onCloset={(f) => { setFilters(f); goTo("closet"); }} />
          : <Closet clothes={shownData.clothes} filters={filters} onFilters={setFilters} onOpen={setOpened} />
      ) : loading && <p className="message">服を読み込んでいます…</p>}
      <footer className="foot">
        {mode === "notion" && <button type="button" onClick={() => void reload()} disabled={loading}>{loading ? "読み込み中…" : "Notionから読み直す"}</button>}
        <button type="button" onClick={leave}>{mode === "sample" ? "見本を閉じる" : "接続をやめる"}</button>
      </footer>
      {opened && <Detail key={opened.id} cloth={opened} onClose={() => setOpened(null)} />}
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
      <p className="meta">服のデータはNotionに置いたままです。このアプリは読むだけで、書きかえたり保存したりしません。</p>
    </div>
  );
}
