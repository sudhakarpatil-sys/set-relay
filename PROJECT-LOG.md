# SKG Round 2 | Working log

## Discovery
Tool: Codex with Windows PowerShell.
Delegated prompt excerpt: "Start by exploring two or three distinct, viable ideas including the proposed Comeback Relay" and "Let Sudhakar select the idea in the task before implementing it".
Checks: C drive 14.49 GiB free, Node 24.18.0, npm 11.16.0, Git 2.55.0. New isolated directory.
AI proposals: Comeback Relay (shared check-ins), Same Song (move for one song together), Trail Tiles (build a path together). These are hypotheses. No user interviews conducted.
Pending: Sudhakar's choice. No app tests or personal fixes yet.

## December 31, 2026 | Scope and solo prototype
User prompts included “isnt the problem is around gyms and all? focus on that”, “we need to make somthing like myfitnesspal and arise kind off app”, “what if both friends are going to the same gym at same time”, and “Please implement the plan.”

Product choices from the discussion:
- Center First Four on beginner gym visits and the move from together to separate training when plans change.
- Use MyFitnessPal for inspiration on fast logging and Arise for visit milestones. Keep food history private.
- Use a curated exercise list and illustrated form cards. A short comeback counts equally.
- Keep link-based pairing honest. A friend’s status changes after the recipient imports a link.
- Keep publishing and sending the submission gated on final review.

Phase 1: mapped same-gym, cancellation, and comeback walkthroughs in docs/flow.md. No participant interviews have occurred.
Phase 2: Vite production build and three Node model checks passed. Installed dependencies only after verifying 14.37 GiB free and the project folder. The default registry was unavailable in the network sandbox, so the approved scoped dependency install was used.

## December 31, 2026 | Verification and local review package
- Phase 2: Chrome completed setup, form guide, equipment swap, a logged visit, refresh persistence, and the phone-width check at 320 and 1280 pixels.
- Phase 3: two independent Chrome contexts exchanged an invite and acceptance, saw different workouts for the same meeting, shared an exercise suggestion, repeated a plan, imported a switch to solo, completed the other person's workout independently, and preserved prior visits through a comeback. Duplicate and invalid links did not count an extra visit. The app now separates the time a buddy sent a link from the time the recipient opened it.
- Phase 4: food logging passed verification for source values, portions, personal label entries, edits, repeats, deletions, daily totals, persistence, and excluding food from friend links.
- Phase 5: the final production build, Node tests, and all browser tests passed. The actual review URL is http://127.0.0.1:4173/. The release folder contains the checked source ZIP, captioned demo, and two PDF notes. The demo uses fictional data.
- Still pending: hands-on review by Sudhakar, outside beginner feedback if available, and approval for public publishing or submission. No personal code fix is assumed or attributed.

## December 31, 2026 | Planner, motion, and food upgrade
- Sudhakar tested the first builder and described the plans as generic. He requested 60- and 90-minute sessions, a choice between automatic plans and named splits, more polished motion, and fuller calorie tracking.
- Added automatic split recommendations plus Full Body, Upper / Lower, PPL, Bro, Arnold, and Upper / Lower + PPL. Sessions use equipment, goal, experience, weekly frequency, and time, with sets, rest timers, and substitutes. Old profiles and visits load with defaults. Short comeback visits retain the current training rotation.
- Added view, drawer, navigation, progress, and workout-completion motion. Reduced-motion mode disables the effects.
- Added 13,224 USDA SR Legacy and FNDDS foods, calories and macro targets, meal groups, saved recipes with servings, custom foods, seven-day history, and barcode lookup. Barcode photos are decoded locally. Open Food Facts receives the product code, and diary data stays out of friend links.
- Verified at http://127.0.0.1:4174/ with nine Node tests, four Chrome scenario suites, a separate Edge mobile-width smoke check, a real sample barcode lookup, and images rendered from the upgrade. Used a synthetic barcode photo to verify decoding. No physical phone camera was used.
- Updated review materials are under release/v2. External publishing, Drive sharing, and submission remain pending approval.

