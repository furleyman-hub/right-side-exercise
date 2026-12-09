// Progression rules (double progression), kept pure so they can be tested.
import { DUMBBELLS, KETTLEBELL, STRENGTH } from "./program.js";

export function weekNumber(startDate, today) {
  if (!startDate) return 1;
  const a = new Date(startDate + "T00:00:00");
  const b = new Date(today + "T00:00:00");
  return Math.max(1, Math.floor((b - a) / 86400000 / 7) + 1);
}

// Weeks 1-2 ramp in, every 5th week is a lighter week: 2 sets each.
export function isLightWeek(week) {
  return week <= 2 || week % 5 === 0;
}

export function setsFor(ex, week) {
  const light = isLightWeek(week);
  if (ex.sides === "RL") {
    const [r, l] = ex.sets;
    // Right side always gets one more set than the left, light weeks included
    return light ? { R: Math.min(r, 2), L: Math.min(l, 1) } : { R: r, L: l };
  }
  return { B: light ? Math.min(ex.sets, 2) : ex.sets };
}

// Finished sessions that logged this exercise, newest first.
export function history(sessions, exId) {
  return sessions
    .filter((s) => s.finished && s.entries && s.entries[exId] && s.entries[exId].length)
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .map((s) => ({ date: s.date, sets: s.entries[exId] }));
}

// The side that drives progression: right side for RL exercises.
function mainSets(sets) {
  const r = sets.filter((x) => x.side === "R");
  return r.length ? r : sets.filter((x) => x.side === "B");
}

function hitTop(ex, sets, target) {
  const main = mainSets(sets);
  if (!main.length) return false;
  if (ex.type === "time") return main.every((x) => x.secs >= (target ?? x.target ?? 0));
  return main.every((x) => x.reps >= ex.reps[1]);
}

export function nextWeight(ex, w) {
  if (ex.load === "kb") return null;
  if (ex.load === "db") {
    const ladder = [0, ...DUMBBELLS];
    const i = ladder.indexOf(w);
    if (i >= 0 && i < ladder.length - 1) return ladder[i + 1];
    if (w === 8 && ["one_arm_row", "shrug"].includes(ex.id)) return KETTLEBELL;
    return null;
  }
  return null;
}

export function weightOptions(ex) {
  if (ex.load === "kb") return [KETTLEBELL];
  if (ex.load === "db") {
    const opts = [0, ...DUMBBELLS];
    if (["one_arm_row", "shrug"].includes(ex.id)) opts.push(KETTLEBELL);
    return opts;
  }
  return [0];
}

export const fmtWeight = (w) => (w ? `${w} lb` : "BW");

// What to do today for an exercise.
export function plan(ex, sessions) {
  const h = history(sessions, ex.id);
  const last = h[0];
  const prev = h[1];
  const out = { weight: ex.startWeight ?? 0, reps: ex.reps ? ex.reps[0] : null, secs: ex.secs ? ex.secs[0] : null, level: 0, note: null, last };

  if (!last) return out;
  const lm = mainSets(last.sets);
  const lastWeight = lm.length ? lm[0].weight ?? out.weight : out.weight;
  out.weight = lastWeight;
  if (ex.levels) out.level = lm.length ? lm[0].level ?? 0 : 0;

  if (ex.type === "reps") {
    const lowest = Math.min(...lm.map((x) => x.reps));
    out.reps = Math.min(Math.max(lowest + 1, ex.reps[0]), ex.reps[1]);
  } else {
    out.secs = lm.length ? lm[0].target ?? ex.secs[0] : ex.secs[0];
  }

  const sameSetup = (s) => {
    const m = mainSets(s.sets);
    return m.length && (m[0].weight ?? 0) === lastWeight && (m[0].level ?? 0) === out.level && (ex.type !== "time" || (m[0].target ?? 0) === out.secs);
  };
  const twice = prev && sameSetup(prev) && hitTop(ex, last.sets, ex.type === "time" ? out.secs : undefined) && hitTop(ex, prev.sets, ex.type === "time" ? out.secs : undefined);

  if (twice) {
    if (ex.type === "time") {
      if (ex.levels && out.secs >= ex.secs[1] && out.level < ex.levels.length - 1) {
        out.level += 1;
        out.note = `Level up: ${ex.levels[out.level]}`;
      } else if (out.secs < ex.secs[1]) {
        out.secs = Math.min(out.secs + 5, ex.secs[1]);
        out.note = `Up to ${out.secs} sec`;
      } else {
        out.note = `Ready for harder: ${ex.harder}`;
      }
    } else if (ex.levels && out.level < ex.levels.length - 1) {
      out.level += 1;
      out.reps = ex.reps[0];
      out.note = `Next stage: ${ex.levels[out.level]}`;
    } else {
      const nw = nextWeight(ex, lastWeight);
      if (nw !== null) {
        out.weight = nw;
        out.reps = ex.reps[0];
        out.note = `Move up to ${fmtWeight(nw)}`;
      } else {
        out.note = `Top of range twice. Make it harder: ${ex.harder}`;
      }
    }
  }
  return out;
}

export function nextStrengthKey(sessions) {
  const last = sessions
    .filter((s) => s.finished && (s.kind === "A" || s.kind === "B"))
    .sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  return last && last.kind === "A" ? "B" : "A";
}

export function allStrengthExercises() {
  return [...STRENGTH.A.exercises, ...STRENGTH.B.exercises];
}
