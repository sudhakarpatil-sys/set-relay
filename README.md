# Set Relay

**Different workouts, equal credit.** Set Relay helps two beginners keep going together. Your sets move your lane, your friend's sets move theirs, and one visit each completes the week. A five-minute walk counts the same as a full gym session.

**Try it:** https://set-relay.vercel.app

Runs in a phone browser. No account, no install, no keys needed to try it locally.

## Run it

Needs Node.js 22.18 or newer (checked with 24.18).

```sh
npm ci
npm run dev
```

Open the address Vite prints. To try the friend flow on one computer, open the invite link in a private window or a second browser profile.

## Test it

```sh
npm run build
npm test               # 34 logic, motion and API tests
npm run test:browser   # 9 browser suites, using installed Chrome or Edge
```

Set `BROWSER_PATH` for another Chromium browser, or `FIRST_FOUR_URL` to test a copy that is already running. `node tests/record-demo.mjs` records the demo video and needs ffmpeg.

## How the relay works

1. Asha picks a day, chooses what a friend may see, and sends one link.
2. Dev opens it, makes a separate plan and joins.
3. Each phone sends its own latest check-in to `/api/relay` and reads the friend's. No second link is needed.
4. If that service is unavailable, the app says so and offers links for every step.

A friend who suggests a new time sends a proposal. Nothing changes on your side until you accept.

## Put it online

1. Import the repository in Vercel. The build command is `npm run build` and the output folder is `dist`.
2. Add a Redis database from the Vercel Marketplace. The app reads either `KV_REST_API_URL` and `KV_REST_API_TOKEN`, or `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`. These stay on the server.
3. Redeploy, then pair two phones and check that Together shows "Updates by itself".

Without a database the hosted app still works, but friends have to swap links.

## Privacy

| Stays on the phone | Shared, if you choose |
| --- | --- |
| Weights, reps, food, targets, personal streak, and exercises unless you recommend one | Nickname, planned visit, visit days, how many sets are done today, weekly target, pinned badge, cheers and tips |

- Sharing is asked once in plain words when you pair, and can be changed in Together.
- The server keeps only each friend's latest check-in. It is deleted 60 days after the last update, and emptied when you leave. If you leave without a connection, sharing stops at once and the app says the removal is still waiting until the server confirms it.
- There are no accounts, so an invite works like a key. It has two seats. The first person to open and join takes the second one.
- Clearing browser data removes your history. There is no recovery or move to another phone.
- A barcode lookup sends only the product number to Open Food Facts.

## Code map

| File | Job |
| --- | --- |
| `src/model.ts` | Saved state, friend check-ins and their validation |
| `src/relay.ts` | Turns state into the two lanes and the sentence under them |
| `src/relay-sync.ts` | Sends my check-in, reads my friend's |
| `api/relay.js`, `api/duo.js` | The pair's mailbox, and live turns at one station |
| `src/planner.ts` | Builds a workout from goal, time, kit and experience |
| `src/workout.tsx` | One exercise, one set, one main button |
| `src/today.tsx`, `src/together.tsx`, `src/food.tsx`, `src/progress.tsx` | The four tabs |
| `src/streak.ts`, `src/achievements.ts` | Weekly streak, rest weeks, XP and records |
| `src/motion.ts`, `src/figure.tsx` | How each of the 45 exercises moves, and the figure that shows it |
| `src/visuals.tsx` | Lanes and plates, original SVG |

**Small changes to try:** the wording of the goals and how each one plans is `approaches` in `src/planner.ts`. The equipment a gym starts with is `equipmentFor` in `src/content.ts`.

## Limits

- Pairs only. Groups, push reminders and accounts are later ideas.
- Reminders are calendar files, so your phone's calendar does the alerting.
- Plans use fixed rules, not AI, and are general fitness information rather than medical advice.
- Not yet tested with real beginners.

## Credits

Exercise cues are paraphrased from the NHS, ACE and PureGym pages linked in each form guide. Planning also considered the [ACSM resistance-training guidance](https://acsm.org/resistance-training-guidelines-update-2026/). The animated form clips are original: a small jointed figure drawn in SVG, with no video files or outside clips. The app uses React, [Lucide](https://lucide.dev/) icons, the Manrope font and [ZXing Browser](https://github.com/zxing-js/browser).

Foods come from the [CC0 USDA SR Legacy archive](https://catalog.data.gov/dataset/usda-national-nutrient-database-for-standard-reference-legacy-release) and [FoodData Central survey foods](https://fdc.nal.usda.gov/download-datasets/), built with `scripts/import-food.py`. Indian portions are adjustable estimates in `src/household.tsx`. Barcodes use [Open Food Facts](https://world.openfoodfacts.org/terms-of-use). The interface review used [Unslop by Damir Sokolovsky](https://github.com/heydamir/unslop) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Product research is in [docs/market-notes.md](docs/market-notes.md).
