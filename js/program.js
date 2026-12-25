// The routine. Edit this file to change exercises, sets or targets.
// Fields:
//   sides: "both" (one set covers both sides) or "RL" (right first, then left)
//   sets: [right, left] for RL, or a number for both
//   type: "reps" or "time"
//   reps: [min, max] rep range (double progression: reach max on every set, twice, then move up)
//   secs: [start, max] seconds for timed holds
//   load: "kb" (10 lb only), "db" (1/3/5/8 lb), "bw" (bodyweight, progress by harder version)

export const DUMBBELLS = [1, 3, 5, 8];
export const KETTLEBELL = 10;

export const WARMUP = [
  "Cat-cow x8 (knees on the pad)",
  "Glute bridge x10",
  "Leg swings front-to-back and side-to-side x10 per leg",
  "Bodyweight squat x5",
  "Ankle circles x10 per side",
  "Arm circles x10 each way",
];

export const STRENGTH = {
  A: {
    name: "Strength A",
    focus: "Legs, pull, core",
    exercises: [
      { id: "goblet_squat", name: "Goblet squat", load: "kb", startWeight: 10, sides: "both", sets: 3, type: "reps", reps: [8, 12],
        cue: "Hold the kettlebell at your chest. Sit between your heels, chest tall.",
        harder: "3 sec lowering, then a 2 sec pause at the bottom." },
      { id: "sl_glute_bridge", name: "Single-leg glute bridge", load: "bw", sides: "RL", sets: [3, 2], type: "reps", reps: [8, 12],
        cue: "On your back, one foot planted. Drive through the heel, squeeze the glute at the top for 2 sec.",
        harder: "Rest the kettlebell on your hips." },
      { id: "split_squat", name: "Split squat", load: "db", startWeight: 0, sides: "RL", sets: [3, 2], type: "reps", reps: [8, 12],
        cue: "Hand on a wall is fine. Back knee lowers toward the pad. Front foot is the working leg.",
        harder: "Hold dumbbells, then elevate the back foot on a step." },
      { id: "one_arm_row", name: "One-arm row", load: "db", startWeight: 8, sides: "RL", sets: [3, 2], type: "reps", reps: [8, 12],
        cue: "Other hand on a chair. Pull the elbow toward your hip, pause 1 sec.",
        harder: "Switch to the 10 lb kettlebell, then add a 3 sec lowering." },
      { id: "shrug", name: "One-arm shrug", load: "db", startWeight: 8, sides: "RL", sets: [3, 2], type: "reps", reps: [10, 15],
        cue: "Shoulder straight up toward the ear, hold 2 sec at the top. No rolling.",
        harder: "Use the 10 lb kettlebell, then hold 3 sec at the top." },
      { id: "side_plank", name: "Side plank on knees", load: "bw", sides: "RL", sets: [3, 2], type: "time", secs: [20, 45],
        cue: "Right side down counts as the right set. Knees on the pad, hips forward, body in a line.",
        harder: "Full side plank from the feet." },
      { id: "calf_build", name: "Calf raise (build-up)", load: "bw", sides: "both", sets: 2, type: "reps", reps: [10, 15],
        levels: [
          "Two legs, flat floor",
          "Two legs on a step, heels only down to level",
          "Two legs on a step, full range",
          "One leg, flat floor (right, then left, extra right set)",
          "One leg on a step, full range (right, then left, extra right set)",
          "Pogo hops in place, small and quiet (count hops as reps)",
        ],
        cue: "Hold a wall or rail. Up in 1 sec, down in 2 sec. Skip it if your calves are still sore from last time.",
        harder: "Ready to try 1 minute of easy jump rope." },
      { id: "biceps_curl", name: "Biceps curl, one arm", load: "db", startWeight: 5, sides: "RL", sets: [3, 2], type: "reps", reps: [8, 12],
        cue: "Elbow pinned at your side. Slow on the way down.",
        harder: "Next dumbbell up." },
      { id: "wrist_curl", name: "Wrist curl, palm up then palm down", load: "db", startWeight: 3, sides: "RL", sets: [3, 2], type: "reps", reps: [12, 20],
        cue: "Forearm on your thigh, wrist past the knee. Curl the wrist up slowly, lower slowly. Do the reps palm up, then the same reps palm down.",
        harder: "Next dumbbell up." },
    ],
  },
  B: {
    name: "Strength B",
    focus: "Hinge, push, stability",
    exercises: [
      { id: "rdl", name: "Romanian deadlift", load: "kb", startWeight: 10, sides: "both", sets: 3, type: "reps", reps: [8, 12],
        cue: "Soft knees, push hips back. 3 sec down, 2 sec pause at the hamstring stretch.",
        harder: "Kickstand stance, then single-leg RDL." },
      { id: "sl_balance", name: "Single-leg balance", load: "bw", sides: "RL", sets: [3, 2], type: "time", secs: [30, 30],
        levels: ["Floor, eyes open", "On the foam pad", "Pad, eyes closed"],
        cue: "Near a wall or counter. Move up a level when 30 sec is easy on every set.",
        harder: "Next level." },
      { id: "step_up", name: "Step-up onto a stair", load: "db", startWeight: 0, sides: "RL", sets: [3, 2], type: "reps", reps: [8, 12],
        cue: "Whole foot on the step. Push through the working leg, don't spring off the back foot.",
        harder: "Hold dumbbells, then a higher step." },
      { id: "side_leg_raise", name: "Side-lying leg raise", load: "bw", sides: "RL", sets: [3, 2], type: "reps", reps: [10, 15],
        cue: "Top leg slightly behind you, toes forward. Lift with the hip, 1 sec hold.",
        harder: "Ankle weight or a dumbbell resting on the thigh." },
      { id: "oh_press", name: "One-arm overhead press", load: "db", startWeight: 5, sides: "RL", sets: [3, 2], type: "reps", reps: [8, 12],
        cue: "Ribs down, press straight up beside the ear.",
        harder: "Next dumbbell up." },
      { id: "lateral_raise", name: "Lateral raise, one arm", load: "db", startWeight: 3, sides: "RL", sets: [3, 2], type: "reps", reps: [10, 15],
        cue: "Lead with the elbow, stop at shoulder height.",
        harder: "Next dumbbell up." },
      { id: "kickback", name: "Triceps kickback", load: "db", startWeight: 5, sides: "RL", sets: [3, 2], type: "reps", reps: [8, 12],
        cue: "Hinge forward, upper arm still, straighten the elbow fully.",
        harder: "Next dumbbell up." },
      { id: "forearm_rotation", name: "Forearm rotation", load: "db", startWeight: 3, sides: "RL", sets: [3, 2], type: "reps", reps: [10, 15],
        cue: "Elbow at your side, bent 90 degrees. Hold the dumbbell by one end like a hammer. Slowly turn palm up, then palm down. That's 1 rep. Squeeze the handle hard the whole time.",
        harder: "Hold farther from the weighted end, then the next dumbbell up." },
      { id: "suitcase_carry", name: "Suitcase march in place", load: "kb", startWeight: 10, sides: "RL", sets: [3, 2], type: "time", secs: [30, 60],
        sideLabels: { R: "Left hand (works right side)", L: "Right hand" },
        cue: "Kettlebell at your side, stand tall. March in place slowly, knees to hip height, 1 sec pause on each leg. Don't lean toward the weight. Needs about 2 feet of space.",
        harder: "Longer holds, then slower marches with a 2 sec pause." },
    ],
  },
};

