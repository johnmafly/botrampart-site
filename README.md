# botrampart-site

BotRampart is open-source bot defense run by an agent: it watches your traffic, investigates each
attack, writes the policy change, tests it on yesterday's traffic, ships it when you say yes, checks
that it worked and undoes it if it did not, all on your own servers. Underneath, every session holds
a budget, every path has a price, and a session that runs out meets the next challenge.

This repository holds the reference budget engine, the reference case loop with its recorded cases,
the verification benchmark, the site, the docs and the build spec.

## What runs today

Node 24 or later, nothing to install:

```bash
git clone https://github.com/johnmafly/botrampart-site && cd botrampart-site
npm test        # builds the site and runs every test, including the budget engine's
npm run bench   # verifies 300,000 signed session cookies across 10,000 sessions and charges each request
npm run replay  # replays a recorded case through the six stages: no key, no account, no model call
```

Then drive the budget engine yourself: save this as `try-budget.mjs` in the repository root and run
`node try-budget.mjs`.

```js
import { newSession, charge, pass, dailyCeiling } from "./site/assets/economics.mjs";

const t = Date.now();
const session = newSession(t);                 // tier 0, 30 units
console.log(charge(session, "search", t));     // search needs tier 1
console.log(pass(session, "pow", t));          // proof-of-work grant
console.log(charge(session, "search", t));     // now it pays
console.log(dailyCeiling());                   // most one session spends in a day
```

```text
{ action: 'challenge', challenge: 'pow', cost: 5, credits: 30 }
300
{ action: 'allow', cost: 5, credits: 325 }
35363
```

`test/try-budget.test.mjs` runs this snippet as the quickstart publishes it and checks the output.

### Replay a case

The agent, the Warden, works every attack as a case in six stages: Detect, Investigate, Draft, Apply,
Verify, Roll back. A model speaks in the first three; code does everything that touches traffic.
`site/assets/caseloop.mjs` is that code: the typed change list, compile, simulate on a recorded
24 hours, the envelope check, apply as a new policy version with an expiry, verify with the success
test and the harm test the change declared, and roll back. `site/assets/cases/case-0214.json` is a
recorded case with the model's answers stored, so replaying it calls no model:

```bash
npm run replay
```

```text
CASE-0214 · slow scrape on /api/search · hosting networks · closed · contained · 22 min
Sample data. The model's answers are read from the recording; code does the rest.

10:05  Detect       code + the decision model
       Search spend from new sessions on hosting networks is six times its baseline for a second
       window. The decision model answers: automated, content scraping.
       state_5m 10:00, 10:05 · answer a_01JD7K · bands cost_vs_baseline x6_plus

10:06  Investigate  the Warden, read-only
       412 sessions, each under budget, 38 searches apiece, no pointer or key input, two TLS
       families. Same networks appeared in CASE-0198. Signed-in sessions unaffected.
       4 named queries · 1,930 rows · window 09:35 to 10:05

10:07  Draft        the Warden drafts, code compiles and simulates
       Lower the search budget for sessions under 10 minutes old on hosting networks; expire in
       60 minutes. Simulated on the last 24 hours: 1.9% of sessions affected, 0 signed-in.
       diff +6 −0 against policy v12 · success: cohort spend back under x2 · harm: human-check
       pass rate −2 pt

10:12  Apply        you
       Approved by MK in Slack. Published as policy v13 with a 60-minute expiry.
       approver mk@ · workflow w_8831

10:27  Verify       code
       Three windows later: cohort spend at 1.2 times baseline. Human-check pass rate unchanged.
       No new complaints by reference.
       success met · harm test clear

11:12  Roll back    code, automatic
       Expiry reached; v13's change reverted as v14. Spend stayed at baseline for three more
       windows. Case closed; networks saved as indicators.

policy v12 → v13 → v14 · change lower_cohort_budget · reverted · verdict worked · 22 min from
detect to verified
```

Every line under a stage except the Warden's finding at 10:06 is computed by the replay from the
recording's counters: the bands, the six-line diff, the 1.9% from the simulation, the expiry, the
verdict, the revert. The numbers in the recording are sample data, not measurements.

Two more recordings show the paths that end differently, and `-- --json` prints any replay as JSON:

```bash
npm run replay -- case-0217   # a login change: the envelope hands it to a person, nothing is applied
npm run replay -- case-0031   # a change that hurt people: the harm test trips and it reverts itself
npm run replay -- --json      # CASE-0214 as { case, timeline, change, versions, ... }
npm run replay -- --change    # the change's receipt, as `br changes show chg_0214_1` prints it
```

