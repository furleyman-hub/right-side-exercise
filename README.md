# Right Side

Phone app for Julian's right-side strength and stretching routine.

- Today screen picks the session: Strength A or B (alternating) on Mon, Wed, Fri; Stretch and neck on Tue, Thu, Sat; Sunday off.
- Log each set with a tap. Right side first, with an extra right-side set.
- Built-in timer with beeps and vibration for timed holds, plus a rest timer between sets.
- Progression: reach the top of the rep range on every right-side set in 2 sessions in a row and the app tells you to move up (next dumbbell, more seconds, or a harder version).
- Weeks 1 and 2, and every 5th week, are light weeks with 2 sets.
- Data stays on the phone (browser storage). Export a backup from Settings.

## Install on the phone
Open the app link in Chrome on the Pixel, tap the menu, then **Add to Home screen** (or **Install app**).

## Change the routine
Edit `js/program.js`. After changing any file, bump `VERSION` in `sw.js` so the phone picks up the update.

## Files
- `index.html`, `css/style.css`: page and styles
- `js/program.js`: exercises, sets, targets, weekly plan
- `js/progress.js`: progression rules
- `js/timer.js`: countdown, beeps, vibration, screen wake lock
- `js/store.js`: local storage and backup
- `sw.js`, `manifest.webmanifest`: offline support and install
