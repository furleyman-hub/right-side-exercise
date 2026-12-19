import { STRENGTH, STRETCH, WARMUP, WEEK } from "./program.js";
import { load, save, askPersist, exportJSON, parseImport, todayISO } from "./store.js";
import { plan, setsFor, weekNumber, isLightWeek, weightOptions, fmtWeight, nextStrengthKey, history } from "./progress.js";
import { Timer, unlockAudio, keepAwake, doneAlert, beep } from "./timer.js";
import { KICKS_NAME, WEEKLY_GOAL, FLOW_WEEK, LEVELS, PARTS, KICKS, KICK_REPS, FLOW, kickSessions, kickLog, heightPlan } from "./kicks.js";
import { getConfig, setConfig, isConfigured, syncNow } from "./sync.js";

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

let state = load();
let view = !state.current ? "home" : state.current.kind === "kicks" ? "dojo" : "session";
let drafts = {}; // unsaved weight/reps per set row
let openHistory = null;

function persist() {
  if (!save(state)) toast("Could not save. Export a backup from Settings.");
}

// ---------- sync ----------
let syncing = false;
function markDirty() { state.dirty = true; persist(); trySync(); }

async function trySync(manual = false) {
  if (syncing || !isConfigured()) { if (manual && !isConfigured()) toast("Set up sync first"); return; }
  if (!state.dirty && !manual) return;
  if (!navigator.onLine) { state.syncMsg = "Offline. Saved on phone, will sync when back online."; persist(); refreshSyncStatus(); return; }
  syncing = true; refreshSyncStatus();
  try {
    let r = await syncNow(state);
    if (!r.ok && /retry/.test(r.message)) r = await syncNow({ ...state, ...r.data });
    if (r.ok) {
      state = { ...r.data, current: state.current, settings: state.settings, dirty: false, lastSync: new Date().toISOString(), syncMsg: "" };
      if (!state.current) render();
      if (manual) toast("Synced");
    } else {
      state.syncMsg = r.message;
      if (manual) toast(r.message);
    }
  } catch (e) {
    state.syncMsg = "Could not reach GitHub. Will try again.";
    if (manual) toast(state.syncMsg);
  }
  syncing = false;
  persist();
  refreshSyncStatus();
}

function syncStatusText() {
  if (!isConfigured()) return "";
  if (syncing) return "Syncing...";
  if (state.dirty) return state.syncMsg || "Waiting to sync";
  if (state.lastSync) return `Synced ${new Date(state.lastSync).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" })}`;
  return "Not synced yet";
}
function refreshSyncStatus() {
  document.querySelectorAll(".syncstatus").forEach((el) => { el.textContent = syncStatusText() || "Not set up"; el.classList.toggle("warn", !!state.dirty && !syncing); });
}

window.addEventListener("online", () => trySync());
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") trySync(); });

function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove("show"), 2600);
}

// ---------- session helpers ----------
function sessionDef(kind) {
  if (kind === "kicks") return { name: KICKS_NAME, exercises: [] };
  return kind === "stretch" ? STRETCH : STRENGTH[kind];
}

function startSession(kind) {
  if (state.current) { toast("Finish or discard your open session first"); return; }
  unlockAudio();
  const kicks = kind === "kicks"; // the dojo routine keeps its own week count
  if (!kicks && !state.startDate) state.startDate = todayISO();
  const week = kicks ? kickWeek() : weekNumber(state.startDate, todayISO());
  state.current = { id: Date.now().toString(36), date: new Date().toISOString(), day: todayISO(), kind, week, entries: {}, checks: {}, finished: false };
  if (kicks) Object.assign(state.current, { level: kickLevel(), heights: {} });
  drafts = {};
  view = kicks ? "dojo" : "session";
  persist();
  askPersist();
  render();
  window.scrollTo(0, 0);
}

function finishSession() {
  const s = state.current;
  if (!s) return;
  Timer.stop();
  keepAwake(false);
  s.finished = true;
  delete s.heights;
  s.endedAt = new Date().toISOString();
  state.sessions.push(s);
  state.current = null;
  drafts = {};
  view = s.kind === "kicks" ? "dojo" : "home";
  persist();
  render();
  window.scrollTo(0, 0);
  toast(navigator.onLine ? "Session saved" : "Session saved on phone");
  markDirty();
}

function discardSession() {
  if (!confirmInline("discard")) return;
  Timer.stop();
  keepAwake(false);
  view = inKicks() ? "dojo" : "home";
  state.current = null;
  drafts = {};
  persist();
  render();
}

// Two-tap confirm without browser dialogs.
const pending = {};
function confirmInline(key) {
  if (pending[key] && Date.now() - pending[key] < 3000) { delete pending[key]; return true; }
  pending[key] = Date.now();
  toast("Tap again to confirm");
  return false;
}

function logSet(exId, entry) {
  const s = state.current;
  (s.entries[exId] ||= []).push(entry);
  persist();
}

function loggedFor(exId, side, idx) {
  const list = (state.current.entries[exId] || []).filter((x) => x.side === side);
  return list[idx];
}

// ---------- rendering ----------
function render() {
  document.querySelectorAll(".tabs button").forEach((b) => b.classList.toggle("on", b.dataset.view === view || (view === "session" && b.dataset.view === "home")));
  const main = $("#main");
  if (view === "session" && state.current) main.innerHTML = renderSession();
  else if (view === "dojo") main.innerHTML = inKicks() ? renderKickSession() : renderDojoHome();
  else if (view === "history") main.innerHTML = renderHistory();
  else if (view === "settings") main.innerHTML = renderSettings();
  else { view = "home"; main.innerHTML = renderHome(); }
}

