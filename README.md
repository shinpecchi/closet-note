# [Closet Note](https://shinpecchi.github.io/closet-note/)

Notion の「手持ちの服」を、絵つきのクローゼットとして見るWebアプリ。
アプリは「外側」だけで、服のデータは使う人それぞれの Notion に置いたままにする。

```
画面（GitHub Pages） ⇄ 中継役（Cloudflare Workers） ⇄ 使う人の Notion
```

- 画面：TypeScript ＋ Vite ＋ React。服のデータはサーバーに置かない。「[ふくえらび](https://shinpecchi.github.io/fukuerabi/)」に渡す控え（名前・種類・季節・置き場所・着た日）だけを、使う人のブラウザに残す
- 中継役：ログインと受け渡しだけ。服のデータもトークンも保存しない（トークンは暗号にして、使う人のブラウザに置く）

## フォルダの中身
```
├── src/                 画面
│   ├── App.tsx          全体のつなぎ役（ログイン・画面の切り替え）
│   ├── Home.tsx         ホーム画面
│   ├── Closet.tsx       服の一覧と絞り込み
│   ├── Detail.tsx       1着の詳しい画面
│   ├── closetLogic.ts   洗い方の分け方、季節の決め方など
│   ├── api.ts           中継役とのやり取り
│   ├── garment.ts       服の名前から、絵の形・色・柄を決める表
│   ├── GarmentArt.tsx   服の絵（SVG）
│   ├── links.ts         ふくえらびのURL
│   ├── handoff.ts       ふくえらびに手持ちの服を渡す
│   ├── sample.ts        「見本を見る」のデータ（架空）
│   └── types.ts         服1着のデータの形
├── worker/              中継役（src/index.ts が本体、test/ がテスト）
├── docker/, compose.yaml, .devcontainer/   開発環境
└── .github/workflows/   画面の自動公開
```

## 最初の準備（1回だけ・スマホのブラウザでできる）
1. **GitHub**：このリポジトリを公開（Public）にする（無料の GitHub Pages の条件）
2. **[Cloudflare](https://dash.cloudflare.com/)**：Workers でこのリポジトリをつなぐ。ルートディレクトリは `worker`。公開されたURLを控える
3. **[Notion](https://www.notion.so/my-integrations)**：開発者ページで接続を作る
   - 認証は OAuth、使える範囲は「Any workspace」（あとから変えられない）
   - リダイレクトURI：`https://closet-note.shinpecchi-dev.workers.dev/callback`
   - 権限は「コンテンツを読む」（Read content）と「コンテンツを更新する」（Update content）
   - 権限をあとから変えたときは、画面でもう一度Notionとつなぎ直す
4. **[Cloudflare](https://dash.cloudflare.com/)** の Worker → Settings → Variables and Secrets に、Secret として3つ登録する
   - `NOTION_CLIENT_ID`、`NOTION_CLIENT_SECRET`：3で出てきた値
   - `SESSION_KEY`：32文字以上のでたらめな文字列（パスワード作成機能などで作る）
5. **GitHub** の Settings
   - Pages → Source を「GitHub Actions」
   - Actions から「Deploy to GitHub Pages」を実行する

リポジトリ名を変えるときは `worker/wrangler.toml` の `APP_URL` も直す。

## PCで開発する（Docker。手元の環境は汚さない）
```sh
cp .env.example .env
cp worker/.dev.vars.example worker/.dev.vars   # 値を入れる
docker compose up      # 画面 http://localhost:5173
```
ログインも試すなら、Notion の接続に `http://localhost:8787/callback` も登録する。
見本の画面だけなら、値を入れなくても見られる。

## ふくえらびに手持ちの服を渡す
[ふくえらび](https://shinpecchi.github.io/fukuerabi/)のホームに、手持ちの服から今日に合うものが出る。
- 同じブラウザで開くとき：Closet Note で Notion とつなぐだけ。控えを `localStorage` の `closet-note.clothes` に置き、ふくえらびが読む
- ホーム画面のアイコンから開くとき：保存場所が分かれて届かないことがある。下の「ふくえらび用にコピー」を押し、ふくえらびの「設定」→「手持ちの服」に貼る
- 「接続をやめる」と、控えも消える。手放した服は渡さない

## Notion のデータベースに必要な項目
- 必須：`名前`（タイトル）、`カテゴリ`（複数選択）、`洗い方`（複数選択）
- あれば使う：`季節`（複数選択）、`色`、`乾燥機`、`置き場所`、`判断`（以上は選択）、`洗濯メモ`（文章）、`最終着用日`（日付）
