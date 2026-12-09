# GitHub-only YouTube downloader

No Supabase, Cloudflare Worker, or external backend.

## Setup
1. Upload the contents of this folder to the root of `il9feycut/youtube_download`.
2. Enable GitHub Pages: Settings → Pages → Deploy from a branch → `main` → `/(root)`.
3. Create a fine-grained Personal Access Token for only `il9feycut/youtube_download`.
   - Repository permissions: Actions → Read and write.
   - Metadata: Read-only.
4. Open the Pages site, enter the token, YouTube URL, and MP4/MP3 format, then start.
5. When the workflow finishes, save the ZIP and extract the media file.

## Notes
- Token is entered into the page at runtime; this static page does not persist it. Anyone with browser access/devtools can inspect a token while it is being used. Revoke it after suspected exposure.
- The workflow is configured for the `main` branch and `download.yml`.
- The artifact is retained for one day.
- One URL per run; playlists are disabled; source file limit is 500 MB.
- GitHub Actions execution quotas, queue time, and runtime limits apply.
- Use only content you are legally entitled to download and comply with applicable platform terms.
