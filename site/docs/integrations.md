---
title: Integrations
nav: Integrations
group: Developer guide
order: 32
description: How BotRampart fits your stack: SDKs, edge adapters, where Core runs, your bucket, Redis, model providers, logs, and where the Warden asks for approval.
lede: Connect BotRampart to what you already run, and to nothing you did not choose: your app, your edge, your bucket and your model provider.
---

BotRampart connects to your app, your edge, your bucket and your model provider, and to nothing you do not choose. Its agent, the Warden, meets your team where it already works: Slack first, then a pull request on the policy file or the console. Each section names one system and how BotRampart talks to it.

> [!TIP]
> Every integration point verifies the same `__br_s` cookie and speaks the same SDK routes, so moving from a backend SDK to an edge adapter keeps your policy unchanged.

## Integration points {#integration-points}

BotRampart runs where you choose in your own infrastructure, never behind a vendor proxy. Each option verifies the same `__br_s` cookie and speaks the same [SDK routes](/docs/sdk/#routes) and headers.

| Integration point | Where it runs | Code change in your app |
| --- | --- | --- |
| Node backend SDK (Express, Fastify, Next.js) | Inside your app process | Mount the SDK |
| Python backend SDK (Django) | Inside your app process | Add the middleware |
| Go backend SDK (`net/http`) | Inside your app process | Wrap your handler |
| Java backend SDK (Spring) | Inside your app process | Register the filter |
| Ruby backend SDK (Rails) | Inside your app process | Add the Rack middleware |
| PHP backend SDK (Laravel) | Inside your app process | Add the middleware |
| nginx module, including ingress-nginx | Your nginx, in front of your app | None |
| Cloudflare Worker | Your own Cloudflare account, in front of your origin | None |
| CloudFront (Lambda@Edge) | Your own AWS account, in front of your origin | None |
| iOS and Android SDKs | Inside your mobile app | Add the SDK |

An edge adapter verifies the cookie, charges the budget, applies your policy and serves `/_br` before the request reaches your origin, and syncs with Core like any app instance. [Autoinstall](/docs/autoinstall/) writes one prompt for your coding agent from the stack you pick, edge included.

## Your app {#frameworks}

The backend SDK runs inside your app, in front of your handlers, with the [settings](/docs/configuration/#backend) in Configuration. Whatever the framework, the integration is the same on the wire, and the [API reference](/docs/api/) defines all of it:

| The SDK | Spec |
| --- | --- |
| Serves the browser SDK and the challenge routes under `/_br` on your origin | [SDK routes](/docs/sdk/#routes) |
| Answers a protected route with a challenge (403) or a throttle (429), marked `BR-Challenge: v1` | [`ChallengeRequired`](/docs/api/#response-challengerequired), [`Throttled`](/docs/api/#response-throttled) |
| Sets `BR-Sid` and `BR-Decision` on every response that passes through it | [Response headers](/docs/sdk/#headers) |
| Reads and removes `BR-Cost` from your response | [`BR-Cost`](/docs/sdk/#br-cost) |
| Sends counters to Core every 5 to 10 seconds and keeps no aggregated metrics | [`syncInstance`](/docs/api/#op-syncInstance) |

## Where Core runs {#hosting}

| Target | What it uses |
| --- | --- |
| Cloudflare Workers | D1 for configuration with KV as read cache, SQLite-backed Durable Objects (one shard per site), R2, Queues and a Cron Trigger. Workers Paid starts at $5 a month with 10 million requests included.{{c:cf-workers-price}} |
| One container (Docker) | SQLite or Postgres, an SQLite file or Valkey, an in-process queue and a timer. Recommended: 256 MB of memory. |
| Kubernetes | The same container, from plain manifests. |
| OpenOrange | Rivet's Apache-2.0 runtime for Cloudflare Workers projects on Node.js in other clouds;{{c:oo-exists}} Core uses only the bindings it marks drop-in, so the same build runs in your own AWS, Google Cloud or Azure account. |

## Object storage {#storage}

The lake is any S3-compatible bucket: Cloudflare R2, Amazon S3, MinIO, Google Cloud Storage or Azure Blob. Core writes through the S3 API only; tables are Parquet, states and answers JSON, policy versions YAML. Keeping 1 TB on R2 costs about $15 a month at $0.015 per GB-month, with no egress charge.{{c:r2-price}}

The same bucket is the Warden's memory and its receipt. It reads four prefixes with a read-only key, and Core writes each case file under `cases/`, beside `decisions/`. The file named here is CASE-0214's. Sample data.

```text title="What the loop reads and writes in your bucket"
s3://acme-botrampart/br/v1/
  decisions/   every non-allow decision, with its rule and policy version      the Warden reads
  state_5m/    one state per five-minute window: the numbers and the bands     the Warden reads
  answers/     the decision model's typed answers                              the Warden reads
  policy/      every policy version, with its approver and its expiry          the Warden reads
  cases/       one file per case: cases/2026/11/16/CASE-0214.json              Core writes
```

Case files are JSON in an open format. They stay in your bucket when you stop using BotRampart, and anyone with read access can check the Warden's work without asking us.

## Shared budgets: Redis and Valkey {#store}

By default each app instance keeps budgets in memory and reconciles spend at each sync. Set the backend SDK's [`store`](/docs/configuration/#backend) to a Redis or Valkey client to make budgets exact across instances.

## Edge, CDN and access logs {#edge}

- **Log and strip the headers.** Every response through the SDK carries `BR-Sid` and `BR-Decision`. Log both at the edge and strip them before the response leaves; the [nginx example](/docs/configuration/#headers) does both. A path in your logs without `BR-Decision` is a route the SDK does not cover.
- **Cached pages.** The SDK never sets the cookie on a response marked publicly cacheable, so your CDN keeps caching it; the browser SDK starts the session through `/_br`.
- **The log pack.** Vector configurations for nginx, ingress-nginx, ALB, CloudFront and Cloudflare logs reduce each minute to rollups by site, key, prefix, path class and status class, and send them to Core, so the five-minute loop sees traffic that never reaches the SDK. Raw IPs, paths and the cookie never leave.

```http op=ingestRollups cap="One NDJSON line per rollup, as the log pack sends it"
POST /v1/ingest/rollups
Authorization: Bearer <ingest key>
Content-Type: application/x-ndjson

{"site":"site_123","minute":"2026-11-16T10:05","key":"7c1e09a4b2d3","prefix":"203.0.113.0/24","asn":"AS64512","path_class":"search","status_class":"2xx","n":41,"br_decision":"allow"}
```

## Decision-model providers {#models}

The five-minute loop talks to one interface, `decide(input, questions) → answers`, set with `BR_DECISION_PROVIDER`.

| Provider | Notes |
| --- | --- |
| Gemini Decision 1 | The default in the cloud. Google launched the Gemini Decisions API with Gemini Decision 1 on 11 November 2026{{c:gd-launch}} at $0.10 per million input tokens with no output charge;{{c:gd-price}} one site-level question every five minutes costs on the order of a few dollars a month (our estimate, at about 1,800 tokens a call). |
| OpenAI | `BR_DECISION_PROVIDER: openai`. |
| A self-hosted model | Nothing leaves your network. |
| `off` | The loop is off; everything else works. |

The Warden's own model is a second, separate setting: any tool-using model on your own key, or a local model. [Models and cost](/docs/models/) compares the two jobs, and [Configuration](/docs/configuration/#warden) has the settings.

The state the model sees follows Google's published guidance: numbers are compared in code and passed as named buckets,{{c:gd-guide-code}} and input is treated as untrusted.{{c:gd-guide-untrusted}}

## Where the Warden meets you {#agent}

A drafted change needs a person's yes. Slack is the first place it asks; a pull request on the policy file and the console are the others. Every surface ends in the same call, [`decideChange`](/docs/api/#op-decideChange), with that person's credential.

<!-- table: wide -->
| Surface | What arrives |
| --- | --- |
| Slack | One message: the sentence, the simulation, the two tests, and buttons to approve or reject. The app is one you create in your own workspace from a shipped manifest, over Socket Mode, so no inbound URL is exposed. Recorded as `via: slack`. |
| A pull request | The change as a diff against `botrampart.policy.yaml` in your repository. An approver's review is the approval. Recorded as `via: pull_request`. |
| The console | The case inbox, served by Core, with the case file beside the diff. Recorded as `via: console`. |
| A terminal | `br changes approve` and `br changes reject`. [MCP server and CLI](/docs/mcp/) has every command. Recorded as `via: cli`. |

What every surface sends:

```http op=decideChange title="MK approves in Slack (sample data)"
POST /v1/changes/chg_0214_1/decision
Authorization: Bearer <console token>

{ "decision": "approve", "keep": "temporary", "via": "slack" }
```

- **No answer means no change.** The draft waits, and your standing rules carry on.
- **Your coding agent.** `br mcp` serves the read tools and `draft_change` over MCP. It has no tool that approves.
- **Email.** The weekly pass arrives as a digest: spend, pass rates, refusals, rules that never fire and changes that expired.
- **Your model key.** The Warden runs on your own model key or a local model, and reads the lake through DuckDB with a read-only key.

Request economics is the floor under all of it. With Slack down, the Warden paused or its model unreachable, budgets, the challenge ladder and the policy file keep deciding every request.

## Traffic that carries no cookie {#no-cookie}

| Situation | What to do |
| --- | --- |
| Native mobile apps | The [mobile SDKs](/docs/sdk/#mobile) carry the session token in a header and pass challenges in the app, so the app spends a budget like a browser does. |
| Partner APIs and AI agents | Agents that sign their requests with Web Bot Auth are verified against their published keys; give a known agent its own budget with `allow(budget: agent)`. Partners with your own API key or signature get a rule before the over-budget rule. |
| Webhooks | Add a rule that allows requests authenticated by your own signature before the over-budget rule. |
| Search engines and monitoring | The default policy allows verified crawlers: `net.verified_bot in ['search_engine', 'monitoring']`. |
| WebSockets and streams | Verified at the upgrade, charged by connection time, re-verified on a timer. |
| An API on another origin | Set the cookie `Domain` for sibling subdomains, or send the token in a header for cross-origin calls. |

## Your own tests {#testing}

- Run CI and staging in `observe` mode, and assert on the `BR-Decision` header of your app's responses in your own tests, before the edge strips it.
- Replay a changed policy against production traffic with [`simulatePolicy`](/docs/api/#op-simulatePolicy) before every publish.
- Look up any decision a tester saw by its reference with [`getDecision`](/docs/api/#op-getDecision).

## Next steps {#where-next}

<!-- next -->
- [Autoinstall](/docs/autoinstall/): Write the prompt for your stack and your coding agent
- [Choose an integration](/docs/choose/): Compare a backend SDK, an edge adapter and a mobile SDK
- [Wire it in](/docs/wire/): Wire routes, headers and signals
- [MCP server and CLI](/docs/mcp/): Give your coding agent the read tools and `draft_change`
- [Configuration](/docs/configuration/): Set every option
- [Core settings](/docs/configuration/#core): Pick the decision-model provider