function renderHome() {
  const today = todayISO();
  const dow = new Date().getDay();
  const planned = WEEK[dow];
  const nextKey = nextStrengthKey(state.sessions);
  const week = weekNumber(state.startDate, today);
  const light = state.startDate && isLightWeek(week);

  let suggested = planned === "strength" ? nextKey : planned === "stretch" ? "stretch" : null;
  const doneToday = state.sessions.filter((s) => s.day === today);
  const title = suggested ? sessionDef(suggested).name : "Rest day";

  // This week's dots, Monday to Sunday
  const now = new Date();
  const monday = new Date(now); monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const dots = [...Array(7)].map((_, i) => {
    const d = new Date(monday); d.setDate(monday.getDate() + i);
    const iso = todayISO(d);
    const kinds = state.sessions.filter((s) => s.day === iso).map((s) => s.kind);
    const cls = (kinds.some((k) => k === "A" || k === "B") ? "dot str" : kinds.includes("stretch") ? "dot stc" : "dot") + (kinds.includes("kicks") ? " kck" : "");
    return `<div class="${cls} ${iso === today ? "today" : ""}"><span>${DAYS[d.getDay()][0]}</span></div>`;
  }).join("");

  const recent = [...state.sessions].reverse().slice(0, 4).map((s) => `<li><b>${esc(sessionDef(s.kind).name)}</b><span>${new Date(s.date).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}</span></li>`).join("");

  return `
  <section class="hero">
    <div class="eyebrow">${DAYS[dow]} ${state.startDate ? `· Week ${week}${light ? " · light week (2 sets)" : ""}` : "· Not started yet"}</div>
    <h1>${esc(title)}</h1>
    ${suggested && suggested !== "stretch" ? `<p class="muted">${esc(STRENGTH[suggested].focus)}. Warm-up, lifts, then the stretch routine. About 30 min.</p>` : ""}
    ${suggested === "stretch" ? `<p class="muted">Neck and stretch routine. About 10 min.</p>` : ""}
    ${!suggested ? `<p class="muted">Sunday is off. A walk is good.</p>` : ""}
    ${doneToday.length ? `<p class="done-note">Done today: ${doneToday.map((s) => esc(sessionDef(s.kind).name)).join(", ")}</p>` : ""}
    ${suggested ? `<button class="big" data-act="start" data-kind="${suggested}">Start ${esc(title)}</button>` : ""}
    <div class="alt">
      ${["A", "B", "stretch"].filter((k) => k !== suggested).map((k) => `<button class="ghost" data-act="start" data-kind="${k}">${esc(sessionDef(k).name)}</button>`).join("")}
    </div>
  </section>
  ${isConfigured() ? `<p class="syncstatus ${state.dirty ? "warn" : ""}">${esc(syncStatusText())}</p>` : ""}
  <section class="card">
    <h2>This week</h2>
    <div class="dots">${dots}</div>
    <p class="legend"><span class="dot str mini"></span> strength <span class="dot stc mini"></span> stretch only <span class="dot kck mini"></span> dojo kicks</p>
  </section>
  ${recent ? `<section class="card"><h2>Recent</h2><ul class="recent">${recent}</ul></section>` : ""}`;
}

function renderSession() {
  const s = state.current;
  const def = sessionDef(s.kind);
  const light = isLightWeek(s.week);
  let html = `<section class="sess-head">
    <div class="eyebrow">Week ${s.week}${light && s.kind !== "stretch" ? " · light week, 2 sets" : ""}</div>
    <h1>${esc(def.name)}</h1>
    <p class="muted">${s.kind === "stretch" ? "Slow and easy. Stop short of pain." : `${esc(def.focus)}. Right side first. Stop each set with 2 to 3 reps left in the tank.`}</p>
  </section>`;

  if (s.kind !== "stretch") {
    html += `<section class="card"><h2>Warm-up <small>5 min</small></h2><ul class="checks">${WARMUP.map((w, i) => {
      const k = "w" + i; const on = s.checks[k];
      return `<li><button class="check ${on ? "on" : ""}" data-act="check" data-key="${k}">${on ? "✓" : ""}</button><span>${esc(w)}</span></li>`;
    }).join("")}</ul></section>`;
    html += def.exercises.map((ex) => renderStrengthEx(ex, s)).join("");
    html += `<h2 class="section-title">Stretch and neck <small>after lifting</small></h2>`;
  }
  html += STRETCH.exercises.filter((ex) => s.kind === "stretch" || !ex.stretchOnly).map((ex) => renderStretchEx(ex, s)).join("");
  html += `<div class="finish-row">
    <button class="big" data-act="finish">Finish and save</button>
    <button class="ghost danger" data-act="discard">Discard</button>
  </div>`;
  return html;
}

function lastSummary(last) {
  if (!last) return "";
  const r = last.sets.filter((x) => x.side !== "L");
  const parts = r.map((x) => (x.secs != null ? `${x.secs}s` : `${x.reps}`));
  const w = r[0] ? (r[0].secs != null ? "" : fmtWeight(r[0].weight) + " × ") : "";
  const d = new Date(last.date).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return `Last (${d}): ${w}${parts.join(", ")}`;
}

