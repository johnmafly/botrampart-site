// The developer guide and the reference, held to the code (agent-first, 2026-12-03). Every terminal
// block, table and JSON answer these pages show for the loop is computed here from
// site/assets/caseloop.mjs, the recorded cases and spec/openapi.yaml, and compared with what the
// built site publishes. A page that drifts from the code fails here, the way test/try-budget.test.mjs
// holds the quickstart's budget snippet.
//   /docs/getting-started/  the "Replay a case" step is npm run replay's real output
//   /docs/mcp/              every br command, its operation, its credential and its printed output
//   /docs/policy/           the autonomy block, the envelope keys, the test grammar, the change list
//   /docs/sdk/              cohort names, overrides, the counters behind the five metrics
//   /docs/api/, wire, integrations, configuration, choose: the samples they add for the loop
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { parseYaml } from "../scripts/yaml.mjs";
import { operations, fields } from "../scripts/docs.mjs";
import {
  AGENT_TOOLS, AUTONOMY_LEVELS, CHANGE_TYPES, DEFAULT_DRAFT_CEILING, METRICS, NEVER_DRAFTED, VERDICTS,
  compileChange, describeTest, formatAgent, formatCases, formatChange, formatChanges, formatTimeline, parseCohort, parseTest, replayCase,
} from "../site/assets/caseloop.mjs";

const root = new URL("..", import.meta.url).pathname;
const dist = join(root, "dist");
if (!existsSync(join(dist, "docs", "index.html"))) execFileSync(process.execPath, [join(root, "scripts", "build.mjs")], { stdio: "inherit" });

const spec = parseYaml(readFileSync(join(root, "spec", "openapi.yaml"), "utf8"));
const S = spec.components.schemas;
const EX = spec.components.examples;
const rec = (n) => JSON.parse(readFileSync(join(root, "site", "assets", "cases", `case-${n}.json`), "utf8"));
const md = (slug) => readFileSync(join(dist, "docs", `${slug}.md`), "utf8");
const html = (slug) => readFileSync(join(dist, "docs", slug, "index.html"), "utf8");
const decode = (s) => s.replace(/<[^>]+>/g, "").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const content = (path, method, status, name) => { const r = spec.paths[path][method].responses[status].content; return r[Object.keys(r)[0]].examples[name].value; };

