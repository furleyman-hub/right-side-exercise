// Countdown timer with beeps, vibration and screen wake lock.
let ctx = null;
let wakeLock = null;

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === "suspended") ctx.resume();
  return ctx;
}

// Call from a tap so the browser allows sound later.
export function unlockAudio() { audio(); }

export function beep(freq = 880, ms = 150, when = 0) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + when;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = "sine";
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.5, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + ms / 1000 + 0.02);
}

export function doneAlert(sound) {
  if (sound) { beep(988, 180, 0); beep(988, 180, 0.25); beep(1319, 400, 0.5); }
  if (navigator.vibrate) navigator.vibrate([300, 120, 300, 120, 500]);
}

export async function keepAwake(on) {
  try {
    if (on && "wakeLock" in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request("screen");
      wakeLock.addEventListener("release", () => { wakeLock = null; });
    } else if (!on && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch (e) { /* not supported or denied */ }
}

// Re-acquire the wake lock when returning to the app.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && Timer.active) keepAwake(true);
});

export const Timer = {
  active: null, // { key, total, endAt, onTick, onDone }
  // quiet: no countdown beeps or finish alert (used for short paced holds)
  start(key, secs, { onTick, onDone, sound, quiet }) {
    this.stop();
    unlockAudio();
    keepAwake(true);
    const endAt = Date.now() + secs * 1000;
    let lastWhole = secs;
    const tick = () => {
      if (!this.active || this.active.key !== key) return;
      const left = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      if (left !== lastWhole) {
        if (sound && !quiet && left > 0 && left <= 3) beep(660, 90);
        lastWhole = left;
      }
      onTick && onTick(left, secs);
      if (left <= 0) {
        this.active = null;
        clearInterval(id);
        if (!quiet) doneAlert(sound);
        onDone && onDone(secs);
      }
    };
    const id = setInterval(tick, 200);
    this.active = { key, total: secs, endAt, id, startedAt: Date.now() };
    tick();
  },
  // Stop early; returns elapsed seconds.
  stop() {
    if (!this.active) return 0;
    clearInterval(this.active.id);
    const elapsed = Math.round((Date.now() - this.active.startedAt) / 1000);
    this.active = null;
    return elapsed;
  },
};
