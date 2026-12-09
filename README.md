# yt-dlp downloader — GitHub Pages + Actions + Cloudflare Workers

Supabase is not used. This is a deployment starter project; it is not deployed or live yet.

Use only for content you own, have permission to download, or are otherwise legally entitled to download. Respect copyright and the applicable platform terms. This project does not support playlists or DRM/paywall bypass.

## Architecture

- GitHub Pages: frontend
- Cloudflare Worker: secure relay; stores the GitHub token as a Worker secret
- GitHub Actions: runs Python/yt-dlp and FFmpeg
- GitHub Actions Artifacts: temporary output storage (one-day retention)

The browser never receives the GitHub token.

## 1. GitHub repository

Put the contents of this project in a GitHub repository. For the easiest Pages setup, keep `index.html` at the repository root or configure Pages to publish the `public/` directory. If using root publishing, move/copy `public/index.html` to `index.html`.

Copy `.github/workflows/download.yml` into the repository. Ensure the default branch is `main` (or set the Worker `GITHUB_REF` variable to your branch).

In repository Settings:
- Actions → General → Workflow permissions: Read repository contents permission is sufficient for this workflow.
- Pages: enable GitHub Pages and publish the chosen branch/folder.
- Actions must be enabled.

## 2. GitHub fine-grained token

Create a fine-grained personal access token limited to this repository:
- Repository permissions → Actions: Read and write
- Metadata: Read-only (normally selected automatically)

Do not put this token in HTML, JavaScript, or repository files.

## 3. Deploy Cloudflare Worker

Install Wrangler and log in:
```sh
npm install -g wrangler
wrangler login
```

From `cloudflare-worker/`:
```sh
wrangler secret put GITHUB_TOKEN
```
Paste the fine-grained token when prompted.

Edit `wrangler.toml` and set:
- `GITHUB_OWNER`
- `GITHUB_REPO`
- `ALLOWED_ORIGIN` to the exact Pages origin, e.g. `https://OWNER.github.io` or `https://OWNER.github.io/REPO`
- `GITHUB_REF` if your default branch is not `main`

Deploy:
```sh
wrangler deploy
```

Copy the deployed Worker URL (for example `https://your-worker.your-subdomain.workers.dev`).

### Abuse protection (important)

The Worker endpoint is internet-accessible because it is called by a public Pages site. Before sharing the site publicly:
- Configure Cloudflare rate limiting for `/start` (for example, a low per-IP request limit).
- Consider adding Cloudflare Turnstile verification.
- Restrict the GitHub token to this single repository and rotate it if exposed.
- Keep the Worker CORS origin set to the exact Pages origin. CORS is not authentication; rate limiting is still needed.

## 4. Configure the frontend

In `public/index.html`, replace:
```js
const WORKER_URL = "https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev";
```
with your deployed Worker URL.

Publish `public/index.html` through GitHub Pages. If the repository uses Pages root publishing, copy it to `/index.html`.

## 5. How downloads work

1. The user submits a YouTube URL and selects MP4 or MP3.
2. The Worker calls GitHub's workflow_dispatch API.
3. Actions runs yt-dlp; FFmpeg is installed for MP3 conversion and MP4 merging.
4. Actions uploads the output as a GitHub Artifact with one-day retention.
5. The page checks the run status. When complete, the Worker obtains a short-lived GitHub artifact redirect and sends the browser to the ZIP download.

The downloaded file is a ZIP containing the MP4 or MP3. Extract it after downloading.

## Limits

- GitHub Actions is not a permanent or instant server. Jobs can queue and take time.
- Artifact retention is one day in this starter. GitHub repository/plan limits and Actions usage limits apply.
- The artifact download is a ZIP archive, not a direct raw media stream.
- A failed or unsupported URL will fail the job; inspect the Actions run logs.
- The starter accepts one video URL at a time, disables playlists, and limits the source file to 500 MB.
- No user accounts or per-user quota database are included. Add stronger abuse prevention before public deployment.
