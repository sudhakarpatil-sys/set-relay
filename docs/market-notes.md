# Set Relay | Product research

Working name: **Set Relay**. It connects a set at the gym with the idea of passing encouragement to a buddy. The name was selected for this review build. Other candidates were Rep Cadence and Gym Tempo. A quick public search is separate from trademark clearance.

| Product | Observed pattern | Set Relay decision |
| --- | --- | --- |
| [Duolingo](https://blog.duolingo.com/how-duolingo-streak-builds-habit/) and its [Streak Freeze](https://blog.duolingo.com/protecting-streaks-from-site-issues/) | Makes a running streak visible and provides limited protection when a day is missed. | Track consecutive weeks at a user-selected workout target. A protected rest week preserves the count without earning a week. Each workout or short comeback counts once per day. |
| [Hevy](https://help.hevyapp.com/hc/en-us/articles/45794539069591-How-to-Use-the-Workout-Calendar-in-Hevy) | Marks workouts on a calendar and counts weeks with at least one logged workout. | Show a seven-day strip and the user's own weekly goal. Days with no planned work do not individually break the streak. |
| [Fitbod](https://help.fitbod.me/hc/en-us/articles/360004429814-How-Fitbod-Creates-Your-Workout) | Uses experience, equipment, time, and programming settings to build sessions. | Ask for goal and schedule up front. Then give the person a clear choice between an automatic recommendation and six named splits. |
| [Strong](https://www.strong.app/) | Makes planning workouts and recording training central. | Keep Today focused on the next workout, with the streak visible alongside it. Keep notes, sets, and nutrition out of buddy links. |

The app stores setup details and streak history in the current browser. Weeks run Monday through Sunday in local time. Changes to the workouts-per-week target apply the following week and preserve earlier results. Existing visit and food records remain available when opening this version on the same origin. Earlier visits can count toward the current streak week after upgrade.


## Motion and feedback

- [Hevy’s workout rest timer](https://www.hevyapp.com/features/workout-rest-timer/) informed the decision to start a countdown after a set. Set Relay keeps the remaining seconds and Skip rest in reach during a workout.
- [Duolingo’s streak animation design](https://blog.duolingo.com/streak-milestone-design-animation/) informed the short reward after a saved visit. The confirmation and next action remain readable without motion.
- [Apple’s activity sharing](https://support.apple.com/en-gb/guide/watch/apd68a69f5c7/watchos) informed the choice to display separate contributions. Each friend has a lane and can share a check-in without sending weights or meals.

The app uses its own SVG artwork and CSS. These references informed interaction choices. They provide no evidence of retention in this prototype.

## Shared streaks, checked January 1, 2027

[Duolingo's Friend Streak](https://blog.duolingo.com/friend-streak/) and several fitness apps already count days that two friends both show up. A shared streak alone is not what makes Set Relay different. Its choices are:

- **Unequal workouts, equal credit.** Ten minutes at home finishes the same lane as an hour at the gym.
- **The set is the social signal.** Completing a set moves the lane on both phones. There is nothing to post.
- **Coming back is designed.** "Not today" and a missed visit both lead to something small that counts.
- **No account.** The invite is the pairing.
