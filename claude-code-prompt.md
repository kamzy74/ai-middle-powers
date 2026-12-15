I'm working on the AI Middle Powers dashboard (BASE Fellowship project). It's deployed on Vercel from this repo. I want to add a **major power tier** on top of the existing middle power scoring, plus some feedback items from our last mentor meeting.

Don't write code yet. Start by exploring the repo and giving me a plan.

## Source material
- `docs/major-power-criteria.md` is Chris's spec. It defines the major power tier, the major-power-level threshold for each of the 20 criteria, the tier rules and the pilot scores for 9 actors. Treat it as the source of truth for anything about major powers.
- The existing middle power criteria, scores and sources are already in the repo (wherever the current country data lives). Don't change existing middle power scores.

## Step 1: Explore and report back (no edits yet)
Tell me:
1. Where country data, criteria definitions, scoring logic, tier assignment, map colours and the Framework tab live.
2. How scoring currently works: the per-criterion score scale, the 20% dimension weights and the tier cutoffs.
3. Whether the Framework tab's criteria toggles actually recalculate the map, or only filter the view.
4. Then propose a plan for the tasks below, including your proposed data shape, and wait for my OK.

## Tasks (in this order, one commit each)

### 1. Major power data and logic
- Add a major-power-level field to each of the 20 criteria: the threshold text and its main source, taken from the "20 criteria at the major power level" table in the spec.
- Add per-country major-level results for the 9 pilot actors (US, China, EU bloc, UK, Japan, France, Russia, India, UAE). Each result is `"yes" | "no" | "borderline"` with the short evidence note from the pilot table, for example "✓ 25.5%". Every other country defaults to "no" / not assessed.
- Put the tier rules in one config object so we can change them later without touching logic:
  - Major power: at least 16 criteria at the major power level, AND at least this many per dimension: A 2 of 4, B 3 of 5, C 3 of 5, D 2 of 3, E 2 of 3.
  - Emerging major power (watchlist): 12 to 15 criteria at the major power level.
  - Borderline results do NOT count toward the tier. Instead, show a score range: "firm" (yes only) to "with borderline" (yes + borderline).
- The major power test runs first. Countries that don't pass it go through the existing middle power scoring unchanged.
- Expected outcome: US = Major (20), China = Major (18 firm, 18–20 range). Nobody else is major. If the code produces anything different, stop and tell me.

### 2. UI
- **Map colours:** give each tier its own colour (Major, Emerging major, Strong middle, Weak middle, Not a middle power) instead of shades of blue. Make sure the colours stay readable and accessible, and update the legend.
- **Country card:** for major and pilot countries, add a "Major power test" section listing the 20 criteria with their yes/no/borderline result and evidence note, the firm and borderline score range, and which dimension condition passed or failed.
- **EU as a bloc:** add a toggle that shows the EU as a single entity on the map and in the candidate list, using the EU bloc pilot data. It should show "Not a major power: no criteria at the major power level in Dimension D".
- **Framework tab:** show both thresholds for each criterion (middle power measure and major power level), and make every source a clickable link that opens in a new tab.
- **Methodology note** (text only, in the Framework tab): 3-year rolling averages, two consecutive assessments to enter or leave a tier, emerging major power watch tier, and compute counted by control rather than location. Mark these as planned methodology, not something the dashboard computes yet.

### 3. Feedback tab (simple version)
- Add a "Feedback" tab after "Findings and Gaps". It should have a country selector and a short form: country, type (add a source / argue a different tier / other), message, optional link, optional name.
- We don't have a backend. For now, have the form submit to an external form service. Leave a clearly marked placeholder for the form URL that I'll fill in. Don't build a database.
- Leave the "engagement heat map" for later, but structure things so feedback counts per country could be plugged into the map later.

## Working rules
- Work on a new git branch (`major-power-tier`), with one commit per task above so I can review each on a Vercel preview.
- Keep data in the existing data/ folder, separate from the js/ logic.
- This is a static HTML/CSS/JS site with no build step. After each task, check it works by opening index.html in a local server and checking the browser console for errors. Fix any errors before moving on.
- Read CLAUDE.md first and follow the project conventions in it.
- Don't buy or configure a domain, and don't change Vercel settings.
- If anything in the spec is ambiguous, ask me instead of guessing. Open questions the team hasn't decided yet: the qualitative major levels, the compute measure for criterion 6, and whether criterion 8 includes public investment.
