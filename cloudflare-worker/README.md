# Cloudflare Worker relay

The Worker keeps the GitHub fine-grained token secret and exposes:
- `POST /start` — dispatch workflow
- `GET /status?id=<uuid>` — find workflow run and artifact state
- `GET /download?id=<uuid>` — redirect to a short-lived GitHub artifact download URL

Set the variables in `wrangler.toml`, then:
```sh
wrangler secret put GITHUB_TOKEN
wrangler deploy
```

The token needs repository-scoped Actions read/write permissions. Set `ALLOWED_ORIGIN` to the exact Pages origin. CORS is not an abuse-control mechanism; configure Cloudflare rate limiting for `/start` and consider Turnstile before public release.