function renderStrengthEx(ex, s) {
  const p = plan(ex, state.sessions);
  const counts = setsFor(ex, s.week);
  const sides = ex.sides === "RL" ? ["R", "L"] : ["B"];
  const seq = setOrder(ex, counts);
  const next = seq.find(([side, i]) => !loggedFor(ex.id, side, i));
  const rows = seq.map(([side, i]) => renderSetRow(ex, p, side, i, !!next && next[0] === side && next[1] === i)).join("");
  const allDone = sides.every((side) => (s.entries[ex.id] || []).filter((x) => x.side === side).length >= counts[side]);
  const target = ex.type === "time" ? `${p.secs} sec` : `${ex.reps[0]}-${ex.reps[1]} reps`;
  const sideNote = ex.sides === "RL" ? `R ${counts.R} sets · L ${counts.L}` : `${counts.B} sets`;
  return `<section class="card ex ${allDone ? "complete" : ""}" id="ex-${ex.id}">
    <div class="ex-top"><h3>${esc(ex.name)}</h3><span class="pill">${esc(target)}</span></div>
    <p class="cue">${esc(ex.cue)}</p>
    <p class="meta">${esc(sideNote)}${ex.levels ? ` · Level: ${esc(ex.levels[p.level])}` : ""}${p.last ? ` · ${esc(lastSummary(p.last))}` : ""}</p>
    ${p.note ? `<p class="up">${esc(p.note)}</p>` : ""}
    <div class="sets">${rows}</div>
  </section>`;
}

// Sets alternate sides: R1, L1, R2, L2, R3 (right's extra set comes last)
function setOrder(ex, counts) {
  if (ex.sides !== "RL") return [...Array(counts.B)].map((_, i) => ["B", i]);
  const out = [];
  for (let i = 0; i < Math.max(counts.R, counts.L); i++) {
    if (i < counts.R) out.push(["R", i]);
    if (i < counts.L) out.push(["L", i]);
  }
  return out;
}

// Rest only after a round is done: no rest between right and left of the same round
function restAfter(exId, side, i) {
  const ex = [...STRENGTH.A.exercises, ...STRENGTH.B.exercises].find((e) => e.id === exId);
  if (!ex || ex.sides !== "RL" || side !== "R") return true;
  return i >= setsFor(ex, state.current.week).L;
}

function rowKey(exId, side, i) { return `${exId}|${side}|${i}`; }

function sideLabel(ex, side, i) {
  if (side === "B") return `Set ${i + 1}`;
  const lbl = ex.sideLabels ? ex.sideLabels[side] : side === "R" ? "Right" : "Left";
  return `${lbl} ${i + 1}`;
}

function renderSetRow(ex, p, side, i, isNext) {
  const key = rowKey(ex.id, side, i);
  const logged = loggedFor(ex.id, side, i);
  const label = sideLabel(ex, side, i);
  const isR = side === "R" || side === "B";
  if (logged) {
    const val = logged.secs != null ? `${logged.secs} sec` : `${fmtWeight(logged.weight)} × ${logged.reps}`;
    return `<div class="row logged ${isR ? "r" : "l"}"><span class="lbl">${esc(label)}</span><span class="val">✓ ${esc(val)}</span><button class="undo" data-act="undo" data-ex="${ex.id}" data-side="${side}" data-i="${i}">Undo</button></div>`;
  }
  const d = (drafts[key] ||= { weight: p.weight, reps: p.reps, secs: p.secs, level: p.level });

  if (ex.type === "time") {
    const running = Timer.active && Timer.active.key === key;
    return `<div class="row ${isNext ? "" : "dim"} ${isR ? "r" : "l"}"><span class="lbl">${esc(label)}</span>
      <span class="val timer" id="t-${cssId(key)}">${running ? fmtTime(Math.max(0, Math.ceil((Timer.active.endAt - Date.now()) / 1000))) : `${d.secs} sec`}</span>
      ${running
        ? `<button class="stop" data-act="stop" data-key="${key}">Stop</button>`
        : `<button class="go" data-act="time" data-ex="${ex.id}" data-side="${side}" data-key="${key}" data-secs="${d.secs}" data-level="${p.level}">Start</button>
           <button class="tick" data-act="logtime" data-ex="${ex.id}" data-side="${side}" data-key="${key}" data-secs="${d.secs}" data-level="${p.level}" aria-label="Log without timer">✓</button>`}
    </div>`;
  }

  const wOpts = weightOptions(ex);
  const wCtl = wOpts.length > 1
    ? `<select data-act="weight" data-key="${key}">${wOpts.map((w) => `<option value="${w}" ${w === d.weight ? "selected" : ""}>${fmtWeight(w)}</option>`).join("")}</select>`
    : `<span class="wt">${fmtWeight(wOpts[0])}</span>`;
  return `<div class="row ${isNext ? "" : "dim"} ${isR ? "r" : "l"}"><span class="lbl">${esc(label)}</span>
    ${wCtl}
    <span class="step"><button data-act="reps" data-key="${key}" data-d="-1">−</button><b>${d.reps}</b><button data-act="reps" data-key="${key}" data-d="1">+</button></span>
    <button class="tick" data-act="log" data-ex="${ex.id}" data-side="${side}" data-key="${key}" aria-label="Log set">✓</button>
  </div>`;
}