// Every fenced block of a page's Markdown twin, as { lang, op, title, body }.
const fences = (slug) => [...md(slug).matchAll(/^(`{3}|~{4})([a-z]+)([^\n]*)\n([\s\S]*?)\n\1$/gm)].map(([, , lang, attrs, body]) => ({ lang, op: attrs.match(/\bop=(\w+)/)?.[1] ?? null, title: attrs.match(/\b(?:title|cap)="([^"]*)"/)?.[1] ?? null, body }));
const fence = (slug, title) => {
  const hits = fences(slug).filter((f) => f.title === title);
  assert.equal(hits.length, 1, `/docs/${slug}/ has one code block titled "${title}" (${hits.length})`);
  return hits[0];
};
// A terminal block is the command, a blank line, then what it prints.
const terminal = (slug, title) => {
  const f = fence(slug, title);
  const cut = f.body.indexOf("\n\n");
  assert.ok(cut > 0, `"${title}" is a command, a blank line, then its output`);
  return { ...f, command: f.body.slice(0, cut), output: f.body.slice(cut + 2) };
};
// A section of a page's Markdown, from its heading to the next heading of the same or a higher level.
const section = (slug, id) => {
  const text = md(slug);
  const m = text.match(new RegExp(`^(#{2,4}) [^\\n]*\\{#${id}\\}$`, "m"));
  assert.ok(m, `/docs/${slug}/#${id}`);
  const rest = text.slice(m.index + m[0].length);
  const end = rest.search(new RegExp(`^#{2,${m[1].length}} `, "m"));
  return end < 0 ? rest : rest.slice(0, end);
};
const rows = (text) => text.split("\n").filter((l) => l.startsWith("| ") && !/^\| -/.test(l));
const codes = (cell) => [...cell.matchAll(/`([^`]+)`/g)].map((m) => m[1]);

const r14 = replayCase(rec("0214"));
const r17 = replayCase(rec("0217"));
const CLI_YES = { decision: "approve", by: "mk", via: "cli", at: "2026-11-16T10:12:00Z", keep: "temporary" };

// ---------------------------------------------------------------------------------------------
// The audit fix: one clock time for decision BR-7F3K2Q, before policy v13 goes live
// ---------------------------------------------------------------------------------------------

test("decision BR-7F3K2Q carries one time everywhere, 10:02:41Z, under policy v12 and before v13 goes live", () => {
  const AT = "2026-11-16T10:02:41Z";
  const walk = (dir) => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : /\.(html|md|txt|yaml|json|js|mjs)$/.test(n) ? [p] : []; });
  let seen = 0;
  for (const f of [...walk(dist), ...walk(join(root, "site")), join(root, "spec", "openapi.yaml"), join(root, "README.md")]) {
    const lines = readFileSync(f, "utf8").split("\n");
    lines.forEach((line, i) => {
      // A time for the reference sits on its line or, in the spec's block examples, the line above.
      const near = /BR-7F3K2Q/.test(line) ? [lines[i - 1] ?? "", line] : [];
      for (const l of near) {
        for (const [, iso] of l.matchAll(/"?ts"?: "(\d{4}-\d\d-\d\dT[\d:]+Z)"/g)) { seen += 1; assert.equal(iso, AT, `${f}:${i + 1}`); }
        for (const [, unix] of l.matchAll(/"?ts"?: (\d{10})\b/g)) { seen += 1; assert.equal(new Date(Number(unix) * 1000).toISOString().replace(".000Z", "Z"), AT, `${f}:${i + 1}`); }
      }
    });
  }
  assert.ok(seen >= 12, `times read for BR-7F3K2Q (${seen})`);
  const decision = content("/v1/decisions/{ref}", "get", "200", "overBudget");
  assert.equal(decision.ts, AT);
  assert.equal(decision.policy_version, 12);
  const v13 = r14.versions.find((v) => v.version === 13);
  assert.ok(Date.parse(decision.ts) < Date.parse(v13.published_at), "a decision under v12 is dated before v13 is published");
  // The sync example that reports it: the event falls inside the period the counters cover.
  const sync = spec.paths["/v1/sync"].post.requestBody.content["application/json"].examples.plan126.value;
  assert.equal(sync.events[0].ts * 1000, Date.parse(AT));
  assert.ok(sync.since < sync.events[0].ts && sync.policy_version === 12);
});

test("the decision model's answer is asked before anything that names it, and no decision under policy v12 is dated once v13 is live", () => {
  const t = (v) => (typeof v === "number" ? v * 1000 : Date.parse(v));
  const iso = (ms) => new Date(ms).toISOString().replace(".000Z", "Z");
  const v13 = Date.parse(r14.versions.find((v) => v.version === 13).published_at);
  assert.equal(iso(v13), "2026-11-16T10:12:00Z");

  // 1. The spec, read as data: every answer, directive and decision in every example.
  const answers = [], directives = [], decisions = [], stamped = [];
  (function walk(v, path) {
    if (Array.isArray(v)) return v.forEach((x, i) => walk(x, `${path}[${i}]`));
    if (!v || typeof v !== "object") return;
    if (typeof v.answer_id === "string" && v.asked_at) answers.push({ ...v, path });
    if (/^d_/.test(v.id ?? "") && v.answer && v.expires) directives.push({ ...v, path });
    if (/^BR-/.test(v.ref ?? "") && v.ts && v.policy_version != null) decisions.push({ ...v, path });
    if (v.policy_version === 12) stamped.push({ ...v, path });
    for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
  })(spec, "spec");
  assert.ok(answers.length >= 2 && directives.length >= 2 && decisions.length >= 2, `read ${answers.length} answers, ${directives.length} directives, ${decisions.length} decisions`);
  const answer = (id) => { const hits = answers.filter((a) => a.answer_id === id); assert.ok(hits.length, `an example of answer ${id}`); return hits; };
  for (const a of answers) {
    assert.deepEqual([a.asked_at, a.expires_at], [answers.find((b) => b.answer_id === a.answer_id).asked_at, answers.find((b) => b.answer_id === a.answer_id).expires_at], `${a.path}: one time for ${a.answer_id}`);
    assert.equal(t(a.expires_at) - t(a.asked_at), 3600_000, `${a.path}: an answer is cached for an hour`);
  }
  for (const d of directives) for (const a of answer(d.answer)) {
    assert.ok(t(a.asked_at) < t(d.expires), `${d.path}: ${d.id} follows the answer it carries`);
    assert.ok(t(d.expires) <= t(a.expires_at), `${d.path}: ${d.id} does not outlive answer ${a.answer_id}`);
  }
  let named = 0;
  for (const d of decisions) {
    if (d.policy_version === 12) assert.ok(t(d.ts) < v13, `${d.path}: ${d.ref} is stamped policy v12 at ${d.ts}, with v13 live from 10:12:00`);
    if (d.ai_answer_id) for (const a of answer(d.ai_answer_id)) { named += 1; assert.ok(t(a.asked_at) < t(d.ts) && t(d.ts) < t(a.expires_at), `${d.path}: ${d.ref} at ${d.ts} names answer ${a.answer_id}, asked ${a.asked_at}`); }
    if (d.directive_id) for (const dir of directives.filter((x) => x.id === d.directive_id)) { named += 1; assert.ok(t(d.ts) < t(dir.expires), `${d.path}: ${d.ref} is decided while ${dir.id} is in force`); }
  }
  assert.ok(named >= 2, "a decision that names the answer and its directive");
  // Anything else stamped v12 that carries a time: a sync request and the events inside it.
  for (const o of stamped) for (const at of [o.ts, o.since, ...(o.events ?? []).map((e) => e.ts)].filter((x) => x != null)) assert.ok(t(at) < v13, `${o.path}: policy v12 at ${iso(t(at))}`);

  // 2. The same answer in the recording CASE-0214 replays: asked as the 10:00 window closes, a
  // cache miss there, a hit on the next window, and cited by Detect at 10:05.
  const [a] = answer(directives[0].answer);
  const [miss, hit] = rec("0214").model.decision_model;
  assert.ok(a.answer_id.startsWith(miss.answer_id) && hit.answer_id === miss.answer_id);
  assert.deepEqual([miss.cache, hit.cache, a.cache], ["miss", "hit", "miss"]);
  assert.ok(t(a.asked_at) >= t(miss.window_to) && t(a.asked_at) < t(miss.window_to) + 60_000, `asked ${a.asked_at}, as the window to ${miss.window_to} closes`);
  const detect = r14.timeline.find((e) => e.stage === "detect");
  assert.ok(detect.evidence.includes(`answer ${miss.answer_id}`) && t(a.asked_at) < t(detect.at) && t(detect.at) < t(a.expires_at));
  // The sync that reports BR-7F3K2Q is answered with the directive: the answer exists by then.
  const sync = spec.paths["/v1/sync"].post.requestBody.content["application/json"].examples.plan126.value;
  for (const e of sync.events) assert.ok(t(a.asked_at) < t(e.ts), "the answer is asked before the sync whose reply carries its directive");

  // 3. Every page, built and source: the times printed beside these ids are the spec's, and no
  // code block that says policy_version 12 holds a ts or a since at or after 10:12:00.
  const walkFiles = (dir) => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walkFiles(p) : /\.(html|md|txt|yaml|json|js|mjs)$/.test(n) ? [p] : []; });
  const seen = { asked: 0, expires: 0, v12: 0 };
  const short = miss.answer_id;
  for (const f of [...walkFiles(dist), ...walkFiles(join(root, "site")), join(root, "spec", "openapi.yaml"), join(root, "README.md")]) {
    const text = readFileSync(f, "utf8").replace(/&quot;/g, '"').replace(/<\/?span[^>]*>/g, "");
    for (const [, at] of text.matchAll(/"?asked_at"?: "(2026-11-16T[\d:]+Z)"/g)) { seen.asked += 1; assert.equal(at, a.asked_at, `${f}: asked_at`); }
    for (const [, id, unix] of text.matchAll(new RegExp(`"?answer"?: "?(${short}[A-Z0-9…]*)"?,?\\s+"?expires"?: (\\d{10})\\b`, "g"))) { seen.expires += 1; assert.equal(Number(unix), directives[0].expires, `${f}: the directive carrying ${id} expires at ${iso(directives[0].expires * 1000)}`); }
    const blocks = f.endsWith(".md") ? [...text.matchAll(/^(`{3}|~{4})[^\n]*\n([\s\S]*?)\n\1$/gm)].map((m) => m[2]) : f.endsWith(".html") ? [...text.matchAll(/<pre[^>]*>([\s\S]*?)<\/pre>/g)].map((m) => m[1]) : [];
    for (const block of blocks) {
      // A sync message and the reply printed under it are one block: only the lines up to the
      // reply's own policy belong to the message stamped v12.
      for (const part of block.split(/\n(?=\{ "policy": )/)) {
        if (!/"?policy_version"?: 12\b/.test(part)) continue;
        for (const [, at] of part.matchAll(/"?(?:ts|since)"?: "?(\d{10}|\d{4}-\d\d-\d\dT[\d:]+Z)\b/g)) { seen.v12 += 1; const ms = /^\d{10}$/.test(at) ? Number(at) * 1000 : Date.parse(at); assert.ok(ms < v13, `${f}: policy_version 12 beside ${iso(ms)}`); }
      }
    }
  }
  assert.ok(seen.asked >= 2 && seen.expires >= 6 && seen.v12 >= 12, `times read: ${JSON.stringify(seen)}`);
});

// ---------------------------------------------------------------------------------------------
// Quickstart: "Replay a case"
// ---------------------------------------------------------------------------------------------

