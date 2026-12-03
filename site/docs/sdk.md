---
title: SDK reference
nav: SDK reference
group: Reference
order: 51
description: What BotRampart's SDKs expose: the /_br routes, headers, br.identify, challenges and signals, and what they do for the loop: cohorts, overrides and counters.
lede: Look up everything the SDKs do, in your app, at your edge, in your mobile app and in the browser. Each part links to its HTTP exchange, and one section covers what the SDK does for the loop the Warden runs.
---

The SDKs are how BotRampart runs in your app, at your edge, in your mobile app and in the browser. This page lists what each one exposes on the wire, linked to the matching operation in the API reference. The SDK decides every request locally, with no call to Core and no call to a model; [The SDK and the loop](#loop) covers what it does for the Warden's changes.

## Set it up in three steps {#quickstart}

1. Mount the backend SDK in front of your handlers, in observe mode, with the [settings](/docs/configuration/#backend) in Configuration.
2. Add the [script tag](#script-tag) to your layout.
3. Log and strip `BR-Sid` and `BR-Decision` at your edge.

Then ask the browser SDK for the session's tier:

```js op=getSessionStatus title="In the browser"
const { tier, expiresAt } = await br.status();
```

> [!TIP]
> With `autoRetry` on, the browser SDK runs a challenge and retries the request once, so most apps never handle a `403` themselves.

## Packages {#packages}

| SDK | Runs | Licence |
| --- | --- | --- |
| Backend SDK for Node | Express, Fastify and Next.js, inside your app process; mounts the [SDK routes](#routes) under `/_br` on your own origin | Apache-2.0 |
| Backend SDK for Python | Django middleware, inside your app process | Apache-2.0 |
| Backend SDK for Go | `net/http` middleware, inside your app process | Apache-2.0 |
| Backend SDK for Java | A Spring filter, inside your app process | Apache-2.0 |
| Backend SDK for Ruby | Rack middleware for Rails, inside your app process | Apache-2.0 |
| Backend SDK for PHP | Laravel middleware, inside your app process | Apache-2.0 |
| Edge adapters | The nginx module (with ingress-nginx), a Cloudflare Worker and CloudFront Lambda@Edge, in front of your app; each mounts the same routes | Apache-2.0 |
| Mobile SDKs | iOS and Android apps; see [Mobile SDKs](#mobile) | Apache-2.0 |
| Browser SDK, `@botrampart/browser` | The visitor's browser, served by the backend SDK from your own origin at `/_br/sdk.js` | Apache-2.0 |

The SDKs and the routes they mount are open source under Apache-2.0. Every backend SDK and edge adapter speaks the same routes and headers, so this page applies to each of them. The browser SDK is a versioned, immutable file served from your origin, with a published integrity hash and a signed release; no third-party domain serves the code your visitors run.

Every SDK evaluates the policy's compiled [condition trees](/docs/api/#schema-ConditionTree) with the same small interpreter and is checked by one conformance suite.

## Backend SDK {#backend}

The backend SDK sits in your process in front of your handlers. Its settings are in [Configuration](/docs/configuration/#backend).

### What it keeps {#keeps}

The backend SDK is kept light so it never slows your app: it holds each live session's budget and a short buffer of counters that it sends to Core with [`syncInstance`](/docs/api/#op-syncInstance) every 5 to 10 seconds, then drops. It keeps no aggregated visitor metrics, baselines or history; Core builds those, and the decision log lives in your bucket.

### Routes the backend SDK mounts {#routes}

| Route | Operation | Called by |
| --- | --- | --- |
| `GET /_br/sdk.js` | [`getSdkScript`](/docs/api/#op-getSdkScript) | The script tag |
| `GET /_br/challenge` | [`getChallenge`](/docs/api/#op-getChallenge) | The browser SDK, for a puzzle or a widget URL |
| `POST /_br/redeem` | [`redeemChallenge`](/docs/api/#op-redeemChallenge) | The browser SDK, with a solution or an attestation |
| `POST /_br/signals` | [`postSignals`](/docs/api/#op-postSignals) | The browser SDK, once per session and per challenge |
| `GET /_br/status` | [`getSessionStatus`](/docs/api/#op-getSessionStatus) | `br.status()` |

It also calls Core: [`syncInstance`](/docs/api/#op-syncInstance) every 5 to 10 seconds, and verifies tier 2 and 3 attestations with Core's public keys from [`getKeys`](/docs/api/#op-getKeys).

### Protected routes {#protected}

Any route the backend SDK protects can answer with a challenge ([`ChallengeRequired`](/docs/api/#response-challengerequired), 403) or a throttle ([`Throttled`](/docs/api/#response-throttled), 429) instead of your app's response. Both carry the header [`BR-Challenge: v1`](/docs/api/#header-br-challenge); the body is in [Handling challenges yourself](#challenges).

### Response headers {#headers}

| Header | Set by | Meaning |
| --- | --- | --- |
| [`BR-Sid`](/docs/api/#header-br-sid) | The SDK, on every response that passes through it | The first 12 hex characters of SHA-256 of the session ID, never the ID itself. |
| [`BR-Decision`](/docs/api/#header-br-decision) | The SDK, on every response that passes through it | The decision for this request: `allow`, `log`, `challenge:pow`, `challenge:human`, `challenge:step_up`, `throttle`, `block` or `degrade`. `challenge:step_up` marks a tier 3 method. |
| [`BR-Cost`](#br-cost) | Your app, on its own response | The request's actual cost in units. |

Your edge logs `BR-Sid` and `BR-Decision` and strips them before the response leaves; the [nginx example](/docs/configuration/#headers) does both.

### `BR-Cost` {#br-cost}

For responses whose cost is only known afterwards (a report, an export), set `BR-Cost` on your response. The SDK charges the difference from the path class's cost and removes the header.

```js cap="Settle the true cost of an export"
res.set("BR-Cost", String(rowsExported / 100));
```

### `br.identify` {#identify}

Attaches your user's login ID to the session once they authenticate. BotRampart stores only a keyed hash of it, `HMAC-SHA256(site_uid_key, login ID)`, as the session's [`uid`](/docs/api/#schema-UidHash). Signed-in sessions refill at the policy's `identified_multiplier` (3 in the default policy), are exempt from network mint pressure, and their spend is also summed per account up to `account_ceiling_per_hour`, so one account cannot fan out over many cookies.

## The SDK and the loop {#loop}

The Warden never sits in the request path, and the SDK never calls it. What reaches the SDK from the loop is data in the policy it already syncs: `ai.*` fields with an expiry, and entries under `overrides`. The SDK does five things for the loop.

### It decides locally {#local}

Every decision is made in your process from the cookie, the local budget and the last synced policy, with no network call. [The benchmark](/docs/getting-started/#bench) in the quickstart times that path on your own machine. No request waits on Core, and none waits on a model. The model never blocks or allows a client; a rule in your policy does, and the SDK evaluates it.

### Cohort resolution {#cohorts}

A change can name a cohort, such as `new-sessions/hosting`. The SDK resolves a session's cohort from two things it already holds, and applies a cohort's entry only to sessions inside it. A cohort name is `<session age>/<network class>`:

<!-- table: wide -->
| Part | Name | The SDK reads | Matches |
| --- | --- | --- | --- |
| Session age | `new-sessions` | `session.age`, from the cookie | Sessions under 10 minutes old (`session_age: under_10m`) |
| Session age | `established` | The same | Sessions over 10 minutes old (`session_age: over_10m`) |
| Network class | `hosting` | `net.asn_class` of the address | Hosting networks |
| Network class | `consumer-broadband` | The same | Consumer broadband networks (`consumer_broadband`) |
| Network class | `mobile` | The same | Mobile networks |
| Network class | `other` | The same | Every other network |

Two ages and four classes make eight cohort names. The schema is [`CohortName`](/docs/api/#schema-CohortName); any other name is refused when a change is compiled, so it never reaches the SDK.

### Overrides and their expiry {#overrides}

A temporary change is one entry under `overrides` in the policy. This is the entry policy v13 carries for CASE-0214. Sample data.

```yaml op=putPolicy title="Policy v13: the entry the SDK applies"
overrides:
  - change: chg_0214_1
    cohort: new-sessions/hosting
    path_class: search
    budget_factor: 0.5
    expires_at: "2026-11-16T11:12:00Z"
```

<!-- table: wide -->
| Key | What the SDK does while the entry is in force |
| --- | --- |
| `change` | Nothing: it is the id of the change that put the entry there, for the log. |
| `cohort` | Applies the entry only to sessions in this cohort. Without it, to every session. |
| `path_class` | Applies the entry only to requests in this path class. |
| `budget_factor` | Lets the cohort spend this share of the proof-of-work grant on the path class. Past it, a request there meets the next challenge. At 0.5 and a grant of 300, that is 150 units. |
| `min_tier` | Asks the cohort for this tier before the path class. |
| `cost` | Charges this many units for a request to the path class. |
| `expires_at` | Stops applying the entry at this time, by the SDK's own clock. |

A change is published in steps, and `rollout` on the version says which one it is at. At `log` the SDK records what the entry would do and acts on nothing. At `share` it applies the entry to that share of the cohort. At `enforced` it applies it to all of the cohort.

The expiry is enforced where the decision is made. If Core cannot be reached to publish the revert, the entry is still dropped at `expires_at`, within the same 60 seconds of clock tolerance as the cookie. An entry never raises a session's budget and never names a client: unattended, a change can raise a bot's price. It cannot lock a person out.

### `policy_version` on every decision {#policy-version}

Each instance reports the version it enforces in every [`syncInstance`](/docs/api/#op-syncInstance) call, and every decision record carries the version that decided it:

```http op=getDecision title="A decision names its policy version"
GET /v1/decisions/BR-7F3K2Q

{ "ref": "BR-7F3K2Q", "ts": "2026-11-16T10:02:41Z",
  "action": "challenge", "tier": "human", "rule_id": "over-budget",
  "policy_version": 12, "credits": 3, "cost": 5, "path_class": "search" }
```

That number is how Verify knows which windows to read. Windows are five minutes each, counted from the moment a version goes live, and a decision under v13 is evidence about v13's change and nothing else.

### The counters behind the five test metrics {#counters}

A change declares a success test and a harm test before it is applied. Code evaluates both afterwards, over counters the SDK already sends. The SDK sends counts and events, never a judgement.

<!-- table: wide -->
| Metric | What it measures | Counters the SDK sends |
| --- | --- | --- |
| `cohort.spend_vs_baseline` | The cohort's spend on the path class, over its baseline for that hour of the week. | `cost` per session and path class in each sync ([`SessionCounter`](/docs/api/#schema-SessionCounter)) |
| `human_check.pass_rate` | Human checks passed out of those shown, among sessions that send input events. | `challenge_issued` and `challenge_passed` events with `tier: human` ([`DecisionEvent`](/docs/api/#schema-DecisionEvent)), and `input_events` from [signals](#signals) |
| `signed_in.challenged_share` | Signed-in sessions shown any challenge, out of all signed-in sessions. | `challenge_issued` events, and the `uid` hash [`br.identify`](#identify) attaches |
| `complaints.by_reference` | Decision references quoted back to support or in Slack. | The `ref` on every refusal. Core counts each one a person quotes. |
| `priced_paths.completion_rate` | Requests to priced paths that get your app's answer, out of those made, among sessions that send input events. | `n` and `s2xx` per session and path class in each sync, for every class that costs units |

The test grammar is in the [policy reference](/docs/policy/#tests). No model is asked whether a change worked.

## Browser SDK {#browser}

### Script tag {#script-tag}

```html op=getSdkScript cap="Your page template"
<script src="/_br/sdk.js" data-site="site_123" async></script>
```

[`getSdkScript`](/docs/api/#op-getSdkScript) serves the version bundled with the backend SDK; add `?v=1.0.0` to pin one. The response carries `Cache-Control: public, max-age=31536000, immutable`, an `ETag` and `BR-SDK-Integrity`, the Subresource Integrity hash of the published release. Its settings are in [Configuration](/docs/configuration/#browser).

### Methods {#methods}

| Method | Does |
| --- | --- |
| `br.status()` | The session's tier and expiries, from [`GET /_br/status`](/docs/api/#op-getSessionStatus) ([`SessionStatus`](/docs/api/#schema-SessionStatus)). The HttpOnly cookie itself is never readable by page scripts. |

```js op=getSessionStatus cap="The same exchange over HTTP, from your own origin"
await fetch("/_br/status").then((r) => r.json());
// { "tier": 1, "expiresAt": 1794825300, "sessionEndsAt": 1795428300, "tierExpiresAt": {}, "identified": false }
```

### Handling challenges yourself {#challenges}

With `autoRetry`, the browser SDK keys on `BR-Challenge`, runs the challenge and retries the original request once when the body's `retry` is `true`. If you handle responses yourself, a protected route answers `403` (or `429` with `Retry-After` for a throttle) with the header `BR-Challenge: v1` and this body:

```http op=getChallenge cap="Challenge response from any protected route"
HTTP/1.1 403 Forbidden
BR-Challenge: v1
Content-Type: application/json

{ "botrampart": { "v": 1, "action": "challenge", "tier": "human", "ref": "BR-7F3K2Q",
                  "url": "/_br/challenge?c=eyJ0IjoiaHVtYW4ifQ.c2ln", "retry": true } }
```

Fetch `url`: for tier 1 it returns a signed puzzle, for tiers 2 and 3 a widget URL. The solution or the widget's attestation goes to `/_br/redeem`:

```http op=redeemChallenge cap="Redeem a solved puzzle"
POST /_br/redeem
Content-Type: application/json

{ "type": "pow", "challenge": { "id": "ch_9Qx2LmT4vB7sK1aZ", "alg": "pbkdf2-sha256", "puzzles": 16, "...": "..." },
  "solutions": [4121, 977, 15003, 2210, 6431, 88, 3190, 7712, 504, 12880, 2999, 431, 9027, 1666, 5120, 7003],
  "solve_ms": 286 }

200 OK
Set-Cookie: __br_s=br1.…; Path=/; Secure; HttpOnly; SameSite=Lax
{ "ok": true, "tier": 1, "granted": 300, "credits": 300, "expires_at": 1794825300 }
```

A page navigation gets a small HTML interstitial instead, which loads the same challenge and shows the reference so the visitor can quote it to your support team. That page carries the "Protected by BotRampart" mark in the Community edition.

### Signals {#signals}

| Mode | Collected |
| --- | --- |
| `standard` | Counts of pointer, touch and key events; time to first input; focus and visibility changes; proof-of-work solve time; viewport size class; the automation flag browsers expose. |
| `minimal` | Proof-of-work solve time and one "any input seen" flag. |
| `off` | Nothing beyond the proof-of-work solution. |
| Never, in any mode | Canvas, WebGL or audio fingerprints, font lists, stable device identifiers, keystroke content, pointer coordinates outside the challenge widget. |

```http op=postSignals cap="Sent once per session and per challenge"
POST /_br/signals
{ "mode": "standard", "input_events": 14, "pointer_events": 9, "touch_events": 0, "key_events": 5,
  "first_input_ms": 1840, "automation_flag": false, "viewport_class": "desktop", "pow_solve_ms": 286 }
```

The server checks signals; the policy reads them as `signals.*` fields, such as `signals.automation_flag`.

## Mobile SDKs {#mobile}

The iOS and Android SDKs protect your native app's calls to your API with the same budgets and rules as the browser. Each one:

- **Carries the session token.** It stores the signed token in the platform's secure storage and sends it in a request header, since an app has no cookie jar shared with your site.
- **Solves the proof-of-work natively.** The same signed puzzle from [`getChallenge`](/docs/api/#op-getChallenge), solved off the main thread and redeemed at [`/_br/redeem`](/docs/api/#op-redeemChallenge).
- **Presents challenges in the app.** A human check or step-up method opens in a native sheet, and the original call retries once, like `autoRetry` in the browser.
- **Reports the same signals.** The `standard`, `minimal` and `off` modes collect the same counts and never collect device identifiers.

## Next steps {#where-next}

<!-- next -->
- [Configuration](/docs/configuration/#backend): Set every option for each SDK
- [Policy reference](/docs/policy/#overrides): Read every key of an override and the test grammar
- [Verify and roll back](/docs/verify/): See how the counters become a verdict
- [API reference](/docs/api/): Read the HTTP exchange behind each route
- [Policy reference](/docs/policy/#fields): Write rules on `signals.*` fields
- [Choose an integration](/docs/choose/): Pick a backend SDK, an edge adapter or a mobile SDK
- [Wire it in](/docs/wire/): Wire the SDK into your app