function renderStretchEx(ex, s) {
  const sides = ex.sides === "RL" ? ["R", "L"] : ["B"];
  const rows = sides.map((side) => {
    const key = `st|${ex.id}|${side}`;
    const done = s.checks[key];
    const label = side === "B" ? "" : side === "R" ? "Right" : "Left";
    if (ex.type === "time") {
      const running = Timer.active && Timer.active.key === key;
      return `<div class="row ${done ? "logged" : ""} ${side === "L" ? "l" : "r"}"><span class="lbl">${label}</span>
        <span class="val timer" id="t-${cssId(key)}">${done ? `✓ ${ex.secs} sec` : running ? fmtTime(Math.max(0, Math.ceil((Timer.active.endAt - Date.now()) / 1000))) : `${ex.secs} sec`}</span>
        ${done ? `<button class="undo" data-act="uncheck" data-key="${key}">Undo</button>`
          : running ? `<button class="stop" data-act="stop" data-key="${key}">Stop</button>`
          : `<button class="go" data-act="stime" data-key="${key}" data-secs="${ex.secs}">Start</button><button class="tick" data-act="check" data-key="${key}">✓</button>`}
      </div>`;
    }
    return `<div class="row ${done ? "logged" : ""} ${side === "L" ? "l" : "r"}">${label ? `<span class="lbl">${label}</span>` : ""}<span class="val">${done ? "✓ " : ""}${esc(ex.target)}</span>
      ${done ? `<button class="undo" data-act="uncheck" data-key="${key}">Undo</button>` : `<button class="tick" data-act="check" data-key="${key}">✓</button>`}</div>`;
  }).join("");
  const allDone = sides.every((side) => s.checks[`st|${ex.id}|${side}`]);
  return `<section class="card ex stretch ${allDone ? "complete" : ""}"><div class="ex-top"><h3>${esc(ex.name)}</h3></div><p class="cue">${esc(ex.cue)}</p><div class="sets">${rows}</div></section>`;
}

function renderHistory() {
  if (!state.sessions.length) return `<section class="card"><h2>History</h2><p class="muted">Nothing logged yet.</p></section>`;
  const items = [...state.sessions].reverse().map((s) => {
    const def = sessionDef(s.kind);
    const d = new Date(s.date).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
    const open = openHistory === s.id;
    let detail = "";
    if (open && s.kind === "kicks") {
      const f = (x) => (x ? `${x.height ? `${x.height} in ` : ""}${x.solid ? "solid" : "not yet"}` : "-");
      detail = `<ul class="detail">${KICKS.filter((k) => (s.entries[k.id] || []).length).map((k) => `<li><b>${esc(k.name)}</b><span>R: ${f(s.entries[k.id].find((x) => x.side === "R"))} · L: ${f(s.entries[k.id].find((x) => x.side === "L"))}</span></li>`).join("")}
        <li><b>Level</b><span>${esc((LEVELS[s.level] || LEVELS[0]).name)}</span></li><li><b>Other moves done</b><span>${Object.keys(s.checks || {}).length}</span></li></ul>
        <button class="ghost danger small" data-act="delsession" data-id="${s.id}">Delete this session</button>`;
    } else if (open) {
      const exs = s.kind === "stretch" ? [] : def.exercises;
      detail = exs.filter((ex) => s.entries[ex.id]).map((ex) => {
        const sets = s.entries[ex.id];
        const fmt = (x) => (x.secs != null ? `${x.secs}s` : `${fmtWeight(x.weight)}×${x.reps}`);
        const r = sets.filter((x) => x.side !== "L").map(fmt).join(", ");
        const l = sets.filter((x) => x.side === "L").map(fmt).join(", ");
        return `<li><b>${esc(ex.name)}</b><span>${ex.sides === "RL" ? `R: ${esc(r)}${l ? ` · L: ${esc(l)}` : ""}` : esc(r)}</span></li>`;
      }).join("");
      const stretchCount = Object.keys(s.checks || {}).filter((k) => k.startsWith("st|")).length;
      detail = `<ul class="detail">${detail}<li><b>Stretch items done</b><span>${stretchCount}</span></li></ul>
        <button class="ghost danger small" data-act="delsession" data-id="${s.id}">Delete this session</button>`;
    }
    return `<li class="hist ${open ? "open" : ""}"><button class="hist-head" data-act="hist" data-id="${s.id}"><b>${esc(def.name)}</b><span>${d} · week ${s.week}</span></button>${detail}</li>`;
  }).join("");
  const strengthCount = state.sessions.filter((s) => s.kind === "A" || s.kind === "B").length;
  const kickCount = kickSessions(state.sessions).length;
  return `<section class="card"><h2>History</h2><p class="muted">${state.sessions.length} sessions, ${strengthCount} strength, ${kickCount} dojo.</p><ul class="hist-list">${items}</ul></section>
    ${renderProgressTable()}`;
}

function renderProgressTable() {
  const exs = [...STRENGTH.A.exercises, ...STRENGTH.B.exercises];
  const rows = exs.map((ex) => {
    const h = history(state.sessions, ex.id);
    if (!h.length) return "";
    const first = h[h.length - 1].sets.find((x) => x.side !== "L");
    const last = h[0].sets.find((x) => x.side !== "L");
    const f = (x) => (x.secs != null ? `${x.secs}s` : `${fmtWeight(x.weight)}×${x.reps}`);
    return `<tr><td>${esc(ex.name)}</td><td>${esc(f(first))}</td><td>${esc(f(last))}</td></tr>`;
  }).join("");
  if (!rows) return "";
  return `<section class="card"><h2>Progress, right side</h2><table class="prog"><thead><tr><th>Exercise</th><th>First</th><th>Latest</th></tr></thead><tbody>${rows}</tbody></table></section>`;
}