## December 31, 2026 | Set Relay and weekly streaks
- Sudhakar asked for a new name, a Duolingo-like streak instead of a fixed four-visit milestone, and saved setup with a 45-minute minimum for regular workouts. The working name is Set Relay.
- Research: Duolingo documents protected streaks, Hevy tracks weekly gym consistency, and Fitbod uses user-entered workout and equipment preferences. The design choices and source URLs are in docs/market-notes.md.
- Fresh users complete three setup steps before the tabs open. Invitations survive the setup flow. A prior local profile is matched by the existing browser storage key and upgraded with a 45-minute regular workout minimum without replacing visits or meals.
- Weekly targets are earned from Monday to Sunday. An optional rest week can protect an existing streak, and short comeback visits count. Changing the target preserves earlier weeks. Buddy updates and the food diary keep their prior behavior.
- Production build, 13 Node tests, and five complete Chrome suites passed on the review URL. The migration and real streak scenarios are covered. The revised review package is under release/v3. No public deployment or submission was sent.

## December 31, 2026 | Set Relay v4

Sudhakar requested “add all the improvements that you found before i sent the summary and afterwards” and asked to “grade the project according to that grading system”. The meeting notes added home workouts, private use, household meals, early progress and a monthly review. The written challenge guide remains the reference for submission permissions and required deliverables.

- Kept Set Relay focused on a paired weekly visit. Either friend can train at home, choose a different schedule or return with a smaller visit. Added planned weekdays, first-week adjustment, saved sets, draft recovery and personal records for comparable loads. The code counts only checked sets and asks before discarding unchecked entries with numbers.
- Added opt-in temporary live turns for sharing equipment. Private plans send no visit log. Durable history uses explicit updates, and neither meal details nor weights enter the friend channel. Live delivery on serverless hosting requires a shared store. The deployment has not been created.
- Added XP, pinned badges, more weekly challenges, monthly buddy review, personal recap PNGs, first-day help, station identification, fiber targets and ten adjustable Indian food estimates using the project's USDA data. Recipes are examples rather than verified individual meals. Poha uses a dry-rice proxy.
- Production build, 19 Node tests, six full Chrome browser suites at http://127.0.0.1:4174/ and an Edge run of the upgraded dual client flow passed. Checked outage recovery, same-weight records, private updates, midweek rescheduling, comeback, 320-pixel layout, badge selection, exported PNG and adjusted meal portions. A public barcode sample returned HTTP 200 through the preview. No physical camera, real participants or hosted room store were tested.
- Corrected the automated progress assertion to read the full summary. Retested profile migration and older workflows. Reviewed the rendered A4 notes, demo frames and decoded the 89-second walkthrough. The demo is a captioned sequence of actual test screenshots using fictional data.
- Local review package under release/v4. No publishing, Drive permission changes or submission. The separate self-assessment is for candidate review.

## January 1, 2027 · Set Relay visual review and v5

Sudhakar requested “any animations that similar apps use use that and apply to it” and specifically asked to install Unslop from heydamir/unslop. The installer downloads stalled. Codex verified the local clean checkout against the upstream main commit 86c7e48a902b3ebab404a79489efdf16ae068773 and installed all 18 matching skill files. The review kept the SKG palette, glass navigation and phone layout.

- Reviewed workout timer, milestone and activity sharing references in docs/market-notes.md. Designed original lifting plates, a two-lane relay, a segmented set meter, rest countdown, nutrition arcs and level progress. No third-party animation or asset was copied. Decisions and limits are in docs/ui-review.md.
- A visual review caught a full ring at 209 of 2,100 kcal. Codex fixed the percent-to-fraction mismatch. Verified a displayed 10% for that example and added automated checks for a 178 kcal entry, stroke offset, carb bar and accessible value.
- Ran the production build, all 19 logic tests and seven Chrome browser suites on http://127.0.0.1:4174/. Verified phone widths of 320, 375, 390 and 430 and a phone-width view at 1366. Checked reduced motion, private updates, relay turns, saved sets and recovery after a missed day with fictional test accounts. Physical phones, real users and a hosted deployment remain unverified.
- Reviewed both one-page A4 PDFs and all ten walkthrough frames. The demo uses captioned screenshots of the local app with fictional profiles. This revision stays local in release/v5.

## January 1, 2027 · Outside audit and v6

Tool: Claude Code. Sudhakar asked for an independent audit ("Do not flatter me or inflate scores"), then for "the whole roadmap one by one".

**What the audit measured in v5.** Six links before both phones showed a shared week. Default gym setup gave only floor exercises. All four goals gave the same five exercises. Start then Finish with no sets earned credit. 22 of 45 exercises had no picture. The demo was a silent slideshow. Self-scored 65 of 100 by Claude, which is an opinion and not a result from SKG.

