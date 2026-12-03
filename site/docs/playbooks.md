---
title: Playbooks
nav: Playbooks
group: The Warden
order: 12
description: The fixed steps the Warden runs for each case type: named queries, its nine tools, the caps on every investigation and the four classifications.
lede: Know what the Warden does with a case before it does it. Each case type has a fixed playbook: the same steps, the same named queries and the same caps, every time.
---

A playbook is the fixed list of steps the Warden runs when a case opens. The model chooses what the evidence means. It does not choose what to look at first, how long to look, or what it may touch.

<!-- @loop: investigate -->

## The four playbooks {#playbooks}

<!-- table: wide -->
| Case type | The playbook asks | It ends with |
| --- | --- | --- |
| Attack | Who is spending, on which path class, how far from baseline, and have these networks been seen before? | A classification, then a drafted change or a recorded decision to change nothing. |
| False positive | Which rule caught this person, who else did it catch, and were they people? | A drafted change that loosens the rule, with the sessions it would release. |
| Drift | Which rules never fire, which `log` rules have a steady hit rate, which baseline moved, which route has no path class? | One drafted change per finding, in the weekly pass. |
| Question | Which rule, which inputs, which policy version decided this request? | An answer by reference, filed as a case. |

## The attack playbook {#attack}

| Step | Tool | Reads | Leaves on the case |
| --- | --- | --- | --- |
| 1. Load the state | none: code | The two five-minute windows that agreed, and the decision model's answer | The header: cohort, bands, state and answer ids |
| 2. Spend by path class | `metric` | Named query `spend_by_path_class` | A finding with its query, row count and window |
| 3. Session samples | `metric` | Named query `session_samples` | A finding: sessions in the cohort, requests apiece, how many sent pointer or key input, TLS families |
| 4. Pass rates | `metric` | Named query `pass_rates` | A finding |
| 5. Mint pressure | `metric` | Named query `mint_pressure` | A finding |
| 6. Earlier cases | `prior_cases` | Indicators saved by closed cases, such as `asn:AS64501` | A link to each earlier case with the same networks or TLS family |
| 7. Classify | `write_finding` | The findings above, against baseline | Attack, organic spike, false positive or inconclusive |
| 8. Draft | `draft_change` | The [typed change list](/docs/changes/#list) | A change, compiled and simulated by Core |

In the sample case, steps 2 to 5 are the four named queries, which returned 1,930 rows between them, and step 6 found CASE-0198:

<!-- @case-file: detect investigate -->

## The nine tools {#tools}

No tool publishes a policy. Six tools write nothing: they read your decision log and your cases with a read-only key. `write_finding` writes a finding onto the case; `draft_change` and `suggest_policy_change` write a draft onto it. Neither a finding nor a draft reaches traffic.

<!-- table: wide -->
| Tool | Does | Guardrail |
| --- | --- | --- |
| `explain_decision` | The rule, inputs, budget and model answer behind one decision, by its reference | Fixed query |
| `session_timeline` | Minute-by-minute spend, tiers and challenges for one session, by its hash | Fixed query |
| `replay` | Runs a policy version against recorded traffic | The same evaluator as the SDKs |
| `metric` | Named queries: spend by path class, session samples, pass rates, mint pressure | A curated list |
| `sql` | Read-only SQL for what the named queries do not cover | One SELECT, with row, size and time caps |
| `suggest_policy_change` | Drafts a free diff for what the typed list does not cover | Always needs a person, who reads the whole diff |
| `prior_cases` | Looks up earlier cases by indicator | Indicators in, case ids out |
| `write_finding` | Files a finding with its query, row count and window | The finding names its evidence |
| `draft_change` | Drafts one change from the typed list | Core compiles and simulates it; nothing is published |

## Caps on every investigation {#caps}

Each playbook carries three caps: **tool calls**, **tokens** and **time**. A case that reaches any of them stops there and goes to a person as inconclusive, with the findings so far. Named queries come before SQL, so most investigations never write a query of their own.

Two more caps bound the site as a whole: `limits.cases_per_day` and `limits.model_usd_per_month` in [the envelope](/docs/autonomy/#envelope). [Models and cost](/docs/models/#caps) lists all five.

## Doing nothing is an outcome {#nothing}

The most important classification is the one that changes nothing. When checkout traffic quadruples because a sale started, the playbook compares the cohort with its baseline and its `declared_event`, finds sessions with input and normal pass rates, and classifies the case as an organic spike. CASE-0215 in [the inbox](/docs/cases/#inbox) closed that way: it did nothing, and says why.

## The weekly pass {#weekly}

Once a week the drift playbook reads the whole policy against the last 30 days and opens a case for each finding: a rule that never fires, a rule in `log` mode ready to enforce, a baseline that moved, a route with no path class, and a temporary change that expired three times and is worth keeping. Each case carries a drafted change for a person to approve. CASE-0212 is one: rule `geo-legacy` has not fired in 30 days.

## Next steps {#next}

<!-- next -->
- [Changes and the change list](/docs/changes/): See what a playbook may draft
- [Cases](/docs/cases/): Read the findings in a case file
- [Models and cost](/docs/models/): Bound what an investigation spends
- [Agent threat model](/docs/agent-security/): Review the tools' limits