function renderSettings() {
  const st = state.settings;
  return `<section class="card"><h2>Settings</h2>
    <label class="field">Rest between rounds
      <select data-act="setrest">${[0, 20, 30, 45, 60, 90].map((v) => `<option value="${v}" ${v === st.rest ? "selected" : ""}>${v ? v + " sec" : "Off"}</option>`).join("")}</select></label>
    <label class="field">Timer sounds
      <select data-act="setsound"><option value="1" ${st.sound ? "selected" : ""}>On</option><option value="0" ${!st.sound ? "selected" : ""}>Vibrate only</option></select></label>
    <label class="field">Program start date
      <input type="date" data-act="setstart" value="${esc(state.startDate || "")}"></label>
    <button class="ghost" data-act="testsound">Test the beep</button>
  </section>
  ${renderSyncSettings()}
  <section class="card"><h2>Backup</h2>
    <p class="muted">Your log lives on this phone. Export a backup now and then (it saves a file you can keep in Google Drive).</p>
    <button class="ghost" data-act="export">Export backup</button>
    <label class="ghost filebtn">Import backup<input type="file" accept="application/json,.json" data-act="import" hidden></label>
  </section>
  <section class="card"><h2>Reminders</h2>
    <p class="muted">Reminders come from Google Calendar events at 10 AM (strength Mon, Wed, Fri; stretch Tue, Thu, Sat). To change the time, edit those events in Google Calendar.</p>
  </section>
  <p class="muted center small">Right Side · v1.5.3</p>`;
}

function renderSyncSettings() {
  const c = getConfig();
  return `<section class="card"><h2>Sync to GitHub</h2>
    <p class="muted small">Sessions always save on the phone first. When there's internet, the app copies the log to this repo. Use a private repo so the log stays private.</p>
    <label class="field col">Repo (owner/name)<input type="text" id="sync-repo" placeholder="furleyman-hub/right-side-data" value="${esc(c.repo)}" autocapitalize="off" autocorrect="off" spellcheck="false"></label>
    <label class="field col">File<input type="text" id="sync-path" value="${esc(c.path)}" autocapitalize="off" spellcheck="false"></label>
    <label class="field col">Access token<input type="password" id="sync-token" placeholder="${c.token ? "Saved (paste to replace)" : "github_pat_..."}" autocomplete="off"></label>
    <div class="btnrow"><button class="ghost" data-act="savesync">Save</button><button class="ghost" data-act="syncnow">Sync now</button></div>
    <p class="syncstatus ${state.dirty ? "warn" : ""}">${esc(syncStatusText() || "Not set up")}</p>
  </section>`;
}

// ---------- dojo tab: kicks and mobility ----------
const inKicks = () => !!state.current && state.current.kind === "kicks";
const kickLevel = () => Math.min(state.settings.kickLevel ?? kickSessions(state.sessions).at(-1)?.level ?? 0, LEVELS.length - 1);
function kickWeek() {
  const first = kickSessions(state.sessions).map((s) => s.day).sort()[0];
  return weekNumber(first, todayISO());
}

function renderDojoHome() {
  const today = todayISO();
  const done = kickSessions(state.sessions);
  const now = new Date();
  const monday = new Date(now); monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const thisWeek = done.filter((s) => s.day >= todayISO(monday) && s.day <= today).length;
  const targets = state.settings.kickTargets || {};
  const cell = (k, side) => {
    const log = kickLog(state.sessions, k.id, side).filter((x) => x.height);
    if (!log.length) return "-";
    const first = log[log.length - 1].height;
    const diff = log[0].height - first;
    return `${log[0].height}${diff ? ` <small>(${diff > 0 ? "+" : ""}${diff})</small>` : ""}`;
  };
  return `<section class="hero">
    <div class="eyebrow">Dojo${done.length ? ` · Week ${kickWeek()}` : " · Not started yet"}</div>
    <h1>${KICKS_NAME}</h1>
    <p class="muted">About 15 min. Any day you can get there.</p>
    <p class="${thisWeek >= WEEKLY_GOAL ? "done-note" : "muted"}">This week: ${thisWeek} of ${WEEKLY_GOAL}</p>
    ${state.current ? `<p class="up">Finish your ${esc(sessionDef(state.current.kind).name)} session on the Today tab first.</p>`
      : `<button class="big" data-act="start" data-kind="kicks">Start kicks</button>`}
  </section>
  <section class="card"><h2>Level</h2>
    <select class="wide" data-act="kicklevel" aria-label="Level">${LEVELS.map((l, i) => `<option value="${i}" ${i === kickLevel() ? "selected" : ""}>${i + 1}. ${esc(l.name)}</option>`).join("")}</select>
    <p class="muted small">Move up when every kick has been solid for a full week.</p>
  </section>
  <section class="card"><h2>Kick height <small>inches from the floor</small></h2>
    <table class="prog"><thead><tr><th>Kick</th><th>Right</th><th>Left</th><th>Goal</th></tr></thead><tbody>
    ${KICKS.map((k) => `<tr><td>${esc(k.name.replace(" kick", ""))}</td><td>${cell(k, "R")}</td><td>${cell(k, "L")}</td><td><input class="num" type="number" inputmode="numeric" min="1" max="90" data-act="kicktarget" data-id="${k.id}" value="${targets[k.id] || ""}" placeholder="${k.goal}" aria-label="${esc(k.name)} goal, inches"></td></tr>`).join("")}
    </tbody></table>
    <p class="muted small">Front kick goal is your waist, roundhouse is your lower ribs. Set side and back after your first session.</p>
  </section>`;
}

