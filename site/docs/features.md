---
title: Features
nav: Features
group: User guide
order: 21
description: What BotRampart does: the Warden's four jobs first, then what it runs on: detection, sessions and tiers, budgets, policy, the five-minute loop and privacy.
lede: See what BotRampart does for you: the Warden's four jobs first, then every part it runs on. Each feature links to the reference that defines it.
---

Each feature below says what it does and links to the reference that defines it. Use the page as a checklist when you compare BotRampart with what you run today.

> [!NOTE]
> The Community edition includes every feature on this page, the Warden and every level of autonomy included. The paid editions add the mark removal, single sign-on, support and hosting listed in the editions table.

## The Warden {#warden}

One agent, four jobs. The model plans. Code executes. You approve.

- **Install.** On day 0 the Warden reads your stack, prices your routes into path classes, writes the install steps and the first policy file, and starts in observe mode. [Autoinstall](/docs/autoinstall/).
- **Learn.** For the first 14 days it builds a baseline per cohort and works every case read-only, reporting what it would have done. [The first 14 days](/docs/operate/#first-days).
- **Defend.** It works each attack as a case through six stages: Detect, Investigate, Draft, Apply, Verify, Roll back. [The loop](/docs/agent/#loop).
- **Explain and tune.** It answers "why was this person challenged?" by reference, and once a week it reports rules that never fire, rules ready to enforce and expired changes worth keeping. [The weekly pass](/docs/playbooks/#weekly).

What each job leaves behind:

- **A case file for every incident.** The queries, the rows, the model's answer, the simulated effect, the policy version and who approved, under one id in your bucket. [Cases](/docs/cases/).
- **Typed changes, simulated first.** The Warden picks one change from a list of seven and fills in its parameters; Core compiles it and replays it on the last 24 hours before anyone sees it. [The change list](/docs/changes/#list).
- **Approval where you work.** One message in Slack, the case inbox in the console, a pull request on the policy file, or `br changes approve`. No answer means no change. [Approve a change](/docs/autonomy/#approve).
- **An envelope you write.** Limits in the policy file for what may apply without you: which changes, which path classes, how many sessions, for how long. Off until you turn it on. [The envelope](/docs/autonomy/#envelope).
- **Verification and automatic rollback.** Every change states a success test and a harm test before it applies. Code checks both afterwards and reverts what hurt people. [Verify and roll back](/docs/verify/).
- **Your model, your cap.** The Warden runs on your own model key or a local model, with caps on tool calls, tokens, time, cases a day and model spend a month. [Models and cost](/docs/models/).
- **An off switch that leaves you defended.** `br agent pause` stops the Warden; everything below this section keeps deciding every request. [Pause it](/docs/agent/#pause).

It can raise a bot's price. It cannot lock a person out: the Warden never blocks or allows a client.

The rest of this page is what the Warden runs on. Each part is complete alone.

## Detection {#detection}

- **Browser risk signals.** The browser SDK reports the automation flag, interaction counts and how long the proof-of-work took; the server checks them and the policy reads them as `signals.*` fields, such as `signals.automation_flag`. [Signals](/docs/sdk/#signals).
- **Abnormal behaviour.** A session that makes 30 requests with no input, solves a proof-of-work implausibly fast, changes network often or spends far beyond its budget raises its risk score. [Risk score](/docs/policy/#risk-score).
- **Signed agents.** AI agents that sign their requests with Web Bot Auth are verified against the agent's published key, so your policy can let a known agent through on its own budget. [Traffic that carries no cookie](/docs/integrations/#no-cookie).
- **A bot-detection benchmark.** Runs BotRampart against headless Chrome, Playwright, Puppeteer and AI browser agents, with people as the control. The [home page](/#benchmark) and the [console](/dashboard/#benchmark) show it, with its sample figures labelled beside the grid.
- **No fingerprinting.** No canvas, WebGL or audio fingerprints, font lists or stable device identifiers, in any mode. [Data kept](/docs/security/#data).

## Sessions and challenges {#sessions}

- **One first-party session cookie.** `__br_s`, set `HttpOnly` by your server and signed with your site key. A 30-minute token renewed on use, inside a session of at most seven days. No device fingerprint. [Token reference](/docs/architecture/#token).
- **Automatic escalation.** A session that runs out of credit is asked for the next tier whose grant is still worth having (`challenge(next_tier)`), so challenges climb on their own and stop as soon as a person passes one. [Actions](/docs/policy/#actions).
- **A challenge ladder.** Tier 0 (provisional), tier 1 (invisible proof-of-work), tier 2 (a human check that works with a keyboard and a screen reader) and tier 3 step-up: an email link, sign-in or passkey, an image puzzle, or a third-party widget, always with a non-visual method. [Tiers](/docs/overview/#session).
- **Memory-hard proof-of-work.** 16 to 50 small puzzles solved in a Web Worker: PBKDF2 through the browser's native crypto, Argon2id through WebAssembly where memory allows, plain SHA-256 as fallback. Difficulty is set by the server from risk, never from what the client says. [`PowChallenge`](/docs/api/#schema-PowChallenge).
- **Automatic retry.** The browser SDK wraps `fetch` and `XMLHttpRequest`: when a response is a challenge, it runs the challenge and retries the request once. [Browser SDK](/docs/sdk/#browser).

## Budgets and prices {#budgets}

- **Path classes with prices.** Static files cost 0, a page 1, search 5, a login attempt 10, checkout 20 by default; you name the classes and set the prices. [Path classes](/docs/policy/#path-classes).
- **After-the-fact pricing.** Report a response's true cost in `BR-Cost` and the SDK settles the difference from the path class's cost. [`BR-Cost`](/docs/sdk/#br-cost).
- **Refill and burst.** A session regains 20 units a minute up to 300; signed-in sessions refill three times faster and are also capped per account. [Budget fields](/docs/policy/#budget).
- **Shrinking grants and a daily ceiling.** Each repeat pass of a tier within 24 hours buys half the previous one, so one session can spend at most 35,363 units a day with tiers 0 to 2, and 47,175 with step-up. [The ceiling](/docs/overview/#ceiling).
- **Mint buckets.** New sessions are counted per IP, prefix, ASN and TLS fingerprint family; pressure raises the price of a new session, and established or signed-in sessions are exempt. [Mint](/docs/policy/#mint).

## Policy {#policy}

- **One versioned file per site.** YAML in Git, editable in the console; every save is a new version. Rules are evaluated in order and the first match wins. [Policy reference](/docs/policy/).
- **CEL conditions, compiled once.** Core type-checks each rule and compiles it to a typed condition tree that every SDK evaluates with the same small interpreter and one conformance suite. [`ConditionTree`](/docs/api/#schema-ConditionTree).
- **Dry runs.** Any rule can run in `log` mode before it enforces, and a whole install starts in observe mode. [Rule modes](/docs/policy/#rules).
- **Simulation.** Replay a policy against the last 24 hours of traffic before publishing, with the share of sessions it would challenge and the signed-in sessions it would affect. [`simulatePolicy`](/docs/api/#op-simulatePolicy).
- **Immutable versions and rollback.** Publishing creates a version SDKs pick up at the next sync; rollback is publishing the previous one. [`putPolicy`](/docs/api/#op-putPolicy).
- **A visible risk scorecard.** `risk.score` from 0 to 10 is a list of lines in the same file, every line editable. [Risk score](/docs/policy/#risk-score).

## Site-wide defense {#site-wide}

- **The five-minute loop.** Core compares each cohort with its own baseline for that hour of the week and asks a decision model four typed questions about named bands. [The loop](/docs/architecture/#loop).
- **Rules on model answers.** Rules read the model's `ai.*` fields like any other field: stage one in `log` mode, then let it enforce. The model can raise a price or lower a budget, never block or allow. [Directives](/docs/policy/#directives).
- **A deterministic tripwire.** A site-wide jump in spend publishes a directive within one sync interval, before the next window.
- **Edge coverage.** The Vector log pack reduces nginx, ingress-nginx, ALB, CloudFront and Cloudflare logs to per-minute rollups and sends them to Core's [`ingestRollups`](/docs/api/#op-ingestRollups), so the loop sees traffic that never reaches the SDK. [The log pack](/docs/integrations/#edge).

## Explanations and operations {#explain}

- **A reference on every refusal.** Each non-allow decision gets a reference such as `BR-7F3K2Q`, shown to the visitor and logged with the rule, policy version, budget, cost and model answer. [`getDecision`](/docs/api/#op-getDecision).
- **Answers from your own log.** The Warden explains a decision by its reference, shows a session's timeline, replays a policy and answers named metrics and read-only SQL, in Slack, the console and email, with the query and rows attached. [The nine tools](/docs/playbooks/#tools).
- **The console.** Open on the case inbox, then edit policy and path costs, watch live budgets, search decisions, manage keys and read the audit log, served by Core. Every edit publishes a new version with its approver. [The console](/dashboard/) opens with sample data.
- **The CLI.** `br` generates install files, checks an install, replays a session against a policy and rotates keys. `br cases`, `br changes` and `br agent` read cases, decide changes and pause the Warden, and [`br mcp`](/docs/mcp/) gives your own coding agent the read tools and `draft_change`.
- **Access-log headers.** `BR-Sid` and `BR-Decision` on every response for your edge to log and strip. [Headers](/docs/api/#headers).

## Install anywhere {#install}

- **Backend SDKs.** Node (Express, Fastify, Next.js), Python (Django), Go, Java (Spring), Ruby (Rails) and PHP (Laravel), all on one wire contract and one conformance suite. [SDK reference](/docs/sdk/#packages).
- **Edge adapters.** The nginx module (with ingress-nginx), a Cloudflare Worker and CloudFront Lambda@Edge protect your app with no code change. [Integration points](/docs/integrations/#integration-points).
- **Mobile SDKs.** iOS and Android apps carry the same session token and pass the same challenges. [Mobile SDKs](/docs/sdk/#mobile).
- **Autoinstall.** One prompt for your coding agent: [Autoinstall](/autoinstall/) writes it for the stack you pick. [Autoinstall guide](/docs/autoinstall/).

## Privacy controls {#privacy}

- **Three signal modes.** `standard`, `minimal` or `off`. Never, in any mode: canvas, WebGL or audio fingerprints, font lists, stable device identifiers, keystroke content, or pointer coordinates outside the challenge widget. [Signals](/docs/sdk/#signals).
- **Hashes, not identifiers.** The lake keeps a hash of the session ID, a keyed hash of the login ID, and networks as prefix, ASN and country. [Data kept](/docs/security/#data).
- **Your bucket.** Every record lands in storage you own, in open formats. [Data layout](/docs/architecture/#lake).

## Editions {#editions}

| Edition | Runs | What it adds |
| --- | --- | --- |
| Community | Self-hosted | Every part: SDKs, edge adapters, Core, challenge tiers 0 to 3, budgets, the decision loop, the log pack, the Warden with every level of autonomy, the console. "Protected by BotRampart" on challenge pages. Free. |
| White-label | Self-hosted | The official signed build with the mark removed, your own theme on challenge pages, a private issue tracker, a licence file that works offline. |
| Enterprise | Self-hosted | White-label plus single sign-on, roles and audit export, multi-site high-availability Core, support with a response time, and a commercial licence in place of AGPL. |
| Cloud | Hosted | Core and the Warden run for you on Cloudflare; the SDKs still run in your app, with no proxy. Billed by protected session; blocked and failed traffic is never billed. |

A feature that reaches Community stays there, and Community builds with the commercial directory deleted. Prices for every edition are on [Own it](/own/#editions).

## Next steps {#where-next}

<!-- next -->
- [The Warden](/docs/agent/): See the agent work one case from start to finish
- [Overview and concepts](/docs/overview/): See how the features fit together
- [Quickstart](/docs/getting-started/): Run the engine from source in five minutes
- [Policy reference](/docs/policy/): Read the policy that drives every feature
- [Security model](/docs/security/#data): Check the data each feature keeps
- [Integrations](/docs/integrations/#integration-points): Find the integration for your stack
