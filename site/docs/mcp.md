---
title: MCP server and CLI
nav: MCP server and CLI
group: Developer guide
order: 34
description: Drive BotRampart's loop from a terminal or your own coding agent: br mcp serves the read tools and draft_change, and br reads cases and decides changes.
lede: Work a case from a terminal, or hand the reading to your own coding agent. `br mcp` gives the agent the read tools and `draft_change`. The `br` commands read cases and changes, and let a person approve, reject, revert and pause.
---

Everything the console and Slack show about a case, a terminal shows too. `br` is the CLI. `br mcp` serves the same reads as an MCP server over stdio, so Claude Code, Cursor, Codex or any coding agent that speaks MCP can investigate a case and draft a change for it.

The model never blocks or allows a client, and it cannot approve its own draft. Approving, rejecting, reverting and pausing take a person's credential, and no MCP tool does any of them.

## Connect your coding agent {#quickstart}

1. Put Core's address and an agent key in the environment your coding agent starts from.
2. Add the server to the agent's configuration. The entry runs `br mcp`.
3. Ask the agent to read a case, such as `CASE-0214`.

```shell title="The environment your coding agent starts from"
export BR_CORE_URL=https://core.internal:8787
export BR_AGENT_KEY="$(cat /run/secrets/br_agent_key)"
```

<!-- tabs: Claude Code | Cursor | Codex -->
```json title=".mcp.json"
{
  "mcpServers": {
    "botrampart": { "command": "br", "args": ["mcp"] }
  }
}
```
```json title=".cursor/mcp.json"
{
  "mcpServers": {
    "botrampart": { "command": "br", "args": ["mcp"] }
  }
}
```
```toml title="~/.codex/config.toml"
[mcp_servers.botrampart]
command = "br"
args = ["mcp"]
```
<!-- /tabs -->

> [!NOTE]
> The entry starts `br mcp` and nothing else. It installs nothing and holds no key: `br` reads `BR_AGENT_KEY` from the environment, and that key is read-only.

Core itself refuses a decision from that key: approve, reject, revert, pause and resume each answer 403.

## What the server exposes {#tools}

Seven tools: the six that read, and `draft_change`. They are the Warden's own [tools](/docs/playbooks/#tools), with the same inputs and the same limits.