function renderKickSession() {
  const s = state.current;
  const lvl = LEVELS[s.level] || LEVELS[0];
  const part = (n, title, mins) => `<h2 class="section-title">${n}. ${esc(title)} <small>${mins}</small></h2>`;
  let html = `<section class="sess-head">
    <div class="eyebrow">Dojo · Week ${s.week} · Level ${s.level + 1}: ${esc(lvl.name)}</div>
    <h1>${KICKS_NAME}</h1>
    <p class="muted">Right, then left. Stop just short of tightness or tingling. If a move feels sharp or tingles, stop that move.</p>
  </section>`;
  html += PARTS.map((p, i) => part(i + 1, p.title, p.mins) + p.moves.map((m) => renderMove(m, lvl)).join("")).join("");
  html += part(PARTS.length + 1, "Slow kicks", "5 min") + KICKS.map((k) => renderKick(k, s, lvl)).join("");
  html += part(PARTS.length + 2, "Flowing kicks", "2 min");
  html += s.week >= FLOW_WEEK
    ? renderMoveCard("3 per leg, each kick", "About 70% speed, at a height you already own.", KICKS.map((k) => moveRow({ ...FLOW, target: k.name }, `k|flow_${k.id}|B`, "")))
    : `<section class="card"><p class="muted">Starts in week ${FLOW_WEEK}. Slow kicks only for now.</p></section>`;
  return html + `<div class="finish-row">
    <button class="big" data-act="finish">Finish and save</button>
    <button class="ghost danger" data-act="discard">Discard</button>
  </div>`;
}

function renderMoveCard(name, cue, rows) {
  const complete = rows.every((r) => r.done);
  return `<section class="card ex ${complete ? "complete" : ""}"><div class="ex-top"><h3>${esc(name)}</h3></div><p class="cue">${esc(cue)}</p><div class="sets">${rows.map((r) => r.html).join("")}</div></section>`;
}

function renderMove(m, lvl) {
  const sides = m.sides === "RL" ? [["R", "Right"], ["L", "Left"]] : [["B", ""]];
  return renderMoveCard(m.name, m.cue + (m.lift && lvl.lift ? " " + m.lift : ""), sides.map(([side, label]) => moveRow(m, `k|${m.id}|${side}`, label)));
}

function moveRow(m, key, label) {
  const done = !!state.current.checks[key];
  const running = Timer.active && Timer.active.key === key;
  const what = m.type === "time" ? `${m.secs} sec` : m.type === "holds" ? `${m.reps} x ${m.secs} sec` : m.target;
  const start = m.type === "time" ? `<button class="go" data-act="stime" data-key="${key}" data-secs="${m.secs}">Start</button>`
    : m.type === "holds" ? `<button class="go" data-act="pace" data-key="${key}" data-reps="${m.reps}" data-secs="${m.secs}" data-mark="1">Start</button>`
    : `<button class="go" data-act="count" data-key="${key}" data-every="${m.every}" data-groups="${esc(JSON.stringify(m.groups))}">Start</button>`;
  return { done, html: `<div class="row ${done ? "logged" : ""} ${key.endsWith("|L") ? "l" : "r"}">${label ? `<span class="lbl">${label}</span>` : ""}
    <span class="val ${running ? "timer" : ""}" id="t-${cssId(key)}">${running ? esc(runningText()) : (done ? "✓ " : "") + esc(what)}</span>
    ${done ? `<button class="undo" data-act="uncheck" data-key="${key}">Undo</button>`
      : running ? `<button class="stop" data-act="stop" data-key="${key}">Stop</button>`
      : `${start}<button class="tick" data-act="check" data-key="${key}" aria-label="Done">✓</button>`}</div>` };
}

function renderKick(k, s, lvl) {
  const rows = [["R", "Right"], ["L", "Left"]].map(([side, label]) => {
    const logged = loggedFor(k.id, side, 0);
    const cls = side === "L" ? "l" : "r";
    if (logged) return { done: true, html: `<div class="row logged ${cls}"><span class="lbl">${label}</span><span class="val">✓ ${logged.height ? `${logged.height} in, ` : ""}${logged.solid ? "solid" : "not yet"}</span><button class="undo" data-act="undo" data-ex="${k.id}" data-side="${side}" data-i="0">Undo</button></div>` };
    const p = heightPlan(state.sessions, k.id, side, s.day);
    const hk = `${k.id}|${side}`;
    const h = hk in s.heights ? s.heights[hk] : p.height;
    const key = `k|${k.id}|${side}`;
    const running = Timer.active && Timer.active.key === key;
    return { done: false, html: `${p.up ? `<p class="up">${label}: a full week solid. Up 1 inch to ${p.height}.</p>` : ""}${!h ? `<p class="meta">${label}: type your starting height in inches, floor to heel. The app remembers it after you tap Solid or Not yet.</p>` : ""}
      <div class="row kick ${cls}">
        <div class="kline"><span class="lbl">${label}</span>
          <span class="step"><button data-act="kh" data-k="${hk}" data-d="-1" aria-label="Lower">−</button><input class="num" type="number" inputmode="numeric" min="1" max="90" data-act="kheight" data-k="${hk}" value="${h || ""}" placeholder="inches" aria-label="${label} height, inches"><button data-act="kh" data-k="${hk}" data-d="1" aria-label="Higher">+</button></span>
          ${running ? `<button class="stop" data-act="stop" data-key="${key}">Stop</button>` : `<button class="go" data-act="pace" data-key="${key}" data-reps="${KICK_REPS}" data-secs="${lvl.hold}">Start</button>`}
        </div>
        ${running ? `<div class="pace timer" id="t-${cssId(key)}">${esc(runningText())}</div>`
          : `<div class="kline"><button class="rate yes" data-act="rate" data-ex="${k.id}" data-side="${side}" data-solid="1">Solid</button><button class="rate" data-act="rate" data-ex="${k.id}" data-side="${side}" data-solid="0">Not yet</button></div>`}
      </div>` };
  });
  return renderMoveCard(k.name, `${KICK_REPS} per leg, ${lvl.hold} sec hold. ${k.cue}`, rows);
}

