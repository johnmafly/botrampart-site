---
title: Security model
nav: Security model
group: User guide
order: 24
description: BotRampart's security model: trust boundaries, the signed session token, data kept and never collected, model guardrails, induced friction and what remains.
lede: Give your security review what it asks for: what BotRampart trusts, what it signs, what it keeps, and which threats remain after every control is in place.
---

This page is for security and privacy reviewers: what crosses each boundary, how the session token is signed, what is kept and what is never collected, and what an attacker can still do.

> [!WARNING]
> A stolen site secret lets someone mint session tokens until you rotate it. Keep `br_keys` in your secret store and rotate after any exposure.

## Trust boundaries {#boundaries}

| Boundary | What crosses it | Protection |
| --- | --- | --- |
| Browser to your app | Requests with the `__br_s` cookie; challenge solutions; interaction counts | The cookie is `HttpOnly`, signed with your site key and checked in memory. Puzzles are signed, expire and are single-use. Signals are checked on the server. |
| Your app to Core | Per-session counters with hashed session IDs, decision events, mint counts | An instance key per deployment. No per-request record and no cookie leave your app. |
| Core to the lake | Rollups, decisions, states, answers, directives, policy versions | A writer credential for your own bucket. |
| Core to the decision model | Named bands from a state, and four typed questions | No identifiers and no text a visitor wrote. A self-hosted model keeps it inside your network. |
| The Warden to the lake | Read-only queries | A key scoped read-only to `br/v1/`; the Warden inherits the asking person's role. |
| The Warden to its model | Bands, hashes and class names from a case | No text a visitor typed. Your own model key, or a local model that keeps it inside your network. |
| The Warden to Core | A finding or a draft on a case | The Warden's key is read-only: publishing, approving, rejecting, reverting, pausing and resuming answer 403. |
| Your coding agent to Core, through `br mcp` | Reads of cases, changes and decisions; a draft on a case | An agent key, read-only: deciding, reverting, pausing and resuming answer 403. |
| Console, Slack and CLI to Core | Policy reads, edits and publishes, decision lookups, approvals | A person's role-scoped console token: viewer to read, admin to publish, and a place under `approvers` to approve a change. Single sign-on in the Enterprise edition. |
| Edge to Core | Per-minute rollups from the Vector log pack | An ingest key that can only write rollups. No raw IP, path or cookie leaves the edge. |

## The session token {#token}

- **Format.** `br1.<payload>.<signature>`, where signature is `HMAC-SHA256(site_secret[kid], "br1." + payload)`. Alternatively Core signs tokens with Ed25519, at one Core call per new session.
- **One identifier.** `sid` is 128 random bits. There is no device fingerprint.
- **Short life.** The token lives 30 minutes and renews on use, inside a session of at most seven days, so a revoked session stops within half an hour even on an instance that missed a sync.
- **Soft binding.** The token records the browser family and the network's ASN. A mismatch drops the session to tier 0 and asks for a new proof-of-work; it does not block, so roaming phones keep working.
- **Not readable by scripts.** The cookie is `HttpOnly; Secure; SameSite=Lax`, and it is a bearer credential that must never reach a log: the SDK exposes `BR-Sid`, a 12-character hash, for logging instead.

## Challenges and attestations {#challenges}

