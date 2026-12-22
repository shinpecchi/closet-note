// ふくえらび（今日の服を選ぶアプリ）の場所。変わったらここを直す
const FUKUERABI_URL = "https://shinpecchi.github.io/fukuerabi/";

// ふだんは同じタブで開く（「戻る」で帰ってこられる）。見本ファイルの中では別タブで開く
export const fukuerabiLink = import.meta.env.VITE_DEMO
  ? { href: FUKUERABI_URL, target: "_blank", rel: "noreferrer" }
  : { href: FUKUERABI_URL };