// Paced reps: "Get set" then "Hold", repeated. High beep = hold, low beep = release.
let paceText = "";
function runningText() {
  const a = Timer.active;
  return a.paced ? paceText : fmtTime(Math.max(0, Math.ceil((a.endAt - Date.now()) / 1000)));
}
function startPace(key, reps, hold, onFinish) {
  const sound = state.settings.sound;
  const phase = (rep, holding) => {
    if (holding) { if (sound) beep(988, 160); if (navigator.vibrate) navigator.vibrate(150); }
    Timer.start(key, holding ? hold : 3, {
      sound, quiet: true,
      onTick: (left) => {
        if (Timer.active) Timer.active.paced = true;
        paceText = `${holding ? "Hold" : rep === 1 ? "Get set" : "Reset"} ${left} · ${rep} of ${reps}`;
        const el = document.getElementById("t-" + cssId(key));
        if (el) el.textContent = paceText;
      },
      onDone: () => {
        if (!holding) return phase(rep, true);
        if (rep < reps) { if (sound) beep(520, 160); if (navigator.vibrate) navigator.vibrate(60); return phase(rep + 1, false); }
        doneAlert(sound);
        onFinish();
      },
    });
  };
  phase(1, false);
  render();
}

// Counted reps: a beep and the next number every few seconds, higher beep when the group changes.
function startCount(key, every, groups, onFinish) {
  const sound = state.settings.sound;
  const seq = groups.flatMap(([label, n]) => [...Array(n)].map((_, i) => ({ text: `${label} ${i + 1} of ${n}`, first: i === 0 })));
  const step = (i) => {
    const rep = seq[i]; // undefined at -1: the 3 sec lead-in
    if (rep) { if (sound) beep(rep.first ? 988 : 660, rep.first ? 200 : 90); if (navigator.vibrate) navigator.vibrate(rep.first ? 200 : 50); }
    Timer.start(key, rep ? every : 3, {
      sound, quiet: true,
      onTick: (left) => {
        if (Timer.active) Timer.active.paced = true;
        paceText = rep ? rep.text : `Get set ${left}`;
        const el = document.getElementById("t-" + cssId(key));
        if (el) el.textContent = paceText;
      },
      onDone: () => { if (i + 1 < seq.length) return step(i + 1); doneAlert(sound); onFinish(); },
    });
  };
  step(-1);
  render();
}

function setHeight(hk, v) {
  const n = Math.round(Number(v));
  state.current.heights[hk] = n > 0 ? Math.min(90, n) : null;
  persist();
}
function currentHeight(hk) {
  if (hk in state.current.heights) return state.current.heights[hk];
  const [id, side] = hk.split("|");
  return heightPlan(state.sessions, id, side, state.current.day).height;
}

function cssId(key) { return key.replace(/[^a-z0-9]/gi, "_"); }

// ---------- rest timer ----------
function startRest() {
  const secs = state.settings.rest;
  if (!secs || (Timer.active && Timer.active.key !== "rest")) return;
  const bar = $("#restbar");
  bar.classList.add("show");
  Timer.start("rest", secs, {
    sound: state.settings.sound,
    onTick: (left) => { $("#rest-left").textContent = fmtTime(left); $("#rest-fill").style.width = `${(1 - left / secs) * 100}%`; },
    onDone: () => { bar.classList.remove("show"); },
  });
}
function hideRest() { $("#restbar").classList.remove("show"); }