export const STRETCH = {
  name: "Stretch and neck",
  focus: "10 minutes, daily",
  exercises: [
    { id: "chin_tuck", name: "Chin tucks", sides: "both", type: "reps", target: "10 reps, 5 sec hold", cue: "Lying on your back, head stays on the floor." },
    { id: "neck_iso", name: "Neck isometrics", sides: "both", type: "reps", target: "3 x 5 sec each direction", cue: "Palm into forehead, back of head, then each side. Gentle pressure." },
    { id: "upper_trap", name: "Upper trap stretch", sides: "RL", type: "time", secs: 30, cue: "Ear toward shoulder, light hand assist." },
    { id: "levator", name: "Levator scapulae stretch", sides: "RL", type: "time", secs: 30, cue: "Nose toward armpit." },
    { id: "neck_rot", name: "Slow neck rotations", sides: "both", type: "reps", target: "5 per side", cue: "No forcing." },
    { id: "yt_raise", name: "Bent-over Y and T raises", sides: "both", type: "reps", target: "8 Y + 8 T, 2 sec hold", cue: "Hinge at the hips, 1 lb dumbbells or none, thumbs up." },
    { id: "thread_needle", name: "Thread the needle", sides: "both", type: "reps", target: "5 per side", cue: "Hands and knees on the pad, pause at the end." },
    { id: "couch_stretch", name: "Couch stretch", sides: "RL", type: "time", secs: 45, cue: "Back knee on the pad against the couch. Tuck the pelvis, squeeze the back glute. Back off if the SI area complains." },
    { id: "figure4", name: "Figure-4 glute stretch", sides: "RL", type: "time", secs: 30, cue: "On your back." },
  ],
};

// Weekly plan: 0 = Sunday
export const WEEK = { 0: "off", 1: "strength", 2: "stretch", 3: "strength", 4: "stretch", 5: "strength", 6: "stretch" };
