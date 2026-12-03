---
title: Architecture design
nav: Architecture design
group: Architecture
order: 40
description: BotRampart in three layers, with every component, the four credentials, the request, loop and case data flows, the workflow and the failure modes.
lede: Start every deployment or security review from one map: three layers, each component and where it runs, who holds which credential, and what still decides requests when a part is down.
---

BotRampart is open-source bot defense run by an agent, on your own servers. This page is its map: the three layers, every component and where it runs, the four credentials, the three data flows, the workflow that moves a change, and what happens when a part fails.

> [!TIP]
> Neither Core nor the Warden is in the request path. When either is down, your app keeps verifying tokens and charging budgets on the last synced policy.

## Three layers {#layers}

![BotRampart in three layers. Layer one, what you meet: the Warden and its cases, reached in Slack, the console, a pull request, and the CLI and MCP server, where a person's credential decides. Layer two, what moves a change: Core's workflow compiles, simulates, applies in steps, verifies and reverts; it is code, the only writer of policy versions, under a separate credential. Layer three, what everything runs on: signals and the risk score, the challenge ladder, budgets and path prices, mint buckets, the policy file and the decision log; complete alone, with no network call per request, in your bucket. An approval goes down from layer one and a case file comes up; a policy version goes down from layer two and the decision log comes up.](/assets/docs/warden-layers.svg "Three layers. Each one works without the layer above it.")

<!-- table: wide -->
| Layer | What is in it | Who acts | Without the layer above |
| --- | --- | --- | --- |
| What you meet | The Warden and its cases, in Slack, the console, a pull request, and the CLI and MCP server. | The Warden's model investigates and drafts. You approve. | This is the top layer. |
| What moves a change | Core's workflow: compile, simulate, apply in steps, verify, revert, expire. Deterministic, logged, and the only writer of policy versions. | Code. | With the Warden paused, it still publishes what a person writes, and it still verifies, reverts and expires what is already applied. |
| What everything runs on | Signals and the risk score, the challenge ladder, budgets and path prices, mint buckets, the policy file and the decision log. | Code, inside your app. | Complete alone: with Core down, the SDK keeps deciding every request on the last synced policy. |

