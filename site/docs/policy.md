---
title: Policy and cohort reference
nav: Policy and cohort reference
group: Reference
order: 52
description: The BotRampart policy file key by key: path classes, budget, rules, fields, the autonomy block and envelope, tests, the change list, overrides and cohorts.
lede: Decide what every request costs, what happens when a session cannot pay, and how far the Warden goes without you, in one versioned YAML file per site. This page defines every key, every field a rule can read, the autonomy block, the typed change list and the cohorts the five-minute loop watches.
---

The policy file is where you decide what BotRampart does, and where the Warden's changes land as a diff you can read. This page defines every key, field and action in it, the limits on unattended change, and how a change is simulated, published, verified and rolled back.

## Change a policy safely {#quickstart}

1. Read the version Core enforces now, or start from the [example policy](#file), and keep it as `botrampart.policy.yaml` in Git.
2. Change a path class's cost, or add a rule with `mode: log`.
3. Replay it with [`simulatePolicy`](/docs/api/#op-simulatePolicy) and check `signed_in_affected`.
4. Publish with [`putPolicy`](/docs/api/#op-putPolicy), naming the `base_version` you started from.

```shell op=getPolicy title="Read the version Core enforces now"
curl -H "Authorization: Bearer $BR_CONSOLE_TOKEN" -H "Accept: application/yaml" \
  "https://core.internal:8787/v1/policy"
```

> [!TIP]
> Rules are evaluated in order and the first match wins. Put allow rules for verified crawlers, partners and webhooks before the over-budget rule.

## The policy file {#file}

One file per site, `botrampart.policy.yaml`, kept in Git and editable in the console. Its last block, [`autonomy`](#autonomy), sets how far the Warden goes without a person. Core type-checks it, compiles every condition and publishes it as an immutable version; SDKs pick up the new version at their next sync. The schema is [`Policy`](/docs/api/#schema-Policy). This is the example policy from the spec, version 12:

```yaml op=putPolicy cap="botrampart.policy.yaml (version 12)"
version: 12
path_classes:
  - { name: static, match: ["/assets/*", "*.css", "*.js", "*.png"], cost: 0, min_tier: 0 }
  - { name: general, match: ["/*"], cost: 1, min_tier: 0 }
  - { name: search, match: ["/api/search*"], cost: 5, min_tier: 1 }
  - { name: login, match: ["POST /login", "POST /api/session"], cost: 10, min_tier: 1 }
  - { name: checkout, match: ["/api/checkout*"], cost: 20, min_tier: 1 }
budget: { refill_per_min: 20, burst: 300, provisional: 30, grants: { pow: 300, human: 3000, step_up: 6000 }, grant_decay: 0.5, identified_multiplier: 3, account_ceiling_per_hour: 20000, max_concurrent: 6 }
mint: { ip: 20, prefix: 60, asn: baseline_x5, ja4: baseline_x5 }
risk_score:
  - { when: "session.debt_ratio >= 1", add: 2 }
  - { when: "signals.automation_flag", add: 4 }
  - { when: "signals.no_input_after_30_requests", add: 2 }
  - { when: "signals.pow_ms_implausible", add: 1 }
  - { when: "net.mint_pressure", add: 2 }
  - { when: "session.network_changes_1h >= 5", add: 2 }
rules:
  - { id: verified-bots, when: "net.verified_bot in ['search_engine', 'monitoring']", then: allow }
  - { id: not-a-browser, when: "!ua.is_browser || ua.browser_age_years > 3", then: block }
  - { id: risk-5, when: "risk.score >= 5", then: "challenge(human)" }
  - { id: ai-escalation, when: "ai.attack >= 0.9 && ai.confidence >= 0.7 && request.path_class in ['search', 'login']", then: "challenge(human)", mode: log }
  - { id: over-budget, when: "session.credits < request.cost", then: "challenge(next_tier) || throttle" }
  - { id: default, when: "true", then: allow }
autonomy:
  level: approve                  # explain | approve | envelope
  approvers: [mk, ops-oncall]     # who may say yes
  envelope:                       # read only when level is envelope
    allow:
      - change: lower_cohort_budget
        path_classes: [search, general]
        max_sessions_affected: 5%      # from the simulation, last 24 h
        max_signed_in_affected: 0
        expires: 60m
      - change: raise_tier
        to: pow                        # a visible human check always needs a person
        expires: 30m
    never: [login, checkout]           # path classes that always need a person
    verify:
      after_windows: 3
      revert_if:
        - "human_check.pass_rate < baseline - 2pt"
        - "signed_in.challenged_share > 0.5%"
    limits: { cases_per_day: 20, model_usd_per_month: 40 }
```

## Path classes {#path-classes}

| Key | Type | Meaning |
| --- | --- | --- |
| `name` | string | The class name; rules read it as `request.path_class`. |
| `match` | list of strings | Path globs, optionally prefixed with a method, such as `POST /login`. |
| `cost` | integer, 0 or more | Units each request costs; 0 for static files. |
| `min_tier` | integer, 0 to 3 | The lowest tier that may use the class; a session below it is asked for a challenge first. |

Settle a response's true cost with [`BR-Cost`](/docs/sdk/#br-cost).

## Budget {#budget}

| Key | Default | Meaning |
| --- | ---: | --- |
| `refill_per_min` | 20 | Units a session regains each minute. |
| `burst` | 300 | Bucket size: refill never takes the balance above it. |
| `provisional` | 30 | Tier 0 allowance, general paths only. |
| `grants.pow` | 300 | Credit a passed proof-of-work buys. |
| `grants.human` | 3000 | Credit a passed human check buys. |
| `grants.step_up` | 6000 | Credit a passed step-up buys. |
| `grant_decay` | 0.5 | Each repeat pass of a tier within 24 hours buys this fraction of the previous one. |
| `identified_multiplier` | 3 | Budget multiplier for sessions with an attached login ID. |
| `account_ceiling_per_hour` | 20000 | Spend summed across all sessions of one login ID. |
| `max_concurrent` | 6 | In-flight requests per session. |

With these defaults one session can spend at most 35,363 units a day with tiers 0 to 2, and 47,175 with a step-up method enabled ([why](/docs/overview/#ceiling)).

## Mint {#mint}

New sessions allowed per network key in a 10-minute window: an integer, or `baseline_xN` for N times that key's own baseline.

| Key | Default | Counts new sessions per |
| --- | --- | --- |
| `ip` | 20 | Exact IP address |
| `prefix` | 60 | /24 for IPv4, /48 for IPv6 |
| `asn` | `baseline_x5` | Autonomous system |
| `ja4` | `baseline_x5` | TLS fingerprint family |

When a key is over its limit, Core publishes its combined mint pressure at the next sync ([`MintPressure`](/docs/api/#schema-MintPressure)): a multiplier from 1 to 10 on the proof-of-work, and optionally `human_on_costly` (a human check for new sessions on costly paths) or `refuse`. Established and signed-in sessions are exempt.

## Risk score {#risk-score}

`risk_score` is a visible scorecard from 0 to 10: a list of lines, each with a CEL `when` and either a fixed `add` or `add_field`, which adds the value of a field. Rules read the total as `risk.score`. A line can add an `ai.*` field, such as `ai.risk_level`, with `add_field`, so the model's answer moves the score within the 0 to 10 range.

## Rules {#rules}

Rules are evaluated in order and the first match wins.

| Key | Required | Meaning |
| --- | --- | --- |
| `id` | yes | A stable name, shown in decisions as `rule_id`. |
| `when` | yes | A CEL condition, compiled by Core to a typed [`ConditionTree`](/docs/api/#schema-ConditionTree). |
| `then` | yes | An action, optionally with a fallback: `a \|\| b`. |
| `mode` | no | `enforce` (default) or `log`, which runs the rule as a dry run: its decision is logged, not enforced. |

## Fields {#fields}

| Field | Examples | From |
| --- | --- | --- |
| `request.*` | `path_class`, `cost`, `method` | The request and your path classes |
| `session.*` | `tier`, `age`, `credits`, `identified`, `network_changes_1h`, `debt_ratio` | The cookie and the local budget |
| `ua.*` | `is_browser`, `family`, `browser_age_years` | User agent, parsed against a bundled release table |
| `net.*` | `mint_pressure`, `verified_bot`, `country`, `asn_class` | Mint buckets, crawler verification |
| `signals.*` | `automation_flag`, `no_input_after_30_requests`, `pow_ms_implausible` | Browser SDK, checked on the server |
| `risk.score` | 0 to 10 | The [risk scorecard](#risk-score) |
| `ai.*` | `attack`, `risk_level`, `intent`, `action`, `confidence` | The five-minute loop's [directives](#directives), with expiry |

## Actions {#actions}

| Action | Effect |
| --- | --- |
| `allow` | Serve the request and charge it. `allow(budget: agent)` charges the named budget instead. |
| `log` | Record the decision and allow. |
| `challenge(pow \| human \| step_up \| next_tier)` | Answer with a challenge (`403`, `BR-Challenge: v1`). `next_tier` asks for the next tier whose grant is still worth having. `step_up` asks for a tier 3 method: email link, sign-in, passkey, an image puzzle or a third-party widget, always with a non-visual option. |
| `pow(multiplier)` | Ask for a proof-of-work made harder by the multiplier. |
| `throttle` | `429` with `Retry-After` until the budget refills. |
| `block` | Refuse the request. |
| `degrade` | Tell your app to serve a cheaper response; `BR-Decision` reads `degrade`. |
| `add_risk(n)` | Add `n` to the session's risk score. |

A fallback after `||` applies when the first action cannot be served: `challenge(next_tier) || throttle` throttles once no grant is left. The compiled form is [`CompiledAction`](/docs/api/#schema-CompiledAction).

## Autonomy {#autonomy}

The `autonomy` block says how far BotRampart's agent, the Warden, goes without a person. It lives in the same versioned file as the rules, so changing it is a reviewed, simulated, reversible policy change. It is outside the typed change list: the Warden cannot draft an edit to it. The schema is [`Autonomy`](/docs/api/#schema-Autonomy).

```yaml op=putPolicy title="botrampart.policy.yaml: the autonomy block"
autonomy:
  level: approve                  # explain | approve | envelope
  approvers: [mk, ops-oncall]     # who may say yes
  envelope:                       # read only when level is envelope
    allow:
      - change: lower_cohort_budget
        path_classes: [search, general]
        max_sessions_affected: 5%      # from the simulation, last 24 h
        max_signed_in_affected: 0
        expires: 60m
      - change: raise_tier
        to: pow                        # a visible human check always needs a person
        expires: 30m
    never: [login, checkout]           # path classes that always need a person
    verify:
      after_windows: 3
      revert_if:
        - "human_check.pass_rate < baseline - 2pt"
        - "signed_in.challenged_share > 0.5%"
    limits: { cases_per_day: 20, model_usd_per_month: 40 }
```

<!-- table: wide -->
| Key | Type | Meaning |
| --- | --- | --- |
| `level` | `explain`, `approve` or `envelope` | How far the Warden goes. The default is `approve`. |
| `approvers` | list of names | Who may say yes. [`decideChange`](/docs/api/#op-decideChange) refuses anyone else. |
| `envelope` | block | The limits on unattended action. Read only when `level` is `envelope`. |
| `limits.max_sessions_affected` | percentage, default `20%` | [The ceiling on any draft](#ceiling), at every level. Optional; the example leaves it at the default. |

<!-- table: wide -->
| `level` | Ladder | What happens to a drafted change |
| --- | --- | --- |
| `explain` | L0 Explain | None is applied. The Warden reads, answers and works cases, and changes nothing. |
| `approve` | L1 Approve, the default | It waits for a named person. No answer means no change. |
| `envelope` | L2 Envelope, off until you turn it on | Core applies it without waiting when it fits the envelope. Every such change is temporary and reverts itself. Anything else waits for a person. |

The model never blocks or allows a client at any level. A block is always the work of a rule a person wrote or approved.

### The ceiling on any draft {#ceiling}

`limits.max_sessions_affected` is the largest share of sessions a draft's simulation of the last 24 hours may touch. A draft over it is refused like one that does not compile. It reaches nobody, and the case records why, so the next draft is narrower. The default is 20%. A setting, not a measurement.

It is not an allow rule's `max_sessions_affected`. That one is the tighter bound for applying a change without a person, and a draft past it still reaches one. This is the same draft as CASE-0214's, on a site that sets its ceiling at 1%:

```http op=draftChange title="A draft over the site's ceiling (sample data)"
POST /v1/changes

422 Unprocessable Content
{
  "type": "https://botrampart.example.com/problems/change-too-wide",
  "title": "Change touches too many sessions",
  "status": 422,
  "detail": "the simulation touches 1.9% of sessions; the site's ceiling for any draft is 1%"
}
```

## The envelope {#envelope}

The envelope is the list of changes Core may apply without waiting, and the bounds on each. Core checks every draft against it with the draft's own simulation. The schema is [`Envelope`](/docs/api/#schema-Envelope).

<!-- table: wide -->
| Key | Meaning |
| --- | --- |
| `allow` | A list of rules: the changes Core may apply without waiting. The first rule a draft fits is recorded as its approver, by its place in the list: `allow[0]`. |
| `allow[].change` | The typed change the rule allows: `add_rule`, `set_path_cost`, `lower_cohort_budget` or `raise_tier`. |
| `allow[].path_classes` | The path classes the rule covers. Omit it for any class not listed in `never`. |
| `allow[].to` | For `raise_tier`, the tier it may raise to: `pow`. A visible human check always needs a person. |
| `allow[].max_sessions_affected` | A percentage, such as `5%`: the largest share of sessions the simulation of the last 24 hours may touch. |
| `allow[].max_signed_in_affected` | An integer: the most signed-in sessions the simulation may touch. |
| `allow[].expires` | A duration, such as `60m`: the longest life of a change applied under this rule. It reverts at its expiry unless a person keeps it. |
| `never` | Path classes that always need a person, whatever an allow rule says. |
| `verify.after_windows` | An integer, 3 by default: five-minute windows, counted from the moment the version goes live, before the success test is read. |
| `verify.revert_if` | A list of [tests](#tests): harm tests added to every unattended change. Each is checked on every window; the first one that holds reverts the change at once. |
| `limits.cases_per_day` | An integer: cases the Warden works in a day. Past it, new cases wait for a person. |
| `limits.model_usd_per_month` | A number: the most the Warden spends on its model in a month, on your key. Past it, it explains and drafts nothing. |

### Why a draft waits for a person {#reasons}

A draft either fits, and Core's workflow applies it with the allow rule as its approver, or it waits for a person with the reason. The reasons are on the change, in `envelope.reasons`, each with a code and a sentence.

<!-- table: wide -->
| Code | The draft waits because |
| --- | --- |
| `level_explain`, `level_approve` | The level is not `envelope`: a named person decides every change. |
| `type_needs_person` | The change type never runs unattended. |
| `path_class_never` | Its path class is listed in `never`. |
| `no_allow_rule` | No allow rule names this change. |
| `path_class_not_allowed` | The allow rule covers other path classes. |
| `rule_not_log` | It adds a rule outside `log` mode. |
| `cost_lowered` | It lowers a cost. Unattended, a cost only goes up. |
| `tier_needs_person`, `tier_not_allowed` | It raises a tier past proof-of-work. |
| `expiry_missing`, `expiry_too_long` | It has no expiry, or one longer than the rule's `expires`. |
| `too_many_sessions` | The simulation touches more sessions than `max_sessions_affected`. |
| `signed_in_affected` | The simulation touches more signed-in sessions than `max_signed_in_affected`. |
| `cohort_paused` | Unattended changes for the cohort are paused after a harmful verdict, until a person looks. |
| `daily_limit` | The site has opened more cases today than `limits.cases_per_day`. |

## Tests {#tests}

A change declares a success test and a harm test before it is applied, and `verify.revert_if` adds harm tests to every unattended change. A test is one line, `<metric> <operator> <value>`:

| Part | Accepts |
| --- | --- |
| Metric | One of the five below. |
| Operator | `<`, `<=`, `>` or `>=`. |
| Value | A number, such as `2` or `x2`; a percentage, such as `0.5%`; or `baseline`, optionally plus or minus points, such as `baseline - 2pt`. |

<!-- table: wide -->
| Metric | What it measures |
| --- | --- |
| `cohort.spend_vs_baseline` | The cohort's spend on the path class, over its baseline for that hour of the week. `2` is twice the baseline. |
| `human_check.pass_rate` | Human checks passed out of those shown, among sessions that send input events: people. |
| `signed_in.challenged_share` | Signed-in sessions shown any challenge, out of all signed-in sessions. |
| `complaints.by_reference` | Decision references quoted back to support or in Slack, in the window. |
| `priced_paths.completion_rate` | Requests to priced paths that get your app's answer, out of those made, among sessions that send input events: people finishing what they came for. |

| Test | Reads as |
| --- | --- |
| `cohort.spend_vs_baseline < 2` | cohort spend back under x2 |
| `human_check.pass_rate < baseline - 2pt` | human-check pass rate −2 pt |
| `signed_in.challenged_share > 0.5%` | signed-in sessions challenged > 0.5% |
| `complaints.by_reference > 2` | complaints by reference > 2 |
| `priced_paths.completion_rate < baseline - 3pt` | completions on priced paths −3 pt |

Code evaluates the tests over five-minute windows of the decision log, counted from the moment the version goes live. A harm test is checked on every window and trips on the first one where it holds. The success test is read on the last of `after_windows`. No model is asked whether a change worked.

| Verdict | When |
| --- | --- |
| `worked` | The success test is met and no harm test tripped. |
| `partly` | The metric moved at least halfway from where it stood at detection. |
| `no_effect` | It moved less than that. |
| `harmful` | A harm test tripped. The change is reverted at once. |

These are the two tests of the change in CASE-0214, three windows after it went live. Sample data.

```json op=getChange title="chg_0214_1: its tests, evaluated"
[
  { "kind": "success", "expr": "cohort.spend_vs_baseline < 2",
    "source": "change", "after_windows": 3,
    "result": "met", "observed": 1.2, "threshold": 2 },
  { "kind": "harm", "expr": "human_check.pass_rate < baseline - 2pt",
    "source": "change", "after_windows": 3,
    "result": "clear", "observed": 0.94, "threshold": 0.92, "baseline": 0.94 }
]
```

## The typed change list {#changes}

The Warden drafts from this list and fills in the parameters. Core compiles the change from its type and its checked parameters, so no model output is applied as written. "Unattended at L2" says whether Core may apply the change without waiting when your envelope allows it; at L0 and L1 a person decides every one.

<!-- table: wide -->
| Change | Parameters | Unattended at L2 | What it does |
| --- | --- | --- | --- |
| `add_rule` | `rule` | Yes, in log mode | Adds a rule in log mode. It acts on nothing and gathers evidence. |
| `set_path_cost` | `path_class`, `cost` | Yes, raise only, with expiry | Changes what a request to a path class costs. |
| `lower_cohort_budget` | `cohort`, `path_class`, `budget_factor` | Yes, with expiry | Lowers a cohort's budget on a path class. |
| `raise_tier` | `cohort`, `path_class`, `to` | Yes, to proof-of-work only | Raises the challenge tier a cohort needs on a path class. |
| `promote_rule` | `rule_id` | No: a person approves | Moves a rule from log to enforce. |
| `set_risk_weight` | `when`, `add` | No: a person approves | Changes what one line of the risk scorecard adds. |
| `set_mint_limit` | `key`, `limit` | No: a person approves | Changes how many new sessions a network key may mint. |

Anything else is a free diff from `suggest_policy_change`. A person reads the whole diff, at every level.

### Never drafted {#never}

These are outside the Warden's vocabulary. Core refuses each one by name, at every level, whoever sends the draft.

| Refused | What it would do |
| --- | --- |
| `block_client` | Block one client. |
| `allow_client` | Allow one client. |
| `delete_rule` | Delete a rule. |
| `rotate_keys` | Touch a key. |
| `set_privacy_mode` | Change a signal or privacy mode. |
| `set_envelope` | Edit the `autonomy` block or the envelope. |

```http op=draftChange title="A draft outside the list (sample data)"
POST /v1/changes
Authorization: Bearer <agent key>

{ "case_id": "CASE-0214", "type": "block_client", "reason": "Stop the scrape." }

422 Unprocessable Content
{
  "type": "https://botrampart.example.com/problems/change-invalid",
  "title": "Change does not compile",
  "status": 422,
  "detail": "block_client is outside the Warden's vocabulary: it is never drafted"
}
```

## Overrides and expiry {#overrides}

A temporary change does not edit your rules. It adds one entry under `overrides`, and the entry carries its own expiry. This is the whole difference between policy v12 and v13 in CASE-0214. Sample data.

```text title="chg_0214_1: diff +6 −0 against policy v12"
+ overrides:
+   - change: chg_0214_1
+     cohort: new-sessions/hosting
+     path_class: search
+     budget_factor: 0.5
+     expires: 60m
```

<!-- table: wide -->
| Key | Type | Meaning |
| --- | --- | --- |
| `change` | change id | The change that put the entry here. |
| `cohort` | [cohort name](#cohort-names) | The cohort it applies to. Omitted, it applies to every session. |
| `path_class` | path class | The class it applies to. |
| `budget_factor` | number above 0 and below 1 | Written by `lower_cohort_budget`. The cohort may spend this share of the proof-of-work grant on the path class; past it, a request there meets the next challenge. |
| `min_tier` | integer, 1 to 3 | Written by `raise_tier`. The tier the cohort needs on the path class. |
| `cost` | integer, 0 or more | Written by `set_path_cost` with an expiry. What a request to the path class costs. |
| `expires` | duration, such as `60m` | In a draft: how long the entry lives once applied. |
| `expires_at` | time | In a published version: when the entry stops applying. |

- **Core publishes in steps.** First in log mode, where the change is recorded and acts on nothing; then for a share of the cohort; then enforced.
- **Core stamps the expiry.** On approval the draft's `expires: 60m` becomes `expires_at`, 60 minutes after the version goes live.
- **The SDK enforces it.** Each SDK stops applying the entry at `expires_at` by its own clock, even when Core cannot be reached.
- **Core publishes the revert.** At the expiry, or at once on a failed harm test, Core's workflow publishes the next version without the entry: v14 here.
- **A person makes it permanent.** Approving with `keep: permanent` is the only way a change outlives its expiry.

Every published version records how it came to be ([`PolicyVersion`](/docs/api/#schema-PolicyVersion)):

<!-- table: wide -->
| Field | Meaning |
| --- | --- |
| `approver` | Who said yes: a person from `approvers`, or the envelope rule the draft fitted, such as `allow[0]`. Never the Warden. |
| `change_id`, `case_id` | The change the version applies, and its case. |
| `workflow` | The run of Core's workflow that published it. |
| `expires_at` | When the version's temporary change ends. Null for a permanent version. |
| `rollout` | How far Core's workflow has taken the version: `log`, then `share` with the share of the cohort, then `enforced`. |
| `reverts` | On a reverting version, the change it takes out. |

## Publishing, simulation and rollback {#publishing}

- **Simulate first.** [`simulatePolicy`](/docs/api/#op-simulatePolicy) replays a policy, or an existing version, against the last 24 hours and reports the share of sessions it would challenge, block and throttle against the current version, matches per rule, and the signed-in sessions it would newly affect.
- **Edit in the console.** The console's policy editor type-checks as you type, runs the simulation, and publishes through the same call as the CLI.
- **Publish.** [`putPolicy`](/docs/api/#op-putPolicy) takes the policy and the `base_version` it was based on; it fails with `409` when that is no longer current and `422` when the policy does not type-check. It records who published and who approved it.
- **Read.** [`getPolicy`](/docs/api/#op-getPolicy) returns the current version or any earlier one, with its compiled form.
- **Roll back** by publishing the previous version again. A temporary change rolls itself back: at its expiry, or at once on a failed harm test.
- **Stage a rule** with `mode: log` for a week before it enforces.
- **Take a draft.** The Warden drafts a change from [the typed list](#changes) with its simulation and its two tests. Core's workflow publishes it when a named approver says yes, or when it fits an [envelope](#envelope) you wrote. The Warden holds no credential that publishes.

## Cohorts {#cohorts}

A cohort is a group of sessions the five-minute loop watches as one, keyed by:

| Key | Values |
| --- | --- |
| `network_class` | `hosting`, `consumer_broadband`, `mobile`, `other` |
| `session_age` | A band, such as `under_10m` |
| `path_class` | One of your path classes |

### Cohort names {#cohort-names}

A change names a cohort as `<session age>/<network class>`, such as `new-sessions/hosting`:

<!-- table: wide -->
| Part | Names | Policy key |
| --- | --- | --- |
| Session age | `new-sessions` (under 10 minutes old), `established` | `session_age`: `under_10m`, `over_10m` |
| Network class | `hosting`, `consumer-broadband`, `mobile`, `other` | `network_class`: `hosting`, `consumer_broadband`, `mobile`, `other` |

The [SDK reference](/docs/sdk/#cohorts) says how each SDK resolves a session's cohort.

### What the loop watches {#watched}

Every five minutes Core builds a state for the whole site and for cohorts that drift from their own baseline for that hour of the week. On BotRampart Cloud the number of cohorts the model watches depends on the plan: Free asks only about the site as a whole, Starter watches 5 cohorts, Growth 20 and Scale 50 ([plans](/own/#cloud)).

## States {#states}

A state ([`StateV1`](/docs/api/#schema-StateV1), `br.state.v1`) has a scope (`site`, `cohort` or `session`, with a window such as `2026-11-16T10:05:00Z/PT5M`), `metrics` with the numbers, kept in the lake for people and the agent, and `buckets`, the named bands that are the model's only input:

| Band group | Bands |
| --- | --- |
| `traffic` | `requests_vs_baseline`, `cost_vs_baseline`, `new_session_share`, `provisional_share` |
| `targets` | `top_path_class`, `top_path_spend_share`, `login_fail_ratio`, `status_4xx_share` |
| `challenges` | `pow_pass_rate`, `pow_solve_time`, `human_pass_rate` |
| `interaction` | `sessions_with_input_events`, `vs_baseline`, `automation_flag_share` |
| `network` | `network_class`, `spread`, `top_asn_share`, `mint_pressure` |
| `budget` | `sessions_over_budget` |
| `context` | `declared_event` (set by you, for example a sale or a press launch), `hour_class`, `current_ai_level` |

No free-text field a visitor wrote ever appears in a state.

## Directives {#directives}

A directive ([`Directive`](/docs/api/#schema-Directive)) publishes `ai.*` fields for a cohort or one session, from a model answer or a deterministic tripwire, with an expiry of at most 60 minutes. Directives set fields, never actions: your rules act on them. Stage an `ai.*` rule with `mode: log`, as the example does, then switch it to `enforce` once its thresholds match your traffic.

| Field | Values |
| --- | --- |
| `ai.attack` | 0.01 to 0.99: probability of automated abuse |
| `ai.risk_level` | 0 to 4 |
| `ai.intent` | `content_scraping`, `credential_stuffing`, `checkout_or_inventory_abuse`, `fake_signups`, `resource_exhaustion`, `organic_spike`, `normal` |
| `ai.action` | `none`, `raise_pow`, `human_check`, `step_up`, `lower_budget` |
| `ai.confidence` | 0 to 1: the model's confidence in its `ai.attack` answer |

A directive matches on `asn_class`, `session_age`, `path_class` or a session's hash `sid`. Escalation needs two windows that agree; stepping down follows three calm windows.

## Next steps {#where-next}

<!-- next -->
- [Autonomy and the envelope](/docs/autonomy/): Decide what applies without you, and turn L2 on
- [Verify and roll back](/docs/verify/): See how the two tests become a verdict
- [Overview](/docs/overview/#economics): See the budget arithmetic
- [Policy schema](/docs/api/#schema-Policy): Read the schema of every key
- [Self-hosting](/docs/self-hosting/#rollout): Roll out from observe to enforce
- [Architecture design](/docs/architecture/#decision-model): See what the five-minute loop sends to the model
- [Integrations](/docs/integrations/#no-cookie): Let a known agent through on its own budget
