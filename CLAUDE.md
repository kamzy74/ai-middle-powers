# Project context for Claude Code

## What this is
An interactive explorer for a BASE Fellowship research project: defining "AI middle powers" with a criteria-based framework (5 dimensions, 20 criteria, plus a proposed labour/data-supply criterion) and classifying countries into tiers. Team: Kamilah Idris and Chris Agape Ajah. Mentor: Erik Leklem (AI governance).

## Stack and constraints
- Plain HTML/CSS/JS, no build step, no framework. Keep it that way unless asked.
- d3 v7 and topojson-client from cdnjs; map data in `data/world-110m.js` as a global `WORLD`, so the page opens from disk without a server.
- Map country names follow world-atlas 110m (e.g. "United States of America", "Dem. Rep. Congo"). Small states missing from the map use `marker: [lon, lat]`.
- Visual style: light, scholarly; serif headings (Source Serif 4), Inter body; tier colours: Strong (dark green), Weak (mid blue) and Not a middle power (light aqua) differ in hue and lightness so they stay distinct for colour-blind readers; Major is plum and Emerging major amber; the EU as one bloc is dark warm grey. All pairs were checked under normal, protan, deutan and tritan simulation (min ΔE 11.4). Always pair colour with a text label.
- Page colours are a soft blue-grey, not beige (owner decision, Dec 2026): background `#eaeff5`, lines `#d5dde7`, unscored countries `#dde4ec`, map ocean `#dbe6f1`. A few of these are hard-coded in `js/app.js` (map ocean, legend swatch, scatter and matrix greys), so change them together with the CSS variables. The definition text under the title sits on the page with no card.

## Overview page (first tab, route `#map`)
- The Map tab is now "Overview": report-style numbers and tier bar (`#ovTop`), the interactive map with a figure caption (`#mapCap`), data-written key takeaways, then "Who sits where". Built in `renderOverview` / `renderMapExtra` in `js/app.js`.
- The map has two views, flat and globe (`setView`, `drawMap`, `faceCountry` in `js/app.js`): scroll zooms directly, drag pans (flat) or rotates (globe), selecting a country turns the globe to it, and there are grid lines and a country finder. Map-only colours are CSS vars: ocean `--ocean` `#dbe6f1`, unscored countries `--mapnone` `#f1f4f8` (lighter than the ocean so they stay distinct).
- Numbers and takeaways are computed from the live data and Scoring settings, never hard-coded. Keep them as summaries of team judgements, not findings.
- Evidence matrix tab (`#evidence`, `renderMatrix` in `js/app.js`): 80 countries x 20 criteria plus A5, sortable, groupable by tier, follows Scoring settings (switched-off criteria fade), row click opens the country card, card links back. Use the `mc` class for its cells, not `cell` (that belongs to the Explore table).
- Trade-offs tab (`#tradeoffs`, `renderTradeoffs`): scatter of any two dimensions with preset lenses (first is compute x governance, the most relevant to AI safety). Points with identical scores are spread slightly so none hides; the caption says so. The side panel text is computed from the data. Selecting a point selects the country everywhere.
- Explore data tab (`#explore`, `renderTable` / `renderInspector`): filters rail (search, tier checkboxes with counts, test group, region, "middle power on" dimension, reset, Copy as CSV), sortable table with inline bars, and an inspector. A row click selects the country everywhere via `pickCountry` and no longer jumps to the map; the inspector links to the full card. The inspector's evidence badges say per-score source, year and confidence are not recorded yet, so keep them until real data exists.
- How it works tab (`#how`, `renderHow`): four numbered steps (define the five levers, score 0-3, sort into tiers with every country as a chip, read it with care). Rules, weights, cut-offs and counts are computed from `S`, `MAJOR_RULES` and `COUNTRIES`, never hard-coded. The "read it with care" cards mirror the open decisions below, so update both together.
- All five directions from `design-ideas/research-tool-options.html` are now in the live site (options 1, 4 and 5 as tabs, 2 as the Explore upgrade, 3 as How it works). Colour palettes other than the current one were explored but not adopted.

## Major power tier
- Spec: `docs/major-power-criteria.md` (Chris, 19 Nov 2026) is the source of truth. Thresholds are proposals to test with Erik.
- Data in `data/major-power.js` (`MAJOR_RULES`, `MAJOR_LEVEL`, `MAJOR_PILOT`, `EU_BLOC`, `MIDDLE_SOURCES`); logic in `js/major.js`. Tier rules live only in `MAJOR_RULES`.
- The major power test runs first, for the 9 pilot actors only. Borderline results never count toward the tier. Everyone else is "not assessed" and uses the middle power score.
- URLs marked `confirm: true` were added by us, not taken from the spec. Chris to confirm.

## Data rules
- All scores in `js/data.js` are still 0–3 team judgements, not sourced data. The public site no longer says "draft" (owner decision, Nov 2026), but never describe the scores as verified findings: the footer "About the scores" note must stay accurate until real data replaces them.
- Feedback forms (map page section and Feedback tab, both built by `mountFeedback` in `js/feedback.js`) are always visible. Until `FEEDBACK_FORM_URL` in `data/feedback-config.js` is set, Send shows "Feedback is not open yet".
- When adding real data, record the source and year for each value.

## Open decisions (from mentor meetings, Nov 2026)
- Whether and how to weight criteria (equal per dimension now; alternatives: equal per criterion, expert-panel weights, sensitivity analysis).
- How to set tier cut-offs (currently 85 / 55 / 30).
- Whether the labour and data-supply criterion (A5) enters scoring.
- Whether outside contributors can submit evidence or scores, and how submissions are reviewed.
- Which countries to cover (current 80-country test set was chosen by judgement).
- Major power: the qualitative major levels (criteria 2, 5, 10-14, 17-20), the compute measure for criterion 6 (B2), whether criterion 8 (B4) includes public investment, and the 16-point line plus per-dimension minimums.

## Planned features
- Compare-two-countries view
- Per-capita toggle
- Evidence/confidence level per score; "source and last updated" per score
- Show each criterion's effective weight; switch between per-dimension and per-criterion weighting
- Replace 0–3 judgements with sourced data where measurable (distance-to-frontier scoring)
