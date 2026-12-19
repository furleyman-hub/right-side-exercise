// Sync the log to a GitHub repo when online. The phone copy is always saved first,
// so nothing is lost offline; sync just catches the repo up later.
const CFG_KEY = "rse:sync"; // kept apart from the log so backups never contain the token

export function getConfig() {
  try { return { repo: "", path: "log.json", token: "", ...JSON.parse(localStorage.getItem(CFG_KEY) || "{}") }; }
  catch { return { repo: "", path: "log.json", token: "" }; }
}

export function setConfig(cfg) {
  localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
}

export const isConfigured = (c = getConfig()) => !!(c.repo && c.token && c.path);

const b64encode = (str) => {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
};
const b64decode = (b64) => {
  const bin = atob(b64.replace(/\n/g, ""));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
};

async function gh(cfg, method, body) {
  const url = `https://api.github.com/repos/${cfg.repo}/contents/${encodeURIComponent(cfg.path).replace(/%2F/g, "/")}`;
  const res = await fetch(url + (method === "GET" ? `?t=${Date.now()}` : ""), {
    method,
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res;
}

// Combine two logs: every session from both, matched by id. Local wins on a tie.
export function merge(local, remote) {
  if (!remote) return local;
  const byId = new Map();
  (remote.sessions || []).forEach((s) => byId.set(s.id, s));
  (local.sessions || []).forEach((s) => byId.set(s.id, s));
  const deleted = new Set([...(local.deleted || []), ...(remote.deleted || [])]);
  const sessions = [...byId.values()].filter((s) => !deleted.has(s.id)).sort((a, b) => (a.date < b.date ? -1 : 1));
  const mById = new Map();
  (remote.measures || []).forEach((m) => mById.set(m.id, m));
  (local.measures || []).forEach((m) => mById.set(m.id, m));
  const measures = [...mById.values()].filter((m) => !deleted.has(m.id)).sort((a, b) => (a.day < b.day ? -1 : 1));
  return {
    ...local,
    startDate: local.startDate || remote.startDate || null,
    sessions,
    measures,
    deleted: [...deleted],
  };
}

// Pull, merge, push. Returns { ok, data, message }.
export async function syncNow(local) {
  const cfg = getConfig();
  if (!isConfigured(cfg)) return { ok: false, data: local, message: "Sync not set up" };
  if (!navigator.onLine) return { ok: false, data: local, message: "Offline, will sync later" };

  let remote = null;
  let sha;
  const got = await gh(cfg, "GET");
  if (got.status === 200) {
    const j = await got.json();
    sha = j.sha;
    try { remote = JSON.parse(b64decode(j.content)); } catch { remote = null; }
  } else if (got.status === 401 || got.status === 403) {
    return { ok: false, data: local, message: "GitHub refused the token" };
  } else if (got.status !== 404) {
    return { ok: false, data: local, message: `GitHub error ${got.status}` };
  }

  // Don't upload an unfinished session or app settings
  const merged = merge(local, remote);
  const toSave = { version: 1, startDate: merged.startDate, sessions: merged.sessions, measures: merged.measures || [], deleted: merged.deleted, savedAt: new Date().toISOString() };
  const text = JSON.stringify(toSave, null, 2);
  const remoteText = remote ? JSON.stringify({ ...remote, savedAt: toSave.savedAt }, null, 2) : null;

  if (text !== remoteText) {
    const put = await gh(cfg, "PUT", {
      message: `Log update ${new Date().toISOString().slice(0, 16).replace("T", " ")}`,
      content: b64encode(text),
      ...(sha ? { sha } : {}),
    });
    if (put.status === 409 || put.status === 422) return { ok: false, data: merged, message: "Repo changed during sync, will retry" };
    if (!put.ok) return { ok: false, data: merged, message: `Upload failed (${put.status})` };
  }
  return { ok: true, data: merged, message: "Synced" };
}
