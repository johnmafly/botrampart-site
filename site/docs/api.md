---
title: API reference
nav: API reference
group: Reference
order: 50
description: Every BotRampart HTTP operation and schema, generated from the OpenAPI spec: the SDK routes under /_br, the Core API, cases, changes and the Warden.
lede: Call every SDK route and Core endpoint from any language, with bodies, responses and examples: sessions, policy, decisions, cases, changes and the Warden's status. Generated from the OpenAPI spec on every build; a test fails when the two disagree.
---

The API reference covers both servers BotRampart speaks: the SDK routes under `/_br` on your origin and Core's API, where the loop's cases and changes live. It is generated from the spec each time the site builds.

## Make your first call {#quickstart}

Ask your app which tier the current session holds. The route is on your own origin and needs only the session cookie.

<!-- tabs: curl | JavaScript -->
```shell op=getSessionStatus title="Ask your app for the session's tier"
curl -s "https://app.example.com/_br/status" -H "Cookie: __br_s=$BR_SESSION"

{ "tier": 1, "expiresAt": 1794825300, "sessionEndsAt": 1795428300, "tierExpiresAt": {}, "identified": false }
```
```js op=getSessionStatus title="In the browser, from your own origin"
const status = await fetch("/_br/status").then((r) => r.json());
console.log(status.tier, status.expiresAt);
```
<!-- /tabs -->

Then read the loop from Core: the case inbox, one change with its receipt, and the Warden's status. Each takes a person's console token or an agent's read-only key. Sample data.

<!-- tabs: Cases | Changes | The Warden -->
```shell op=listCases title="The cases waiting for an answer"
curl -s -H "Authorization: Bearer $BR_CONSOLE_TOKEN" \
  "https://core.internal:8787/v1/cases?state=awaiting_approval"

{ "cases": [ {
    "id": "CASE-0217", "type": "attack",
    "title": "credential stuffing on /login · residential proxies",
    "state": "awaiting_approval", "stage": "draft",
    "classification": "attack", "verdict": null,
    "opened_at": "2026-11-19T03:10:00Z" } ],
  "next": null }
```
```shell op=getChange title="One change, abridged"
curl -s -H "Authorization: Bearer $BR_CONSOLE_TOKEN" \
  "https://core.internal:8787/v1/changes/chg_0214_1"

{ "id": "chg_0214_1", "case_id": "CASE-0214",
  "type": "lower_cohort_budget", "state": "reverted",
  "base_version": 12, "applied_version": 13,
  "expires_at": "2026-11-16T11:12:00Z",
  "reverted_version": 14, "revert_reason": "expiry" }
```
```shell op=getAgent title="The Warden's status, abridged"
curl -s -H "Authorization: Bearer $BR_CONSOLE_TOKEN" \
  "https://core.internal:8787/v1/agent"

{ "name": "the Warden", "state": "running", "level": "envelope",
  "model": { "source": "own_key", "name": "tool-model-1", "reachable": true },
  "credential": "agentKey", "open_cases": 2, "awaiting_approval": 1,
  "queued_cases": 0, "cases_today": 1, "paused_cohorts": [],
  "last_window": "2026-11-19T03:15:00Z" }
```
<!-- /tabs -->

> [!NOTE]
> The spec wins. Where any page and [spec/openapi.yaml](/spec/openapi.yaml) differ, the spec is the contract, and this reference is generated from it.

## Reading this reference {#reading}

- **Two servers.** SDK routes live under `/_br` on your own app origin; the browser and the browser SDK call them with the first-party cookie and nothing else. Core routes live on Core, `https://core.internal:8787` in the examples.
- **The loop.** Three groups carry it: [cases](#tag-core-cases) (`listCases`, `getCase`), [changes](#tag-core-changes) (`listChanges`, `getChange`, `draftChange`, `decideChange`, `revertChange`) and [the Warden](#tag-core-agent) (`getAgent`, `pauseAgent`, `resumeAgent`). `draftChange` compiles and simulates and never publishes.
- **Credentials.** SDK routes take none: the session travels in the cookie. Core takes a bearer token under one of four [schemes](#authentication): an [instance key](#security-instancekey) for sync, an [ingest key](#security-ingestkey) for the log pack, a person's [console token](#security-consoletoken), and an agent's read-only [agent key](#security-agentkey). Deciding or reverting a change and pausing or resuming the Warden take a console token only; an agent key gets 403. Core's workflow publishes with a credential of its own, which is not an API scheme and which no person or agent holds.
- **Errors.** Failures return `application/problem+json` ([`Problem`](#schema-Problem), RFC 9457) with `type`, `title` and `status`.
- **Protected routes.** Any route the backend SDK protects can answer with [`ChallengeRequired`](#response-challengerequired) (403) or [`Throttled`](#response-throttled) (429) instead of your app's response.
- **Anchors.** Operations are at `#op-<operationId>`, schemas at `#schema-<Name>`, headers at `#header-<name>`. They are stable.
- **Machine-readable.** The source is [spec/openapi.yaml](/spec/openapi.yaml); this page is also at [/docs/api.md](/docs/api.md).

<!-- @openapi -->

## Next steps {#where-next}

<!-- next -->
- [SDK reference](/docs/sdk/): Use the SDKs instead of raw HTTP
- [Policy reference](/docs/policy/): Write the policy `putPolicy` publishes
- [MCP server and CLI](/docs/mcp/): Run the case and change operations as `br` commands
- [Configuration](/docs/configuration/#credentials): Set credentials for Core
- [Wire it in](/docs/wire/): Wire routes and headers into your app
- [Architecture design](/docs/architecture/#sync): See sync in context
