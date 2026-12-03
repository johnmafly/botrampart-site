---
title: Autonomy and the envelope
nav: Autonomy and the envelope
group: The Warden
order: 14
description: Set how much the Warden does alone: the three levels, approving a change in Slack, and the envelope block in the policy file that bounds unattended action.
lede: Decide how much the Warden does without you, in the same file as your rules. It asks every time by default. Unattended action is off until you turn it on, inside limits you wrote.
---

Autonomy is one block in your policy file. It names the level the Warden works at, who may approve, and the envelope: the limits inside which a drafted change may be applied without waiting. Changing that block is itself a reviewed, simulated, reversible policy change, and the Warden may not make it.

<!-- @loop: apply -->

## Three levels {#levels}

| Level | `level:` | The Warden | A change reaches traffic when |
| --- | --- | --- | --- |
| L0 Explain | `explain` | Answers questions and works every case, read-only. Reports what it would have done. | Never, from the Warden. |
| L1 Approve, the default | `approve` | Drafts each change with its simulation and asks. | A named person approves it. |
| L2 Envelope, off until you turn it on | `envelope` | Drafts, then applies what fits the envelope. Asks for everything else. | It fits the envelope, or a person approves it. |

A new install works at L0 while the Warden learns your traffic. From there the default is L1: the Warden drafts, you approve. Nothing the Warden applies alone is permanent: a temporary change that keeps proving itself becomes a draft to make it permanent, and a person approves that.

## Approve a change {#approve}

At L1 the Warden's draft arrives in Slack first, as one message a person can act on without opening anything else:

<!-- @slack-approval -->

- **Approve for 60 min** publishes the change with the expiry it was drafted with.
- **Approve and keep** publishes it without an expiry. Only a person can make a change permanent.
- **Reject** closes the draft and records who rejected it. Nothing is applied.
- **No answer means no change.** The draft waits, and your standing rules carry on.

The same decision can be made in the console's case inbox, as a review on the pull request against your policy file, or from a terminal:

```shell op=decideChange title="Approve from the CLI"
br changes approve chg_0214_1
```

Only the people listed under `approvers` may say yes, and only with their own credential. The Warden's key is answered with 403.

## The envelope {#envelope}

The envelope is read only when `level` is `envelope`. This is the whole block:

```yaml title="botrampart.policy.yaml: the autonomy block"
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

- `allow` lists the typed changes that may apply unattended, each with its own bounds: the path classes it may touch, the most sessions and signed-in sessions the simulation may show as affected, and the longest it may last. A change type that is not listed always needs a person.
- `never` lists path classes that always need a person, whatever `allow` says.
- `verify` sets how many five-minute windows pass before a change is judged, and the harm tests that revert it. [Verify and roll back](/docs/verify/#grammar) shows how a test is written.
- `limits` caps the cases the Warden works in a day and what its model calls may cost in a month, on your key. Past the first, new cases wait for a person. Past the second, the Warden drafts nothing more that month.

[Policy and cohort reference](/docs/policy/) is the reference for every field of the file, this block included.

## What fits the envelope {#fits}

Core, not the model, checks a drafted change against the envelope. Every answer has to be yes:

1. Is the change type listed under `allow`, and is it one of [the types that may apply unattended](/docs/changes/#list)?
2. Does it touch only the path classes listed for it, and none under `never`?
3. Does the simulation stay within `max_sessions_affected` and `max_signed_in_affected`?
4. Does it carry an expiry no longer than `expires`?

One no, and the change waits for a person. Two things outside the draft send it to a person as well: a pause on that cohort after [a harmful verdict](/docs/verify/#harmful), and a day already past `limits.cases_per_day`.

The case records which answer was no. CASE-0217 fits every number in the envelope and still waits: credential stuffing hits `login`, and `login` is under `never`.

<!-- @case-file: case-0217 draft apply -->

When a change does fit, the approver on the policy version is the rule that allowed it, named by its place in the file: `allow[0]` is the first entry under `allow`.

![How a drafted change is applied: at L1 a named person approves in Slack, the console or a pull request, and no answer means no change; at L2 Core checks the change against the envelope with four questions and sends anything that does not fit to a person; either way Core's workflow, the only writer, publishes a new policy version in log mode, then for a share of the cohort, then enforced.](/assets/docs/warden-apply.svg "Two ways to yes, one writer. The Warden's model is not on this diagram: it drafted the change and holds no write credential.")

## Turn on L2 {#turn-on}

1. Run at L1 until the record shows the Warden's drafts were right: read which changes you approved as drafted and which you rejected.
2. List under `allow` only the change types you approved every time, with the bounds you were comfortable with.
3. Keep `login` and `checkout` under `never`.
4. Replay the policy with [`simulatePolicy`](/docs/api/#op-simulatePolicy), then publish it with [`putPolicy`](/docs/api/#op-putPolicy) and `level: envelope`, like any other policy change.

## Turn it down, or off {#off}

Set `level` back to `approve` or `explain` and publish. To stop the Warden at once, pause it: investigations in flight are cancelled, nothing is applied unattended, and budgets, the challenge ladder and the policy file keep working. Drafts already waiting for a person stay where they are.

```shell op=pauseAgent title="Pause the Warden"
br agent pause
```

```shell op=resumeAgent title="Resume it"
br agent resume
```

## Next steps {#next}

<!-- next -->
- [Verify and roll back](/docs/verify/): See what happens after a change applies
- [Changes and the change list](/docs/changes/): Check which changes may apply unattended
- [Policy and cohort reference](/docs/policy/): Read the rest of the file
- [Agent threat model](/docs/agent-security/): Review why the envelope holds