- **Proof-of-work** ([`PowChallenge`](/docs/api/#schema-PowChallenge)) is issued by the backend SDK and signed with the site secret, expires in 120 seconds, is bound to the network prefix and browser family, and its salt is single-use in a replay cache. Difficulty comes from the server's view of risk and mint pressure, never from the client.
- **Human checks and step-up methods** are scored or verified by Core (a third-party widget's token and an email code included), which returns an Ed25519-signed attestation the backend SDK verifies with Core's public keys ([`getKeys`](/docs/api/#op-getKeys)); the browser redeems it at `/_br/redeem`.
- **Accessibility.** The human check works with a keyboard and a screen reader, and every step-up configuration offers at least one method that needs no puzzle. WCAG 2.2 success criterion 3.3.8 does not allow a cognitive test in an authentication step without an alternative or a mechanism to help.{{c:wcag-338}}

## Data kept, and never collected {#data}

| Kept | Where | Form |
| --- | --- | --- |
| Session ID | Lake | A hash; `BR-Sid` is its first 12 hex characters |
| Login ID | Token and lake | A keyed hash, `HMAC-SHA256(site_uid_key, userId)` |
| Network | Lake | Prefix, ASN and country, never the address |
| Interaction signals | Lake, 30 days | Event counts, timings and flags |
| Decisions and challenges | Lake, 13 months | Rule, policy version, budget, cost, outcome |

Never collected, in any signal mode: canvas, WebGL or audio fingerprints, font lists, stable device identifiers, keystroke content, or pointer coordinates outside the challenge widget. Every record stays in your bucket.

For EU sites, run the browser SDK with `signals: "minimal"` or `"off"` and document the cookie as a security measure. France's regulator says anti-robot measures whose sole purpose is securing the site or its sign-in need no consent;{{c:cnil-antibot}} the cookie and signals must then be used for nothing else. This is an engineering reading, not legal advice.

## The decision model and the Warden {#model-agent}

- **Closed inputs.** The model sees named bands and enums only: no identifiers and no text a visitor wrote. Paths become your class names and user agents a browser family.
- **Fields, not verdicts.** Answers become `ai.*` fields with an expiry of at most 60 minutes. Your rules act on those fields, so the model can raise a tier or lower a budget, never block or allow; rules hold the gate.
- **Clamped baselines.** Baselines are clamped so traffic cannot walk them up quickly.
- **A read-only Warden.** It queries the lake with a read-only key through named queries and capped SQL (one SELECT, with row, size and time limits), and attaches the query and rows to every answer. Its drafts are typed changes that Core compiles. They publish only when a named person approves them, or when they fit an envelope a person wrote, under a separate credential the Warden never holds.

That separation matters because stored log text can carry instructions aimed at a model: injected log entries steered LLM log analysis up to 88.2% of the time in one 2026 study.{{c:loginject}}

An agent that defends a site is itself something to attack. [Agent threat model](/docs/agent-security/) lists those threats one by one: what each credential can reach, what the Warden can never do, and what remains.

## Induced friction {#induced-friction}

The newest attack on a defense that acts by itself is to use the mitigation as the attack. An attacker shapes traffic so it looks like abuse coming from the networks your real users are on, and waits for the defender to raise friction for everyone. The damage is done by the defense: customers meet challenges, and some leave.

BotRampart answers it at five points:

1. **People already on the site are exempt.** Established and signed-in sessions are outside every unattended change, as they are outside the mint buckets.
2. **The response is a price, not a block.** Unattended, the Warden can raise a path's price, lower a cohort's budget or raise a tier to an invisible proof-of-work. A visible human check always needs a person, and no change blocks a client.
3. **The envelope caps the reach.** A change that the simulation shows touching more sessions than `max_sessions_affected`, or any signed-in session past `max_signed_in_affected`, waits for a person. `login` and `checkout` are never touched unattended.
4. **Harm tests watch people, not bots.** The human-check pass rate among sessions that send input events, and the share of signed-in sessions challenged, are checked on every five-minute window. The first window where one trips reverts the change.
5. **Everything unattended expires, and harm pauses the cohort.** A harmful verdict stops unattended changes for that cohort until a person looks.

CASE-0031 is the recorded case of exactly this: the envelope applied a change, the pass rate fell, and Core reverted it 10 minutes after it went live. [After a harmful verdict](/docs/verify/#harmful) shows the case file.

## Script delivery {#delivery}

The browser SDK is served from your own origin by the backend SDK, with an integrity hash, from signed releases, so no third-party domain can change the code your visitors run. In 2024 the Polyfill.io CDN served malware to more than 100,000 sites after a change of owner.{{c:polyfill}}

## Threats and what remains {#threats}

| Threat | Control | What remains |
| --- | --- | --- |
| Clients minting new sessions | Tier 0 allowance; mint buckets per IP, prefix and ASN; harder puzzles under pressure | Large residential proxy pools |
| Solved cookies handed to other clients | Budget is per session, so sharing a cookie shares one budget; soft binding; 30-minute tokens | Reuse within one network and browser family until the budget is spent |
| Paid solvers | Credit, not clearance; halving grants; daily ceiling | Bounded throughput per session for an operator who pays |
| Native proof-of-work solvers | Memory-hard puzzles, difficulty from risk; proof-of-work treated as a minting cost only | Still cheap for a funded attacker |
| Real browsers under automation | Budgets apply whoever drives the browser | Indistinguishable from a person until the budget runs out, which is the intent |
| Prompt injection into the model or the Warden | No visitor text in the state; closed outputs; rules hold the gate; the Warden holds no write credential | Traffic shaped to look like an organic spike; baselines are clamped so they cannot be walked up quickly |
| Induced friction: traffic shaped so the defender raises friction for real users | Established and signed-in sessions are exempt from every unattended change; the envelope caps the sessions a change may affect; harm tests watch people and revert the change | A higher price or a proof-of-work for the affected new sessions, for no longer than the expiry |
| Compromised script delivery | First-party hosting, integrity hash, signed releases | Compromise of your own origin |
| Stolen site secret | Key IDs, overlapping rotation, separate keys per purpose | Tokens minted until rotation |
| Core outage | Core is not in the request path; static mode keeps tier 1, budgets and rules | No escalation above tier 1 while Core is down |

## This website {#site}

This site follows the same rules it describes: it sets no cookies, loads nothing from anyone else, and serves a Content-Security-Policy of `default-src 'self'` with no inline scripts or styles. Its source and every test are in the [repository](https://github.com/johnmafly/botrampart-site).

## Next steps {#where-next}

<!-- next -->
- [Configuration](/docs/configuration/#keys): Rotate site keys
- [SessionTokenPayload](/docs/api/#schema-SessionTokenPayload): Read the full token payload
- [Browser SDK options](/docs/configuration/#browser): Set signal modes for EU sites
- [Agent threat model](/docs/agent-security/): Review the threats that come with an agent
- [Architecture design](/docs/architecture/#decision-model): Read the decision-model contract
- [Self-hosting](/docs/self-hosting/#failure): Handle failures
