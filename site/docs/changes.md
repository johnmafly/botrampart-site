---
title: Changes and the change list
nav: Changes and the change list
group: The Warden
order: 13
description: What the Warden may change: the typed change list, what every change carries, what is never drafted, and how to read, approve, reject or revert one.
lede: See exactly what the Warden may change, and read every change before it reaches traffic. A change is one typed edit to your policy, with its diff, its simulation, its two tests and its expiry attached.
---

A change is the Warden's draft of one edit to your policy file. It is typed: the Warden picks a change from a short list and fills in its parameters, and Core does the rest. Core compiles the change, simulates it on the last 24 hours and attaches the result before anyone sees it.

<!-- @loop: draft -->

## What a change carries {#change}

Every change arrives with the same seven things, so approving one is reading a sentence and a diff:

1. **The typed change** and its parameters.
2. **The diff** against the policy version it was drafted on.
3. **The reason**, linked to the findings in the case.
4. **The simulated effect** on the last 24 hours: the share of sessions it affects and how many of them are signed in.
5. **A success test**: what has to be true for the change to count as working.
6. **A harm test**: what would show that people got hurt.
7. **An expiry**, when the change is temporary.

<!-- @case-change -->

A temporary change is one entry under `overrides` in the policy file, which is why this diff adds six lines and removes none. When Core publishes the version it stamps `expires` as a time, and the SDK stops applying the entry at that time even if Core is unreachable. [Policy and cohort reference](/docs/policy/) is the reference for the file.

In the case file it is the Draft row:

<!-- @case-file: draft -->

## The change list {#list}

This is the whole vocabulary. "Unattended at L2" says whether Core may apply the change without waiting, when [your envelope](/docs/autonomy/#envelope) allows it. At L0 and L1 nothing on this list is applied without a person.

<!-- table: wide -->
| Change | Unattended at L2 | Note |
| --- | --- | --- |
| `add_rule` | Yes, in `log` mode | Acts on nothing. It gathers evidence for a later change. |
| `set_path_cost` | Yes, raise only, with an expiry | The gentlest lever. Lowering a cost needs a person. |
| `lower_cohort_budget` | Yes, with an expiry | What the decision model's directive already does for up to 60 minutes. |
| `raise_tier` | Yes, to proof-of-work only, with an expiry | Invisible to people. A visible human check needs a person. |
| `promote_rule` | No | Moves a rule from `log` to enforce. Permanent, so a person approves. |
| `set_risk_weight` | No | Changes who looks suspicious across the site. |
| `set_mint_limit` | No | Changes how many new sessions a network may start. |
| Anything else, as a free diff | No | The Warden drafts it with `suggest_policy_change`; a person reads the whole diff. |

Each typed change takes its own parameters and no others. Core drops a draft with one missing or one extra.

| Change | Parameters |
| --- | --- |
| `add_rule` | `rule` |
| `set_path_cost` | `path_class`, `cost` |
| `lower_cohort_budget` | `cohort`, `path_class`, `budget_factor` |
| `raise_tier` | `cohort`, `path_class`, `to` |
| `promote_rule` | `rule_id` |
| `set_risk_weight` | `when`, `add` |
| `set_mint_limit` | `key`, `limit` |

## What is never drafted {#never}

Four things are outside the Warden's vocabulary. No tool takes them and no change type names them:

- Blocking or allowing a client.
- Deleting a rule.
- Keys, and signal or privacy modes.
- The envelope itself.

Core refuses a draft that names one. These six never compile: `block_client`, `allow_client`, `delete_rule`, `rotate_keys`, `set_privacy_mode` and `set_envelope`.

> [!NOTE]
> The model never blocks or allows a client. A block is always the work of a rule a person wrote or approved.

## From draft to a policy version {#path}

1. **Compile.** Core rebuilds the change from its type and its checked parameters, and nothing else the model wrote is carried over. A change that does not compile is dropped and the case records why.
2. **Simulate.** Core replays the last 24 hours with the change. A change that touches more sessions than the site-wide limit, `autonomy.limits.max_sessions_affected` in the [policy file](/docs/policy/), is refused like one that does not compile and never reaches a person. Past the tighter bound of its own envelope rule, a change is not applied unattended: it [waits for a person](/docs/autonomy/#fits).
3. **Decide.** At L1 a named person approves or rejects, and chooses temporary or permanent. At L2 Core checks the change against the envelope.
4. **Publish in steps.** Core's workflow publishes a new policy version: first in `log` mode, then for a share of the cohort, then enforced.
5. **Verify.** Core checks the harm tests on every window and the success test after the set number of windows. [Verify and roll back](/docs/verify/) has the rules.

A recorded decision to change nothing is a valid outcome. It is written to the case like any other.

## Read and decide a change {#decide}

```shell op=listChanges title="Show the changes waiting for you"
br changes show
```

```shell op=getChange title="Show one change"
br changes show chg_0214_1
```

```shell op=decideChange title="Approve one, or reject it"
br changes approve chg_0214_1
br changes reject chg_0214_1
```

```shell op=revertChange title="Undo an applied change"
br changes revert chg_0214_1
```

Approving, rejecting and reverting take a person's credential, and approving or rejecting also needs that person to be listed under `approvers`. The Warden's key is answered with 403 on all three.

The same over HTTP:

```shell op=getChange title="Read one change from Core"
curl -H "Authorization: Bearer $BR_CONSOLE_TOKEN" \
  "https://core.internal:8787/v1/changes/chg_0214_1"
```

## Draft a change yourself {#draft}

Your own coding agent can draft a change through the MCP server, and so can you. Drafting compiles and simulates the change and attaches it to a case. It never publishes: the draft waits for a person like any other.

```shell op=draftChange title="Start the MCP server for your coding agent"
br mcp
```

The MCP server exposes the read tools and `draft_change`. It has no tool that approves.

## Next steps {#next}

<!-- next -->
- [Autonomy and the envelope](/docs/autonomy/): Decide what applies without you
- [Verify and roll back](/docs/verify/): See how a change is judged
- [Policy and cohort reference](/docs/policy/): Read the file a change edits
- [Cases](/docs/cases/): Find the case behind a change
