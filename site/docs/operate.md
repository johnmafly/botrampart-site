---
title: Run it day to day
nav: Run it day to day
group: User guide
order: 22
description: The day-to-day jobs with the Warden, each with its click or command: approve a change, read a case, explain a decision, set the envelope, pause, revert.
lede: Do each day-to-day job with the Warden in one click or one command: approve a change, read a case, answer a customer, set what it does alone, pause it, and undo a change.
---

Each section below is one job, with the exact click or command and what you see afterwards. The pages under [The Warden](/docs/agent/) explain why each step works the way it does.

## The first 14 days {#first-days}

1. **Day 0: install.** Run [Autoinstall](/docs/autoinstall/). The Warden reads your stack, prices your routes into path classes, writes the first policy file and starts in observe mode: every request is decided and logged, nothing is enforced.
2. **Days 1 to 14: let it learn.** Leave `level: explain` in the policy file. The Warden builds a baseline per cohort and works every case at L0: each case file says what it would have changed, and nothing reaches traffic.
3. **Read what it filed.** Open the inbox once a day and read the cases as in [Read a case](#read-case). Mark the drafts you would have approved.
4. **Move to L1.** When its drafts match what you would have done, set `level: approve` and publish. From then on the Warden drafts and you approve.

```shell op=listCases title="See what the Warden filed"
br cases list
```

## Approve a change in Slack {#approve}

At L1 every drafted change arrives as one message in the channel you gave the Warden's Slack app.

<!-- @slack-approval -->

1. Read the sentence, then the three lines under it: the typed change, the simulation on the last 24 hours, and the two tests.
2. Click one of the four choices.
3. Read the second message: the policy version, the approver and the workflow run.

The four choices:

- **Approve for 60 min** publishes the change with the expiry it was drafted with.
- **Approve and keep** publishes it without an expiry.
- **Reject** closes the draft. Nothing is applied.
- **Open the case** shows the whole case file in the console.

If nobody clicks, nothing changes. The same decision from [a terminal](/docs/mcp/#changes):

```shell op=decideChange title="Approve or reject from the CLI"
br changes approve chg_0214_1
br changes reject chg_0214_1
```

Only a person listed under `approvers` can approve or reject. [Autonomy and the envelope](/docs/autonomy/#approve) has the rules.

## Read a case {#read-case}

```shell op=listCases title="List cases, newest first"
br cases list
```

```shell op=getCase title="Open one case"
br cases show CASE-0214
```

<!-- @case-file -->

Read a case top to bottom. Each row is one stage: the first line says what happened and the mono line under it is the evidence. Before you trust a row, check its evidence: the queries and row counts under Investigate, the diff and the two tests under Draft, the approver under Apply. [Cases](/docs/cases/#anatomy) explains every part of the file.

## Answer "why was this person challenged?" {#why}

A visitor who meets a challenge sees a reference such as `BR-9Q2X`. When support passes it on, ask the Warden in Slack or the console, by that reference:

```text title="Slack: a question by reference (sample)"
Support     @BotRampart a customer quotes BR-9Q2X. Why were they challenged?

BotRampart  Rule risk-5, policy v15. The browser reported its automation flag (+4), and the
            session changed network five times in the hour (+2): risk 6. Its 34 requests came
            with pointer and key input, which this rule does not read. It was asked for the
            human check and has not passed it.
            query explain_decision · 4 rows · window 16:16–16:21 · policy v15
```

Sample conversation. Session BR-9Q2X is made up to show the format.

The answer names the rule, the policy version and the inputs, with the query it ran and the rows it read. It is filed as a case, so the next person who asks finds it: this one is CASE-0216 in [the inbox](/docs/cases/#inbox). Without the Warden, read the same record yourself:

```shell op=getDecision title="Look up the decision by its reference"
curl -H "Authorization: Bearer $BR_CONSOLE_TOKEN" \
  "https://core.internal:8787/v1/decisions/BR-9Q2X?include=answer"
```

## Set the envelope, and turn it on {#envelope}

The envelope is the list of changes the Warden may apply without waiting. It is off until you turn it on.

1. Run at L1 first. List the changes you decided, and note which types you approved every time.
2. In `botrampart.policy.yaml`, list only those types under `autonomy.envelope.allow`, each with its bounds. Keep `login` and `checkout` under `never`. [The envelope](/docs/autonomy/#envelope) shows the whole block.
3. Replay the edited policy against the last 24 hours with [`simulatePolicy`](/docs/api/#op-simulatePolicy).
4. Set the level and publish with [`putPolicy`](/docs/api/#op-putPolicy), like any other policy change.

```shell op=listChanges title="Step 1: show the changes and what you decided"
br changes show
```

```yaml op=putPolicy title="Step 4: botrampart.policy.yaml, with the envelope on"
autonomy:
  level: envelope
```

To turn it down again, set `level: approve` and publish. Changing this block is a policy change a person makes: the Warden cannot edit it.

## Pause and resume {#pause}

```shell op=pauseAgent title="Pause the Warden"
br agent pause
```

```shell op=getAgent title="Check its state"
br agent status
```

```shell op=resumeAgent title="Resume it"
br agent resume
```

Pausing cancels investigations in flight, and nothing is applied unattended. Drafts already waiting for a person stay where they are, temporary changes already applied still expire on time, and budgets, the challenge ladder and the policy file keep working. After a resume, cases that opened in the meantime are worked in order.

## Revert a change {#revert}

```shell op=revertChange title="Undo an applied change"
br changes revert chg_0214_1
```

In Slack, one word from a person in the change's thread does the same. Core's workflow takes that one change out and publishes the result as the next policy version; the SDKs pick it up at the next sync, 5 to 10 seconds later. [Verify and roll back](/docs/verify/#rollback) lists what else rolls a change back.

## Read the weekly pass {#weekly}

Once a week the Warden reads the whole policy against the last 30 days and reports in Slack and by email: what happened, rules that never fire, rules in `log` mode ready to enforce, and temporary changes that expired three times and are worth keeping. Each finding is a drift case with a drafted change.

```shell op=listCases title="List the open drift cases"
curl -H "Authorization: Bearer $BR_CONSOLE_TOKEN" \
  "https://core.internal:8787/v1/cases?type=drift&state=open"
```

1. Open each case and read its finding.
2. Approve the drafts you agree with, as in [Approve a change in Slack](#approve). A change that enforces a rule or removes an expiry is permanent, so a person always decides it.
3. Reject the rest. A rejected draft is recorded with who rejected it.

## After a harmful verdict {#harmful}

A harmful verdict means a harm test tripped: the change caught people. By the time you read about it, Core has already reverted the change, and unattended changes for that cohort are paused.

1. Open the case and read its Verify and Roll back rows: which test tripped, on which window, and the version that took the change out.
2. Check which cohorts are paused.
3. Decide what the envelope should have refused. Lower `max_sessions_affected` for that change, or move the path class under `never`, then simulate and publish.
4. Lift the pause from the case in the console once you have looked. Until then every draft for that cohort waits for a person, as at L1.

```shell op=getCase title="Step 1: open the case"
br cases show CASE-0031
```

```shell op=getAgent title="Step 2: see the paused cohorts"
br agent status
```

[After a harmful verdict](/docs/verify/#harmful) shows CASE-0031, the recorded case of a change that reverted itself.

## Next steps {#next}

<!-- next -->
- [The Warden](/docs/agent/): See the loop behind each job
- [Autonomy and the envelope](/docs/autonomy/): Read every line of the envelope
- [Verify and roll back](/docs/verify/): Learn how a verdict is reached
- [Self-hosting and operations](/docs/self-hosting/): Run Core, the lake and the Warden
- [MCP server and CLI](/docs/mcp/): Run every `br` command, and connect your own coding agent
- [Policy and cohort reference](/docs/policy/): Edit the file the Warden's changes land in
