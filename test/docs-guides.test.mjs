// The architecture design and the user guide, agent first (agent-first plan, founder-approved
// 3 December 2026): Architecture design in three layers, Inside BotRampart with the case store and
// the workflow engine, Overview and Features opening with the Warden, the new Run it day to day,
// and the Warden in Self-hosting, Security and the FAQ. Facts are held against the spec and the
// reference loop, so these pages cannot drift from the code.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { listPages, LOOP, replayOf } from "../scripts/docs.mjs";
import { parseYaml } from "../scripts/yaml.mjs";
import { STAGES } from "../site/assets/caseloop.mjs";

const root = new URL("..", import.meta.url).pathname;
const dist = join(root, "dist");
if (!existsSync(join(dist, "docs", "index.html"))) execFileSync(process.execPath, [join(root, "scripts", "build.mjs")], { stdio: "inherit" });
const pages = listPages(join(root, "site", "docs"));
const src = (path) => readFileSync(join(root, path), "utf8");
const html = (route) => readFileSync(join(dist, route, "index.html"), "utf8");
const decode = (s) => s.replace(/<[^>]+>/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const article = (slug) => html(`/docs/${slug}/`).match(/<article[\s\S]*<\/article>/)[0];
const words = (slug) => decode(article(slug));
const md = (slug) => readFileSync(join(dist, "docs", `${slug}.md`), "utf8");
const section = (slug, id, next) => { const a = article(slug); const i = a.indexOf(`<h2 id="${id}">`); assert.ok(i > 0, `/docs/${slug}/#${id}`); return a.slice(i, next ? a.indexOf(`<h2 id="${next}">`) : undefined); };
const rowHeads = (t) => [...t.matchAll(/<th scope="row">([\s\S]*?)<\/th>/g)].map((m) => decode(m[1]).trim());
const blocks = (file, lang) => [...src(file).matchAll(new RegExp("```" + lang + " (?:title|cap)=\"([^\"]+)\"\\n([\\s\\S]*?)\\n```", "g"))].map((m) => ({ title: m[1], body: m[2] }));
const spec = parseYaml(src("spec/openapi.yaml"));
const GUIDES = ["architecture", "inside", "overview", "features", "operate", "self-hosting", "security", "faq"];

test("the guides are in their groups, and Run it day to day is a page of the User guide", () => {
  const at = (slug) => pages.find((p) => p.slug === slug);
  assert.deepEqual([at("operate").meta.title, at("operate").meta.group, at("operate").meta.order], ["Run it day to day", "User guide", 22]);
  assert.deepEqual([at("architecture").meta.title, at("architecture").meta.nav, at("architecture").meta.group], ["Architecture design", "Architecture design", "Architecture"]);
  assert.deepEqual(pages.filter((p) => p.meta.group === "User guide").map((p) => p.slug), ["overview", "features", "operate", "self-hosting", "security"]);
  const llms = readFileSync(join(dist, "docs", "llms.txt"), "utf8");
  assert.ok(llms.includes("/docs/operate.md): "), "llms.txt lists Run it day to day");
  // The page is named the way the sidebar names it: no link in these pages keeps the old label.
  for (const slug of GUIDES) assert.doesNotMatch(src(`site/docs/${slug}.md`), /Design and architecture/, `${slug}.md: the page is called Architecture design`);
});

test("vocabulary: our agent is the Warden on every guide page, and none says it suggests or that it is agentic", () => {
  for (const slug of GUIDES) {
    const w = words(slug);
    assert.match(w, /the Warden/, `/docs/${slug}/ names the Warden`);
    assert.doesNotMatch(w, /agentic/i, `/docs/${slug}/`);
    assert.doesNotMatch(w, /\b[Tt]he agent (suggests|reads|explains|uses|cannot)\b|suggests policy changes|Ask the agent|agent cannot write/, `/docs/${slug}/: the old agent wording`);
  }
});

test("Architecture design: three layers, every section, and every published anchor kept", () => {
  const a = article("architecture");
  const ids = [...a.matchAll(/<h2 id="([^"]+)">/g)].map((m) => m[1]);
  assert.deepEqual(ids, ["layers", "components", "principles", "credentials", "request-path", "token", "sync", "loop", "case-flow", "core", "lake", "decision-model", "licences", "measured", "where-next"].flatMap((x) => (x === "core" ? ["workflow", "agent", "failure", "core"] : [x])));
  const layers = section("architecture", "layers", "components");
  assert.deepEqual(rowHeads(layers.match(/<table>([\s\S]*?)<\/table>/)[1]), ["What you meet", "What moves a change", "What everything runs on"]);
  const w = decode(layers);
  assert.match(w, /The model plans\. Code executes\. You approve\./);
  assert.match(w, /compile, simulate, apply in steps, verify, revert, expire\. Deterministic, logged, and the only writer of policy versions/);
  assert.match(w, /Signals and the risk score, the challenge ladder, budgets and path prices, mint buckets, the policy file and the decision log/);
  assert.match(w, /Complete alone/);
  // The first figure on the page is the three layers, and its annotations make the claims checkable.
  assert.match(layers, /<figure class="diagram" tabindex="0"><svg role="img" aria-label="BotRampart in three layers\./);
  const svg = src("site/assets/docs/warden-layers.svg");
  for (const claim of ["What you meet", "What moves a change", "What everything runs on", "a person's credential decides", "no answer = no change", "the only writer", "separate credential", "no network call per request", "your bucket", "Code, not a model."]) assert.ok(svg.includes(claim.replace("'", "'")), `warden-layers.svg says: ${claim}`);
  // Components: the Warden, Core's workflow, and the case store are named where each runs.
  const comp = rowHeads(section("architecture", "components", "principles"));
  for (const c of ["Core", "Core's workflow", "Lake", "The Warden", "Console"]) assert.ok(comp.includes(c), `components: ${c}`);
  assert.match(decode(section("architecture", "components", "principles")), /The only writer of policy versions\./);
});

test("Architecture design: the four credentials are the Agent threat model's, word for word", () => {
  const table = (slug, id, next) => section(slug, id, next).match(/<table>([\s\S]*?)<\/table>/)[1];
  assert.equal(table("architecture", "credentials", "request-path"), table("agent-security", "reach", "threats"), "one table of credentials, told once");
  assert.equal(rowHeads(table("architecture", "credentials", "request-path")).length, 4);
  for (const scheme of ["agentKey", "consoleToken", "instanceKey", "ingestKey"]) assert.ok(spec.components.securitySchemes[scheme], `${scheme} is a credential in the spec`);
});

test("Architecture design: the workflow's states are the spec's, and run w_8831 is what the replay computes", () => {
  const flow = section("architecture", "workflow", "agent");
  const states = spec.components.schemas.Change.properties.state.enum;
  assert.deepEqual(states, ["awaiting_approval", "rejected", "applied", "kept", "reverted"]);
  const to = [...flow.matchAll(/<tr><th scope="row">[\s\S]*?<\/th><td>[\s\S]*?<\/td><td><code>([a-z_]+)<\/code><\/td>/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(to)].sort(), [...states].sort(), "every state a change can reach, and no other");
  assert.match(decode(flow), /no answer means no change/);
  const [, v13, v14] = replayOf().versions;
  const run = blocks("site/docs/architecture.md", "text").find((b) => b.title.includes("w_8831"));
  assert.ok(run && run.title.includes("sample data"), "the run's record is marked as sample data");
  const clock = (iso) => iso.slice(11, 16);
  assert.equal(run.body, [
    `v${v13.version}  published ${clock(v13.published_at)} by ${v13.published_by} · approver ${v13.approver.id} via ${v13.approver.via} · change ${v13.change_id} · case ${v13.case_id} · expires ${clock(v13.expires_at)}`,
    `v${v14.version}  published ${clock(v14.published_at)} by ${v14.published_by} · reverts v${v14.reverts.version}, change ${v14.reverts.change_id}, reason ${v14.reverts.reason}`,
  ].join("\n"));
  assert.equal(v13.workflow, "w_8831");
  assert.equal(v14.workflow, "w_8831");
});

test("Architecture design: the case data flow ends in a file under cases/ beside decisions/, and the failure modes say what still decides requests", () => {
  const flow = section("architecture", "case-flow", "workflow");
  assert.match(flow, /<figure class="diagram" tabindex="0"><svg role="img" aria-label="From a five-minute state to a case file/);
  const file = spec.components.examples.Case0214.value.file;
  assert.equal(file, "cases/2026/11/16/CASE-0214.json");
  const svg = src("site/assets/docs/warden-case-flow.svg");
  for (const claim of [file, "beside decisions/", "your bucket", "read-only key", "the only writer", "bands only", "a_01JD7K", "chg_0214_1", "diff +6 −0", "v12 → v13 → v14", "sample data"]) assert.ok(svg.includes(claim), `warden-case-flow.svg says: ${claim}`);
  assert.ok(md("architecture").includes(`  ${file} `), "the data layout lists the case file");
  assert.equal([...flow.matchAll(/<li>/g)].length, 7, "seven steps from a state to a verdict");
  const fail = section("architecture", "failure", "core");
  assert.deepEqual(rowHeads(fail), ["The Warden's model is down or slow", "The decision model is down", "Core is down", "The lake is unreachable", "Slack is unreachable", "The Warden is paused"]);
  const still = [...fail.matchAll(/<tr><th scope="row">[\s\S]*?<\/th><td>[\s\S]*?<\/td><td>([\s\S]*?)<\/td>/g)].map((m) => decode(m[1]));
  assert.equal(still.length, 6);
  for (const cell of still) assert.match(cell, /The SDK/, "in every failure the SDK still decides requests");
  assert.match(decode(fail), /A temporary change still stops at its stamped expiry/);
  // The system diagram names the agent as the pages do.
  assert.ok(src("site/assets/docs/system.svg").includes(">The Warden<"));
});

test("Inside BotRampart: the case store prints the spec's case file, and the workflow engine prints what the replay publishes", () => {
  const ids = [...article("inside").matchAll(/<h2 id="([^"]+)">/g)].map((m) => m[1]);
  for (const id of ["quickstart", "components", "path", "sync", "core", "lake", "decision", "cases", "workflow", "agent", "threats", "measured"]) assert.ok(ids.includes(id), `/docs/inside/#${id}`);
  const json = blocks("site/docs/inside.md", "json");
  const file = json.find((b) => b.title.startsWith("cases/2026/11/16/CASE-0214.json"));
  assert.ok(file && file.title.includes("sample data"));
  const shown = JSON.parse(file.body);
  const example = spec.components.examples.Case0214.value;
  for (const [k, v] of Object.entries(shown)) {
    if (k === "findings") {
      assert.equal(v.length, example.findings.length);
      for (const [fk, fv] of Object.entries(v[0])) assert.deepEqual(fv, example.findings[0][fk], `findings[0].${fk}`);
    } else if (k === "indicators") assert.deepEqual(v, example.indicators.map(({ kind, value }) => ({ kind, value })));
    else assert.deepEqual(v, example[k], `case file: ${k}`);
  }
  assert.ok(Object.keys(shown).length >= 18, "most of the case file is shown");
  const [, v13, v14] = replayOf().versions;
  const strip = ({ policy, comment, ...rest }) => rest;
  assert.deepEqual(JSON.parse(json.find((b) => b.title.startsWith("Policy v13")).body), strip(v13), "policy v13 is the replay's");
  assert.deepEqual(JSON.parse(json.find((b) => b.title.startsWith("Policy v14")).body), strip(v14), "policy v14 is the replay's");
  const w = words("inside");
  assert.match(w, /one JSON file under the cases\/ prefix in your bucket, beside decisions\//);
  assert.match(w, /it holds the only credential that publishes/);
  assert.match(w, /Sample data\. CASE-0214 is made up to show the format of a case file\./);
  assert.match(article("inside"), /<code class="language-shell" data-op="getCase">/);
});

test("Overview opens with the Warden and the loop, then the foundations; its anchors hold", () => {
  const a = article("overview");
  const strip = a.indexOf('<ol class="loopstrip"');
  assert.ok(strip > 0 && strip < a.indexOf('<h2 id="what">'), "the six-stage strip comes before the foundations");
  assert.ok(a.indexOf('<h2 id="warden">') < strip);
  assert.deepEqual([...a.slice(strip).match(/<ol class="loopstrip"[^>]*>([\s\S]*?)<\/ol>/)[1].matchAll(/<b>([^<]+)<\/b>/g)].map((m) => m[1]), STAGES.map((x) => x.label));
  assert.equal(LOOP.length, 6);
  for (const id of ["what", "idea", "session", "economics", "ceiling", "mint", "loop", "explain", "not", "glossary"]) assert.match(a, new RegExp(`<h2 id="${id}">`), `/docs/overview/#${id}`);
  const w = words("overview");
  assert.match(w, /BotRampart is open-source bot defense run by an agent/);
  assert.match(w, /The model plans\. Code executes\. You approve\./);
  assert.match(w, /It can raise a bot's price\. It cannot lock a person out\./);
  assert.match(w, /complete alone: with the Warden paused or its model down, they still defend the site/);
  // The sample decision stamped policy v12 is dated before v13 went live at 10:12.
  assert.ok(md("overview").includes('"ts": "2026-11-16T10:02:41Z"'));
  const glossary = rowHeads(section("overview", "glossary", "where-next"));
  for (const term of ["The Warden", "Case", "Change", "Envelope"]) assert.ok(glossary.includes(term), `glossary: ${term}`);
});

test("Features leads with the Warden's four jobs; what it runs on follows, and #detection holds", () => {
  const a = article("features");
  const ids = [...a.matchAll(/<h2 id="([^"]+)">/g)].map((m) => m[1]);
  assert.deepEqual(ids.slice(0, 2), ["warden", "detection"]);
  const warden = section("features", "warden", "detection");
  assert.deepEqual([...warden.matchAll(/<li><b>([^<]+)<\/b>/g)].map((m) => m[1]).slice(0, 4), ["Install.", "Learn.", "Defend.", "Explain and tune."]);
  const w = decode(warden);
  assert.match(w, /One agent, four jobs\./);
  assert.match(w, /Detect, Investigate, Draft, Apply, Verify, Roll back/);
  assert.match(w, /No answer means no change\./);
  assert.match(w, /Off until you turn it on\./);
  assert.match(w, /the Warden never blocks or allows a client/);
  assert.match(w, /Each part is complete alone\./);
});

const JOBS = ["first-days", "approve", "read-case", "why", "envelope", "pause", "revert", "weekly", "harmful", "next"];
const CLI = { "br cases list": "listCases", "br cases show": "getCase", "br changes show": "listChanges", "br changes approve": "decideChange", "br changes reject": "decideChange", "br changes revert": "revertChange", "br agent status": "getAgent", "br agent pause": "pauseAgent", "br agent resume": "resumeAgent" };

test("Run it day to day: one job per section with its command, the shared components, and no table of its own", () => {
  const a = article("operate");
  assert.deepEqual([...a.matchAll(/<h2 id="([^"]+)">/g)].map((m) => m[1]), JOBS);
  assert.doesNotMatch(a, /<table>/, "it links the Warden pages for the why and repeats none of their tables");
  assert.match(a, /<figure class="chat approval" data-mock/, "the Slack approval message");
  assert.match(a, /<figure class="casefile" data-mock>[\s\S]*?<span class="cf-id">CASE-0214<\/span>/, "the case file");
  assert.equal([...a.matchAll(/<li class="cf-row"/g)].length, 6);
  // Every br command on a guide page names its operation.
  for (const slug of ["operate", "self-hosting"]) {
    for (const [, op, code] of article(slug).matchAll(/<code class="language-shell"(?: data-op="([A-Za-z]+)")?>([\s\S]*?)<\/code>/g)) {
      for (const line of decode(code).split(/(?=br (?:cases|changes|agent|mcp))/).filter((l) => /^br (cases|changes|agent|mcp)/.test(l))) {
        const cmd = Object.keys(CLI).find((c) => line.startsWith(c));
        assert.ok(cmd, `/docs/${slug}/: ${line.slice(0, 40)} is a command of the CLI`);
        assert.equal(op, CLI[cmd], `/docs/${slug}/: ${cmd} names ${CLI[cmd]}`);
      }
    }
  }
  const ops = new Set([...a.matchAll(/data-op="([A-Za-z]+)"/g)].map((m) => m[1]));
  for (const op of ["listCases", "getCase", "getDecision", "listChanges", "putPolicy", "decideChange", "pauseAgent", "getAgent", "resumeAgent", "revertChange"]) assert.ok(ops.has(op), `operate names ${op}`);
  // The weekly pass is read with parameters the spec defines.
  const params = spec.paths["/v1/cases"].get.parameters.map((p) => p.name);
  assert.ok(params.includes("type") && params.includes("state"));
  assert.ok(md("operate").includes("/v1/cases?type=drift&state=open"));
  const w = words("operate");
  assert.match(w, /If nobody clicks, nothing changes\./);
  assert.match(w, /Leave level: explain in the policy file\./);
  assert.match(w, /the Warden cannot edit it/);
  assert.match(w, /Drafts already waiting for a person stay where they are/);
  // The question by reference is the answer the site already gives, marked as a sample. Since the
  // agent-first home page it sits on the Warden's page (/agent/#interfaces), not on the home page.
  const why = decode(section("operate", "why", "envelope"));
  for (const part of ["BR-9Q2X", "Rule risk-5, policy v12", "risk 6", "query explain_decision · 4 rows", "Sample conversation. Session BR-9Q2X is made up to show the format.", "CASE-0216"]) assert.ok(why.includes(part), `why: ${part}`);
  const onSite = decode(src("site/agent/index.html").replace(/<\/?code>/g, ""));
  for (const part of ["BR-9Q2X", "Rule risk-5, policy v12", "risk 6", "query explain_decision · 4 rows", "Sample conversation. Session BR-9Q2X is made up to show the format.", "CASE-0216"]) assert.ok(onSite.includes(part), `/agent/ gives the same answer: ${part}`);
  const mock = src("MOCK_FIGURES.md");
  for (const what of ["/docs/operate/", "/docs/architecture/", "/docs/inside/", "w_8831"]) assert.ok(mock.includes(what), `MOCK_FIGURES.md lists ${what}`);
});

test("Self-hosting runs the Warden: its key, its model, the Slack app, and pausing; failures leave the site defended", () => {
  const s = section("self-hosting", "warden", "sizing");
  const w = decode(s);
  for (const part of ["read-only lake key", "br/v1/", "your own key for a hosted model", "a model you run yourself", "Socket Mode", "level: explain", "The Warden holds no credential that publishes."]) assert.ok(w.includes(part), `self-hosting: ${part}`);
  assert.match(s, /data-op="getAgent">br agent status</);
  assert.match(s, /data-op="pauseAgent">br agent pause</);
  const fail = rowHeads(section("self-hosting", "failure", "where-next"));
  for (const row of ["Core down", "The Warden's model unreachable", "The Warden paused or stopped"]) assert.ok(fail.includes(row), `failure: ${row}`);
  // The cost table names the Warden's model bill and gives no figure for it.
  const cost = section("self-hosting", "cost", "lake");
  const row = cost.match(/<tr><th scope="row">The Warden's model[\s\S]*?<\/tr>/)[0];
  assert.doesNotMatch(decode(row), /\$\s?\d|\d\s?tokens/, "no dollar or token figure for an investigation");
  assert.match(decode(row), /limits\.model_usd_per_month/);
});

test("Security gains induced friction and points to the Agent threat model; #model-agent keeps its study", () => {
  const a = article("security");
  const ids = [...a.matchAll(/<h2 id="([^"]+)">/g)].map((m) => m[1]);
  assert.ok(ids.indexOf("induced-friction") === ids.indexOf("model-agent") + 1, "induced friction follows the model section");
  const s = section("security", "induced-friction", "delivery");
  assert.equal([...s.matchAll(/<li><b>/g)].length, 5, "five controls");
  const w = decode(s);
  assert.match(w, /use the mitigation as the attack/);
  for (const part of ["Established and signed-in sessions are outside every unattended change", "max_sessions_affected", "max_signed_in_affected", "checked on every five-minute window", "CASE-0031"]) assert.ok(w.includes(part), `induced friction: ${part}`);
  assert.equal(replayOf("case-0031").case.verdict, "harmful");
  const model = section("security", "model-agent", "induced-friction");
  assert.match(model, /<a href="\/docs\/agent-security\/">Agent threat model<\/a>/);
  assert.match(decode(model), /88\.2%/);
  assert.match(decode(model), /under a separate credential the Warden never holds/);
  // The threats table carries the same row on both pages that print it.
  const row = (slug) => article(slug).match(/<tr><th scope="row">Induced friction[\s\S]*?<\/tr>/)[0];
  assert.equal(row("security"), row("inside"));
});

test("the FAQ answers what a buyer asks about an agent, and gives no figure for what it costs", () => {
  const a = article("faq");
  const ids = [...a.matchAll(/<h2 id="([^"]+)">/g)].map((m) => m[1]);
  const agent = ["agent-block", "agent-wrong", "agent-cost", "agent-data", "agent-off", "agent-path", "agent-approver"];
  assert.deepEqual(ids.filter((x) => x.startsWith("agent-")), agent);
  const answer = (id) => decode(section("faq", id, ids[ids.indexOf(id) + 1]));
  assert.match(answer("agent-block"), /No\. The model never blocks or allows a client/);
  assert.match(answer("agent-wrong"), /reverts the change on the first one that trips/);
  const cost = answer("agent-cost");
  assert.match(cost, /The billing unit stays the protected session, never the case\./);
  assert.match(cost, /your own model key or a local model/);
  assert.doesNotMatch(cost, /\$\s?\d|\bUSD\s?\d|\d\s?(dollars|cents)\b|\d[\d,.]*\s?[kKmM]?\s?tokens\b/, "no dollar or token figure for an investigation");
  assert.match(answer("agent-data"), /never a URL, a search term, a username, an IP address or any text a visitor typed/);
  assert.match(answer("agent-off"), /br agent pause/);
  assert.match(answer("agent-path"), /No\. The SDK decides each request in your app with no network call\./);
  assert.match(answer("agent-approver"), /allow\[0\]/);
  for (const id of ["captcha", "bot-or-not", "fingerprint", "latency", "core-down", "model", "cost", "licence", "receipts"]) assert.ok(ids.includes(id), `/docs/faq/#${id} is kept`);
});