<!-- table: wide -->
| Tool | What it does | Where it reads or writes |
| --- | --- | --- |
| `explain_decision` | Explains one decision by its reference, from the decision log. | [`getDecision`](/docs/api/#op-getDecision) |
| `session_timeline` | Lists what one session did, by its hash. | The decision log in your bucket, read-only |
| `replay` | Replays a policy against recorded traffic. | [`simulatePolicy`](/docs/api/#op-simulatePolicy) |
| `metric` | Runs a named query over the decision log. | The decision log in your bucket, read-only |
| `sql` | Runs read-only SQL over the decision log. | The decision log in your bucket, read-only |
| `prior_cases` | Looks up earlier cases by indicator. | [`listCases`](/docs/api/#op-listCases), by indicator |
| `draft_change` | Drafts a typed change. Code compiles and simulates it. | [`draftChange`](/docs/api/#op-draftChange): a draft on the case |

`draft_change` takes a typed change from [the change list](/docs/changes/#list). Core compiles it, simulates it on the last 24 hours and files it on the case as a draft. It publishes nothing: the draft waits for a person, like one of the Warden's.

### What it leaves out {#not-exposed}

<!-- table: wide -->
| Not an MCP tool | Who does it | How |
| --- | --- | --- |
| Approve or reject a change | A person listed in `autonomy.approvers` | Slack, the console, a pull request on the policy file, or `br changes approve` |
| Revert a change | A person; code, on a failed harm test or at the expiry | `br changes revert`, or one word in Slack |
| Pause or resume the Warden | A person | `br agent pause`, `br agent resume` |
| Publish a policy version | Core's workflow | Its own credential, which no agent and no CLI holds |
| `write_finding`, `suggest_policy_change` | The Warden | They stay inside its [playbooks](/docs/playbooks/) |

Your coding agent has a second way to change the policy, and it is the one it already knows: open a pull request on `botrampart.policy.yaml`. A person reviews the whole diff there.

## Every `br` command {#commands}

Each command is one Core operation. The read commands take either credential: a person's console token or an agent key. The four that change something take a person's console token and nothing else; approve and reject also need that person's name in `autonomy.approvers`.

| Command | Operation | Credential |
| --- | --- | --- |
| `br cases list` | [`listCases`](/docs/api/#op-listCases) | Either |
| `br cases show CASE-0214` | [`getCase`](/docs/api/#op-getCase) | Either |
| `br changes show` | [`listChanges`](/docs/api/#op-listChanges) | Either |
| `br changes show chg_0214_1` | [`getChange`](/docs/api/#op-getChange) | Either |
| `br changes approve chg_0214_1` | [`decideChange`](/docs/api/#op-decideChange) | A person in `approvers` |
| `br changes reject chg_0214_1` | [`decideChange`](/docs/api/#op-decideChange) | A person in `approvers` |
| `br changes revert chg_0214_1` | [`revertChange`](/docs/api/#op-revertChange) | A person |
| `br agent status` | [`getAgent`](/docs/api/#op-getAgent) | Either |
| `br agent pause` | [`pauseAgent`](/docs/api/#op-pauseAgent) | A person |
| `br agent resume` | [`resumeAgent`](/docs/api/#op-resumeAgent) | A person |
| `br mcp` | [`draftChange`](/docs/api/#op-draftChange) and the reads | Agent key |

Flags carry the operation's own parameters, under the same names: `br cases list --state awaiting_approval`, `br changes show --case CASE-0214`, `br changes approve chg_0214_1 --keep permanent`. Every read command prints the API's JSON with `--json`.

### Cases {#cases}

```shell op=listCases title="br cases list (sample data)"
br cases list --limit 6

CASE       OPENED        TYPE            STATE              VERDICT
CASE-0217  19 Nov 03:10  attack          awaiting approval  none yet
           credential stuffing on /login · residential proxies
CASE-0216  17 Nov 16:40  false positive  closed             worked
           BR-9Q2X quoted in Slack · rule risk-5
CASE-0215  17 Nov 09:00  attack          closed             no change
           checkout traffic x4 · launch sale · classified organic spike
CASE-0214  16 Nov 10:05  attack          closed             worked
           slow scrape on /api/search · hosting networks
CASE-0212  15 Nov 07:00  drift           open               none yet
           rule geo-legacy has not fired in 30 days
CASE-0198  12 Nov 14:05  attack          closed             worked
           slow scrape on /api/search · hosting networks
```

`--limit 6` asks for the newest six. `--cursor` takes the `next` value from the JSON and reads the older cases.

`br cases show` prints the case file as a timeline, one block per stage of [the loop](/docs/agent/#loop). CASE-0217 stops at Apply: login is outside the envelope, so the draft waits for a person.

```shell op=getCase title="br cases show CASE-0217"
br cases show CASE-0217

CASE-0217 · credential stuffing on /login · residential proxies ·
awaiting approval
Sample data. The model's answers are read from the recording; code does
the rest.

03:10  Detect       code + the decision model
       Login spend from new sessions on consumer broadband networks is
       16 times its baseline for a second window. The decision model
       answers: automated, credential stuffing.
       state_5m 03:05, 03:10 · answer a_01JDEQ · bands cost_vs_baseline
       x6_plus

03:11  Investigate  the Warden, read-only
       230 sessions, 12 sign-in attempts apiece, login failures in the
       over_60pct band, no pointer or key input, one TLS family. No
       earlier case shares these networks. Signed-in sessions
       unaffected.
       4 named queries · 1,876 rows · window 02:40 to 03:10

03:12  Draft        the Warden drafts, code compiles and simulates
       Lower the login budget for sessions under 10 minutes old on
       consumer broadband networks; expire in 60 minutes. Simulated on
       the last 24 hours: 1.0% of sessions affected, 0 signed-in.
       diff +6 −0 against policy v16 · success: cohort spend back under
       x2 · harm: human-check pass rate −2 pt

03:12  Apply        you, or your envelope · waiting
       Outside the envelope: login always needs a person. Waiting for MK
       or ops-oncall; nothing is applied.
       reason path_class_never · approvers mk, ops-oncall · no answer
       means no change

policy v16 · change lower_cohort_budget · awaiting approval
```

### Changes {#changes}

`br changes show` lists the changes waiting for an answer. With an id it prints one change as its receipt: who drafted it, what the simulation found, the two tests, who approved, the versions it published and the diff.

```shell op=listChanges title="br changes show (sample data)"
br changes show

CHANGE      CASE       TYPE                 STATE              POLICY
chg_0217_1  CASE-0217  lower_cohort_budget  awaiting approval  v16
            Lower the login budget for sessions under 10 minutes old on
            consumer broadband networks; expire in 60 minutes.
```

```shell op=getChange title="br changes show chg_0214_1 (sample data)"
br changes show chg_0214_1

chg_0214_1 · CASE-0214 · lower_cohort_budget · reverted
Lower the search budget for sessions under 10 minutes old on hosting
networks; expire in 60 minutes.

drafted    10:07 by the Warden, against policy v12
change     cohort new-sessions/hosting · path_class search ·
           budget_factor 0.5 · expires 60m
simulated  last 24 hours · 412 of 21,700 sessions affected (1.9%) · 0
           signed-in
success    cohort.spend_vs_baseline < 2 · met at 1.2
harm       human_check.pass_rate < baseline - 2pt · clear at 94.0%,
           limit 92.0%
envelope   needs a person: autonomy.level is approve: a named person
           approves every change
approved   10:12 by mk in Slack · temporary · workflow w_8831
applied    10:12 as policy v13 · expires 11:12
verdict    10:27 worked, after 3 windows
reverted   11:12 as policy v14 · expiry reached

diff +6 −0 against policy v12
+ overrides:
+   - change: chg_0214_1
+     cohort: new-sessions/hosting
+     path_class: search
+     budget_factor: 0.5
+     expires: 60m
```

Approve, reject and revert print the same receipt after the decision. An approval is temporary unless you pass `--keep permanent`.

<!-- tabs: Approve | Reject | Revert -->
```shell op=decideChange title="br changes approve (sample data)"
br changes approve chg_0214_1

chg_0214_1 · CASE-0214 · lower_cohort_budget · applied
Lower the search budget for sessions under 10 minutes old on hosting
networks; expire in 60 minutes.

drafted    10:07 by your coding agent over MCP, against policy v12
change     cohort new-sessions/hosting · path_class search ·
           budget_factor 0.5 · expires 60m
simulated  last 24 hours · 412 of 21,700 sessions affected (1.9%) · 0
           signed-in
success    cohort.spend_vs_baseline < 2 · pending
harm       human_check.pass_rate < baseline - 2pt · pending
envelope   needs a person: autonomy.level is approve: a named person
           approves every change
approved   10:12 by mk from the CLI · temporary · workflow w_8831
applied    10:12 as policy v13 · expires 11:12

diff +6 −0 against policy v12
+ overrides:
+   - change: chg_0214_1
+     cohort: new-sessions/hosting
+     path_class: search
+     budget_factor: 0.5
+     expires: 60m
```
```shell op=decideChange title="br changes reject (sample data)"
br changes reject chg_0217_1

chg_0217_1 · CASE-0217 · lower_cohort_budget · rejected
Lower the login budget for sessions under 10 minutes old on consumer
broadband networks; expire in 60 minutes.

drafted    03:12 by the Warden, against policy v16
change     cohort new-sessions/consumer-broadband · path_class login ·
           budget_factor 0.25 · expires 60m
simulated  last 24 hours · 230 of 22,400 sessions affected (1.0%) · 0
           signed-in
success    cohort.spend_vs_baseline < 2 · pending
harm       human_check.pass_rate < baseline - 2pt · pending
envelope   needs a person: login is in envelope.never: this path class
           always needs a person
rejected   nothing is applied; the standing rules carry on

diff +6 −0 against policy v16
+ overrides:
+   - change: chg_0217_1
+     cohort: new-sessions/consumer-broadband
+     path_class: login
+     budget_factor: 0.25
+     expires: 60m
```
```shell op=revertChange title="br changes revert (sample data)"
br changes revert chg_0187_1 --comment "The sale starts at noon; take it out before then."

chg_0187_1 · CASE-0187 · set_path_cost · reverted
Raise the cost of a search request from 5 to 6 units; expire in 60
minutes.

drafted    11:20, against policy v7
change     path_class search · cost 6 · expires 60m
applied    11:24 as policy v8 · expires 12:24
reverted   11:41 as policy v9 · a person asked
```
<!-- /tabs -->

### The Warden {#agent}

<!-- tabs: Status | Pause | Resume -->
```shell op=getAgent title="br agent status (sample data)"
br agent status

the Warden · running · L2 Envelope
model      tool-model-1 · your own key · answering
key        agentKey, read-only · 9 tools, none publishes
cases      2 open · 1 awaiting approval · 0 queued · 1 opened today
cohorts    no cohort paused
last look  19 Nov 03:15, the last five-minute window
```
```shell op=pauseAgent title="br agent pause (sample data)"
br agent pause --reason "Search index rebuild until 05:00."

the Warden · paused · L2 Envelope
paused     19 Nov 03:20 by mk from the CLI · Search index rebuild until
           05:00 · 0 investigations cancelled
model      tool-model-1 · your own key · answering
key        agentKey, read-only · 9 tools, none publishes
cases      2 open · 1 awaiting approval · 0 queued · 1 opened today
cohorts    no cohort paused
last look  19 Nov 03:20, the last five-minute window

Budgets, the challenge ladder and the policy file keep deciding every
request.
```
```shell op=resumeAgent title="br agent resume (sample data)"
br agent resume

the Warden · running · L2 Envelope
model      tool-model-1 · your own key · answering
key        agentKey, read-only · 9 tools, none publishes
cases      2 open · 1 awaiting approval · 0 queued · 1 opened today
cohorts    no cohort paused
last look  19 Nov 05:00, the last five-minute window
```
<!-- /tabs -->

Paused, the Warden investigates nothing and drafts nothing. Request economics is the floor: budgets, the challenge ladder and the policy file decide every request without it.

## Credentials {#credentials}

<!-- table: wide -->
| Credential | Who holds it | What it does, and what it cannot |
| --- | --- | --- |
| Console token ([`consoleToken`](/docs/api/#security-consoletoken)), in `BR_CONSOLE_TOKEN` | A person: you at a terminal, in the console, in Slack | Every `br` command a person runs: the reads, approve, reject, revert, pause and resume. Approve and reject also need your name in `autonomy.approvers`; a name outside it gets 403 on a decision. |
| Agent key ([`agentKey`](/docs/api/#security-agentkey)), in `BR_AGENT_KEY` | The Warden, and `br mcp` for your coding agent | The read commands, the read tools and `draft_change`. Approve, reject, revert, pause and resume each answer 403. |
| Core's workflow credential | Core, and nothing else | Publishes each approved change as the next policy version, and each revert. It never leaves Core: no person, CLI or agent holds it. |

The same refusal reaches any agent that tries the decision call directly:

```http op=decideChange title="An agent key on the decision call (sample data)"
POST /v1/changes/chg_0214_1/decision
Authorization: Bearer <agent key>

403 Forbidden
{
  "type": "https://botrampart.example.com/problems/forbidden",
  "title": "A person decides",
  "status": 403,
  "detail": "The Warden's key is read-only. Approving or rejecting a change takes a person's credential."
}
```

## A worked session {#session}

This is CASE-0214 worked from a terminal. It replays the recording `npm run replay` reads, with your coding agent in the Draft seat and MK answering from the CLI. Sample data.

**1. The agent reads the case.** It runs on the agent key: it can read the case and file a draft on it, and nothing else.

```shell op=getCase title="1. Your coding agent reads the case"
br cases show CASE-0214

CASE-0214 · slow scrape on /api/search · hosting networks · open
Sample data. The model's answers are read from the recording; code does
the rest.

10:05  Detect       code + the decision model
       Search spend from new sessions on hosting networks is six times
       its baseline for a second window. The decision model answers:
       automated, content scraping.
       state_5m 10:00, 10:05 · answer a_01JD7K · bands cost_vs_baseline
       x6_plus

10:06  Investigate  the Warden, read-only
       412 sessions, each under budget, 38 searches apiece, no pointer
       or key input, two TLS families. Same networks appeared in
       CASE-0198. Signed-in sessions unaffected.
       4 named queries · 1,930 rows · window 09:35 to 10:05

policy v12 · no change drafted
```

**2. The agent drafts a change.** It calls `draft_change` with a type from the list, the parameters, a reason and the two tests.

```json op=draftChange title="2. draft_change: the arguments it sends"
{
  "case_id": "CASE-0214",
  "type": "lower_cohort_budget",
  "params": {
    "cohort": "new-sessions/hosting",
    "path_class": "search",
    "budget_factor": 0.5
  },
  "expires": "60m",
  "reason": "Each session stays under the search budget, so the over-budget rule never fires. Half the budget for this cohort puts 38 searches past it and leaves an ordinary visit alone.",
  "tests": [
    {
      "kind": "success",
      "expr": "cohort.spend_vs_baseline < 2"
    },
    {
      "kind": "harm",
      "expr": "human_check.pass_rate < baseline - 2pt"
    }
  ]
}
```

Core compiles the draft, replays it on the last 24 hours and checks it against the envelope. The agent gets the receipt back. Nothing is published.

```text title="The draft, compiled and simulated"
chg_0214_1 · CASE-0214 · lower_cohort_budget · awaiting approval
Lower the search budget for sessions under 10 minutes old on hosting
networks; expire in 60 minutes.

drafted    10:07 by your coding agent over MCP, against policy v12
change     cohort new-sessions/hosting · path_class search ·
           budget_factor 0.5 · expires 60m
simulated  last 24 hours · 412 of 21,700 sessions affected (1.9%) · 0
           signed-in
success    cohort.spend_vs_baseline < 2 · pending
harm       human_check.pass_rate < baseline - 2pt · pending
envelope   needs a person: autonomy.level is approve: a named person
           approves every change

diff +6 −0 against policy v12
+ overrides:
+   - change: chg_0214_1
+     cohort: new-sessions/hosting
+     path_class: search
+     budget_factor: 0.5
+     expires: 60m
```

**3. A person approves.** MK reads the diff and says yes with a console token. Core's workflow publishes policy v13 with a 60-minute expiry.

```shell op=decideChange title="3. MK approves from the CLI"
br changes approve chg_0214_1

chg_0214_1 · CASE-0214 · lower_cohort_budget · applied
Lower the search budget for sessions under 10 minutes old on hosting
networks; expire in 60 minutes.

drafted    10:07 by your coding agent over MCP, against policy v12
change     cohort new-sessions/hosting · path_class search ·
           budget_factor 0.5 · expires 60m
simulated  last 24 hours · 412 of 21,700 sessions affected (1.9%) · 0
           signed-in
success    cohort.spend_vs_baseline < 2 · pending
harm       human_check.pass_rate < baseline - 2pt · pending
envelope   needs a person: autonomy.level is approve: a named person
           approves every change
approved   10:12 by mk from the CLI · temporary · workflow w_8831
applied    10:12 as policy v13 · expires 11:12

diff +6 −0 against policy v12
+ overrides:
+   - change: chg_0214_1
+     cohort: new-sessions/hosting
+     path_class: search
+     budget_factor: 0.5
+     expires: 60m
```

From here code takes over. Three windows later the cohort's spend is at 1.2 times baseline and the harm test is clear, so the verdict is worked. At 11:12 the expiry is reached and Core reverts the change as policy v14. [Verify and roll back](/docs/verify/) has the arithmetic.

> [!TIP]
> Replay the whole case yourself with `npm run replay`. [Replay a case](/docs/getting-started/#replay) prints all six stages with no key and no account.

## Next steps {#next}

<!-- next -->
- [Cases](/docs/cases/): Read a case file stage by stage
- [Changes and the change list](/docs/changes/#list): See every change `draft_change` can draft
- [Autonomy and the envelope](/docs/autonomy/#approve): Decide who may approve, and what applies without you
- [Configuration](/docs/configuration/#warden): Issue the agent key and set the approvers
- [API reference](/docs/api/#tag-core-changes): Call the same operations over HTTP
- [Docs for coding agents](/docs/coding-agents/): Point your agent at the Markdown pages
