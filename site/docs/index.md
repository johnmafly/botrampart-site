---
title: BotRampart docs
nav: Docs home
group: Get started
order: 0
description: Bot defense run by an agent, the Warden. See it work a case, run the engine from source in five minutes, then look up any route or policy field.
lede: Hand bot defense to an agent you can check. See the Warden work a case, run the engine from source in five minutes, then look up any route or policy field.
---

```shell title="Run it now"
git clone https://github.com/johnmafly/botrampart-site.git
cd botrampart-site && npm test
```

<!-- @agent-card -->

## Pick your goal {#goals}

<!-- cards -->
- [See the Warden work a case](/docs/agent/): Six stages from the first sign to a change that undoes itself, and who acts in each.
- [Read a case file](/docs/cases/): What it saw, what it concluded, what changed and who approved, under one id.
- [Set what it does alone](/docs/autonomy/): It asks every time by default. The envelope in your policy file bounds the rest.
- [Run the quickstart](/docs/getting-started/): Clone, test, benchmark and charge a session yourself. Five minutes, Node.js only.
- [Hand it to your coding agent](/docs/autoinstall/): Pick your stack and copy one prompt. You read every step before it runs.
- [Choose where it runs](/docs/choose/): Inside your app or at your edge, always in your own infrastructure.
- [Write and test a policy](/docs/policy/): Path costs, budgets and rules, replayed against real traffic before you publish.
- [Look up a route or schema](/docs/api/): Every operation, generated from the OpenAPI spec on each build.

## What BotRampart is {#what}

BotRampart is open-source bot defense run by an agent. BotRampart's agent, the Warden, watches your traffic, investigates each attack, writes the policy change, tests it on yesterday's traffic, ships it when you say yes, checks that it worked and undoes it if it did not, all on your own servers.

The model plans. Code executes. You approve. Underneath, the foundations decide every request inside your app: detection signals and the risk score, the challenge ladder, budgets and path prices, the policy file and the decision log in your own bucket. They are complete alone, so the site stays defended with the Warden paused.

## All pages {#pages}

| Section | Pages |
| --- | --- |
| Get started | [Quickstart, 5 min](/docs/getting-started/), [Autoinstall](/docs/autoinstall/), [Docs for coding agents](/docs/coding-agents/) |
| The Warden | [The Warden](/docs/agent/), [Cases](/docs/cases/), [Playbooks](/docs/playbooks/), [Changes and the change list](/docs/changes/), [Autonomy and the envelope](/docs/autonomy/), [Verify and roll back](/docs/verify/), [Models and cost](/docs/models/), [Agent threat model](/docs/agent-security/) |
| User guide | [Overview and concepts](/docs/overview/), [Features](/docs/features/), [Run it day to day](/docs/operate/), [Self-hosting and operations](/docs/self-hosting/), [Security model](/docs/security/) |
| Developer guide | [Choose how to integrate](/docs/choose/), [Wire it in](/docs/wire/), [Integrations](/docs/integrations/), [Configuration](/docs/configuration/) |
| Architecture | [Architecture design](/docs/architecture/), [Inside BotRampart](/docs/inside/) |
| Reference | [API reference](/docs/api/), [SDK reference](/docs/sdk/), [Policy and cohort reference](/docs/policy/) |
| More | [FAQ](/docs/faq/), [Changelog](/docs/changelog/) |

## For coding agents and tools {#agents}

- [llms.txt](/docs/llms.txt) indexes every page with its Markdown address and opens with how an agent should use the docs.
- [llms-full.txt](/docs/llms-full.txt) is the whole guide as one text file.
- Every page is Markdown at its address plus `.md`, such as [/docs/api.md](/docs/api.md). **View as Markdown** and **Copy page** sit at the top of each page.
- The wire contract is [spec/openapi.yaml](/spec/openapi.yaml). The [API reference](/docs/api/) is generated from it, and a test fails the build when the two drift apart.

[Docs for coding agents](/docs/coding-agents/) has the prompt, the headers and the rules.

## Conventions {#conventions}

- **Stable anchors.** Every heading has an explicit id, such as [/docs/policy/#rules](/docs/policy/#rules). A test fails when a published anchor disappears without a recorded new home.
- **The spec wins.** Where a page and [the spec](/spec/openapi.yaml) differ, the spec is the contract.
- **Sourced figures.** Every figure from someone else carries a numbered source with the quoted words it rests on; the full ledger is [claims.yaml](https://github.com/johnmafly/botrampart-site/blob/main/claims.yaml). Our own estimates say they are estimates and show their arithmetic.
- **Defaults are defaults.** Numbers such as path costs, grants and mint limits are the default policy. You change them in your policy file.