// ---------- events ----------
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  if (!b || b.tagName === "SELECT" || b.tagName === "INPUT") {
    const tab = e.target.closest(".tabs button");
    if (tab) { view = tab.dataset.view === "home" && state.current && !inKicks() ? "session" : tab.dataset.view; render(); window.scrollTo(0, 0); }
    return;
  }
  const act = b.dataset.act;
  const s = state.current;
  switch (act) {
    case "start": startSession(b.dataset.kind); break;
    case "finish": finishSession(); break;
    case "discard": discardSession(); break;
    case "check": s.checks[b.dataset.key] = true; persist(); render(); break;
    case "uncheck": delete s.checks[b.dataset.key]; persist(); render(); break;
    case "reps": {
      const d = drafts[b.dataset.key];
      d.reps = Math.max(0, Math.min(50, d.reps + Number(b.dataset.d)));
      // Carry the rep count to later sets on the same side
      const [exId, side, i] = b.dataset.key.split("|");
      Object.keys(drafts).forEach((k) => {
        const [e2, s2, i2] = k.split("|");
        if (e2 === exId && s2 === side && Number(i2) > Number(i)) drafts[k].reps = d.reps;
      });
      render();
      break;
    }
    case "log": {
      const d = drafts[b.dataset.key];
      logSet(b.dataset.ex, { side: b.dataset.side, weight: d.weight, reps: d.reps, level: d.level || 0 });
      render();
      if (restAfter(b.dataset.ex, b.dataset.side, Number(b.dataset.key.split("|")[2]))) startRest();
      break;
    }
    case "logtime": {
      logSet(b.dataset.ex, { side: b.dataset.side, secs: Number(b.dataset.secs), target: Number(b.dataset.secs), level: Number(b.dataset.level) });
      render();
      if (restAfter(b.dataset.ex, b.dataset.side, Number(b.dataset.key.split("|")[2]))) startRest();
      break;
    }
    case "time": {
      hideRest();
      const { ex, side, key } = b.dataset;
      const secs = Number(b.dataset.secs);
      const level = Number(b.dataset.level);
      Timer.start(key, secs, {
        sound: state.settings.sound,
        onTick: (left) => { const el = document.getElementById("t-" + cssId(key)); if (el) el.textContent = fmtTime(left); },
        onDone: () => { logSet(ex, { side, secs, target: secs, level }); render(); if (restAfter(ex, side, Number(key.split("|")[2]))) startRest(); },
      });
      render();
      break;
    }
    case "stime": {
      hideRest();
      const key = b.dataset.key;
      const secs = Number(b.dataset.secs);
      Timer.start(key, secs, {
        sound: state.settings.sound,
        onTick: (left) => { const el = document.getElementById("t-" + cssId(key)); if (el) el.textContent = fmtTime(left); },
        onDone: () => { state.current.checks[key] = true; persist(); render(); },
      });
      render();
      break;
    }
    case "stop": {
      const key = b.dataset.key;
      const elapsed = Timer.stop();
      // Stopping a timed set early logs what you held
      const parts = key.split("|");
      if (parts[0] !== "st" && parts[0] !== "k" && elapsed > 0) {
        const [exId, side] = parts;
        const d = drafts[key];
        logSet(exId, { side, secs: elapsed, target: d ? d.secs : elapsed, level: d ? d.level : 0 });
      }
      render();
      break;
    }
    case "undo": {
      const { ex, side } = b.dataset;
      const i = Number(b.dataset.i);
      const list = s.entries[ex] || [];
      let n = -1;
      const idx = list.findIndex((x) => x.side === side && ++n === i);
      if (idx >= 0) list.splice(idx, 1);
      persist();
      render();
      break;
    }
    case "pace": {
      hideRest();
      const { key, mark } = b.dataset;
      startPace(key, Number(b.dataset.reps), Number(b.dataset.secs), () => { if (mark) { state.current.checks[key] = true; persist(); } render(); });
      break;
    }
    case "count": {
      hideRest();
      const { key } = b.dataset;
      startCount(key, Number(b.dataset.every), JSON.parse(b.dataset.groups), () => { state.current.checks[key] = true; persist(); render(); });
      break;
    }
    case "kh": setHeight(b.dataset.k, Math.max(1, (currentHeight(b.dataset.k) || 30 - Number(b.dataset.d)) + Number(b.dataset.d))); render(); break;
    case "rate": {
      const { ex, side } = b.dataset;
      logSet(ex, { side, height: currentHeight(`${ex}|${side}`), solid: b.dataset.solid === "1" });
      render();
      break;
    }
    case "skiprest": Timer.stop(); hideRest(); break;
    case "hist": openHistory = openHistory === b.dataset.id ? null : b.dataset.id; render(); break;
    case "delsession":
      if (confirmInline("del" + b.dataset.id)) {
        state.sessions = state.sessions.filter((x) => x.id !== b.dataset.id);
        (state.deleted ||= []).push(b.dataset.id);
        render(); toast("Deleted"); markDirty();
      }
      break;
    case "export": exportJSON(state); break;
    case "savesync": {
      const c = getConfig();
      const repo = $("#sync-repo").value.trim().replace(/^https?:\/\/github\.com\//, "").replace(/\.git$/, "").replace(/\/$/, "");
      const path = $("#sync-path").value.trim() || "log.json";
      const token = $("#sync-token").value.trim() || c.token;
      if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) { toast("Repo should look like owner/name"); break; }
      if (!token) { toast("Paste the access token"); break; }
      setConfig({ repo, path, token });
      state.dirty = true; persist();
      toast("Sync settings saved"); render(); trySync(true);
      break;
    }
    case "syncnow": state.dirty = true; persist(); trySync(true); break;
    case "testsound": unlockAudio(); doneAlert(state.settings.sound); break;
  }
});

document.addEventListener("change", async (e) => {
  const el = e.target;
  const act = el.dataset.act;
  if (act === "weight") {
    // Apply the new weight to this set and every later unlogged set of the same exercise
    const w = Number(el.value);
    const [exId, side, i] = el.dataset.key.split("|");
    Object.keys(drafts).forEach((k) => {
      const [e2, s2, i2] = k.split("|");
      if (e2 === exId && (s2 !== side || Number(i2) >= Number(i))) drafts[k].weight = w;
    });
    render();
  }
  // No re-render here: it would swallow the tap that moved focus out of the box
  if (act === "kheight") setHeight(el.dataset.k, el.value);
  if (act === "kicktarget") { (state.settings.kickTargets ||= {})[el.dataset.id] = Number(el.value) || null; persist(); }
  if (act === "kicklevel") { state.settings.kickLevel = Number(el.value); persist(); }
  if (act === "setrest") { state.settings.rest = Number(el.value); persist(); }
  if (act === "setsound") { state.settings.sound = el.value === "1"; persist(); }
  if (act === "setstart") { state.startDate = el.value || null; toast("Start date saved"); markDirty(); }
  if (act === "import" && el.files[0]) {
    try {
      const data = parseImport(await el.files[0].text());
      state = data; render(); toast(`Imported ${state.sessions.length} sessions`); markDirty();
    } catch (err) { toast("Import failed: " + err.message); }
  }
});

if ("serviceWorker" in navigator) {
  // Reload once when a new version takes over, unless a workout is in progress
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController || reloaded) return;
    if (state.current) { toast("Update ready. It loads after this session."); return; }
    reloaded = true;
    location.reload();
  });
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).then((reg) => {
      document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") reg.update().catch(() => {}); });
    }).catch(() => {});
  });
}

render();
trySync();