**The model plans. Code executes. You approve.** The model works only in the top layer, and only on two of the six stages: Investigate and Draft. [The Warden](/docs/agent/#loop) has the loop stage by stage.

## Components {#components}

| Component | Does | Runs | Licence |
| --- | --- | --- | --- |
| Browser SDK `@botrampart/browser` | Solves proof-of-work in a Web Worker, collects interaction counts, renders challenges, retries a request after one. Size budget: 15 kB compressed, no dependencies. | Visitor's browser, served from your origin | Apache-2.0 |
| Backend SDK, for Node, Python, Go, Java, Ruby and PHP | Issues and verifies the session token, keeps each live session's budget, evaluates policy, mounts `/_br`, sends counters to Core. Keeps no aggregated visitor metrics. | Inside your app process | Apache-2.0 |
| Edge adapters | The same work as the backend SDK, in front of your app: the nginx module (with ingress-nginx), a Cloudflare Worker, CloudFront Lambda@Edge. No code change in your app. | Your nginx, Cloudflare account or AWS account | Apache-2.0 |
| Mobile SDKs | Carry the session token in iOS and Android apps, solve the proof-of-work natively and present challenges in the app. | Your mobile app | Apache-2.0 |
| Core | Challenge service, sync API, hot rollups, replay cache, policy store, state builder, decision client, the case store and the workflow. | Cloudflare Workers, or one container | AGPL-3.0 |
| Core's workflow | Compiles and simulates a drafted change, checks it against the envelope, publishes policy versions, verifies them, reverts them and expires them. The only writer of policy versions. | Inside Core, under its own credential | AGPL-3.0 |
| Lake | Rollups, decisions, challenges, states, answers, directives, policy versions and case files. | Your R2, S3, MinIO, GCS or Azure Blob | Open formats |
| The Warden | Works every case: investigates with its read tools, files findings and drafts one typed change. Explains any decision by its reference. Slack, the console and email. | One container in your infrastructure, on your model key or a local model | AGPL-3.0 |
| Console | Opens on the case inbox. Edits policy and path costs; shows live budgets, decision search, keys and the audit log. Every edit publishes a new policy version. | Static app served by Core | AGPL-3.0 |
| CLI `br` | Generates install files, checks an install, replays a session against a policy, rotates keys. Reads cases, decides changes and pauses the Warden. `br mcp` starts the MCP server over stdio for your own coding agent. | Your machine or CI | Apache-2.0 |
| Log pack | Vector configurations for nginx, ingress-nginx, ALB, CloudFront and Cloudflare logs; cohort rollups for traffic that never reaches the SDK. | Vector in your infrastructure | Apache-2.0 |

![BotRampart system overview: the browser SDK talks to the backend SDK in your app over normal requests and the /_br routes; the backend SDK syncs with Core every 5 to 10 seconds; Core writes to the lake in your bucket and asks a decision model every five minutes; the Vector log pack sends edge rollups to Core; the Warden reads the lake read-only.](/assets/docs/system.svg "System overview. Solid lines are always on; the edge and the Vector log pack are optional.")

## Design principles {#principles}

- **No network call per request.** The backend SDK verifies the signed cookie and charges the budget in memory. Core is never in the request path, and neither is the Warden.
- **The model plans; code executes.** The Warden drafts a typed change. Core compiles it from its type and its checked parameters, so no model output is applied as written.
- **One writer.** Only Core's workflow publishes a policy version, under a credential the Warden never holds.
- **A light SDK.** The backend SDK holds only what the next request needs: each live session's budget and a short buffer of counters, which it sends to Core at each sync and then drops. It keeps no aggregated visitor metrics, baselines or history, so its memory and CPU stay flat as traffic grows. Rollups, baselines and cohorts are built in Core; history lives in your bucket.
- **Your data stays yours.** Logs, decisions, model answers and case files go to your bucket in open formats. Core holds only hot counters and policy.
- **Price, do not judge.** No component labels a client a bot. Rules turn spend, tier and signals into a price: more work, a human check or a wait.
- **The model never holds the gate.** The decision model's answers become expiring fields, and your rules decide what each field does. The Warden's changes are prices, budgets and tiers. Neither model blocks or allows a client.
- **Fail predictably.** If Core is down, the SDK keeps enforcing the last synced policy. If the SDK itself errors, each route fails open or closed as you choose. [Failure modes](#failure) lists the rest.

## Credentials {#credentials}

Four credentials separate reading, drafting, publishing and approving. No one of them does all four.

| Credential | Held by | Can | Cannot |
| --- | --- | --- | --- |
| The Warden's key (`agentKey`): read-only, scoped to `br/v1/` in the lake | The Warden. A second key of the same kind for `br mcp`, your own coding agent | Read decisions, states, policy versions, cases and changes. Write a finding or a draft onto a case | Publish a policy, approve, reject or revert a change, pause or resume the Warden: those calls answer 403 |
| Model key | The Warden's process, on your servers | Call your model provider, or a local model | Reach Core's policy routes |
| Workflow credential | Core's workflow | Publish a policy version from a compiled, typed change | Be read or used by the Warden; run model output as written |
| A person's credential (`consoleToken`) | The people who use the console, Slack and the CLI | Read cases, revert a change, pause and resume the Warden. Approve or reject a change, when listed under `approvers` | Be stood in for by the Warden's key |

Two more keys carry data, not decisions: each app instance syncs with its own instance key, and the Vector log pack writes rollups with an ingest key. [Agent threat model](/docs/agent-security/#reach) draws these boundaries, and [Security model](/docs/security/#boundaries) lists what crosses each one.

## The request path {#request-path}

Three flows carry everything: the request path, the five-minute loop and the case. The first never leaves your app. The second and third run beside your traffic.

Requests travel browser, edge, app server exactly as before. The backend SDK is a framework filter in your process, or an edge adapter in front of it, so every protected request goes through five steps before your handler runs:

![The request path: a request with the __br_s cookie is verified with HMAC-SHA256 in memory, priced by its path class, charged against the session budget, then your rules decide: allow, challenge (403 with BR-Challenge), throttle (429 with Retry-After) or block.](/assets/docs/request-path.svg "The request path inside your app. Nothing here calls Core.")

Vendors ship the same shape as a "server-side module". What BotRampart avoids is the network call per request that most of them make:

| Product | Server-side check | Documented failure behaviour |
| --- | --- | --- |
| Cloudflare Turnstile | POST the token to siteverify; valid 300 seconds, intended for single use{{c:ts-single-use}} | The integrator's choice |
| DataDome | Module sends request metadata to the Protection API | Missing response header: treated as allowed{{c:dd-protapi}} |
| HUMAN (Akamai EdgeWorker enforcer) | Decrypts its risk cookie; may call the Risk API | Risk API timeout, 1,000 ms by default, then the request passes{{c:human-timeout}} |
| Vercel BotID | `checkBotId()` on routes declared in the client | An undeclared route fails the check{{c:botid-undeclared}} |
| BotRampart | Verifies the cookie in memory; tier 2 attestations with Core's public key | Keeps enforcing the last synced policy; per-route open or closed if the SDK itself errors |

## The session token {#token}

```text cap="The __br_s cookie"
Set-Cookie: __br_s=br1.<payload>.<signature>; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=604800

payload (base64url JSON)
{ "v": 1, "sid": "k3Jv9s0QxT2mA7cR1uYb5w",       # 128 random bits, the only identifier
  "iat": 1794823500, "exp": 1794825300,          # 30-minute token, renewed on use
  "ses": 1795428300,                             # session ends after 7 days at most
  "tier": 1, "tx": { "2": 1794827100 },          # highest tier held, expiry of higher tiers
  "bind": { "ua": "chrome-131", "net": "AS64512" },  # soft binding: a mismatch drops to tier 0
  "uid": "9f2c4e1ab7d0", "kid": "s3" }           # keyed hash of login ID; signing key id

signature = HMAC-SHA256(site_secret[kid], "br1." + payload)
```

Soft binding records the browser family and the network's ASN. A mismatch does not block; it asks for a new proof-of-work. Binding to the exact IP would break mobile users who roam. A session seen from many networks in a short window raises its risk score. The full field list is the [`SessionTokenPayload`](/docs/api/#schema-SessionTokenPayload) schema.

## Sync {#sync}

The only regular conversation between your app and Core. Each instance posts counters and events every 5 to 10 seconds; Core answers with policy, directives, revocations and the combined mint pressure. No per-request record leaves your app, and session IDs travel as hashes.

```http op=syncInstance cap="One sync exchange"
POST /v1/sync
Authorization: Bearer <instance key>
{ "instance": "app-7d9f", "policy_version": 12, "since": 1794823300,
  "sessions": [ { "sid": "7c1e09a4b2d3", "path_class": "search", "n": 41, "cost": 205, "s2xx": 40, "s4xx": 1, "tier": 1, "credits": 12 } ],
  "events":   [ { "ts": 1794823361, "type": "decision", "ref": "BR-7F3K2Q", "action": "challenge", "tier": "human", "rule": "over-budget" } ],
  "mint":     [ { "key": "prefix:203.0.113.0/24", "n": 14 } ] }

200 OK
{ "policy": null,
  "directives": [ { "id": "d_01JD7KQ3M8", "match": { "asn_class": "hosting", "session_age": "under_10m", "path_class": "search" },
                    "set": { "ai.attack": 0.96, "ai.intent": "content_scraping", "ai.action": "human_check", "ai.confidence": 0.96 },
                    "answer": "a_01JD7KQ2ZP", "expires": 1794826800 } ],
  "revoked": [ "a41b77c2d9e0" ],
  "mint_pressure": [ { "key": "prefix:203.0.113.0/24", "multiplier": 4 } ],
  "spent": [ { "sid": "7c1e09a4b2d3", "total": 1240 } ],
  "next_sync_ms": 5000 }
```

With budgets in memory, spend across instances is reconciled at each sync, so overspend is bounded by one sync interval; a Redis or Valkey store makes it exact.

## The five-minute loop {#loop}

![The five-minute loop: app instances send counters every 5 to 10 seconds; Core merges them per cohort against each cohort's baseline for that hour of the week; the state carries named bands only; a decision model answers four typed questions; Core publishes directives with ai.* fields that expire within 60 minutes, delivered at the next sync.](/assets/docs/five-minute-loop.svg "The five-minute loop. The model's answers become fields; rules decide.")

Every five minutes Core builds a `br.state.v1` state for the site and for each cohort that drifts from its baseline: numbers for people and the Warden, and named bands that are the model's only input. It asks the decision model four typed questions and stores the answer unchanged as `br.answer.v1`. Answers become directives: `ai.*` fields for a cohort or session with an expiry of at most 60 minutes. A deterministic tripwire can publish a directive too, before the next window. The [policy reference](/docs/policy/#cohorts) lists every field.

When the decision model calls two windows in a row automated abuse with the same intent, Core opens a case. That is where the loop's short-lived directives hand over to a durable fix: [From a state to a case file](#case-flow) follows it.

## From a state to a case file {#case-flow}

A case is the durable record of one incident. Each stage writes what it did, and the evidence for it, to one file in your bucket.

![From a five-minute state to a case file, with the sample case CASE-0214: Core bands two five-minute windows and writes each state under state_5m; the decision model returns four typed answers, stored under answers as a_01JD7K; a case opens, and the Warden reads with a read-only key, files findings and drafts; Core compiles and simulates the draft into change chg_0214_1, a diff of six added lines; Core's workflow, the only writer, publishes policy v13 and later reverts it as v14. Every box writes to your bucket as it happens, and the case file sits at cases/2026/11/16/CASE-0214.json beside decisions.](/assets/docs/warden-case-flow.svg "CASE-0214 from its first state to its case file (sample data). Every box writes to your bucket; the file is yours to read without asking us.")

1. **A state.** Every five minutes Core writes the window's state: numbers for people, named bands for the model.
2. **An answer.** The decision model's four typed answers are stored unchanged, under an answer id.
3. **A case.** Two windows that agree open one case for that cohort and intent. A quoted reference, a harm signal, the weekly pass or a person's question open the other case types.
4. **Findings.** The Warden runs the case type's [playbook](/docs/playbooks/) with its read tools and files each finding with its queries, row counts and window.
5. **A change.** The Warden drafts one typed change. Core compiles it, simulates it on the last 24 hours and attaches the result and the two tests.
6. **A policy version.** After a person's yes, or a fit with the envelope, Core's workflow publishes the version. The SDKs pick it up at the next sync.
7. **A verdict.** Core checks the harm tests on every window and the success test after the set number of windows, writes the verdict, and reverts when a harm test trips or the expiry is reached.

[Cases](/docs/cases/) reads the finished file row by row, and [`npm run replay`](/docs/agent/#replay) runs these steps over a recorded case.

## The workflow {#workflow}

Core's workflow is the only path from a draft to traffic. It is code: the same input gives the same result, and every run is recorded on the policy versions it publishes. A change is always in one of five states:

<!-- table: wide -->
| From | What happens | To | Who acts |
| --- | --- | --- | --- |
| A draft | Core compiles it and simulates it on the last 24 hours. A draft that does not compile is dropped, and the case records why. | `awaiting_approval` | Code |
| `awaiting_approval` | A person listed under `approvers` approves it, or at L2 it fits the envelope. The workflow publishes the next policy version. | `applied` | You, or your envelope |
| `awaiting_approval` | A person rejects it. Nothing is published. | `rejected` | You |
| `applied` | A person makes a temporary change permanent. | `kept` | You |
| `applied` | A harm test trips, the expiry is reached, or a person reverts it. The workflow takes that one change out and publishes the next version. | `reverted` | Code, or you |

Nothing moves a change out of `awaiting_approval` except a person or the envelope: no answer means no change. The states are those of the [`Change`](/docs/api/#schema-Change) schema, and [Changes and the change list](/docs/changes/#path) walks the same path from the reader's side.

A run leaves its id on every version it publishes. In the sample case, run `w_8831` published the change and, an hour later, took it out:

```text cap="What run w_8831 left on the policy versions (sample data)"
v13  published 10:12 by core-workflow · approver mk via slack · change chg_0214_1 · case CASE-0214 · expires 11:12
v14  published 11:12 by core-workflow · reverts v13, change chg_0214_1, reason expiry
```

A version published by a revert names what it reverts and has no approver of its own: it restores content a person already approved. The expiry is stamped on the version as a time, so the SDK stops applying the change then even if Core is unreachable.

## The Warden {#agent}

The Warden is one container in your infrastructure. It calls your own model key or a local model, reads the lake through DuckDB with a key scoped read-only to `br/v1/`, and works beside your traffic on five-minute state. It has nine tools and none of them publishes: [Playbooks](/docs/playbooks/#tools) lists them with their guardrails. To every answer it attaches the query, row count, window, policy version and answer id.

In Slack it runs as an app you create in your own workspace from a shipped manifest, over Socket Mode, so no inbound URL is exposed. By email it sends scheduled digests and answers questions sent to its address. Your own coding agent reaches the same read tools and `draft_change` through the [MCP server](/docs/mcp/) that `br mcp` starts; approval stays with a person.

## Failure modes {#failure}

No part outside your app decides a request, so no failure below stops your site from being defended.

<!-- table: wide -->
| What fails | What stops | What still decides requests |
| --- | --- | --- |
| The Warden's model is down or slow | Cases queue. Nothing is drafted and nothing is applied unattended. | The SDK, on the current policy and the loop's directives. Changes already applied are still verified, reverted and expired by code. |
| The decision model is down | The five-minute loop publishes no new directives, and the last ones expire within the hour. The deterministic tripwire still fires. | The SDK: budgets, the challenge ladder, mint buckets and your rules. |
| Core is down | No sync: no new policy version, directive or revocation reaches the SDK, no case opens and no approval is recorded. Tier 2 cannot be served, so rules that need it fall back to throttle. | The SDK, on the last synced policy. A temporary change still stops at its stamped expiry. |
| The lake is unreachable | Nothing new is written to your bucket, and the Warden has no evidence to read, so investigations wait. Sync and the five-minute loop run from Core's hot store and carry on. | The SDK. The lake is never in the request path. |
| Slack is unreachable | Approval messages and answers do not arrive there. A draft waits: no answer means no change. | The SDK. Approve in the console, on the pull request, or with `br changes approve`. |
| The Warden is paused | Investigations in flight are cancelled, and nothing is applied unattended. Drafts already waiting for a person stay where they are. | The SDK and the foundations, complete alone. |

[Self-hosting](/docs/self-hosting/#failure) has the operator's view of the same failures.

## Core and its ports {#core}

Core's load follows sessions and sync ticks, not your request volume, because tokens are verified in your app. For a site with 100 million requests a month, our estimate is about 3 million calls to Core: 2.6 million syncs from 10 instances every 10 seconds, about 0.3 million for escalated challenges, and log rollup copies. That fits inside the 10 million requests the $5 Workers Paid plan includes.{{c:cf-workers-price}}

Core is written against Web-standard Request and Response on Hono, with storage behind small interfaces ("ports"), so the same code runs on Cloudflare and in one container:

| Need | Port | On Cloudflare | In one container |
| --- | --- | --- | --- |
| Configuration, keys, policy versions | `ConfigStore` | D1, KV as read cache | SQLite or Postgres |
| Hot rollups, baselines, replay cache, mint counters | `SiteShard` | SQLite-backed Durable Objects, one shard per site | SQLite file or Valkey |
| Lake writes | S3 API only | R2 | S3, MinIO, GCS |
| Ingest buffer | `enqueue(batch)` | Queues | In-process queue |
| Five-minute loop | `onWindowClose()` | Cron Trigger | Timer |
| Decision model | `DecisionProvider` | HTTPS | HTTPS or a local model |

Design rules: no storage write per request, no instance-field state in Durable Objects, idempotent consumers and windows, and no Analytics Engine or Pipelines. A third target is OpenOrange, an Apache-2.0 project from Rivet that runs Cloudflare Workers projects on Node.js in other clouds;{{c:oo-exists}} Core uses only the bindings it marks drop-in, so the same build can move into your own AWS, Google Cloud or Azure account. The plain container is the default self-hosted distribution because it has the fewest moving parts.

## Data layout {#lake}

```text cap="The lake, in your bucket"
s3://<your-bucket>/br/v1/
  session_rollup_1m/site=<id>/dt=2026-11-16/hour=10/part-*.parquet   # from the backend SDK, through Core
  challenges/site=<id>/dt=…/part-*.parquet                            # issued, passed, failed, solve time, tier
  decisions/site=<id>/dt=…/part-*.parquet                             # every non-allow decision, with its reference
  ui_signals/site=<id>/dt=…/part-*.parquet                            # one row per session and per challenge
  state_5m/site=<id>/dt=…/<window>-<scope>.json                       # the exact state, numbers and bands
  answers/site=<id>/dt=…/<answer_id>.json                             # the exact model answer and cache status
  directives/site=<id>/dt=…/part-*.parquet                            # what was published, when it expired
  policy/site=<id>/v000012.yaml                                       # immutable versions, with approver
  cases/2026/11/16/CASE-0214.json                                     # one file per case, beside decisions/
```

| Table | Key columns | Retention |
| --- | --- | --- |
| session_rollup_1m | minute, sid_hash, uid_hash, path_class, requests, cost, s2xx, s4xx, s5xx, tier, credits_end, prefix, asn, country | 90 days |
| decisions | ts, ref, sid_hash, action, tier, rule_id, policy_version, risk_score, credits, cost, path_class, ai_answer_id, outcome | 13 months |
| challenges | ts, sid_hash, tier, method, difficulty, solve_ms, result, grant | 13 months |
| ui_signals | sid_hash, event counts, first_input_ms, automation_flag, viewport_class | 30 days |

A case file holds the case's six-stage timeline, its findings with their queries and row counts, its changes and the indicators it saved: the [`Case`](/docs/api/#schema-Case) schema, as [`getCase`](/docs/api/#op-getCase) returns it. The lake holds a hash of the session ID and a keyed hash of the login ID, never the cookie. Networks are stored as prefix, ASN and country, not the address. Writing every minute makes many small files, so one scheduled job compacts each closed hour into one file per table and is the only writer.

## Decision-model contract {#decision-model}

Core sends the bands of a `br.state.v1` state as text with four typed questions, and stores the answer unchanged as `br.answer.v1`:

```json cap="br.answer.v1 (answers only)"
{ "attack":     { "type": "noul",   "noul": 0.96, "confidence": 0.96 },
  "risk_level": { "type": "score",  "score": 3.1, "confidence": 0.58 },
  "intent":     { "type": "choice", "choice": "content_scraping", "confidence": 0.88 },
  "action":     { "type": "choice", "choice": "human_check", "confidence": 0.64 } }
```

- **Inputs are closed.** Only named bands and enums, no identifiers, no strings a visitor wrote.
- **Outputs are fields.** `ai.*` with an expiry of at most 60 minutes. Rules act on them, so the model can raise a tier or lower a budget, never block or allow.
- **Hysteresis.** Escalate when two windows agree; step down after three calm windows.
- **Cache.** `sha256(site | scope | policy_version | questions_version | model | bands)`, one hour. A changed band is a new question.
- **Providers.** One interface, `decide(input, questions) → answers`: Gemini Decision 1 by default in the cloud, or a self-hosted model so nothing leaves the network.
- **Log first, then enforce.** A rule on an `ai.*` field runs in `log` mode until its thresholds match your traffic, then enforces like any other rule.

The full schemas are [`StateV1`](/docs/api/#schema-StateV1) and [`AnswerV1`](/docs/api/#schema-AnswerV1).

## Licences {#licences}

The SDKs, the edge adapters, the CLI and the log pack are Apache-2.0. Core, the Warden and the console are AGPL-3.0: Core runs as a separate service, so copyleft rarely touches your code, while a provider that hosts a modified Core must publish its changes. A commercial licence in place of AGPL is part of the [Enterprise edition](/own/#editions).

## Measured {#measured}

We measured the hot path on 18 November 2026: verifying the signed cookie and charging the budget in Node took about **1.79 µs** per request at the median and **2.58 µs** at the 99th percentile, over 300,000 requests across 10,000 sessions on an Apple M4 Pro Mac mini; a forged cookie was rejected.{{c:exp-verify}} The [benchmark and its output](https://github.com/johnmafly/botrampart-site/tree/main/experiments) are in the repository, and [the Quickstart](/docs/getting-started/#bench) shows how to run it. It measures the reference code, not a framework.

## Next steps {#where-next}

<!-- next -->
- [The Warden](/docs/agent/): Follow one case through the six stages
- [Inside BotRampart](/docs/inside/): Walk through the same parts step by step
- [Agent threat model](/docs/agent-security/): Review what each credential can reach
- [Self-hosting](/docs/self-hosting/): Run Core, the lake and the Warden
- [Choose an integration](/docs/choose/): Pick an integration point
