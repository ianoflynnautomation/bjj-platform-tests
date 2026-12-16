# Exploration risks for this app

The `exploratory-testing` skill (from the shared kit) reads this file for the app-specific
examples and the ranked risk catalogue. Update it when a session finds a new risk area.

## SFDPOT examples

| Letter     | Ask                     | Examples from this suite's app                                   |
| ---------- | ----------------------- | ---------------------------------------------------------------- |
| Structure  | What is it made of?     | Lazy route chunks, cards, header total, filters, footer links    |
| Function   | What does it do?        | Search, county/type filters, reset, retry, theme toggle          |
| Data       | What does it process?   | Long names, Irish fadas (Éire), apostrophes, emoji, empty fields |
| Platform   | What does it depend on? | Feature-flag fetch, route chunk, API, viewport, colour scheme    |
| Operations | How is it used?         | Deep links, refresh, back/forward, new tab, slow mobile          |
| Time       | What changes over time? | Event dates near midnight, DST in Europe/Dublin, finished events |

## HICCUPPS claims and comparisons

**Judgement (HICCUPPS).** A behaviour is suspect when it is inconsistent with:
**H**istory (what it did before or in another feature), **I**mage (the app's look and tone),
**C**omparable products (other event-entry and shop sites), **C**laims (`specs/features/<f>.md`,
`bjjeire-java/specs/features/`), **U**ser expectations, the **P**roduct itself (Shop
behaves unlike Competitions), **P**urpose (entering a competition or buying merch), **S**tatutes
(WCAG, GDPR on external links and tracking).

## Risk catalogue (rank before choosing a charter)

| Rank | Area                       | Why it is risky here                                                              |
| ---- | -------------------------- | --------------------------------------------------------------------------------- |
| 1    | Filter / search / URL sync | Client-side search on the loaded page combined with server filters; back/forward  |
| 2    | Boot path                  | Feature-flag fetch + route chunk in parallel; rate-limited flags send routes away |
| 3    | Error, empty, retry states | Four pages share `ListPage`; one may diverge                                      |
| 4    | Paging beyond page 1       | Environments hold full datasets; header total vs shown cards                      |
| 5    | Dates and finished events  | Upcoming-only rule, Europe/Dublin timezone, DST                                   |
| 6    | Mobile layout              | Long names, badges and filters at 360px                                           |
| 7    | Theme and persistence      | Dark default, stored theme, `prefers-color-scheme` fallback                       |
| 8    | External links and modal   | Gym websites, maps, support modal focus trap and Escape                           |

Also explore Competitions with a failing and a slow API (mocked) to discover error-handling and retry gaps.