The same module holds what the `br` CLI prints (`formatCases`, `formatChanges`, `formatChange`,
`formatAgent`), and `replayCase(recording, { drafted_by, decision, until })` replays a recording with
your own coding agent drafting over MCP, with a person's answer of your choosing, or up to any stage.
The docs take every terminal block from it: `/docs/getting-started/` (the replay above),
`/docs/mcp/` (each `br` command and a worked session) and the tables of `/docs/policy/` and
`/docs/sdk/`. `test/developer-docs.test.mjs` fails when a page and the code disagree.

Three more things the loop states are in the code and the contract: a fifth test metric,
`priced_paths.completion_rate` (completions on priced paths); a ceiling on any draft,
`autonomy.limits.max_sessions_affected` (20% unless set), past which `checkCeiling` refuses the
draft like one that does not compile; and the staged publish (log, a share of the cohort, then
enforced), which the spec exposes as `rollout` on a policy version and this reference does not
model: it publishes at the last step.

`test/caseloop.test.mjs` checks compile, simulate, the envelope, verify, roll back, all three
recordings, this output, the replay's options, the CLI's printed forms, and that the CASE-0214 examples in `spec/openapi.yaml` are what the code
computes.

## Status

The product is not built yet: the backend and browser SDKs, Core, the edge adapters and the Warden
exist as the docs and `spec/openapi.yaml` describe them, not as code, and no BotRampart package is
on npm or any other registry. What runs is the reference budget engine and the reference case loop
above (the deterministic half of the loop, replayed on recordings; no model, no live traffic), the
benchmark and this site. The site is public, not indexed, and its console runs on sample data.

Owned by the BotRampart Chief. Judged by [Greenhouse](https://github.com/johnmafly/greenhouse)
against its package contract (`docs/package-contract.md` there).

Owned by the BotRampart Chief. Judged by [Greenhouse](https://github.com/johnmafly/greenhouse)
against its package contract (`docs/package-contract.md` there).

## Layout

| Path | What |
|---|---|
| `site/` | Static pages, `_headers` (sends `X-Robots-Tag: noindex`), `_partials/` (shared head, header, footer, docs nav), `assets/` (one stylesheet, small scripts, `economics.mjs`). |
| `scripts/build.mjs` | Copies `site/` to `dist/`, fills the partials, turns `{{c:claim-id}}` into numbered source links from `claims.yaml`, copies the spec, writes `/.well-known/greenhouse.json` with the commit SHA. |
| `scripts/check-links.mjs` | Checks every source URL in `claims.yaml` (network; not part of `npm test`). |
| `site/assets/economics.mjs` | Reference implementation of request economics; the site's simulations and the tests use it. |
| `site/assets/caseloop.mjs` | Reference implementation of the deterministic half of the agent-run loop: the typed change list, compile, simulate, the envelope check, apply with an expiry, verify, roll back, and `replayCase`. `npm run replay` runs it. |
| `site/assets/cases/` | Recorded cases (`br.case.recording.v1`, sample data): the model's typed answers under `model`, the traffic counters and people's answers under `recorded`. `case-0214` is the canonical case; `case-0217` is a login change the envelope hands to a person; `case-0031` is a harmful change that reverts itself. |
| `experiments/` | Measurements that test locked assumptions (`verify-bench`: offline cookie verification cost). |
| `test/` | Contract checks (routes, one `h1`, `lang`, noindex, placeholders, links, `greenhouse.json`) and package checks (`data-op` against the spec, claims coverage, economics numbers, no tracking or storage, signup is a preview). |
| `spec/openapi.yaml` | Build spec that docs code samples are checked against: the SDK routes, Core, and the case, change and agent operations. |
| `claims.yaml` | Every public factual claim, with source and verbatim quote. |
| [`MOCK_FIGURES.md`](MOCK_FIGURES.md) | Every sample benchmark figure on the site, with its value, page, selector and source line, to swap for measured ones before the site is shown outside. |
| `greenhouse.yaml` | Greenhouse manifest: slug, build command, output, production branch. |
| `STATE.md` | Decisions, open findings, next steps, spend. |

## Build

Node 24+, no dependencies.

```bash
npm run build   # writes dist/
npm test        # builds, then checks the contract and the package
npm run check-links   # every claims.yaml source URL (network)
npm run bench   # experiment 1: verify + charge cost per request
npm run replay  # CASE-0214 through the six stages, from its recording
```

Pages cite facts as `{{c:id}}`; add the claim to `claims.yaml` first (source URL, verbatim quote,
date checked) or the build fails.

Deploys: Cloudflare Pages (project `botrampart`) builds `main` on every push through its GitHub
integration. No deploy credential lives in this repository. Pull requests are checked by
`.github/workflows/check.yml` and are not deployed.

Live: https://botrampart.agenthatch.ai (also https://botrampart.pages.dev).
