const API = "https://api.github.com";
const API_VERSION = "2022-11-28";

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const corsOrigin = origin === env.ALLOWED_ORIGIN ? origin : "null";
    const cors = {
      "Access-Control-Allow-Origin": corsOrigin,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin"
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }
    if (origin && origin !== env.ALLOWED_ORIGIN) {
      return json({ error: "Origin not allowed" }, 403, cors);
    }

    const url = new URL(request.url);
    try {
      if (url.pathname === "/start" && request.method === "POST") {
        return await startJob(request, env, cors);
      }
      if (url.pathname === "/status" && request.method === "GET") {
        return await getStatus(url, env, cors);
      }
      if (url.pathname === "/download" && request.method === "GET") {
        return await downloadArtifact(url, env, cors);
      }
      return json({ error: "Not found" }, 404, cors);
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : "Internal error" }, 500, cors);
    }
  }
};

async function startJob(request, env, cors) {
  const body = await request.json();
  const videoUrl = body.url;
  const format = body.format;

  if (typeof videoUrl !== "string" || videoUrl.length > 2048 || !isAllowedYoutubeUrl(videoUrl)) {
    return json({ error: "有効なYouTube URLを入力してください。" }, 400, cors);
  }
  if (format !== "mp4" && format !== "mp3") {
    return json({ error: "形式はmp4またはmp3を指定してください。" }, 400, cors);
  }

  const id = crypto.randomUUID();
  const response = await githubFetch(
    `https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/actions/workflows/${env.WORKFLOW_FILE}/dispatches`,
    env,
    {
      method: "POST",
      body: JSON.stringify({
        ref: env.GITHUB_REF || "main",
        inputs: { job_id: id, url: videoUrl, format }
      })
    }
  );
  if (!response.ok) {
    const detail = await response.text();
    return json({ error: `GitHub Actionsの起動に失敗しました (${response.status}): ${detail.slice(0, 300)}` }, 502, cors);
  }
  return json({ id }, 200, cors);
}

async function findRun(id, env) {
  const apiUrl = `https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/actions/workflows/${env.WORKFLOW_FILE}/runs?event=workflow_dispatch&per_page=100`;
  const response = await githubFetch(apiUrl, env);
  if (!response.ok) throw new Error(`GitHub run list error: ${response.status}`);
  const data = await response.json();
  return data.workflow_runs.find(run => run.display_title === `Download ${id}`) || null;
}

async function getStatus(url, env, cors) {
  const id = url.searchParams.get("id") || "";
  if (!isUuid(id)) return json({ error: "Invalid job ID" }, 400, cors);

  const run = await findRun(id, env);
  if (!run) return json({ status: "queued" }, 200, cors);
  if (run.status !== "completed") return json({ status: run.status }, 200, cors);
  if (run.conclusion !== "success") {
    return json({ status: "failed", conclusion: run.conclusion }, 200, cors);
  }

  const artifactsResponse = await githubFetch(
    `https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/actions/runs/${run.id}/artifacts`,
    env
  );
  if (!artifactsResponse.ok) throw new Error(`GitHub artifact list error: ${artifactsResponse.status}`);
  const artifacts = await artifactsResponse.json();
  const artifact = artifacts.artifacts.find(item => item.name === `download-${id}` && !item.expired);
  if (!artifact) return json({ status: "failed", conclusion: "artifact_missing" }, 200, cors);

  return json({ status: "completed" }, 200, cors);
}

async function downloadArtifact(url, env, cors) {
  const id = url.searchParams.get("id") || "";
  if (!isUuid(id)) return json({ error: "Invalid job ID" }, 400, cors);

  const run = await findRun(id, env);
  if (!run || run.status !== "completed" || run.conclusion !== "success") {
    return json({ error: "Download is not ready" }, 409, cors);
  }

  const listResponse = await githubFetch(
    `https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/actions/runs/${run.id}/artifacts`,
    env
  );
  if (!listResponse.ok) throw new Error(`GitHub artifact list error: ${listResponse.status}`);
  const list = await listResponse.json();
  const artifact = list.artifacts.find(item => item.name === `download-${id}` && !item.expired);
  if (!artifact) return json({ error: "Artifact has expired or is unavailable" }, 404, cors);

  const downloadResponse = await githubFetch(
    `https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/actions/artifacts/${artifact.id}/zip`,
    env,
    { redirect: "manual" }
  );
  if (downloadResponse.status !== 302 && downloadResponse.status !== 301) {
    return json({ error: `Artifact download failed (${downloadResponse.status})` }, 502, cors);
  }
  const location = downloadResponse.headers.get("Location");
  if (!location) return json({ error: "Missing artifact download location" }, 502, cors);
  return new Response(null, {
    status: 302,
    headers: { ...cors, "Location": location, "Cache-Control": "no-store" }
  });
}

async function githubFetch(url, env, options = {}) {
  return fetch(url, {
    ...options,
    headers: {
      "Accept": "application/vnd.github+json",
      "Authorization": `Bearer ${env.GITHUB_TOKEN}`,
      "X-GitHub-Api-Version": API_VERSION,
      "User-Agent": "yt-dlp-pages-worker",
      ...(options.headers || {})
    }
  });
}

function isAllowedYoutubeUrl(value) {
  try {
    const parsed = new URL(value);
    const host = parsed.hostname.toLowerCase();
    return ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "music.youtube.com"].includes(host)
      && ["http:", "https:"].includes(parsed.protocol);
  } catch {
    return false;
  }
}

function isUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function json(value, status, cors) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...cors }
  });
}
