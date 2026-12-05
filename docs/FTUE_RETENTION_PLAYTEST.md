# FTUE, retention, and playtest guide (Track 5)

## First five minutes

The opening keeps the existing skippable shipwreck cinematic and adds a mystery hook: **“A beacon blinked once beyond the surf. Then the sea went quiet.”** The compact Field Guide appears after the intro and presents one contextual step at a time. It is collapsible and links directly to Journal → Progress.

The intended path is wake → gather → craft → first fire. The guide explains the nearby interaction, points players to useful materials and the Craft → Fire controls, then moves on to exploration and the mystery. It does not pause simulation or block other actions. Players can complete later steps out of order; progress is recorded once and never taken away.

| Mission | Contextual teaching | Reward |
| --- | --- | --- |
| Take what the tide left | Move close to a loose resource; use the on-screen action button (E on keyboard). | Shoreline-notes field note |
| Make something useful | Gather fiber and sticks; craft any useful recipe. | Handmade field note |
| Give the dark a boundary | Make tinder and a lighting tool; light a fire on dry ground. | First-spark field note |
| Find a place with a past | Walk beyond the beach and discover a distinct landmark. | Map-mark field note |
| Read what remains | Find a landmark or speak to a local; compare evidence in Mystery. | First-reading field note |
| See first light again | Watch the clock; water, a dry fire, and shelter help reach dawn. | Night-kept field note |

The spawn cluster now guarantees one stick, stone, and flint plus two palm leaves and two fiber bundles, so a player can make tinder, flint-and-steel, and kindling without relying on random resource placement. The first five steps are designed as short, roughly 3–5 minute play bursts. Surviving the first night follows the island clock and can take longer. Rewards are persistent journal keepsakes rather than a currency, power boost, or reason to grind.

## Day-3 story pacing (advisory, never a gate)

Use **day 3 and about 150 minutes of active play** as the target for the first full lighthouse reveal. This is a pacing recommendation for a fresh playthrough, not a delay condition: the current lighthouse landmark still reveals its clue immediately when discovered, including on an early exploration route or an imported save. Do not hide, relock, or repeat a clue just to satisfy the target.

The Progress view surfaces the upcoming beat, active-play progress, and the explicit no-gate note. Later suggested hooks follow existing clue progression:

1. **Day 3 / ~150 active minutes — Lighthouse shutter:** the beacon may be a reef warning rather than a welcome.
2. **Day 4 / ~195 minutes — Shared watch:** connect freshwater, shelter, and the clans’ separate knowledge.
3. **Day 5 / ~240 minutes — Signal order:** compare the wreck and radio evidence; distinguish a human SOS from the old warning loop.
4. **Day 7 / ~300 minutes — Next survivor:** the final mark reframes the island as something left for whoever arrives after.

These beats are prompts for content review and playtest observation. Existing landmark, settler, and clue triggers remain authoritative; no day or elapsed-time requirement was added to the mystery engine.

## Local progress and event contract

All Track 5 progress is part of the existing game save in IndexedDB. Older saves are reconciled from known crafted items, fire/shelter/night goals, landmarks, clues, and survival day. Historical event timestamps are not fabricated. Autosave, hidden-tab save, page-exit save, and save-file export/import continue to apply.

The funnel records first gather, first craft, first fire, first landmark, first clue, and first night survived, plus funnel completion. It also keeps aggregate sessions, active seconds, D1/D7/D30 return flags, mission rewards, achievement unlocks, and ending counts (signal, voyage, Hardcore death). Cohort return is measured from the first saved session at 24-hour intervals: D1 ≥ 24 hours, D7 ≥ 168 hours, D30 ≥ 720 hours. Ending counts are local to the save, so the same player can explore again and see both escape paths.

There is **no analytics endpoint by default**. With no `VITE_ANALYTICS_ENDPOINT`, events remain local and play has no network dependency. To opt in, configure that public build-time variable with an HTTPS event receiver. A configured external receiver receives a pseudonymous install ID, event IDs/names/timestamps/session IDs, and allow-listed milestone properties; it does not receive player names, journal notes, inventory snapshots, or free text. The Supabase path is explicitly account-linked: its internal user ID is attached for access control and deletion, but email and public display names are not sent with events. Failed/offline sends remain in the bounded local queue and retry on reconnect. The receiver must support browser CORS and idempotency by event ID.

## Achievement set

The launch set contains 24 non-grind achievements: first gather/craft/fire/shelter/night; days 3, 7, 14, and 30; 1, 4, and 8 landmarks; 1, 3, and 8 clues; the lighthouse and shared-water evidence; three settlers; each ending and both endings; radio, spectrogram, and “next hand” secrets. Secret descriptions stay hidden until earned. All checks are cumulative and persisted, and continuing to explore after an ending keeps the other path available.

## Repeatable playtest round

Run each round with a fresh save and one primary question. Keep the observer silent during play; do not explain controls, point at resources, praise a choice, or rescue a participant from ordinary confusion. Intervene only for safety, consent, or a technical failure, then mark the run as assisted.

1. Recruit five first-time players for a round; use the same device class and starting preset where practical. Record consent and reset to a fresh island.
2. State the single primary question before the session (example: **“Can a new player work out a useful next step after waking?”**). Do not stack questions about controls, story, and difficulty into the same round.
3. Observe silently for the first ten minutes. Record timestamps for first movement, gather, craft, fire, landmark, clue, and first night; note pauses, repeated failed actions, drawer openings, and any verbalized expectation. Do not coach.
4. After play, ask one or two neutral, retrospective questions: **“What were you trying to do there?”**, **“What did you expect to happen?”**, or **“What would you try next?”** Avoid leading prompts such as “Was the fire button hard to find?”
5. Tally observations by issue, not by proposed fix. For each issue, record frequency `players affected / players observed` and severity from 1–4. Compute `priority = frequency rate × severity` (maximum 4), then sort highest first. Severity 1 = cosmetic; 2 = noticeable delay; 3 = blocks a core step or causes repeated failure; 4 = data loss, safety, or an unrecoverable run. Any severity-4 issue is escalated immediately regardless of frequency.
6. Choose one highest-priority change, keep the same primary question for a confirmatory round, and compare the same funnel timestamps. Change the primary question only in a new round. Review D1/D7/D30 and ending distribution in separate return-play rounds rather than asking a first-session tester to predict retention.

A useful initial signal is whether at least four of five unassisted first-time players can gather, craft, and identify how to light a first fire in the opening five minutes. Treat that as a test target, not a player-facing timer or hard progression requirement.
