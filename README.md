# Right Side

Phone app for Julian's right-side strength and stretching routine.

- Today screen picks the session: Strength A or B (alternating) on Mon, Wed, Fri; Stretch and neck on Tue, Thu, Sat; Sunday off.
- Log each set with a tap. Right side first, with an extra right-side set.
- Built-in timer with beeps and vibration for timed holds, plus a rest timer between sets.
- Progression: reach the top of the rep range on every right-side set in 2 sessions in a row and the app tells you to move up (next dumbbell, more seconds, or a harder version).
- Weeks 1 and 2, and every 5th week, are light weeks with 2 sets.
- Works offline. Every session saves on the phone first.
- Optional sync: when online, the log is copied to `log.json` in a GitHub repo you choose (use a private one). Sync runs after each session, when the phone comes back online, and when you open the app. Logs from two devices merge by session.
- Export or import a backup file from Settings.

## Dojo tab: kicks and mobility
- Start it any day; there is no fixed schedule. The tab counts sessions this week toward 3.
- Warm-up, open up, end-range holds, slow kicks, then flowing kicks from week 3 of this routine.
- Start on a hold or kick runs a pacer: high beep = hold, low beep = release. On counted moves it counts the reps with a beep each.
- Each kick logs a height in inches per side, marked Solid or Not yet. After at least 3 solid sessions in a row at one height, covering a full week, the next session goes up 1 inch on that side.

## Set up sync
1. Create a private repo for the data, for example `right-side-data`.
2. GitHub, Settings, Developer settings, Fine-grained tokens, Generate new token. Repository access: only that data repo. Permissions: Contents, Read and write.
3. In the app, Settings, Sync to GitHub: enter `owner/repo`, paste the token, tap Save.

The token is stored only on the phone and is never put in the log or backup file.

## Install on the phone
Open the app link in Chrome on the Pixel, tap the menu, then **Add to Home screen** (or **Install app**).

## Publishing
GitHub Pages serves the `claude/right-side-app-v1` branch. Pushing to it updates the live app. `main` is the old v1.0.

## Change the routine
Edit `js/program.js`. After changing any file, bump `VERSION` in `sw.js` so the phone picks up the update.

## Files
- `index.html`, `css/style.css`: page and styles
- `js/program.js`: exercises, sets, targets, weekly plan
- `js/kicks.js`: dojo routine, levels and the 1-inch rule
- `js/progress.js`: progression rules
- `js/timer.js`: countdown, beeps, vibration, screen wake lock
- `js/store.js`: local storage and backup
- `js/sync.js`: GitHub sync and merge
- `sw.js`, `manifest.webmanifest`: offline support and install
