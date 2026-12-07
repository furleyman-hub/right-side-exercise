// Local storage on the phone, plus backup export/import.
const KEY = "rse:v1";

const blank = () => ({ version: 1, startDate: null, sessions: [], settings: { rest: 30, sound: true, restSet30: true } });

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return blank();
    const data = JSON.parse(raw);
    const settings = { ...blank().settings, ...(data.settings || {}) };
    // Dec 2026: rest between sets changed from 60 to 30 sec (one-time update for existing phones)
    if (!(data.settings || {}).restSet30) { settings.rest = 30; settings.restSet30 = true; }
    return { ...blank(), ...data, settings };
  } catch (e) {
    console.error("load failed", e);
    return blank();
  }
}

export function save(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch (e) {
    console.error("save failed", e);
    return false;
  }
}

// Ask the browser not to clear our data when space is low.
export async function askPersist() {
  try {
    if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist();
  } catch (e) { /* ignore */ }
  return false;
}

export function exportJSON(data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `right-side-backup-${todayISO()}.json`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

export function parseImport(text) {
  const data = JSON.parse(text);
  if (!data || !Array.isArray(data.sessions)) throw new Error("Not a backup file from this app");
  return { ...blank(), ...data, settings: { ...blank().settings, ...(data.settings || {}) } };
}

export function todayISO(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
