---
title: Cases
nav: Cases
group: The Warden
order: 11
description: A case is one incident from first sign to close: what opens one, what its file holds, its states and verdicts, the inbox, and how to read one yourself.
lede: Follow any incident from first sign to close in one file: what the Warden saw, what it concluded, what changed and who approved it, under an id you can paste anywhere.
---

A case is one incident and what was done about it. It has a stable id, such as `CASE-0214`, that a person can paste into Slack, the console or a terminal, the way a visitor already quotes a reference such as `BR-9Q2X`. An attack is one case, not five hundred alerts.

## Read a case {#read}

List the cases, then open one. The CLI reads them from Core with your console token.

```shell op=listCases title="List cases, newest first"
br cases list
```

```shell op=getCase title="Open one case"
br cases show CASE-0214
```

<!-- @case-file -->

Each row is one stage of [the loop](/docs/agent/#loop). The first line says what happened. The second, in mono, is the evidence: the state windows and the answer id, the queries and row counts, the diff and its two tests, the approver and the workflow run. Anyone can check each one against your own decision log.

This file is what `npm run replay` prints from the recording at `/assets/cases/case-0214.json`. [Replay it yourself](/docs/agent/#replay) shows the three recorded cases.

The same case over HTTP:

```shell op=getCase title="Read a case from Core"
curl -H "Authorization: Bearer $BR_CONSOLE_TOKEN" \
  "https://core.internal:8787/v1/cases/CASE-0214"
```

```shell op=listCases title="List cases from Core"
curl -H "Authorization: Bearer $BR_CONSOLE_TOKEN" \
  "https://core.internal:8787/v1/cases"
```

## What a case holds {#anatomy}

<!-- table: wide -->
| Part | What it is | Written by |
| --- | --- | --- |
| Header | The id, the type, the cohort, the state and the verdict. | Code, when the case opens and at each stage |
| Findings | What the investigation found. Each finding carries its query, its row count and its window. | The Warden, through `write_finding` |
| Change | The drafted change: its diff, its reason, the simulated effect, a success test, a harm test and an expiry. | The Warden drafts; Core compiles and simulates |
| Approval | Who said yes: a named person, or the envelope rule that allowed it, named by its place in the file, such as `allow[0]`. With it, the workflow run that published the version. | Core's workflow |
| Verdict | Worked, partly, no effect or harmful, from the two tests the change declared. | Code |
| Indicators | The networks (ASNs) and TLS families in the case, such as `asn:AS64501` and `ja4_family:t13d1516h2`, saved so the next case can find them. | Code, at close |

The objects are [`Case`](/docs/api/#schema-Case), [`Finding`](/docs/api/#schema-Finding), [`Change`](/docs/api/#schema-Change), [`ChangeVerdict`](/docs/api/#schema-ChangeVerdict) and [`Indicator`](/docs/api/#schema-Indicator). [Changes and the change list](/docs/changes/) covers the change; [Verify and roll back](/docs/verify/) covers the verdict.

## What opens a case {#types}

<!-- table: wide -->
| Type | Opens when | Why it matters |
| --- | --- | --- |
| Attack | The five-minute loop agrees with itself across two windows, or the tripwire fires. | The loop's own directives still act within the hour. The case is where the durable fix comes from. |
| False positive | A visitor's reference is quoted in Slack or support, or the pass rate for established and signed-in sessions drops. | The Warden argues for a person against its own policy. |
| Drift | The weekly pass finds a rule that never fires, a `log` rule with a steady hit rate, a baseline that moved or a route with no path class. | Tuning stops being nobody's job. |
| Question | A person asks why something happened. | The answer is filed, so it can be found again. |

## States, classifications and verdicts {#states}

A case is **open** while it is being worked, **awaiting approval** when a drafted change waits for a person, **applied** while a change is live and its verdict is not in yet, and **closed** when its verdict is in or when it ends with nothing to change.

The investigation ends in one of four classifications:

| Classification | What follows |
| --- | --- |
| Attack | A drafted change, or a recorded decision to change nothing. |
| Organic spike | Nothing changes, and the case says why: a sale, a launch, a mention. |
| False positive | A drafted change that loosens the rule, with who else it caught. |
| Inconclusive | The case goes to a person with what was found so far. A case that reaches a cap ends here. |

A closed case that changed something carries one of four verdicts: **worked**, **partly**, **no effect** or **harmful**.

## One attack, one case {#one-case}

Core keeps one open case per cohort and intent. A scrape that lasts an hour and spans four hundred sessions is one case with one file, and a second wave from the same networks finds the first through its indicators. `limits.cases_per_day` in [the envelope](/docs/autonomy/#envelope) caps how many cases the Warden works in a day; past it, new cases wait for a person.

## The inbox {#inbox}

The console opens on the case inbox, newest first. `br cases list` prints the same rows.

| Case | Type | Title | State | Verdict |
| --- | --- | --- | --- | --- |
| CASE-0217 | Attack | credential stuffing on /login · residential proxies | Awaiting approval: login is outside the envelope | None yet |
| CASE-0216 | False positive | BR-9Q2X quoted in Slack · rule `risk-5` | Closed | Worked: rule loosened for sessions with input, approved by MK |
| CASE-0215 | Attack, classified organic spike | checkout traffic x4 · launch sale | Closed | Did nothing, and says why |
| CASE-0214 | Attack | slow scrape on /api/search · hosting networks | Closed | Worked · contained in 22 min |
| CASE-0212 | Drift | rule `geo-legacy` has not fired in 30 days | Open, change drafted by the weekly pass | None yet |
| CASE-0198 | Attack | slow scrape on /api/search · hosting networks | Closed | Worked |

Sample data. These six cases are made up to show the inbox.

## Where cases live {#storage}

Cases are files under the `cases/` prefix in your own bucket, beside `decisions/`. They are written in open formats, they stay when you stop using BotRampart, and nothing in them leaves your infrastructure unless you send it.

## Next steps {#next}

<!-- next -->
- [Playbooks](/docs/playbooks/): See the steps behind each finding
- [Changes and the change list](/docs/changes/): Read the change a case drafts
- [Verify and roll back](/docs/verify/): See how a verdict is reached
- [The Warden](/docs/agent/): Go back to the loop