**What changed**
- Pairing takes one link. Each phone writes its own check-in to a small mailbox (`/api/relay`) and reads the other. Links stay as the backup and were tested with the mailbox switched off.
- What a friend can see is asked once, at pairing, with neither answer preselected. v5 started private with a setting further down the page.
- Sets move the lane on both phones. A saved visit of any length finishes it.
- The workout shows one exercise and one main button. An empty workout asks before it counts.
- Equipment follows the place, and each goal has its own equipment order, sets, reps and rest. Barbell moves wait until someone says they lift regularly.
- 10, 20 and 30 minute plans are back. Sudhakar had asked for a 45-minute minimum in v3. This reverses it because the brief says "10 minutes is enough".
- Together leads with the relay. Weekly challenges, the month and links moved under one heading. Setup went from three steps to two.
- All 45 exercises have an original drawing. Calendar files, larger touch areas, a next milestone and quick Indian foods were added. Three layered stylesheets became one.

**What went wrong on the way**
- The first mailbox reopened a seat when a friend left, so a stranger with the old invite could join. The new three-browser test caught it. Seats are now permanent.
- Screenshots showed an invite with invented progress for the friend, a repeated sentence, and an easy walk labelled as a comeback. All three were corrected.

**Checked:** production build, 26 logic and API tests, 8 browser suites, screenshots at 360 and 390 wide and layout checks from 320 to 1366. Existing saved data opens unchanged, including the chosen minutes.
**Not checked:** real phones, a phone camera, hosted storage, real beginners. Nothing has been published.

**Briefing summary compared with the guide.** Both ask for a phone-sized web app with a public link, a README, a one-page note, a demo and AI notes. The briefing also asks for the tech stack in the AI notes, now added. It repeats the need for food guidance beyond calories, which the Food tab covers with protein, carbs and fiber. Camera feedback on form stays out: each exercise has a drawing, setup, movement and a common mistake instead.

**Published, with Sudhakar's approval at each step.** Code: https://github.com/sudhakarpatil-sys/set-relay. App: https://set-relay.vercel.app, on Vercel's free plan with a free Upstash Redis database. Sudhakar signed in, entered the verification code and accepted the database terms. Claude Code did the rest in Chrome. All 8 browser suites then passed against the public site, including one-link pairing through the real database. Real phones, a phone camera and real beginners are still unchecked.

**Phone check by Sudhakar, January 1, 2027.** Using the public link on two real phones, Sudhakar went through setup, one invite, live lanes and a camera barcode scan, and reported that everything worked. Real beginners are still unchecked.

**Moving form clips, January 1, 2027.** Sudhakar asked for "animated form short videos in each exercise", made or found as open source. Claude Code looked for open libraries first. The largest one uses still photos whose origin is questioned in its own issue list, and another is a licensed API, so the clips are original instead. All 45 exercises now loop on the workout and in the form guide, with the working limbs in lime and the lowering half slower. The form guide has a pause button, and people who turn off motion see a still pose. A new test caught an arm stretching in the split squat, which was fixed. The clips show the shape of a movement and have not been reviewed by a trainer.

**Longer demo and a bug it found, January 1, 2027.** Sudhakar noticed that the demo showed only the friend features and asked for all of them. The guide allows up to three minutes, so Claude Code extended the recorder to about 2:44. It adds the form guide, swaps, turns at one gym, challenges, food, streaks, XP, badges, records and the share card. The later scenes use visits and meals entered in the app while the browser's date moved forward, and that time is cut from the video. Recording it exposed a real bug: "Switch to gym" gave someone who trains at home the same floor exercises. It now adds the usual gym equipment and has its own test.

**Prompts in the AI notes, January 1, 2027.** Sudhakar asked for better prompts in the notes. Claude Code replaced the section with exact quotes from the version 5 handover prompt and the earlier same-gym question, and checked each quote word for word against the original.

**Three reported issues, January 1, 2027.** Sudhakar supplied a written review of version 6 with three issues. Claude Code reproduced all three in separate browser profiles before changing anything. Leaving without a connection reported success while the friend still saw the check-in. It now stops sharing at once, says the removal is unconfirmed, keeps trying after a reload, and reports success only when the server confirms. The server refused a repeated leave request with an error, so that changed too, and a check-in saved at the same moment as leaving is now taken out again. A paused workout said the friend “is training right now” and now states the share of sets done. During a rest, looking back at a finished set renamed the main button to that set, and now it keeps the next unfinished one. Testing that showed a second fault: finishing sets out of order started a rest with no set left. The new browser tests fail on the previous build and pass on this one. With Sudhakar’s approval the fixes went live the same day, and all 9 browser suites then passed on the public site with the real database. The phone check above was made before these fixes and has not been repeated.
