---
title: The Warden
nav: The Warden
group: The Warden
order: 10
description: BotRampart's agent, the Warden: its four jobs, the six stages it works every case through, who decides at each level, and the seven rules it keeps.
lede: Hand the daily work of bot defense to an agent you can check. The Warden investigates every attack, writes the fix, tests it on yesterday's traffic and ships it when you say yes. Then it checks its own work, and undoes it if real people got caught.
---

BotRampart is open-source bot defense run by an agent, on your own servers. This page covers the Warden's four jobs, the six stages it works every case through, who decides at each level, and the seven rules it keeps.

**The model plans. Code executes. You approve.**

<!-- @loop -->

- **It does the work.** One agent, four jobs: it installs itself into your stack, learns your traffic, works every attack as a case and explains any decision.
- **It shows the work.** Every case is a file: the queries, the rows, the model's answer, the simulated effect, the policy version and who approved.
- **It can be undone, and undoes itself.** Every change is simulated before, verified after and reversible. A change it applied alone expires by itself.
- **It is yours.** Open source, in your infrastructure, on your model key or a local model, with a complete defense underneath that works with the Warden paused.

The [Warden's product page](/agent/) plays the same case through the six stages and shows where you work with it.

## One agent, four jobs {#jobs}

| Job | When | What the Warden does | Runs on |
| --- | --- | --- | --- |
| Install | Day 0 | Reads your stack, prices your routes into path classes, writes the install plan and the first policy file, and starts in observe mode. | [Autoinstall](/docs/autoinstall/) |
| Learn | Days 1 to 14 | Builds a baseline per cohort. Works every case at L0 and reports what it would have done, so thresholds and trust are set on your traffic before anything acts. | Observe mode, rules in `log` mode |
| Defend | Always | Works each case through the six stages below. | The five-minute loop, its tools, `simulatePolicy`, Core's workflow |
| Explain and tune | On demand, and weekly | Answers "why was this person challenged" by reference. Sends a weekly pass: what happened, rules that never fire, rules ready to enforce, and expired changes worth keeping. | Its read tools, the decision log |

## The loop, stage by stage {#loop}

Every case moves through the same six stages. The Warden's model works in two of them, Investigate and Draft. Code does the other four, including every step that touches traffic.

| Stage | Who acts | What happens | Guardrail |
| --- | --- | --- | --- |
| Detect | Code + the decision model | The SDK, mint buckets and the tripwire act on each request. Every five minutes Core bands the window and asks the decision model four typed questions. A case opens when two windows agree, when a visitor's reference is quoted, or when a harm signal trips. | One open case per cohort and intent, and a daily cap on cases. |
| Investigate | The Warden, read-only | Runs the fixed [playbook](/docs/playbooks/) for the case type: named queries, a comparison with baseline, a lookup of earlier cases, then a classification. | A read-only key. Named queries before SQL. Caps on tool calls, tokens and time. |
| Draft | The Warden drafts, code compiles and simulates | The Warden picks one change from a [typed list](/docs/changes/#list) and fills in its parameters. Core compiles it, simulates it on the last 24 hours and attaches the result. | A change that does not compile, or that touches more sessions than the limit, never reaches a person. |
| Apply | You, or your envelope | At L1 a named person approves in Slack, the console or a pull request. At L2 Core applies a change that fits [the envelope you wrote](/docs/autonomy/#envelope). Core's workflow publishes the new policy version in steps: log, a share of the cohort, then enforce. | The Warden holds no write credential. No answer means no change. |
| Verify | Code | Core checks the change's harm tests on every five-minute window and its success test after a set number of windows: did people get hurt, and did it work. | Arithmetic over the decision log. The Warden only writes the sentence that reports it. |
| Roll back | Code, automatic | On a failed harm test, on expiry, or on one word from a person. Rolling back takes that one change out and publishes the result as the next version. | A harmful verdict pauses unattended changes for that cohort until a person looks. |

## One case, start to finish {#case}

A case is one incident from first sign to close, under an id you can paste anywhere. This one took 22 minutes from detection at 10:05 to a verified fix at 10:27.

<!-- @case-file -->

[Cases](/docs/cases/) explains each part of the file and how to read one from the command line.

## Replay it yourself {#replay}

The case above is computed, not written. The repository holds the loop as code in `site/assets/caseloop.mjs` and three recorded cases beside it. A replay reads the model's typed answers from the recording and runs everything code does over them: compile, simulate, the envelope check, apply, verify and roll back. No model is called and nothing is sent anywhere.

```shell title="Replay the three recorded cases"
npm run replay
npm run replay -- case-0217
npm run replay -- case-0031
```

- `case-0214` is the case above: approved by a person, verified, reverted at its expiry.
- `case-0217` is a change on `login`. It fits every number in the envelope and still [waits for a person](/docs/autonomy/#fits), because `login` always does.
- `case-0031` is a change the envelope applied that caught people. The harm test tripped on the second window and [the change reverted itself](/docs/verify/#harmful) 10 minutes after it went live.

The replay publishes each policy version in one step: it does not model the staged publish of the Apply stage. [The quickstart](/docs/getting-started/) clones the repository; `npm run replay -- --json` prints the whole case as JSON.

## Who decides {#ladder}

The Warden starts read-only and earns each step. You set the level in [the policy file](/docs/autonomy/).

<!-- table: wide -->
| Level | What the Warden does | What reaches your traffic |
| --- | --- | --- |
| L0 Explain | Answers questions and works every case, read-only. Reports what it would have done. | Nothing from the Warden. |
| L1 Approve, the default | Drafts each change with its simulation. A named person approves in Slack, the console or a pull request on the policy file. | Only what a person approved. If nobody answers, nothing applies and your standing rules carry on. |
| L2 Envelope, off until you turn it on | Applies a drafted change without waiting, only when it fits limits you wrote: which changes, which path classes, how many sessions, for how long. | Temporary changes that revert by themselves. Each one is reported. |

Nothing the Warden applies alone is permanent. A temporary change that keeps proving itself becomes a draft to make it permanent, and a person approves that.

> [!NOTE]
> The model never blocks or allows a client, at any level. Unattended, the Warden can raise a path's price, lower a cohort's budget or raise a challenge tier to proof-of-work. It can raise a bot's price. It cannot lock a person out.

## Seven rules {#rules}

1. **The model plans; code executes.** The Warden holds a read-only key. The only things it writes are a finding or a draft on a case, and neither reaches traffic. Core's workflow publishes a policy with a separate credential, from a typed change the code has compiled and simulated. No model output is ever executed as written.
2. **Never in the request path.** The SDK decides in microseconds with no network call. The Warden works beside your traffic, on five-minute state.
3. **A short list of things it may do alone.** Unattended: raise a path's price, lower a cohort's budget, raise a challenge tier for a cohort to proof-of-work, add a rule in `log` mode. Never unattended: block or allow a client, delete a rule, touch keys, change signal or privacy modes, edit its own envelope.
4. **Simulated before, verified after.** Every change states its success test and its harm test before it is applied, and the same code checks both afterwards.
5. **Everything unattended expires.** A change the Warden applied alone has a time limit and reverts unless a person keeps it.
6. **Closed inputs.** The model sees bands, hashes and class names, never text a visitor typed. [Models and cost](/docs/models/#call) lists exactly what a model call contains.
7. **An off switch that leaves you defended.** Pause the Warden from Slack or the CLI. Investigations in flight are cancelled and nothing is applied unattended; budgets, the challenge ladder and the policy file keep working.

## Foundations {#foundations}

The Warden stands on the parts of BotRampart that decide every request. They are complete alone: with the Warden paused or its model down, they still defend the site.

| Foundation | What the Warden does with it |
| --- | --- |
| [Detection signals and the risk score](/docs/features/#detection) | The evidence a case cites: here is what it saw. |
| [The challenge ladder](/docs/overview/#session) | Its graduated responses, least intrusive first. It asks for the smallest proof that works. |
| [Budgets and path prices](/docs/overview/#economics) | The dial it turns, and the floor that holds without it. |
| [The policy file](/docs/policy/) | Its output and your veto. Its changes arrive as a diff you can read, edit and revert. |
| [The decision log in your bucket](/docs/architecture/#lake) | Its memory and the receipt. Check its work without asking us. |
| [The five-minute loop](/docs/overview/#loop) | Its watch: the cheap, constant look that opens cases. |

## Where you work with it {#interfaces}

- **Slack.** Approvals and answers arrive where your team already is. One click on a plain sentence approves a change.
- **The console.** The case inbox comes first, the counters second.
- **A pull request.** Every change is a diff against the policy file in Git, so you can review it like code.
- **The CLI and the MCP server.** `br cases`, `br changes` and `br agent` read cases and decide changes from a terminal. `br mcp` starts the MCP server over stdio, so your own coding agent can investigate and draft. Approval stays with a person.
- **Your model.** The Warden runs on your own model key or a local model. [Models and cost](/docs/models/) has the rule and the caps.

## Pause it {#pause}

One command stops the Warden and leaves the site defended. Investigations in flight are cancelled, no draft is written and nothing is applied unattended. Drafts already waiting for a person stay where they are, temporary changes already applied still expire on time, and the foundations keep deciding every request. Pausing takes a person's credential: the Warden's key cannot call it.

```shell op=pauseAgent title="Pause the Warden"
br agent pause
```

```shell op=getAgent title="See what it is doing"
br agent status
```

```shell op=resumeAgent title="Start it again"
br agent resume
```

## Next steps {#next}

<!-- next -->
- [Cases](/docs/cases/): Read a case file and the inbox
- [Changes and the change list](/docs/changes/): See what it may change
- [Autonomy and the envelope](/docs/autonomy/): Set how much it does alone
- [Verify and roll back](/docs/verify/): Check that a change worked
- [Agent threat model](/docs/agent-security/): Review what it can reach