test("quickstart: the Replay a case step shows what npm run replay prints, in the page, its Markdown and llms-full.txt", () => {
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  assert.equal(pkg.scripts.replay, "node site/assets/caseloop.mjs");
  const printed = execFileSync(process.execPath, ["site/assets/caseloop.mjs"], { cwd: root, encoding: "utf8" }).trimEnd();
  const step = section("getting-started", "replay");
  assert.match(step, /```shell title="Terminal"\nnpm run replay\n```/);
  const documented = fence("getting-started", "Expected output: CASE-0214, the six stages").body;
  assert.equal(documented, printed, "the documented output is the real output");
  assert.equal(documented, formatTimeline(r14));
  // The built page shows the same text, and so does the file a coding agent reads.
  const page = html("getting-started");
  const at = page.indexOf('<span class="code-title">Expected output: CASE-0214, the six stages</span>');
  assert.ok(at > 0);
  assert.equal(decode(page.slice(at).match(/<code[^>]*>([\s\S]*?)<\/code>/)[1]), printed);
  assert.ok(readFileSync(join(dist, "llms-full.txt"), "utf8").includes(printed));
  assert.match(printed, /^Sample data\./m, "the output says it is sample data");
  // The two other recordings the step names exist and end the way it says.
  for (const [name, re] of [["case-0217", /stops at Apply/], ["case-0031", /reverts by itself/]]) {
    assert.ok(step.includes(`npm run replay -- ${name}`) && re.test(step), name);
    assert.ok(existsSync(join(root, "site", "assets", "cases", `${name}.json`)));
  }
  assert.equal(r17.timeline.at(-1).status, "waiting");
  assert.equal(replayCase(rec("0031")).change.revert_reason, "harm_test");
  // Still a five-minute page: five numbered steps, and the page says so.
  assert.deepEqual([...md("getting-started").matchAll(/^## (\d)\. /gm)].map((m) => m[1]), ["1", "2", "3", "4", "5"]);
  assert.match(md("getting-started"), /\*\*Time\*\* 5 minutes/);
});

// ---------------------------------------------------------------------------------------------
// MCP server and CLI
// ---------------------------------------------------------------------------------------------

// The br commands of the brief, each with its Core operation.
const COMMANDS = {
  "br cases list": "listCases", "br cases show": "getCase", "br changes show": "listChanges", "br changes approve": "decideChange", "br changes reject": "decideChange",
  "br changes revert": "revertChange", "br agent status": "getAgent", "br agent pause": "pauseAgent", "br agent resume": "resumeAgent", "br mcp": "draftChange",
};
const schemes = (opId) => operations(spec).find((o) => o.op.operationId === opId).op.security.flatMap((s) => Object.keys(s));

test("mcp: the server exposes the read tools and draft_change, and nothing that approves, reverts or pauses", () => {
  const exposed = Object.entries(AGENT_TOOLS).filter(([name, t]) => t.writes === "nothing" || name === "draft_change");
  assert.equal(exposed.length, 7);
  const table = rows(section("mcp", "tools").split("\n### ")[0]).slice(1);
  assert.deepEqual(table.map((r) => codes(r.split("|")[1])[0]), exposed.map(([name]) => name), "one row per exposed tool, in the code's order");
  for (const [name, t] of exposed) assert.ok(table.some((r) => r.startsWith(`| \`${name}\` | ${t.does} |`)), `${name}: the row says what the code says`);
  const left = section("mcp", "not-exposed");
  for (const name of ["write_finding", "suggest_policy_change"]) assert.ok(left.includes(`\`${name}\``), `${name} stays with the Warden`);
  for (const word of ["Approve or reject", "Revert", "Pause or resume", "Publish a policy version"]) assert.ok(left.includes(`| ${word}`), `not an MCP tool: ${word}`);
  const page = md("mcp");
  assert.match(page, /The model never blocks or allows a client, and it cannot approve its own draft\./);
  assert.match(page, /no MCP tool does any of them/);
});

test("mcp: the client configuration runs br mcp and installs nothing", () => {
  for (const title of [".mcp.json", ".cursor/mcp.json"]) {
    const cfg = JSON.parse(fence("mcp", title).body);
    assert.deepEqual(cfg, { mcpServers: { botrampart: { command: "br", args: ["mcp"] } } }, title);
  }
  assert.equal(fence("mcp", "~/.codex/config.toml").body, '[mcp_servers.botrampart]\ncommand = "br"\nargs = ["mcp"]');
  const install = /\b(npx|npm (i|install|add|exec)|pnpm|yarn|bunx?|pip3? install|brew|cargo|go install|docker|curl [^\n]*\|\s*(sh|bash))\b/;
  for (const f of fences("mcp")) assert.doesNotMatch(f.body, install, `"${f.title}" installs nothing`);
  assert.doesNotMatch(md("mcp"), /BR_AGENT_KEY=[A-Za-z0-9_-]{8,}/, "no key is written into the page");
  assert.match(html("mcp"), /<div class="tabs" data-tabs="claudecode-cursor-codex">/);
});

test("mcp: every br command of the brief is listed with its operation and the credential the spec gives it", () => {
  const table = rows(section("mcp", "commands")).slice(1);
  const listed = table.map((r) => r.split("|").map((c) => c.trim()));
  for (const [command, op] of Object.entries(COMMANDS)) {
    const row = listed.find((c) => codes(c[1])[0]?.startsWith(command) && c[2].includes(`#op-${op})`));
    assert.ok(row, `${command} -> ${op}`);
    if (command === "br mcp") { assert.equal(row[3], "Agent key"); continue; }
    const s = schemes(op);
    // "Either" is a person's console token or an agent key; "A person" is a console token only.
    assert.equal(row[3] === "Either", s.includes("agentKey"), `${command}: agent key ${s.includes("agentKey") ? "allowed" : "refused"}`);
    assert.ok(/^(Either|A person)/.test(row[3]) && s.includes("consoleToken"), `${command}: a person's console token`);
    assert.equal(/`approvers`/.test(row[3]), op === "decideChange", `${command}: ${op === "decideChange" ? "needs" : "does not need"} a name in approvers`);
  }
  assert.equal(listed.length, 11, "eleven rows: br changes show appears with and without an id");
  assert.match(section("mcp", "commands"), /take either credential: a person's console token or an agent key\. The four that change something take a person's console token and nothing else/);
  // Every terminal block that runs a br command names that command's operation.
  let checked = 0;
  for (const slug of ["mcp", "configuration"]) for (const f of fences(slug).filter((x) => x.lang === "shell" && /^br /.test(x.body))) {
    const line = f.body.split("\n")[0];
    const command = Object.keys(COMMANDS).find((c) => line.startsWith(c));
    assert.ok(command, `${slug}: ${line}`);
    const want = command === "br changes show" && /chg_/.test(line) ? "getChange" : COMMANDS[command];
    assert.equal(f.op, want, `${slug}: "${line}" is marked ${want}`);
    checked += 1;
  }
  assert.ok(checked >= 12, `br commands checked (${checked})`);
  const creds = section("mcp", "credentials");
  for (const s of ["consoleToken", "agentKey"]) assert.ok(creds.includes(`(/docs/api/#security-${s.toLowerCase()})`), s);
  assert.match(creds, /Core's workflow credential \| Core, and nothing else \|/);
  for (const op of ["decideChange", "revertChange", "pauseAgent", "resumeAgent"]) assert.deepEqual(schemes(op), ["consoleToken"], `${op} takes a person's credential only`);
});

test("mcp: each command's printed output is what the code prints for the spec's examples and the recordings", () => {
  const inbox = content("/v1/cases", "get", "200", "inbox").cases;
  assert.equal(terminal("mcp", "br cases list (sample data)").output, formatCases(inbox));
  // The inbox example is one page of six with a cursor, so the command that prints it asks for six.
  const page = spec.paths["/v1/cases"].get.responses["200"].content["application/json"].examples.inbox;
  assert.equal(typeof page.value.next, "string");
  assert.equal(terminal("mcp", "br cases list (sample data)").command, `br cases list --limit ${/limit=(\d+)/.exec(page.summary)[1]}`);
  assert.match(section("mcp", "cases"), /`--cursor` takes the `next` value from the JSON and reads the older cases\./);
  // br cases show prints the timeline at the CLI's 72 columns; npm run replay keeps its own 96.
  assert.equal(terminal("mcp", "br cases show CASE-0217").output, formatTimeline(r17, { width: 72 }));
  assert.equal(terminal("mcp", "br changes show (sample data)").output, formatChanges([r17.change]));
  assert.equal(terminal("mcp", "br changes show chg_0214_1 (sample data)").output, formatChange(r14.change));
  const approved = replayCase(rec("0214"), { drafted_by: "mcp", decision: CLI_YES, until: "apply" }).change;
  assert.equal(terminal("mcp", "br changes approve (sample data)").output, formatChange(approved));
  const rejected = replayCase(rec("0217"), { decision: { decision: "reject", by: "mk", via: "cli", at: "2026-11-19T03:20:00Z" } }).change;
  assert.equal(rejected.state, "rejected");
  assert.equal(terminal("mcp", "br changes reject (sample data)").output, formatChange(rejected));
  const reverted = content("/v1/changes/{id}/revert", "post", "200", "byPerson");
  const revert = terminal("mcp", "br changes revert (sample data)");
  assert.equal(revert.output, formatChange(reverted));
  assert.ok(revert.command.startsWith(`br changes revert ${reverted.id} `) && revert.command.includes(spec.paths["/v1/changes/{id}/revert"].post.requestBody.content["application/json"].examples.early.value.comment));
  assert.equal(terminal("mcp", "br agent status (sample data)").output, formatAgent(EX.AgentRunning.value));
  const paused = content("/v1/agent/pause", "post", "200", "paused");
  const pause = terminal("mcp", "br agent pause (sample data)");
  assert.equal(pause.output, formatAgent(paused));
  assert.ok(pause.command.includes(paused.pause_reason));
  // A command typed in a terminal is recorded as answered from the CLI, and prints so.
  assert.equal(paused.paused_by.via, "cli");
  assert.equal(S.AgentStatus.properties.paused_by.$ref, "#/components/schemas/Approver");
  assert.ok(S.Approver.properties.via.enum.includes("cli"), "paused_by.via accepts cli");
  assert.match(pause.output, /^paused     19 Nov 03:20 by mk from the CLI · /m);
  assert.doesNotMatch(section("mcp", "agent"), /in Slack|in the console/, "br agent prints nothing a terminal did not do");
  // Status, pause, resume read in order: each last look is no earlier than the one before it.
  const resumed = content("/v1/agent/resume", "post", "200", "resumed");
  assert.equal(terminal("mcp", "br agent resume (sample data)").output, formatAgent(resumed));
  assert.equal(resumed.state, "running");
  assert.ok(Date.parse(EX.AgentRunning.value.last_window) <= Date.parse(paused.paused_at) && Date.parse(paused.paused_at) <= Date.parse(paused.last_window) && Date.parse(paused.last_window) <= Date.parse(resumed.last_window), "status, then pause, then resume");
  assert.match(terminal("mcp", "br agent resume (sample data)").output, /^last look  19 Nov 05:00, /m);
  // The same status block on the configuration page.
  assert.equal(terminal("configuration", "br agent status (sample data)").output, formatAgent(EX.AgentRunning.value));
  // What an agent key gets back from the decision call is the spec's 403.
  const refusal = fence("mcp", "An agent key on the decision call (sample data)").body;
  assert.match(refusal, /^POST \/v1\/changes\/chg_0214_1\/decision\nAuthorization: Bearer <agent key>\n\n403 Forbidden\n/);
  assert.deepEqual(JSON.parse(refusal.slice(refusal.indexOf("{"))), content("/v1/changes/{id}/decision", "post", "403", "agentKey"));
});

test("mcp: the worked session is CASE-0214 replayed with a coding agent drafting and a person approving from the CLI", () => {
  const session = section("mcp", "session");
  assert.match(session, /Sample data\./);
  // 1. The agent reads the case as it stands after Investigate.
  const read = terminal("mcp", "1. Your coding agent reads the case");
  assert.equal(read.command, "br cases show CASE-0214");
  assert.equal(read.output, formatTimeline(replayCase(rec("0214"), { until: "investigate" }), { width: 72 }));
  // 2. It sends the typed change the recording holds: the spec's draftChange example.
  const args = fence("mcp", "2. draft_change: the arguments it sends");
  assert.equal(args.op, "draftChange");
  const request = spec.paths["/v1/changes"].post.requestBody.content["application/json"].examples.lowerCohortBudget.value;
  assert.deepEqual(JSON.parse(args.body), request);
  const draft = rec("0214").model.warden.draft_change;
  assert.deepEqual([request.type, request.params, request.expires], [draft.type, draft.params, draft.expires], "the arguments are the recording's typed change");
  const drafted = replayCase(rec("0214"), { drafted_by: "mcp", until: "draft" });
  assert.equal(drafted.change.drafted_by, "mcp");
  assert.equal(drafted.change.state, "awaiting_approval");
  assert.equal(drafted.versions.length, 1, "drafting publishes nothing");
  assert.equal(fence("mcp", "The draft, compiled and simulated").body, formatChange(drafted.change));
  // 3. A person approves with br changes approve; code publishes v13 with the expiry.
  const yes = terminal("mcp", "3. MK approves from the CLI");
  assert.equal(yes.command, "br changes approve chg_0214_1");
  assert.equal(yes.op, "decideChange");
  const applied = replayCase(rec("0214"), { drafted_by: "mcp", decision: CLI_YES, until: "apply" });
  assert.equal(yes.output, formatChange(applied.change));
  assert.deepEqual(applied.change.approver, { kind: "person", id: "mk", via: "cli", at: "2026-11-16T10:12:00Z" });
  assert.ok(S.Approver.properties.via.enum.includes("cli") && S.ChangeDecisionRequest.properties.via.enum.includes("cli"), "the spec records an answer from the CLI");
  // The numbers are the canonical case's, whoever drafted.
  const whole = replayCase(rec("0214"), { drafted_by: "mcp", decision: CLI_YES });
  assert.deepEqual([whole.change.simulation.sessions_affected, whole.case.verdict, whole.case.minutes_to_verified, whole.versions.map((v) => v.version)], [412, "worked", 22, [12, 13, 14]]);
  assert.match(session, /1\.2 times baseline/);
  assert.match(session, /At 11:12 the expiry is reached and Core reverts the change as policy v14\./);
});

// ---------------------------------------------------------------------------------------------
// Policy and cohort reference: the tables are the constants
// ---------------------------------------------------------------------------------------------

// The canonical autonomy block (BRIEF.md section 3), comments included.
const CANONICAL_AUTONOMY = `autonomy:
  level: approve                  # explain | approve | envelope
  approvers: [mk, ops-oncall]     # who may say yes
  envelope:                       # read only when level is envelope
    allow:
      - change: lower_cohort_budget
        path_classes: [search, general]
        max_sessions_affected: 5%      # from the simulation, last 24 h
        max_signed_in_affected: 0
        expires: 60m
      - change: raise_tier
        to: pow                        # a visible human check always needs a person
        expires: 30m
    never: [login, checkout]           # path classes that always need a person
    verify:
      after_windows: 3
      revert_if:
        - "human_check.pass_rate < baseline - 2pt"
        - "signed_in.challenged_share > 0.5%"
    limits: { cases_per_day: 20, model_usd_per_month: 40 }`;

test("policy: the autonomy block is the canonical YAML, on its own and at the end of the example file, and it is the spec's and the recording's", () => {
  assert.equal(fence("policy", "botrampart.policy.yaml: the autonomy block").body, CANONICAL_AUTONOMY);
  const file = fence("policy", "botrampart.policy.yaml (version 12)").body;
  assert.ok(file.endsWith(`\n${CANONICAL_AUTONOMY}`), "the example file closes with the same block");
  const parsed = parseYaml(CANONICAL_AUTONOMY).autonomy;
  assert.deepEqual(parsed, S.Autonomy.examples[0]);
  assert.deepEqual(parsed, rec("0214").policy.policy.autonomy);
  assert.deepEqual(parseYaml(file), { ...EX.PolicyVersion12.value.policy }, "the whole example file is the spec's policy version 12");
  const levels = rows(section("policy", "autonomy")).filter((r) => /^\| `(explain|approve|envelope)` \| L\d /.test(r));
  assert.deepEqual(levels.map((r) => codes(r)[0]), [...AUTONOMY_LEVELS]);
  assert.deepEqual(levels.map((r) => r.split("|")[2].trim().slice(0, 2)), ["L0", "L1", "L2"]);
  assert.match(levels[1], /L1 Approve, the default/);
  assert.match(levels[2], /L2 Envelope, off until you turn it on/);
  assert.match(section("policy", "autonomy"), /The model never blocks or allows a client at any level\./);
  // The site-wide ceiling on any draft: documented, with the code's default, and in neither YAML block.
  const ceiling = section("policy", "ceiling");
  assert.ok(rows(section("policy", "autonomy")).some((r) => r.startsWith("| `limits.max_sessions_affected` |") && r.includes(`\`${DEFAULT_DRAFT_CEILING}\``)), "the key table has the ceiling and its default");
  assert.equal(S.Autonomy.properties.limits.properties.max_sessions_affected.default, DEFAULT_DRAFT_CEILING);
  assert.doesNotMatch(CANONICAL_AUTONOMY, /^  limits:/m, "the example block does not set it");
  const tooWide = fence("policy", "A draft over the site's ceiling (sample data)").body;
  assert.deepEqual(JSON.parse(tooWide.slice(tooWide.indexOf("{"))), content("/v1/changes", "post", "422", "tooWide"));
  assert.match(ceiling, /A setting, not a measurement\./);
  assert.match(ceiling, /reaches nobody/);
});

test("policy: every envelope key in the spec is in the table, and the reason codes are the ones checkEnvelope gives", () => {
  const table = rows(section("policy", "envelope")).slice(1).filter((r) => !/^\| Code /.test(r));
  const keys = table.filter((r) => !section("policy", "reasons").includes(r)).map((r) => codes(r.split("|")[1])[0]);
  const names = (schema, prefix = "") => Object.entries(schema.properties ?? {}).flatMap(([k, v]) => {
    const inner = v.type === "array" && v.items?.properties ? names(v.items, `${prefix}${k}[].`) : v.properties ? names(v, `${prefix}${k}.`) : [];
    return v.type === "array" && v.items?.properties ? [`${prefix}${k}`, ...inner] : v.properties ? inner : [`${prefix}${k}`];
  });
  assert.deepEqual(keys, names(S.Envelope), "the envelope table lists the spec's keys, in the spec's order");
  // The codes in the page are the codes in the code: read from the source, so a new reason fails here.
  const source = readFileSync(join(root, "site", "assets", "caseloop.mjs"), "utf8");
  const fn = source.slice(source.indexOf("export function checkEnvelope"), source.indexOf("const percent ="));
  const inCode = new Set([...fn.matchAll(/\bno\("([a-z_]+)"/g), ...fn.matchAll(/out\.push\(\["([a-z_]+)"/g)].map((m) => m[1]));
  for (const level of AUTONOMY_LEVELS.filter((l) => l !== "envelope")) inCode.add(`level_${level}`);
  const inPage = new Set(rows(section("policy", "reasons")).slice(1).flatMap((r) => codes(r.split("|")[1])));
  assert.deepEqual([...inPage].sort(), [...inCode].sort());
  assert.ok(inCode.size >= 16, `reason codes (${inCode.size})`);
});

test("policy: the test grammar, the five metrics, the verdicts, the change list and what is never drafted match caseloop.mjs", () => {
  const tests = section("policy", "tests");
  const metricRows = rows(tests).filter((r) => /^\| `[a-z_]+\.[a-z_]+` \|/.test(r));
  assert.deepEqual(metricRows.map((r) => codes(r)[0]), Object.keys(METRICS), "one row per metric, in the code's order");
  const examples = rows(tests).filter((r) => /^\| `[a-z_]+\.[a-z_]+ [<>]/.test(r));
  assert.equal(examples.length, Object.keys(METRICS).length, "one example for each metric");
  for (const r of examples) {
    const [, expr, reads] = r.split("|").map((c) => c.trim());
    assert.equal(reads, describeTest(expr.slice(1, -1)), `${expr} reads as the code describes it`);
  }
  // The two tests the brief names parse as the page says.
  assert.deepEqual(parseTest("human_check.pass_rate < baseline - 2pt"), { expr: "human_check.pass_rate < baseline - 2pt", metric: "human_check.pass_rate", op: "<", baseline_offset: -0.02 });
  assert.deepEqual(parseTest("signed_in.challenged_share > 0.5%"), { expr: "signed_in.challenged_share > 0.5%", metric: "signed_in.challenged_share", op: ">", value: 0.005 });
  for (const expr of S.Envelope.properties.verify.properties.revert_if.examples[0]) assert.ok(tests.includes(`\`${expr}\``), expr);
  for (const part of ["`<`, `<=`, `>` or `>=`", "`x2`", "`0.5%`", "`baseline - 2pt`"]) assert.ok(tests.includes(part), `the grammar names ${part}`);
  assert.throws(() => parseTest("pass_rate is fine"), /not a test this code can evaluate/);
  assert.deepEqual(rows(tests).filter((r) => new RegExp(`^\\| \`(${VERDICTS.join("|")})\` \\|`).test(r)).map((r) => codes(r)[0]), [...VERDICTS]);
  assert.deepEqual(JSON.parse(fence("policy", "chg_0214_1: its tests, evaluated").body), EX.Change0214.value.tests);
  assert.deepEqual(r14.change.tests.map((t) => [t.expr, t.result, t.observed]), EX.Change0214.value.tests.map((t) => [t.expr, t.result, t.observed]));

  const changes = section("policy", "changes");
  const list = rows(changes.slice(0, changes.indexOf("### Never drafted"))).slice(1);
  assert.deepEqual(list, Object.entries(CHANGE_TYPES).map(([name, t]) => `| \`${name}\` | ${t.params.map((p) => `\`${p}\``).join(", ")} | ${t.unattended ? `Yes, ${t.condition}` : "No: a person approves"} | ${t.does} |`), "the change list is CHANGE_TYPES, row for row");
  assert.equal(list.filter((r) => / Yes, /.test(r)).length, 4, "four changes may run unattended");
  const never = rows(section("policy", "never")).slice(1);
  assert.deepEqual(never.map((r) => codes(r)[0]), [...NEVER_DRAFTED], "the never-drafted table is NEVER_DRAFTED");
  // The refusal the page shows is what the code and the spec say.
  const refused = fence("policy", "A draft outside the list (sample data)").body;
  const problem = JSON.parse(refused.slice(refused.indexOf("{", refused.indexOf("422"))));
  assert.deepEqual(problem, content("/v1/changes", "post", "422", "outsideTheList"));
  assert.equal(compileChange({ type: "block_client", params: {} }, rec("0214").policy.policy).errors[0], problem.detail);
  for (const name of NEVER_DRAFTED) assert.equal(compileChange({ type: name, params: {} }, rec("0214").policy.policy).ok, false, `${name} never compiles`);
});

test("policy: overrides and expiry show the recorded diff and every key of an entry; cohort names are the ones the code accepts", () => {
  const over = section("policy", "overrides");
  assert.equal(fence("policy", "chg_0214_1: diff +6 −0 against policy v12").body, r14.change.diff.text.trimEnd());
  assert.deepEqual([r14.change.diff.added, r14.change.diff.removed, r14.change.base_version], [6, 0, 12]);
  const entry = S.Policy.properties.overrides.items.properties;
  const table = rows(over).slice(1);
  assert.deepEqual(table.slice(0, Object.keys(entry).length).map((r) => codes(r.split("|")[1])[0]), Object.keys(entry), "one row per key of an overrides entry, in the spec's order");
  for (const f of ["approver", "change_id", "case_id", "workflow", "expires_at", "rollout", "reverts"]) {
    assert.ok(S.PolicyVersion.properties[f], `PolicyVersion.${f}`);
    assert.ok(table.some((r) => codes(r.split("|")[1]).includes(f)), `the version table names ${f}`);
  }
  assert.match(over, /v14 here/);
  // Cohort names: every name the page spells is accepted, and the page spells every part.
  const [, ages, nets] = S.CohortName.pattern.match(/^\^\(([^)]+)\)\/\(([^)]+)\)\$$/);
  for (const slug of ["policy", "sdk"]) {
    const sec = slug === "policy" ? section("policy", "cohort-names") : section("sdk", "cohorts");
    for (const part of [...ages.split("|"), ...nets.split("|")]) assert.ok(sec.includes(`\`${part}\``), `/docs/${slug}/ names ${part}`);
  }
  for (const age of ages.split("|")) for (const net of nets.split("|")) {
    const c = parseCohort(`${age}/${net}`);
    assert.ok(c, `${age}/${net} is a cohort`);
    assert.ok(section("policy", "cohort-names").includes(`\`${c.session_age}\``) && section("policy", "cohort-names").includes(`\`${c.network_class}\``), `${age}/${net}: its policy keys are on the page`);
  }
  assert.equal(parseCohort("new-sessions/datacenter"), null);
  assert.match(section("sdk", "cohorts"), /Two ages and four classes make eight cohort names\./);
});

// ---------------------------------------------------------------------------------------------
// SDK reference
// ---------------------------------------------------------------------------------------------

test("sdk: overrides, policy_version, rollout and the counters behind the five metrics are the spec's", () => {
  const v13 = EX.PolicyVersion13.value;
  assert.deepEqual(parseYaml(fence("sdk", "Policy v13: the entry the SDK applies").body), { overrides: v13.policy.overrides });
  assert.deepEqual(r14.versions[1].policy.overrides, v13.policy.overrides, "the spec's v13 is what the replay publishes");
  const keys = rows(section("sdk", "overrides")).slice(1).map((r) => codes(r.split("|")[1])[0]);
  assert.deepEqual(keys, Object.keys(S.Policy.properties.overrides.items.properties).filter((k) => k !== "expires"), "every key a published entry can carry");
  assert.match(section("sdk", "overrides"), /even|still dropped at `expires_at`/);
  // The decision sample is the spec's, at the corrected time.
  const sample = fence("sdk", "A decision names its policy version").body;
  const shown = JSON.parse(sample.slice(sample.indexOf("{")));
  const decision = content("/v1/decisions/{ref}", "get", "200", "overBudget");
  for (const [k, v] of Object.entries(shown)) assert.deepEqual(v, decision[k], `decision.${k}`);
  assert.equal(shown.policy_version, 12);
  // One row per metric, each naming counters the spec defines.
  const table = rows(section("sdk", "counters")).slice(1);
  assert.deepEqual(table.map((r) => codes(r.split("|")[1])[0]), Object.keys(METRICS));
  assert.ok(S.SessionCounter.properties.cost && S.SessionCounter.properties.uid && S.SessionCounter.properties.s2xx);
  assert.match(section("sdk", "overrides"), /`rollout`[\s\S]*`log`[\s\S]*`share`[\s\S]*`enforced`/);
  assert.deepEqual(S.PolicyVersion.properties.rollout.properties.stage.enum, ["log", "share", "enforced"]);
  for (const e of ["challenge_issued", "challenge_passed"]) assert.ok(S.DecisionEvent.properties.type.enum.includes(e) && section("sdk", "counters").includes(`\`${e}\``), e);
  const page = md("sdk");
  assert.match(page, /decides every request locally, with no call to Core and no call to a model/);
  assert.match(page, /No request waits on Core, and none waits on a model\./);
  assert.match(page, /keeps no aggregated visitor metrics/);
  // Signatures and anchors other pages link to are still here.
  for (const id of ["quickstart", "packages", "backend", "keeps", "routes", "protected", "headers", "br-cost", "identify", "browser", "script-tag", "methods", "challenges", "signals", "mobile", "where-next"]) assert.match(page, new RegExp(`\\{#${id}\\}`), `#${id}`);
  for (const sig of ["br.status()", "`br.identify`", 'res.set("BR-Cost"', '<script src="/_br/sdk.js" data-site="site_123" async></script>']) assert.ok(page.includes(sig), sig);
});

// ---------------------------------------------------------------------------------------------
// Developer guide: where the loop touches each page; request economics as the floor
// ---------------------------------------------------------------------------------------------

test("developer guide: wire, integrations, choose and configuration show the loop with the spec's values and keep the floor", () => {
  // wire: the sync that delivers v13 carries the override the replay publishes.
  const sync = fence("wire", "The sync that delivers policy v13, abridged").body;
  const parts = sync.split("\n\n");
  const request = JSON.parse(parts[1]);
  const reply = JSON.parse(parts[2].slice(parts[2].indexOf("{")));
  const v13 = r14.versions[1];
  assert.equal(request.policy_version, 12);
  assert.ok(request.since * 1000 < Date.parse(v13.published_at) && Date.parse(v13.published_at) - request.since * 1000 <= 10000, "the instance last synced within one interval before v13 went live");
  assert.deepEqual(reply.policy.policy.overrides, v13.policy.overrides);
  assert.deepEqual(reply.policy.rollout, EX.PolicyVersion13.value.rollout);
  for (const k of ["version", "parent_version", "change_id", "case_id", "expires_at"]) assert.deepEqual(reply.policy[k], v13[k], `policy.${k}`);
  for (const prefix of ["decisions/", "state_5m/", "policy/", "cases/"]) for (const slug of ["wire", "choose", "integrations"]) assert.ok(md(slug).includes(`\`${prefix}\``) || md(slug).includes(`  ${prefix}`), `/docs/${slug}/ names ${prefix}`);
  // integrations: Slack first, a pull request and the console as the others; one call behind them all.
  const surfaces = section("integrations", "agent");
  assert.match(surfaces, /Slack is the first place it asks; a pull request on the policy file and the console are the others\./);
  const body = fence("integrations", "MK approves in Slack (sample data)").body;
  assert.deepEqual(JSON.parse(body.slice(body.indexOf("{"))), spec.paths["/v1/changes/{id}/decision"].post.requestBody.content["application/json"].examples.approve.value);
  const vias = rows(surfaces).slice(1).map((r) => r.match(/`via: ([a-z_]+)`/)[1]);
  assert.deepEqual(vias, ["slack", "pull_request", "console", "cli"]);
  for (const v of vias) assert.ok(S.Approver.properties.via.enum.includes(v), `via ${v} is in the spec`);
  assert.equal(EX.Case0214.value.file, "cases/2026/11/16/CASE-0214.json");
  assert.ok(md("integrations").includes(EX.Case0214.value.file));
  // configuration: the Warden's settings, the three credentials of the loop, pause and resume.
  const warden = section("configuration", "warden");
  for (const s of ["`BR_WARDEN_PROVIDER`", "`BR_WARDEN_MODEL`", "`BR_WARDEN_MODEL_URL`", "`warden_model_key`", "`br_agent_key`", "`autonomy.level`", "`autonomy.approvers`", "`autonomy.envelope`", "`autonomy.envelope.limits`", "`br agent pause`", "`br agent resume`"]) assert.ok(warden.includes(s), `configuration names ${s}`);
  const limits = S.Autonomy.examples[0].envelope.limits;
  assert.ok(warden.includes(`{ cases_per_day: ${limits.cases_per_day}, model_usd_per_month: ${limits.model_usd_per_month} }`));
  assert.deepEqual(S.AgentStatus.properties.model.properties.source.enum, ["own_key", "local"]);
  const creds = section("configuration", "credentials");
  for (const s of ["instanceKey", "consoleToken", "agentKey", "ingestKey"]) assert.ok(creds.includes(`#security-${s.toLowerCase()})`), `configuration lists ${s}`);
  assert.deepEqual(Object.keys(spec.components.securitySchemes), ["instanceKey", "consoleToken", "agentKey", "ingestKey"]);
  assert.match(creds, /Core's workflow credential/);
  // choose: the default level and the approvers, as the canonical block has them.
  const who = parseYaml(fence("choose", "botrampart.policy.yaml: who may say yes").body);
  assert.deepEqual(who, { autonomy: { level: "approve", approvers: S.Autonomy.examples[0].approvers } });
  assert.equal(S.Autonomy.properties.level.default, "approve");
  // The floor: each page says request economics holds alone.
  for (const slug of ["choose", "wire", "integrations", "configuration", "mcp"]) assert.match(md(slug), /Request economics is (the floor|complete alone)/, `/docs/${slug}/ keeps request economics as the floor`);
  for (const slug of ["choose", "wire", "integrations", "configuration"]) assert.match(md(slug), /Warden paused|paused or its model/, `/docs/${slug}/: with the Warden paused or its model down`);
  // How a temporary change reaches the SDK, on every page that describes it.
  for (const slug of ["choose", "wire", "sdk", "policy", "configuration"]) assert.ok(md(slug).includes("`expires_at`") && /own clock/.test(md(slug)), `/docs/${slug}/: dropped at expires_at by the SDK's own clock`);
});

// ---------------------------------------------------------------------------------------------
// API reference: the hand-written part
// ---------------------------------------------------------------------------------------------

test("api: the first calls cover cases, changes and the Warden with the spec's examples; the reading guide names the loop and the four schemes", () => {
  const json = (title) => { const t = terminal("api", title); return { ...t, value: JSON.parse(t.output) }; };
  const cases = json("The cases waiting for an answer");
  assert.equal(cases.op, "listCases");
  const inbox = content("/v1/cases", "get", "200", "inbox").cases.filter((c) => c.state === "awaiting_approval");
  assert.equal(cases.value.cases.length, inbox.length);
  cases.value.cases.forEach((c, i) => { for (const [k, v] of Object.entries(c)) assert.deepEqual(v, inbox[i][k], `case.${k}`); });
  const change = json("One change, abridged");
  assert.equal(change.op, "getChange");
  for (const [k, v] of Object.entries(change.value)) assert.deepEqual(v, EX.Change0214.value[k], `change.${k}`);
  const agent = json("The Warden's status, abridged");
  assert.equal(agent.op, "getAgent");
  for (const [k, v] of Object.entries(agent.value)) assert.deepEqual(v, EX.AgentRunning.value[k], `agent.${k}`);
  assert.match(html("api"), /<div class="tabs" data-tabs="cases-changes-thewarden">/);
  const reading = section("api", "reading");
  for (const id of ["listCases", "getCase", "listChanges", "getChange", "draftChange", "decideChange", "revertChange", "getAgent", "pauseAgent", "resumeAgent"]) assert.ok(reading.includes(`\`${id}\``), `the reading guide names ${id}`);
  for (const s of Object.keys(spec.components.securitySchemes)) assert.ok(reading.includes(`(#security-${s.toLowerCase()})`), `the credentials paragraph links ${s}`);
  assert.match(reading, /an agent key gets 403/);
  assert.match(reading, /Core's workflow publishes with a credential of its own/);
  for (const slug of ["api", "policy"]) {
    assert.match(md(slug), /\[Architecture design\]\(\/docs\/architecture\//, `/docs/${slug}/ links Architecture design`);
    assert.doesNotMatch(md(slug), /Design and architecture/, `/docs/${slug}/: the old label is gone`);
  }
});

// ---------------------------------------------------------------------------------------------
// Every sample on these pages sits beside "Sample data"; every block reaches the built page
// ---------------------------------------------------------------------------------------------

test("sample figures sit beside a sample-data label, and each code block is in the built page as written", () => {
  for (const slug of ["getting-started", "mcp", "wire", "integrations", "configuration", "sdk", "policy", "api"]) {
    const page = html(slug);
    const built = [...page.matchAll(/<pre\b[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre>/g)].map((m) => decode(m[1]));
    for (const f of fences(slug)) {
      if (f.title === "Quickstart prompt" || f.title === "Autoinstall prompt") continue;
      assert.ok(built.includes(f.body), `/docs/${slug}/: "${f.title ?? f.lang}" is on the built page`);
      // A block that quotes the sample cases is labelled in its title, in its own text, or in the
      // section that holds it, above the block.
      if (!/CASE-0\d{3}|chg_0\d{3}_\d/.test(f.body)) continue;
      // The generated reference labels its examples in the spec's own summaries (test/caseloop.test.mjs).
      if (slug === "api" && !["The cases waiting for an answer", "One change, abridged", "The Warden's status, abridged"].includes(f.title)) continue;
      const at = md(slug).indexOf(f.body);
      const lead = md(slug).slice(md(slug).lastIndexOf("\n## ", at), at);
      assert.ok(/sample data/i.test(f.title ?? "") || /^Sample data\./m.test(f.body) || /Sample data\./.test(lead), `/docs/${slug}/: "${f.title}" sits beside "Sample data"`);
    }
  }
});

// ---------------------------------------------------------------------------------------------
// One credential story for the MCP server, on every docs page
// ---------------------------------------------------------------------------------------------

test("no docs page lists the MCP server as a holder of a person's credential: br mcp runs on an agent key", () => {
  const PERSON = /consoleToken|console token|person['’]s (?:role-scoped )?credential|BR_CONSOLE_TOKEN/i;
  const MCP = /\bMCP\b|`br mcp`/;
  const pages = readdirSync(join(root, "site", "docs")).filter((n) => n.endsWith(".md")).map((n) => n.replace(/\.md$/, ""));
  assert.ok(pages.length >= 25 && ["mcp", "architecture", "agent-security", "security"].every((p) => pages.includes(p)));
  let holderTables = 0;
  for (const slug of pages) {
    const text = md(slug);
    // 1. No table row grants a person's credential and names the MCP server in the same row.
    for (const row of rows(text)) assert.ok(!(PERSON.test(row) && MCP.test(row)), `/docs/${slug}/: a table row puts the MCP server beside a person's credential: ${row.slice(0, 120)}`);
    // 2. In a table of who holds what, the agent key's holders include br mcp and the person's do not.
    const lines = text.split("\n");
    lines.forEach((line, i) => {
      const head = line.startsWith("| ") ? line.split("|").map((c) => c.trim()) : [];
      const col = head.findIndex((c) => /^(Held by|Who holds it)$/.test(c));
      if (col < 0) return;
      holderTables += 1;
      const body = [];
      for (let j = i + 2; j < lines.length && lines[j].startsWith("| "); j += 1) body.push(lines[j].split("|").map((c) => c.trim()));
      const agent = body.find((r) => /agentKey/.test(r[1]));
      const person = body.find((r) => /consoleToken/.test(r[1]));
      assert.ok(agent && person, `/docs/${slug}/: the table names agentKey and consoleToken`);
      assert.match(agent[col], /`br mcp`/, `/docs/${slug}/: br mcp is listed under the agent key`);
      assert.match(agent[col], /coding agent/);
      assert.doesNotMatch(person[col], /MCP|coding agent|agent\b/i, `/docs/${slug}/: the person's credential is held by people`);
    });
    // 3. No sentence has the MCP server start on, run on, carry, hold, use or take a person's credential.
    const prose = text.replace(/^(`{3}|~{4})[^\n]*\n[\s\S]*?\n\1$/gm, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1");
    for (const sentence of prose.split(/(?<=[.!?:;])\s+|\n+|\s*\|\s*/)) {
      if (!(PERSON.test(sentence) && MCP.test(sentence))) continue;
      assert.doesNotMatch(sentence, /(?:MCP(?: server)?|`br mcp`)[^.]*?\b(?:starts? on|runs? on|carr(?:y|ies)|holds?|uses?|takes?|with|under)\b[^.]*?(?:consoleToken|console token|person['’]s (?:role-scoped )?credential)/i, `/docs/${slug}/: ${sentence}`);
      // What is left says the opposite: a person's credential decides, and no MCP tool does.
      assert.match(sentence, /no MCP tool|a person['’]s credential decides/, `/docs/${slug}/: ${sentence}`);
    }
  }
  assert.equal(holderTables, 3, "architecture, the agent threat model and the MCP page each hold one table of credentials");
  // The pages that draw the boundary say it the same way.
  const boundary = rows(section("security", "boundaries")).map((r) => r.split("|").map((c) => c.trim()));
  assert.ok(boundary.some((r) => r[1] === "Console, Slack and CLI to Core" && /console token/.test(r[3])));
  const agentRow = boundary.find((r) => /^Your coding agent to Core, through `br mcp`$/.test(r[1]));
  assert.ok(agentRow && /^An agent key, read-only: deciding, reverting, pausing and resuming answer 403\.$/.test(agentRow[3]), "security #boundaries: your coding agent crosses on an agent key");
  assert.equal(boundary.findIndex((r) => r === agentRow), boundary.findIndex((r) => r[1] === "The Warden to Core") + 1);
  // The spec: the scheme that names br mcp is the agent key, and the person's scheme does not.
  assert.match(spec.components.securitySchemes.agentKey.description, /`br mcp`/);
  assert.doesNotMatch(spec.components.securitySchemes.consoleToken.description, /MCP|br mcp/);
  // The layers diagram and its description: a person's credential decides, on a label that ends
  // before the Slack box.
  const svg = readFileSync(join(root, "site", "assets", "docs", "warden-layers.svg"), "utf8");
  assert.ok(svg.includes(">a person's credential decides<") && !svg.includes("credential only"));
  assert.match(html("architecture"), /aria-label="BotRampart in three layers\.[^"]*the CLI and MCP server, where a person(?:'|&#39;|’)s credential decides\./);
});

