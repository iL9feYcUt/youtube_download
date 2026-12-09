# YouTube MP4 / MP3 downloader

このリポジトリはGitHub Pagesの公開元を `main` ブランチの `/(root)` にする構成です。

## GitHub Pages
1. このフォルダ内のファイルとフォルダを、GitHubリポジトリのルートにアップロードします。
2. `Settings` → `Pages` → `Build and deployment` で `Deploy from a branch` を選択します。
3. Branchを `main`、Folderを `/(root)` にして保存します。

これで画面は公開されます。ただしダウンロード機能を有効にするには、以下のCloudflare Worker設定も必要です。

## GitHubトークン
Fine-grained personal access tokenを作成し、対象リポジトリだけを選択します。Repository permissionsで `Actions: Read and write` を付与します。トークンをHTMLやリポジトリに書かないでください。

## Cloudflare Worker
1. `cloudflare-worker/wrangler.toml` の `GITHUB_OWNER`、`GITHUB_REPO`、`ALLOWED_ORIGIN` を変更します。`ALLOWED_ORIGIN` は `https://OWNER.github.io` のようなオリジンだけを指定します（リポジトリ名のパスは含めません）。
2. Node.js環境でWranglerをインストールし、`cloudflare-worker` フォルダで実行します。

```sh
npm install -g wrangler
wrangler login
wrangler secret put GITHUB_TOKEN
wrangler deploy
```

3. `GITHUB_TOKEN` の入力時に上記のGitHubトークンを貼り付けます。
4. デプロイ後に表示されるWorker URLを、ルートの `index.html` の `WORKER_URL` に設定してGitHubへ再アップロードします。

## 公開前の注意
Workerはインターネットから呼び出せます。Cloudflareで `/start` のレート制限を設定し、Turnstile等のボット対策も追加してください。CORSだけでは不正利用を防げません。

## 仕様と制限
- 1回につきYouTube動画1件。プレイリストには非対応です。
- MP4またはMP3を生成します。MP3変換とMP4結合にはActions上のFFmpegを使用します。
- GitHub Actions Artifactsに1日間保存し、ダウンロードはZIP形式です。ZIPを展開してメディアファイルを取り出してください。
- GitHub Actionsの待ち時間・実行時間・利用枠に依存します。
- この一式は未デプロイ・未実機検証です。権利者の許可があるコンテンツなど、適法に取得できるものに限って利用してください。
