// The dojo routine: kicks and mobility. Edit this file to change moves, holds or cues.
import { history } from "./progress.js";

export const KICKS_NAME = "Kicks and mobility";
export const WEEKLY_GOAL = 3;
export const FLOW_WEEK = 3; // flowing kicks start in this week
export const RISE_DAYS = 7; // a full week solid at one height...
export const RISE_SESSIONS = 3; // ...over at least this many sessions, then up 1 inch

export const LEVELS = [
  { name: "Hand on the wall", hold: 3 },
  { name: "Hands free", hold: 3 },
  { name: "Hands free, 5 sec kick holds", hold: 5 },
  { name: "5 sec holds plus lift-offs", hold: 5, lift: true },
];

// type: "count" (counts reps with a beep, one every `every` sec; groups: [label, reps]), "time" (countdown), "holds" (paced: get set, hold, repeat)
export const PARTS = [
  { title: "Warm-up", mins: "3 min", moves: [
    { id: "march", name: "March in place", sides: "both", type: "time", secs: 60, cue: "Easy pace, knees comfortable." },
    { id: "hip_circles", name: "Hip circles", sides: "RL", type: "count", every: 2, groups: [["One way", 8], ["Other way", 8]], target: "8 each direction", cue: "Hold the wall. Slow, smooth circles with the knee." },
    { id: "leg_swings", name: "Leg swings", sides: "RL", type: "count", every: 2, groups: [["Front", 10], ["Side", 10]], target: "10 front, 10 side", cue: "Loose and easy. Not a stretch." },
  ] },
  { title: "Activate legs", mins: "2 min", moves: [
    { id: "act_squat", name: "Bodyweight squats", sides: "both", type: "count", every: 3, groups: [["Squats", 10]], target: "10 reps", cue: "Brisk but controlled. Sit back, stand tall, squeeze the glutes at the top." },
    { id: "act_lunge", name: "Reverse lunges", sides: "RL", type: "count", every: 3, groups: [["Lunges", 5]], target: "5 per side", cue: "Step back, back knee toward the floor, drive up through the front heel. Wall nearby is fine." },
    { id: "act_side_raise", name: "Standing side leg raise", sides: "RL", type: "count", every: 2, groups: [["Raises", 8]], target: "8 per side", cue: "Hand on the wall, toes forward, lift with the hip, 1 sec at the top. No jumping." },
  ] },
  { title: "Open up", mins: "3 min", moves: [
    { id: "slider", name: "Seated slider", sides: "RL", type: "count", every: 2, groups: [["Pump", 10]], target: "10 ankle pumps", cue: "Edge of a chair, leg straight, heel down. Hinge only as far as is easy and keep the ankle pumping. Don't hold a stretch." },
    { id: "split_hold", name: "Split squat hold", sides: "RL", type: "time", secs: 20, cue: "Back knee hovers, torso tall. The front leg is the working side. Too much? Come up higher." },
  ] },
  { title: "End-range strength", mins: "3 min", moves: [
    { id: "knee_hold", name: "Knee raise hold", sides: "RL", type: "holds", reps: 5, secs: 5, cue: "Knee as high as it goes without leaning back. Lower slowly.", lift: "After the last hold, pulse the knee an inch higher 5 times." },
    { id: "side_chamber", name: "Side kick chamber hold", sides: "RL", type: "holds", reps: 5, secs: 5, cue: "Knee up and turned over, foot pulled back." },
  ] },
];

export const KICKS = [
  { id: "kick_front", name: "Front kick", goal: "Waist", cue: "Chamber high, extend, hold, rechamber, then lower." },
  { id: "kick_round", name: "Roundhouse kick", goal: "Ribs", cue: "Pivot the standing foot, hip over, extend, hold, rechamber." },
  { id: "kick_side", name: "Side kick", goal: "Set", cue: "Knee across, hip over, push the heel out, hold, rechamber." },
  { id: "kick_back", name: "Back kick", goal: "Set", cue: "Look over your shoulder, heel straight back, hold, rechamber." },
];
export const KICK_REPS = 5;
export const CHECK_DAYS = 28; // re-measure kick heights every 4 weeks

// Starting measurement, floor to heel, taken Dec 16, 2026
export const BASELINE = { id: "baseline-2026-12-16", day: "2026-12-16", heights: {
  kick_front: { R: 23, L: 26 },
  kick_round: { R: 44, L: 45 },
  kick_side: { R: 30, L: 34 },
  kick_back: { R: null, L: null },
} };
export const FLOW = { type: "count", every: 3, groups: [["Right", 3], ["Left", 3]] };

const days = (a, b) => Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 86400000);

export const kickSessions = (sessions) => sessions.filter((s) => s.finished && s.kind === "kicks");

// Logged results for one kick on one side, newest first.
export function kickLog(sessions, id, side) {
  const byDate = new Map(sessions.map((s) => [s.date, s.day]));
  return history(kickSessions(sessions), id)
    .map((h) => ({ day: byDate.get(h.date), ...h.sets.find((x) => x.side === side) }))
    .filter((x) => x.side);
}

// Height to use today, for each side on its own.
export function heightPlan(sessions, id, side, today) {
  const log = kickLog(sessions, id, side).filter((x) => x.height);
  if (!log.length) return { height: null, up: false };
  const height = log[0].height;
  const run = [];
  for (const x of log) { if (x.height !== height || !x.solid) break; run.push(x); }
  const up = run.length >= RISE_SESSIONS && days(run[run.length - 1].day, today) >= RISE_DAYS;
  return { height: up ? height + 1 : height, up, last: log[0] };
}
