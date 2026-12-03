---
title: Agent threat model
nav: Agent threat model
group: The Warden
order: 17
description: The Warden's threat model for a security review: what each credential can reach, the threats that come with an agent, what stops each, and what remains.
lede: Give your security review the Warden's threat model: what it can reach, what it can never do, and what an attacker gains by trying to steer it.
---

An agent that defends a site is a new thing to attack. This page lists what the Warden holds, the ways it can be turned against you, and the control that answers each. The [Security model](/docs/security/) covers the rest of BotRampart.

## What each part can reach {#reach}

![The Warden's trust boundaries: the Warden runs on your servers with a read-only key to the lake and no write credential; it sends bands, hashes and class names to your model key or a local model; its typed draft goes to Core's workflow, which compiles, simulates, applies in steps, verifies and reverts, and is the only writer of policy versions, under a separate credential; a named person approves in Slack, the console or a pull request; decisions and cases are kept in your bucket.](/assets/docs/warden-trust.svg "Who holds which credential. The model's output crosses one line only, as a typed change that code compiles; nothing it writes is executed.")

| Credential | Held by | Can | Cannot |
| --- | --- | --- | --- |
| The Warden's key (`agentKey`): read-only, scoped to `br/v1/` in the lake | The Warden. A second key of the same kind for `br mcp`, your own coding agent | Read decisions, states, policy versions, cases and changes. Write a finding or a draft onto a case | Publish a policy, approve, reject or revert a change, pause or resume the Warden: those calls answer 403 |
| Model key | The Warden's process, on your servers | Call your model provider, or a local model | Reach Core's policy routes |
| Workflow credential | Core's workflow | Publish a policy version from a compiled, typed change | Be read or used by the Warden; run model output as written |
| A person's credential (`consoleToken`) | The people who use the console, Slack and the CLI | Read cases, revert a change, pause and resume the Warden. Approve or reject a change, when listed under `approvers` | Be stood in for by the Warden's key |

## Threats and controls {#threats}

<!-- table: wide -->
| Threat | How it works | What stops it |
| --- | --- | --- |
| Prompt injection through traffic | An attacker writes instructions where a model might read them: a path, a search term, a user agent. | Closed inputs: the model sees bands, hashes and class names, never text a visitor typed. No write credential. Changes are typed and compiled by code. The Warden cannot edit its envelope. |
| Mitigation as the attack | Traffic is shaped to look like an attack from real users' networks, so the defender raises friction for everyone. | Established and signed-in sessions are exempt from every unattended change. The envelope caps the sessions a change may affect. Harm tests watch people, not bots, and revert the change. |
| The Warden hurts real users | A wrong change challenges customers at checkout. | Unattended changes are prices, budgets and proof-of-work only. Every change is simulated first, applied in steps, judged against a harm test stated beforehand, reverted automatically and expires. `login` and `checkout` stay outside the envelope. |
| The model bill as a target | An attacker provokes case after case to spend your model budget. | One open case per cohort and intent. `cases_per_day` and `model_usd_per_month` cap the site. Each playbook caps tool calls, tokens and time. |
| Data leaving your network | Investigation context is sent to a hosted model. | The call holds bands, hashes and class names only. A local model keeps all of it inside. [Models and cost](/docs/models/#call) lists exactly what a call contains. |
| A stolen Warden key | Someone takes the Warden's credential. | The key reads. The only things it writes are a finding or a draft on a case, and neither reaches traffic. Publishing, approving, rejecting, reverting, pausing and resuming answer 403. |
| A forged approval | An agent, or a person who is not an approver, tries to say yes. | Deciding a change takes the credential of a person listed under `approvers`. The MCP server has no tool that approves. |
| The model is down, slow or wrong | An outage, or a bad answer. | The model is never in the request path. Cases queue and nothing applies. A wrong classification is a draft a person rejects, or at L2 a temporary change the harm test reverts. |

Stored log text can carry instructions aimed at a model, which is why the inputs are closed and why the model holds no write credential. [The Security model](/docs/security/#model-agent) cites the study behind that choice.

## What it can never do {#never}

At any level, with any envelope:

- Block or allow a client.
- Delete a rule.
- Read or change keys.
- Change signal or privacy modes.
- Edit its own envelope, or approve its own change.
- Publish a policy version. Core's workflow is the only writer.

## Closed inputs {#inputs}

The Warden reads the lake, and the lake holds no text a visitor typed: paths become your path class names, user agents a browser family, and networks a prefix, an ASN and a country. A question a person asks in Slack is part of a question case; the visitor's reference in it is looked up by code. [What a model call contains](/docs/models/#call) is the full list, and the list of what never appears in one.

## The off switch {#off}

Pausing the Warden cancels investigations in flight; no draft is written and nothing is applied unattended. Drafts already waiting for a person stay where they are. Budgets, the challenge ladder and the policy file keep working, and temporary changes already applied still expire and revert on time. Pausing takes a person's credential.

```shell op=pauseAgent title="Pause the Warden"
br agent pause
```

```shell op=pauseAgent title="The same over HTTP"
curl -X POST -H "Authorization: Bearer $BR_CONSOLE_TOKEN" \
  "https://core.internal:8787/v1/agent/pause"
```

## What remains {#remains}

- **A model can still be wrong.** At L1 that costs a person the time to read and reject a draft. At L2 it costs the affected sessions a higher price or a proof-of-work, for no longer than the expiry, until the harm test or the clock reverts it.
- **An approver can still approve a bad change.** The simulation, the two tests and the expiry are shown before the click, and verify still runs afterwards.
- **A hosted model sees the bands.** They carry no visitor text and no identifiers, and a local model removes the question.

## Next steps {#next}

<!-- next -->
- [Security model](/docs/security/): Review the rest of BotRampart
- [Autonomy and the envelope](/docs/autonomy/): Read the limits on unattended action
- [Models and cost](/docs/models/#call): See exactly what a model call contains
- [Verify and roll back](/docs/verify/): See how harm is caught and undone
