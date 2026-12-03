// The Warden's docs (agent-first plan, founder-approved 3 December 2026): eight pages in the group
// "The Warden", told with one vocabulary and one sample case. These tests hold the fixed words, the
// canonical case, the envelope, the change list, the model-call list, the caps and the off switch,
// and the three components the pages share: the six-stage strip, the case file and the Slack
// approval message. The browser checks measure the components at 1440, 390 and 360 in both themes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { extname, join } from "node:path";
import { listPages, LOOP, CASE, CASE_CHANGE, APPROVAL, caseOf, caseNote, caseFileText, caseChangeMarkdown, markdownToHtml, toMarkdown, SITE_URL } from "../scripts/docs.mjs";
import { parseYaml } from "../scripts/yaml.mjs";
import { STAGES, CHANGE_TYPES, AGENT_TOOLS, NEVER_DRAFTED, METRICS, parseTest, replayCase } from "../site/assets/caseloop.mjs";

const root = new URL("..", import.meta.url).pathname;
const dist = join(root, "dist");
if (!existsSync(join(dist, "docs", "index.html"))) execFileSync(process.execPath, [join(root, "scripts", "build.mjs")], { stdio: "inherit" });
const pages = listPages(join(root, "site", "docs"));
const html = (route) => readFileSync(join(dist, route, "index.html"), "utf8");
const text = (path) => readFileSync(join(dist, path), "utf8");
const src = (path) => readFileSync(join(root, path), "utf8");
const decode = (s) => s.replace(/<[^>]+>/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ");
const article = (slug) => html(`/docs/${slug}/`).match(/<article[\s\S]*<\/article>/)[0];
const words = (slug) => decode(article(slug));
const md = (slug) => text(`/docs/${slug}.md`);

const WARDEN = [
  ["agent", "The Warden"], ["cases", "Cases"], ["playbooks", "Playbooks"], ["changes", "Changes and the change list"],
  ["autonomy", "Autonomy and the envelope"], ["verify", "Verify and roll back"], ["models", "Models and cost"], ["agent-security", "Agent threat model"],
];
const SLUGS = WARDEN.map(([s]) => s);
// The recorded cases the spec package ships, and what the reference loop computes from each.
const recording = (id) => JSON.parse(src(`site/assets/cases/${id}.json`));
const replay = (id) => replayCase(recording(id));

test("the group The Warden has its eight pages, in order, each with a Markdown twin and an llms.txt entry", () => {
  const group = pages.filter((p) => p.meta.group === "The Warden");
  assert.deepEqual(group.map((p) => [p.slug, p.meta.title]), WARDEN);
  const llms = text("/docs/llms.txt");
  const block = llms.slice(llms.indexOf("\n### The Warden\n")).split(/\n### /)[1];
  for (const p of group) {
    assert.ok(existsSync(join(dist, p.md)), `${p.md} is built`);
    assert.ok(block.includes(`- [${p.meta.title}](${SITE_URL}${p.md}): ${p.meta.description}`), `llms.txt lists ${p.md} under The Warden`);
    assert.match(md(p.slug), new RegExp(`^# ${p.meta.title}$`, "m"));
    // The lede opens with what the reader gets: a verb addressed to the reader, not a definition.
    assert.match(p.meta.lede, /^(Hand|Follow|Know|See|Decide|Run|Give) /, `${p.file}: the lede opens with what the reader gets`);
    assert.doesNotMatch(p.meta.lede, /^(This page|Every|Each|The |BotRampart (is|sits|checks))/, `${p.file}: lede`);
  }
  const side = html("/docs/agent/").match(/<div class="gn-full">([\s\S]*?)<\/div><\/nav>/)[1];
  const mine = side.match(/<p class="sg-title">The Warden<\/p><ul>([\s\S]*?)<\/ul>/)[1];
  assert.deepEqual([...mine.matchAll(/<a href="\/docs\/([a-z-]+)\/"/g)].map((m) => m[1]), SLUGS, "the sidebar lists them in order");
});

test("the loop is always the same six stages in the same order, with who acts in each", () => {
  assert.deepEqual(LOOP.map((x) => x.name), ["Detect", "Investigate", "Draft", "Apply", "Verify", "Roll back"]);
  assert.deepEqual(LOOP.map((x) => x.who), ["code + the decision model", "the Warden, read-only", "the Warden drafts, code compiles and simulates", "you, or your envelope", "code", "code, automatic"]);
  // The docs do not keep their own copy: the stages are the reference loop's.
  assert.deepEqual(LOOP.map((x) => [x.id, x.name, x.who]), STAGES.map((x) => [x.id, x.label, x.who]), "the strip's stages are caseloop.mjs STAGES");
  for (const x of LOOP) for (const mark of x.actor.split(" ")) assert.ok(STAGES.find((y) => y.id === x.id).actors.map((y) => (y === "envelope" ? "person" : y)).includes(mark), `${x.id}: the mark ${mark} is one of the stage's actors`);
  let strips = 0;
  for (const slug of SLUGS) {
    for (const [, strip] of article(slug).matchAll(/<ol class="loopstrip"[^>]*>([\s\S]*?)<\/ol>/g)) {
      strips += 1;
      assert.deepEqual([...strip.matchAll(/<b>([^<]+)<\/b>/g)].map((m) => m[1]), LOOP.map((x) => x.name), `/docs/${slug}/: the strip's stages`);
      assert.deepEqual([...strip.matchAll(/<span class="ls-who">([^<]+)<\/span>/g)].map((m) => decode(m[1]).trim()), LOOP.map((x) => x.who), `/docs/${slug}/: who acts`);
    }
    assert.ok(md(slug).includes("Detect → Investigate → Draft → Apply → Verify → Roll back") || !/class="loopstrip"/.test(article(slug)), `/docs/${slug}.md carries the loop its page shows`);
  }
  assert.ok(strips >= 5, `pages that show the strip (${strips})`);
  // The stage table on the Warden's page: one row per stage, in order, with who acts and a guardrail.
  const table = article("agent").match(/<h2 id="loop">[\s\S]*?<table>([\s\S]*?)<\/table>/)[1];
  assert.deepEqual([...table.matchAll(/<th scope="col"[^>]*>([^<]+)<\/th>/g)].map((m) => m[1]), ["Stage", "Who acts", "What happens", "Guardrail"]);
  assert.deepEqual([...table.matchAll(/<th scope="row">([^<]+)<\/th>/g)].map((m) => m[1]), LOOP.map((x) => x.name));
  const rows = [...table.matchAll(/<tr><th scope="row">[^<]+<\/th><td>([\s\S]*?)<\/td>/g)].map((m) => decode(m[1]).trim().toLowerCase());
  assert.deepEqual(rows, LOOP.map((x) => x.who.toLowerCase()), "the table's Who acts column is the loop's");
  // A page marks the stages it is about.
  assert.match(article("verify"), /<li data-actor="code" aria-current="step"><span class="ls-n">05<\/span><b>Verify<\/b>/);
  assert.match(article("verify"), /<li data-actor="code" aria-current="step"><span class="ls-n">06<\/span><b>Roll back<\/b>/);
  assert.throws(() => markdownToHtml("<!-- @loop: propose -->"), /unknown stage/);
});

// The canonical case, word for word (brief §3). The same ids, times and numbers on every page.
const CANON = `CASE-0214 · slow scrape on /api/search · hosting networks · closed · contained · 22 min
10:05 detect Search spend from new sessions on hosting networks is six times its baseline for a second window. The decision model answers: automated, content scraping. state_5m 10:00, 10:05 · answer a_01JD7K · bands cost_vs_baseline x6_plus
10:06 investigate 412 sessions, each under budget, 38 searches apiece, no pointer or key input, two TLS families. Same networks appeared in CASE-0198. Signed-in sessions unaffected. 4 named queries · 1,930 rows · window 09:35 to 10:05
10:07 draft Lower the search budget for sessions under 10 minutes old on hosting networks; expire in 60 minutes. Simulated on the last 24 hours: 1.9% of sessions affected, 0 signed-in. diff +6 −0 against policy v12 · success: cohort spend back under x2 · harm: human-check pass rate −2 pt
10:12 apply Approved by MK in Slack. Published as policy v13 with a 60-minute expiry. approver mk@ · workflow w_8831
10:27 verify Three windows later: cohort spend at 1.2 times baseline. Human-check pass rate unchanged. No new complaints by reference. success met · harm test clear
11:12 roll back Expiry reached; v13's change reverted as v14. Spend stayed at baseline for three more windows. Case closed; networks saved as indicators.`;
const flat = (s) => s.replace(/\s+/g, " ").trim();

test("every case file is a replay of a recorded case; CASE-0214 is the brief's, word for word, on every page that tells it", () => {
  assert.equal(flat(caseFileText()), flat(CANON), "the case file's text is the brief's, word for word");
  // The docs take the case from the code: what a page shows is what replayCase computes.
  const r = replay("case-0214");
  assert.equal(`${CASE.id} · ${CASE.title} · ${CASE.state}`, r.case.header, "the header is the replay's");
  assert.deepEqual(CASE.rows.map((x) => [x.time, x.stage, x.text, x.evidence]), r.timeline.map((t) => [t.time, t.stage, t.text, t.evidence ?? ""]), "the rows are the replay's timeline");
  assert.deepEqual(CASE.rows.map((x) => x.stage), LOOP.map((x) => x.id), "one row per stage, in the loop's order");
  assert.deepEqual(CASE_CHANGE, { change: "lower_cohort_budget", path_class: "search", cohort: "new-sessions/hosting", expires: "60m" });
  assert.deepEqual(CASE_CHANGE, { change: r.change.type, path_class: r.change.params.path_class, cohort: r.change.params.cohort, expires: r.change.expires });
  let shown = 0;
  const where = {};
  for (const slug of SLUGS) {
    for (const [fig] of article(slug).matchAll(/<figure class="casefile"[\s\S]*?<\/figure>/g)) {
      shown += 1;
      const id = fig.match(/<span class="cf-id">(CASE-\d{4})<\/span>/)[1].toLowerCase();
      (where[id] ??= []).push(slug);
      const k = caseOf(id);
      const rr = replay(id);
      assert.match(fig, /^<figure class="casefile" data-mock>/, `/docs/${slug}/: the case file is marked as sample data`);
      assert.ok(fig.includes(`<p class="cf-note">${caseNote(id)}</p>`), `/docs/${slug}/: the sample note sits in the case file`);
      const head = fig.match(/<figcaption class="cf-head"><span class="cf-id">([^<]+)<\/span><span class="cf-title">([^<]+)<\/span><span class="cf-state">([^<]+)<\/span><\/figcaption>/);
      assert.equal(head.slice(1).map((x) => decode(x)).join(" · "), rr.case.header, `/docs/${slug}/: the header is the replay's`);
      assert.equal(k.id, rr.case.id);
      // Every row a page shows is one of the replay's rows, whole.
      const rows = [...fig.matchAll(/<li class="cf-row"[^>]*><span class="cf-time">([^<]+)<\/span><span class="cf-stage">([^<]+)<\/span><div class="cf-body"><p>([\s\S]*?)<\/p>(?:<p class="cf-ev">([\s\S]*?)<\/p>)?<\/div><\/li>/g)];
      assert.ok(rows.length >= 1, `/docs/${slug}/: rows`);
      for (const [, time, stage, body, ev] of rows) {
        const row = rr.timeline.find((t) => t.time === time && t.label === stage);
        assert.ok(row, `/docs/${slug}/: ${time} ${stage} is a row of ${k.id}`);
        assert.equal(decode(body.replace(/<\/?span[^>]*>/g, "")).trim(), row.text);
        assert.equal(decode(ev ?? "").trim(), row.evidence ?? "");
      }
      assert.ok(md(slug).includes(caseNote(id)), `/docs/${slug}.md carries the sample note`);
    }
  }
  assert.ok(shown >= 7, `case files shown (${shown})`);
  assert.deepEqual(Object.keys(where).sort(), ["case-0031", "case-0214", "case-0217"], "the three recorded cases are all shown");
  assert.deepEqual([where["case-0217"], where["case-0031"]], [["autonomy"], ["verify"]], "the login change that waits is on Autonomy; the harmful change is on Verify");
  assert.equal([...article("agent").matchAll(/<li class="cf-row"/g)].length, 6, "the Warden's page shows the whole case");
  assert.equal([...article("cases").matchAll(/<li class="cf-row"/g)].length, 6, "and so does the Cases page");
  assert.ok(md("cases").includes(caseFileText()), "the Markdown twin prints the case as text");
  // CASE-0217 stops at Apply, waiting; CASE-0031 is applied by an envelope rule, trips and reverts.
  assert.match(article("autonomy"), /<li class="cf-row" data-actor="person" data-status="waiting"><span class="cf-time">03:12<\/span><span class="cf-stage">Apply<\/span>/);
  assert.match(words("autonomy"), /reason path_class_never · approvers mk, ops-oncall · no answer means no change/);
  assert.match(words("verify"), /approver envelope rule allow\[0\] · workflow w_0457/);
  assert.match(words("verify"), /Harm test failed; v5's change reverted as v6, 10 minutes after it went live\./);
  // No page tells CASE-0214 with other numbers (the other two cases keep their own).
  for (const slug of SLUGS) {
    const t = decode(article(slug).replace(/<figure class="casefile"[\s\S]*?<\/figure>/g, (fig) => (fig.includes('<span class="cf-id">CASE-0214</span>') ? fig : "")));
    for (const [bad, why] of [[/CASE-0214[^.]{0,80}\b(2[013-9]|1\d|3\d) min/, "22 min"], [/\b41[013-9] sessions/, "412 sessions"], [/policy v1[0156]\b/, "v12 to v14"]]) assert.doesNotMatch(t, bad, `/docs/${slug}/: the case is ${why}`);
  }
  // The sample cases are recorded where every sample figure is.
  const mock = src("MOCK_FIGURES.md");
  for (const what of ["CASE-0214", "412 sessions", "1,930 rows", "1.9% of sessions", "22 min", "/docs/cases/", "CASE-0217", "CASE-0031", "/docs/verify/"]) assert.ok(mock.includes(what), `MOCK_FIGURES.md lists ${what}`);
  assert.throws(() => markdownToHtml("<!-- @case-file: case-9999 -->"), /no recorded case/);
  assert.match(toMarkdown("<!-- @case-file: case-0031 verify -->"), /```text title="CASE-0031 \(sample data\)"\nCASE-0031 · search burst/);
});

test("the inbox on the Cases page is the six canonical cases, newest first, beside a sample note", () => {
  const a = article("cases");
  const table = a.match(/<h2 id="inbox">[\s\S]*?<table>([\s\S]*?)<\/table>/)[1];
  assert.deepEqual([...table.matchAll(/<th scope="row">([^<]+)<\/th>/g)].map((m) => m[1]), ["CASE-0217", "CASE-0216", "CASE-0215", "CASE-0214", "CASE-0212", "CASE-0198"]);
  const t = decode(table);
  for (const part of ["credential stuffing on /login · residential proxies", "login is outside the envelope", "BR-9Q2X quoted in Slack · rule risk-5", "rule loosened for sessions with input, approved by MK",
    "checkout traffic x4 · launch sale", "Did nothing, and says why", "Worked · contained in 22 min", "rule geo-legacy has not fired in 30 days", "change drafted"]) assert.ok(t.includes(part), `inbox: ${part}`);
  assert.match(decode(a.slice(a.indexOf('<h2 id="inbox">'))), /Sample data\. These six cases are made up to show the inbox\./);
  // Types, classifications and verdicts are the fixed sets.
  const w = words("cases");
  for (const x of ["Attack", "False positive", "Drift", "Question", "Organic spike", "Inconclusive", "worked", "partly", "no effect", "harmful"]) assert.ok(w.includes(x), `cases: ${x}`);
  assert.match(w, /under the cases\/ prefix in your own bucket, beside decisions\//);
  // The same six rows as the spec's listCases example, and the spec's states and schema names.
  const spec = parseYaml(src("spec/openapi.yaml"));
  const inbox = spec.paths["/v1/cases"].get.responses["200"].content["application/json"].examples.inbox.value.cases;
  const shown = [...table.matchAll(/<tr><th scope="row">([^<]+)<\/th><td>[\s\S]*?<\/td><td>([\s\S]*?)<\/td>/g)].map((m) => [m[1], decode(m[2]).trim()]);
  assert.deepEqual(shown, inbox.map((c) => [c.id, c.title]), "ids and titles are the spec's");
  const states = spec.components.schemas.Case.properties.state.enum;
  assert.deepEqual(states, ["open", "awaiting_approval", "applied", "closed"]);
  const st = a.slice(a.indexOf('<h2 id="states">'), a.indexOf('<h2 id="one-case">'));
  for (const x of states) assert.ok(st.includes(`<b>${x.replace("_", " ")}</b>`), `cases: the state ${x}`);
  for (const x of ["Case", "Finding", "Change", "ChangeVerdict", "Indicator"]) {
    assert.ok(spec.components.schemas[x], `${x} is a schema`);
    assert.ok(a.includes(`<a href="/docs/api/#schema-${x}"><code>${x}</code></a>`), `cases: ${x} links to its schema`);
  }
  assert.doesNotMatch(w, /Hashes of the networks/);
  assert.match(w, /The networks \(ASNs\) and TLS families in the case/);
});

const ENVELOPE = `autonomy:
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

test("autonomy: three levels with Approve as the default, the envelope YAML as written, and the Slack approval message", () => {
  assert.ok(md("autonomy").includes("```yaml title=\"botrampart.policy.yaml: the autonomy block\"\n" + ENVELOPE + "\n```"), "the envelope block is the brief's, character for character");
  // And it is the autonomy block of the recorded policy the sample case runs on.
  assert.deepEqual(parseYaml(ENVELOPE).autonomy, recording("case-0214").policy.policy.autonomy, "the envelope block is the recording's");
  const a = article("autonomy");
  const levels = a.match(/<h2 id="levels">[\s\S]*?<table>([\s\S]*?)<\/table>/)[1];
  assert.deepEqual([...levels.matchAll(/<th scope="row">([^<]+)<\/th>/g)].map((m) => m[1]), ["L0 Explain", "L1 Approve, the default", "L2 Envelope, off until you turn it on"]);
  assert.deepEqual([...levels.matchAll(/<td><code>([a-z]+)<\/code><\/td>/g)].map((m) => m[1]), ["explain", "approve", "envelope"]);
  for (const slug of SLUGS) assert.doesNotMatch(words(slug), /\bL3\b/, `/docs/${slug}/: no third rung is offered`);
  // The approval message: one typed change, its simulation and two tests, and the choices.
  const msg = a.match(/<figure class="chat approval" data-mock[\s\S]*?<\/figure>/);
  assert.ok(msg, "the Slack approval message");
  const t = decode(msg[0]);
  assert.ok(t.includes("CASE-0214 · slow scrape on /api/search · hosting networks"));
  assert.ok(t.includes("change lower_cohort_budget · path class search · cohort new-sessions/hosting · expires 60m"));
  assert.ok(t.includes("simulated on the last 24 hours · 1.9% of sessions affected · 0 signed-in"));
  assert.ok(t.includes("success: cohort spend back under x2 · harm: human-check pass rate −2 pt"));
  assert.deepEqual([...msg[0].matchAll(/<div class="chat-actions">([\s\S]*?)<\/div>/g)].flatMap((m) => [...m[1].matchAll(/<span>([^<]+)<\/span>/g)].map((x) => x[1])), APPROVAL.ask.actions);
  assert.deepEqual(APPROVAL.ask.actions, ["Approve for 60 min", "Approve and keep", "Reject", "Open the case"]);
  assert.ok(t.includes("Approved by MK") && t.includes("policy v13 with a 60-minute expiry") && t.includes("approver mk@ · workflow w_8831"));
  // Verify is code: the message does not have the Warden checking its own change.
  assert.ok(t.includes("Core checks it at 10:27, three windows from now, and reverts it if the harm test trips."));
  assert.doesNotMatch(t, /\bI (check|undo|revert)\b/);
  assert.match(t, /Sample conversation\. CASE-0214 is made up to show the format\./);
  assert.match(msg[0], /<figcaption class="illus">/);
  // The message is not a control: nothing in it is a link or a button a reader could try to press.
  assert.doesNotMatch(msg[0], /<a\b|<button\b/);
  const w = words("autonomy");
  assert.match(w, /No answer means no change\./);
  assert.match(w, /the Warden may not make it/);
  assert.match(w, /Only a person can make a change permanent\./);
});

test("changes: the typed list, what may apply unattended, and what is never drafted, as the code has them", () => {
  const a = article("changes");
  const table = a.match(/<h2 id="list">[\s\S]*?<table>([\s\S]*?)<\/table>/)[1];
  const cells = (t) => [...t.matchAll(/<tr><th scope="row">([\s\S]*?)<\/th><td>([\s\S]*?)<\/td>/g)].map((m) => m.slice(1, 3).map((x) => decode(x).replace(/\s+,/g, ",").trim()));
  const rows = cells(table);
  const params = cells(a.match(/<h2 id="list">[\s\S]*?<table>[\s\S]*?<\/table>[\s\S]*?<table>([\s\S]*?)<\/table>/)[1]);
  const typed = Object.entries(CHANGE_TYPES);
  assert.equal(typed.length, 7);
  assert.deepEqual(rows.map((x) => x[0]), [...typed.map(([name]) => name), "Anything else, as a free diff"], "the seven typed changes of caseloop.mjs, in its order, then the free diff");
  typed.forEach(([name, t], k) => {
    assert.match(rows[k][1], t.unattended ? /^Yes/ : /^No$/, `${name}: unattended`);
    if (t.unattended && t.needs_expiry) assert.match(rows[k][1], /with an expiry/, `${name}: needs an expiry`);
    for (const word of (t.condition ?? "").split(", ").filter(Boolean)) assert.ok(rows[k][1].includes(word.replace("with expiry", "with an expiry").replace("in log mode", "log mode")), `${name}: ${word}`);
  });
  assert.deepEqual(rows[7], ["Anything else, as a free diff", "No"]);
  assert.deepEqual(params, typed.map(([name, t]) => [name, t.params.join(", ")]), "each change's parameters are the code's");
  const never = a.slice(a.indexOf('<h2 id="never">'), a.indexOf('<h2 id="path">'));
  for (const x of ["Blocking or allowing a client", "Deleting a rule", "Keys, and signal or privacy modes", "The envelope itself"]) assert.ok(decode(never).includes(x), `never drafted: ${x}`);
  assert.deepEqual([...never.matchAll(/<code>([a-z_]+)<\/code>/g)].map((m) => m[1]), [...NEVER_DRAFTED], "the names that never compile are the code's");
  // The change of the sample case and its diff are printed from the replay.
  const m = md("changes");
  const c = replay("case-0214").change;
  assert.ok(m.includes(caseChangeMarkdown()), "the change block is generated");
  assert.match(m, /id {13}chg_0214_1\nchange {9}lower_cohort_budget\ncohort {9}new-sessions\/hosting\npath_class {5}search\nbudget_factor {2}0\.5\nexpires {8}60m\n/);
  assert.ok(m.includes("simulated      412 of 21,700 sessions (1.9%) · 0 signed-in · last 24 hours"));
  assert.ok(m.includes(`\`\`\`text title="Its diff against policy v12: +6 −0"\n${c.diff.text.trimEnd()}\n\`\`\``), "the diff is the compiled change's, line for line");
  assert.deepEqual([c.diff.added, c.diff.removed, c.base_version], [6, 0, 12]);
  const w = words("changes");
  for (const x of ["The typed change", "The diff", "The reason", "The simulated effect", "A success test", "A harm test", "An expiry"]) assert.ok(w.includes(x), `a change carries: ${x}`);
  assert.match(w, /Approving, rejecting and reverting take a person's credential/);
  assert.match(w, /The Warden's key is answered with 403 on all three\./);
  assert.match(w, /It has no tool that approves\./);
  assert.match(w, /the SDK stops applying the entry at that time even if Core is unreachable/);
});

test("playbooks: the nine tools as the code has them, none of which publishes, the attack playbook in the order the recording runs it, and the caps", () => {
  const a = article("playbooks");
  const table = a.match(/<h2 id="tools">[\s\S]*?<table>([\s\S]*?)<\/table>/)[1];
  const rows = [...table.matchAll(/<tr><th scope="row"><code>([a-z_]+)<\/code><\/th>/g)].map((m) => m[1]);
  assert.deepEqual(rows, Object.keys(AGENT_TOOLS), "the nine tools of caseloop.mjs, in its order");
  assert.equal(rows.length, 9);
  // What each tool writes, as the code has it: six write nothing, one a finding, two a draft.
  const writers = (what) => Object.entries(AGENT_TOOLS).filter(([, t]) => t.writes === what).map(([name]) => name);
  assert.deepEqual([writers("nothing").length, writers("a finding on the case"), writers("a draft on the case").sort()], [6, ["write_finding"], ["draft_change", "suggest_policy_change"]]);
  assert.ok(a.includes("Six tools write nothing: they read your decision log and your cases with a read-only key. <code>write_finding</code> writes a finding onto the case; <code>draft_change</code> and <code>suggest_policy_change</code> write a draft onto it."));
  // Steps 2 to 8 of the attack playbook are the tool calls of the recorded case, in order.
  const steps = a.match(/<h2 id="attack">[\s\S]*?<table>([\s\S]*?)<\/table>/)[1];
  const ran = [...steps.matchAll(/<tr><th scope="row">[^<]+<\/th><td><code>([a-z_]+)<\/code><\/td><td>(?:Named query <code>([a-z_]+)<\/code>)?/g)].map((m) => (m[2] ? `${m[1]}:${m[2]}` : m[1]));
  assert.deepEqual(ran, recording("case-0214").model.warden.tool_calls.map((t) => (t.args.query ? `${t.tool}:${t.args.query}` : t.tool)));
  const w = words("playbooks");
  assert.match(w, /No tool publishes a policy\./);
  assert.match(w, /Neither a finding nor a draft reaches traffic\./);
  assert.match(w, /Indicators in, case ids out/);
  assert.match(w, /three caps: tool calls , tokens and time/);
  assert.match(w, /goes to a person as inconclusive/);
  for (const x of ["Attack", "False positive", "Drift", "Question", "organic spike"]) assert.ok(w.includes(x), `playbooks: ${x}`);
});

test("verify: the tests are written in the grammar the code parses, harm is checked on every window, and CASE-0031 shows a change reverting itself", () => {
  const a = article("verify");
  const table = a.match(/<h2 id="grammar">[\s\S]*?<table>([\s\S]*?)<\/table>/)[1];
  assert.deepEqual([...table.matchAll(/<th scope="row"><code>([a-z_.]+)<\/code><\/th>/g)].map((m) => m[1]), Object.keys(METRICS), "the five metrics a test can read");
  // Every test printed on a Warden page parses, and the sample case's tests are the replay's.
  let parsed = 0;
  for (const slug of SLUGS) for (const [expr] of md(slug).matchAll(/\b[a-z_]+\.[a-z_]+ (?:<=|>=|<|>) (?:baseline(?: [+-] \d+pt)?|x?\d+(?:\.\d+)?%?)/g)) { parseTest(expr); parsed += 1; }
  assert.ok(parsed >= 8, `tests printed and parsed (${parsed})`);
  const tests = replay("case-0214").change.tests;
  assert.ok(md("verify").includes(`success  ${tests.find((t) => t.kind === "success").expr}\nharm     ${tests.find((t) => t.kind === "harm").expr}\n`));
  const w = words("verify");
  assert.match(w, /It checks the harm tests on every window and reverts on the first one that trips\./);
  assert.match(w, /among sessions that send input events/);
  assert.match(w, /the SDK stops applying the change then even if Core is unreachable/);
  assert.match(w, /Rolling back takes exactly that change out and publishes the result as the next version/);
  // A harm measure the page names is one the code can evaluate.
  if (/completions on priced paths/.test(w)) assert.ok(Object.keys(METRICS).some((k) => /complet/.test(k)), "completions on priced paths is a metric in caseloop.mjs");
  for (const v of ["Worked", "Partly", "No effect", "Harmful"]) assert.ok(a.includes(`<th scope="row">${v}</th>`), `verdict ${v}`);
  // CASE-0031: applied by the envelope, harmful on the second window, reverted, cohort paused.
  const r = replay("case-0031");
  assert.deepEqual([r.case.verdict, r.verification.windows, r.change.revert_reason, r.agent.paused_cohorts], ["harmful", 2, "harm_test", ["new-sessions/mobile"]]);
  assert.match(a, /<span class="cf-id">CASE-0031<\/span>/);
  assert.match(w, /Core reverted the change 10 minutes after it went live/);
  assert.match(a, /<code class="language-shell">npm run replay -- case-0031<\/code>/);
});

test("the trust line, the safety line and the permanent rule are said where autonomy is described", () => {
  assert.ok(words("agent").includes("The model plans. Code executes. You approve."), "the trust line");
  assert.ok(words("agent").includes("It can raise a bot's price. It cannot lock a person out."), "the safety line");
  for (const slug of ["agent", "changes", "models"]) assert.match(words(slug), /never blocks or allows a client|Neither model blocks or allows a client/, `/docs/${slug}/: the model never blocks or allows a client`);
  assert.match(words("agent-security"), /Block or allow a client\./);
  const rules = article("agent").match(/<h2 id="rules">Seven rules<\/h2>\s*<ol>([\s\S]*?)<\/ol>/)[1];
  assert.equal((rules.match(/<li>/g) ?? []).length, 7, "seven rules");
  const jobs = article("agent").match(/<h2 id="jobs">One agent, four jobs<\/h2>[\s\S]*?<table>([\s\S]*?)<\/table>/)[1];
  assert.deepEqual([...jobs.matchAll(/<th scope="row">([^<]+)<\/th>/g)].map((m) => m[1]), ["Install", "Learn", "Defend", "Explain and tune"]);
  for (const id of ["jobs", "loop", "case", "ladder", "rules", "foundations", "interfaces", "pause"]) assert.match(article("agent"), new RegExp(`<h2 id="${id}">`), `/docs/agent/#${id}`);
  // Vocabulary: our agent is the Warden; "agentic" is never used; the stage is Draft.
  for (const slug of SLUGS) {
    const w = words(slug);
    assert.doesNotMatch(w, /agentic/i, `/docs/${slug}/: "agentic"`);
    assert.doesNotMatch(md(slug), /agentic/i);
    assert.match(w, /the Warden/, `/docs/${slug}/ names the Warden`);
  }
  // The group's own page is named once in the breadcrumb and in the phone bar.
  assert.match(html("/docs/agent/"), /<nav class="crumbs" aria-label="Breadcrumb"><ol><li><a href="\/docs\/">Docs<\/a><\/li><li><span aria-current="page">The Warden<\/span><\/li><\/ol><\/nav>/);
  assert.match(html("/docs/agent/"), /<span class="gn-where">The Warden<\/span>/);
  assert.match(html("/docs/cases/"), /<span class="gn-where">The Warden · Cases<\/span>/);
  assert.match(words("agent"), /They are complete alone: with the Warden paused or its model down, they still defend the site\./);
});

test("Models and cost states the cost rule in words and gives no dollar or token figure for an investigation", () => {
  const a = article("models");
  const rule = a.match(/<h2 id="cost-rule">The cost rule<\/h2>\s*<ol>([\s\S]*?)<\/ol>/)[1];
  const heads = [...rule.matchAll(/<li><b>([^<]+)<\/b>/g)].map((m) => m[1]);
  assert.deepEqual(heads, ["The unit stays the protected session.", "Never per case.", "Your key or a local model.", "One case per attack.", "A two-step investigation.", "Caps in the envelope."]);
  for (const body of [words("models"), md("models")]) {
    assert.doesNotMatch(body, /\$\s?\d|\bUSD\s?\d|\d\s?(dollars|cents)\b/i, "no dollar figure");
    assert.doesNotMatch(body, /\d[\d,.]*\s?[kKmM]?\s?(input |output )?tokens\b/, "no token figure");
    assert.doesNotMatch(body, /per (case|investigation) (costs|is about|is around)/i);
  }
  // The five caps, each with where it is set.
  const caps = a.match(/<h2 id="caps">The five caps<\/h2>[\s\S]*?<table>([\s\S]*?)<\/table>/)[1];
  assert.deepEqual([...caps.matchAll(/<th scope="row">([^<]+)<\/th>/g)].map((m) => m[1]), ["Tool calls", "Tokens", "Time", "Cases per day", "Model dollars per month"]);
  assert.ok(caps.includes("<code>limits.cases_per_day</code>") && caps.includes("<code>limits.model_usd_per_month</code>"));
  assert.ok(md("models").includes("limits: { cases_per_day: 20, model_usd_per_month: 40 }"), "the limits line is the envelope's");
  const w = words("models");
  assert.match(w, /in every edition of BotRampart, Community included, with every level of autonomy/);
  assert.match(w, /every case records the tool calls, tokens and seconds it used/);
});

test("Models and cost lists exactly what a model call contains: bands, hashes and class names, never text a visitor typed", () => {
  const a = article("models");
  const call = a.slice(a.indexOf('<h2 id="call">'), a.indexOf('<h2 id="down">'));
  const rows = [...call.matchAll(/<th scope="row">([^<]+)<\/th>/g)].map((m) => m[1]);
  assert.deepEqual(rows, ["The case header", "Cohort keys", "Bands from the state", "The decision model's answer", "Results of named queries", "Session samples", "Class names", "Earlier cases", "The playbook", "Your question"]);
  const t = decode(call);
  assert.match(t, /holds no text a visitor typed/);
  for (const x of ["cost_vs_baseline: x6_plus", "hashed id", "TLS families", "path class names", "Case ids and the indicators they share"]) assert.ok(t.includes(x), `in the call: ${x}`);
  const never = t.slice(t.indexOf("It never contains:"));
  for (const x of ["a URL or a query string", "a search term", "a form field", "a username or an email address", "a raw user-agent string", "an IP address", "a cookie or a token", "a request or response body", "a secret from your configuration"]) assert.ok(never.includes(x), `never in a call: ${x}`);
  // Band names on the page are the spec's.
  const spec = src("spec/openapi.yaml");
  for (const band of ["cost_vs_baseline", "new_session_share", "sessions_with_input_events"]) assert.ok(spec.includes(`${band}:`), `${band} is a band in the spec`);
  assert.ok(spec.includes("examples: [x6_plus]"));
});

test("the off switch is on the pages that describe autonomy, and it leaves the site defended", () => {
  for (const slug of ["agent", "autonomy", "agent-security"]) {
    const a = article(slug);
    assert.match(a, /<code class="language-shell" data-op="pauseAgent">br agent pause<\/code>/, `/docs/${slug}/: br agent pause`);
    assert.match(words(slug), /[Ii]nvestigations in flight are cancelled|cancels investigations in flight/, `/docs/${slug}/: investigations in flight are cancelled`);
    assert.match(words(slug), /Drafts already waiting for a person stay where they are/, `/docs/${slug}/: waiting drafts stay`);
    assert.match(words(slug), /nothing is applied unattended/, `/docs/${slug}/: nothing applies unattended`);
    assert.match(words(slug), /[Bb]udgets, the challenge ladder and the policy file keep working/, `/docs/${slug}/: the floor holds`);
  }
  assert.match(article("agent"), /data-op="resumeAgent">br agent resume</);
  assert.match(article("agent"), /data-op="getAgent">br agent status</);
});

// The ten operations the Warden adds (brief §3). Each is named by at least one sample, and every
// br command and case, change or agent route carries its data-op.
const OPS = ["listCases", "getCase", "listChanges", "getChange", "draftChange", "decideChange", "revertChange", "getAgent", "pauseAgent", "resumeAgent"];
const CLI = {
  "br cases list": "listCases", "br cases show": "getCase", "br changes show": ["listChanges", "getChange"], "br changes approve": "decideChange", "br changes reject": "decideChange",
  "br changes revert": "revertChange", "br agent status": "getAgent", "br agent pause": "pauseAgent", "br agent resume": "resumeAgent", "br mcp": "draftChange",
};

test("samples that call the Warden name their operation: every br command and every case, change and agent route", () => {
  const used = new Set();
  const seen = new Set();
  for (const slug of SLUGS) {
    for (const [, attrs, body] of article(slug).matchAll(/<pre\b[^>]*><code([^>]*)>([\s\S]*?)<\/code><\/pre>/g)) {
      const code = body.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&").trim();
      const op = attrs.match(/data-op="([^"]+)"/)?.[1];
      const calls = /^br (cases|changes|agent|mcp)\b|\/v1\/(cases|changes|agent)\b/m.test(code);
      if (!calls) continue;
      assert.ok(op, `/docs/${slug}/: a sample that calls the Warden lacks data-op: ${code.slice(0, 60)}`);
      assert.ok(OPS.includes(op), `/docs/${slug}/: ${op} is one of the Warden's operations`);
      used.add(op);
      for (const line of code.split("\n").filter((l) => l.startsWith("br "))) {
        const cmd = Object.keys(CLI).sort((x, y) => y.length - x.length).find((c) => line === c || line.startsWith(`${c} `));
        assert.ok(cmd, `/docs/${slug}/: "${line}" is a br command the brief names`);
        seen.add(cmd);
        assert.ok([CLI[cmd]].flat().includes(op), `/docs/${slug}/: "${line}" is ${[CLI[cmd]].flat().join(" or ")}, not ${op}`);
      }
      const path = code.match(/\/v1\/(?:cases|changes|agent)[A-Za-z0-9_/-]*/)?.[0];
      if (path) {
        const want = { "/v1/cases": "listCases", "/v1/changes": "listChanges", "/v1/agent/pause": "pauseAgent", "/v1/agent/resume": "resumeAgent", "/v1/agent": "getAgent" }[path]
          ?? (/^\/v1\/cases\/[^/]+$/.test(path) ? "getCase" : /\/decision$/.test(path) ? "decideChange" : /\/revert$/.test(path) ? "revertChange" : "getChange");
        assert.equal(op, want, `/docs/${slug}/: ${path}`);
      }
    }
  }
  assert.deepEqual([...used].sort(), [...OPS].sort(), "every one of the ten operations is shown by a sample");
  assert.deepEqual([...seen].sort(), Object.keys(CLI).sort(), "every br command the brief names is shown");
  // A line that installs br is an availability claim; none is on these pages.
  for (const slug of SLUGS) assert.doesNotMatch(md(slug), /\b(npm|pnpm|yarn|bun|npx|brew|pip|cargo|go) (i|install|add|get)\b[^\n]*\bbr\b|curl[^\n]*\|\s*(sh|bash)/, `/docs/${slug}.md: an install line`);
});

test("the Warden's diagrams are inline, themed SVG with mono annotations that make a claim checkable", () => {
  const where = { "warden-trust": "agent-security", "warden-apply": "autonomy", "warden-verify": "verify", "warden-layers": "architecture", "warden-case-flow": "architecture" };
  for (const [name, slug] of Object.entries(where)) {
    const file = src(`site/assets/docs/${name}.svg`);
    assert.doesNotMatch(file, /\sid="|\sstyle="|<style|<script|href="/, `${name}.svg is CSP-safe and carries no ids`);
    assert.match(file, /<title>[^<]+<\/title>/);
    assert.match(file, /font-family="'BR Mono', ui-monospace, Menlo, monospace"/, `${name}.svg has mono annotations`);
    const a = article(slug);
    assert.match(a, new RegExp(`<figure class="diagram" tabindex="0"><svg role="img" aria-label="[^"]{80,}"`), `/docs/${slug}/: an inline, described figure`);
    assert.match(a, /<figcaption>[^<]+/);
    const m = md(slug).match(new RegExp(`\\]\\((/assets/docs/${name}\\.[0-9a-f]{10}\\.svg) "`));
    assert.ok(m && existsSync(join(dist, m[1])), `${name}.svg is linked under its fingerprinted name in the Markdown`);
    // Every text and shape follows the reader's theme: it carries a wd- class docs.css colours.
    for (const [tag] of file.matchAll(/<(?:rect|path|text)\b[^>]*>/g)) assert.match(tag, /class="wd-[a-z-]+"/, `${name}.svg: ${tag.slice(0, 60)}`);
  }
  const trust = src("site/assets/docs/warden-trust.svg");
  for (const claim of ["read-only key", "no write credential", "your bucket", "the only writer", "separate credential", "never text a visitor typed", "a person's credential only", "no answer = no change"]) assert.ok(trust.includes(claim), `warden-trust.svg says: ${claim}`);
  const apply = src("site/assets/docs/warden-apply.svg");
  for (const claim of ["no answer = no change", "the only writer", "separate credential"]) assert.ok(apply.includes(claim), `warden-apply.svg says: ${claim}`);
  const verify = src("site/assets/docs/warden-verify.svg");
  for (const claim of ["after_windows: 3", "your bucket", "sample data", "policy v13", "reverted as v14", "10:12", "10:27", "11:12"]) assert.ok(verify.includes(claim), `warden-verify.svg says: ${claim}`);
  const css = src("site/assets/docs.css");
  for (const cls of new Set([trust, apply, verify].flatMap((f) => [...f.matchAll(/class="(wd-[a-z-]+)"/g)].map((m) => m[1])))) assert.ok(css.includes(`.${cls}`), `docs.css colours .${cls}`);
});

test("the Warden's components: generated from one source, themed by tokens, still, and phone-safe in the stylesheet", () => {
  const css = src("site/assets/docs.css");
  const start = css.indexOf("/* ---------- The Warden:");
  const end = css.indexOf("/* ---------- Search (dialog");
  assert.ok(start > 0 && end > start, "the Warden block in docs.css");
  const block = css.slice(start, end).replace(/\/\*[\s\S]*?\*\//g, "");
  // Light and dark both hold because every colour is a theme token: no literal colour in the block.
  assert.doesNotMatch(block, /#[0-9a-fA-F]{3,8}\b|\brgb\(|\bhsl\(/, "colours come from the theme tokens");
  assert.doesNotMatch(block, /prefers-color-scheme/);
  // Nothing moves and nothing starts hidden.
  assert.doesNotMatch(block, /(?<![-\w])(animation|transition|transform)\s*:|opacity\s*:\s*0|display\s*:\s*none|visibility\s*:\s*hidden/, "the components are still and always visible");
  assert.doesNotMatch(block, /box-shadow:\s*0 /, "hairline borders, no floating shadow");
  for (const sel of [".loopstrip", ".casefile", ".cf-row", ".approval", ".ls-key"]) assert.ok(block.includes(sel), `docs.css styles ${sel}`);
  assert.match(block, /@media \(max-width: 720px\) \{\s*\.docs-shell \.guide \.loopstrip \{ grid-template-columns: 1fr 1fr; \}/, "the strip folds to two columns on a phone");
  assert.match(block, /@media \(max-width: 600px\) \{[\s\S]*?\.cf-body \{ grid-column: 1 \/ -1; \}/, "a case row stacks on a phone");
  // The Markdown twins get text, not markup.
  const out = toMarkdown("<!-- @loop -->\n\n<!-- @case-file: draft -->\n\n<!-- @slack-approval -->");
  assert.doesNotMatch(out, /<!-- @|<figure|<ol/);
  assert.match(out, /\*\*The loop:\*\* Detect → Investigate → Draft → Apply → Verify → Roll back/);
  assert.match(out, /```text title="CASE-0214 \(sample data\)"\nCASE-0214 · /);
  assert.match(out, /```text title="Slack: the approval message \(sample\)"\n#site-defense/);
  assert.throws(() => markdownToHtml("<!-- @slack-approval: draft -->"), /takes no arguments/);
  // A table of sentences is marked, keeps a readable width on a phone and scrolls in its region.
  assert.match(markdownToHtml("<!-- table: wide -->\n| A | B | C |\n| --- | --- | --- |\n| x | y | z |").html, /^<div class="tablewrap tw-read" data-cols="3">/);
  assert.match(markdownToHtml("| A | B |\n| --- | --- |\n| x | y |").html, /^<div class="tablewrap" data-cols="2">/);
  assert.throws(() => markdownToHtml("<!-- table: wide -->\n\nText."), /without a table/);
  assert.doesNotMatch(toMarkdown("<!-- table: wide -->\n| A | B |\n| --- | --- |\n| x | y |"), /<!--/);
  assert.match(block, /@media \(max-width: 720px\) \{\s*\.docs-shell \.guide \.tablewrap\.tw-read table \{ min-width: 33rem; \}/);
});

test("docs home and llms.txt lead with the Warden", () => {
  const home = html("/docs/").match(/<article[\s\S]*<\/article>/)[0];
  const pagesTable = decode(home.slice(home.indexOf('<h2 id="pages">'), home.indexOf('<h2 id="agents">')));
  for (const [, title] of WARDEN) assert.ok(pagesTable.includes(title), `the docs home lists ${title}`);
  for (const [slug] of WARDEN) assert.ok(home.includes(`href="/docs/${slug}/"`), `the docs home links /docs/${slug}/`);
  const llms = text("/docs/llms.txt");
  assert.match(llms, /^> BotRampart is open-source bot defense run by an agent, on your own servers\. Its agent, the Warden, /m);
  const use = llms.slice(llms.indexOf("## When to use BotRampart"), llms.indexOf("## Common starting points"));
  assert.match(use.split("\n").filter((l) => l.startsWith("- "))[0], /an agent runs and you can check: the Warden works every attack as a case/, "When to use opens with the Warden");
  assert.match(use, /holds with the agent paused/);
  const starts = llms.slice(llms.indexOf("## Common starting points"), llms.indexOf("## Docs\n")).split("\n").filter((l) => l.startsWith("- "));
  assert.deepEqual(starts.slice(0, 4).map((l) => l.match(/\/docs\/([a-z-]+)\.md\)$/)[1]), ["agent", "cases", "autonomy", "agent-security"], "Common starting points open with the Warden's pages");
  assert.match(llms, /^7\. Draft, never approve\./m, "a coding agent is told that approval is a person's");
  assert.match(src("site/assets/docs.js"), /const SUGGESTED = \[\n {2}\["The Warden", "\/docs\/agent\/"/, "search suggests the Warden first");
});

// ---------------------------------------------------------------------------------------------
// In a browser: the components at 1440, 390 and 360, dark and light
// ---------------------------------------------------------------------------------------------
let browser = null;
for (const dir of [process.env.PLAYWRIGHT_DIR, root, join(homedir(), "workspace/botrampart/greenhouse"), join(homedir(), "workspace/vc-joe/greenhouse")].filter(Boolean)) {
  try { browser = await createRequire(join(dir, "noop.js"))("playwright").chromium.launch(); break; } catch { /* not here */ }
}
const skip = browser ? false : "Playwright with Chromium is not installed";
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".md": "text/markdown; charset=utf-8", ".json": "application/json" };
const server = createServer((req, res) => {
  let p = join(dist, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (existsSync(p) && statSync(p).isDirectory()) p = join(p, "index.html");
  if (!existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" });
  res.end(readFileSync(p));
});
const base = await new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(`http://127.0.0.1:${server.address().port}`)));

// What the page shows: sideways scroll, each component's box, its columns, and the contrast of its
// smallest text against the nearest painted background.
const measure = () => {
  const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const rgba = (css) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = "#000"; ctx.fillStyle = css; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data]; };
  const over = (top, under) => { const a = top[3] / 255; return [0, 1, 2].map((k) => top[k] * a + under[k] * (1 - a)).concat(255); };
  const bgOf = (el) => {
    const stack = [];
    for (let n = el; n; n = n.parentElement) { const c = rgba(getComputedStyle(n).backgroundColor); if (c[3] > 0) stack.push(c); if (c[3] === 255) break; }
    let out = rgba(getComputedStyle(document.documentElement).backgroundColor);
    if (out[3] === 0) out = [255, 255, 255, 255];
    for (const c of stack.reverse()) out = over(c, out);
    return out;
  };
  const contrast = (el) => { const bg = bgOf(el); const fg = over(rgba(getComputedStyle(el).color), bg); const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x); return (a + 0.05) / (b + 0.05); };
  const box = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, width: r.width, height: r.height }; };
  const all = (sel) => [...document.querySelectorAll(sel)];
  const low = [];
  for (const sel of [".ls-who", ".ls-n", ".ls-key span", ".cf-time", ".cf-stage", ".cf-ev", ".cf-note", ".cf-head span", ".cf-body p", ".approval .chat-cite", ".approval .illus", ".approval .ap-chan", ".approval .chat-body p", ".approval .chat-actions span", ".approval .chat-name span"]) {
    for (const el of all(sel)) { const c = contrast(el); if (c < 4.5) low.push(`${sel} ${c.toFixed(2)}`); }
  }
  const strip = document.querySelector(".loopstrip");
  const svgText = all("figure.diagram svg text").map((t) => ({ fill: getComputedStyle(t).fill, text: t.textContent.slice(0, 24) }));
  const svgBg = document.querySelector("figure.diagram svg .wd-bg");
  return {
    scrollWidth: document.documentElement.scrollWidth, innerWidth,
    strips: all(".loopstrip").map((s) => ({ ...box(s), columns: getComputedStyle(s).gridTemplateColumns.split(" ").length, items: s.children.length })),
    stripTops: strip ? [...strip.children].map((li) => { const s = getComputedStyle(li, "::before"); return `${s.backgroundColor} ${s.backgroundImage}`; }) : [],
    tables: all(".tablewrap").map((w) => ({ fits: w.scrollWidth <= w.clientWidth + 1, narrowest: Math.min(...[...w.querySelectorAll("thead th")].map((th) => th.getBoundingClientRect().width)), label: w.getAttribute("aria-label"), focusable: w.tabIndex === 0 })),
    cases: all(".casefile").map(box), rows: all(".cf-row").map(box), approvals: all(".approval").map(box),
    figures: all("figure.diagram").map((f) => ({ ...box(f), scrolls: f.scrollWidth > f.clientWidth + 1, svg: f.querySelector("svg").getBoundingClientRect().width })),
    low, pageBg: getComputedStyle(document.body).backgroundColor,
    cardBg: document.querySelector(".casefile, .loopstrip, .approval") ? getComputedStyle(document.querySelector(".casefile, .loopstrip, .approval")).backgroundColor : null,
    svgLow: svgBg ? svgText.filter((t) => { const bg = rgba(getComputedStyle(svgBg).fill); const fg = rgba(t.fill); const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x); return (a + 0.05) / (b + 0.05) < 3; }).map((t) => t.text) : [],
    listMarkers: all(".loopstrip li, .cf-row").filter((li) => getComputedStyle(li).listStyleType !== "none" && getComputedStyle(li.parentElement).listStyleType !== "none").length,
  };
};

test("in a browser: the strip, the case file, the approval message and the diagrams fit and read at 1440, 390 and 360, dark and light", { skip }, async () => {
  const seenBg = { dark: new Set(), light: new Set() };
  for (const theme of ["dark", "light"]) {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 360, height: 800 }]) {
      const phone = viewport.width < 600;
      const ctx = await browser.newContext({ viewport, isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1, reducedMotion: "reduce" });
      await ctx.addInitScript((t) => { try { localStorage.setItem("br-theme", t); } catch { /* storage off */ } }, theme);
      const page = await ctx.newPage();
      for (const slug of SLUGS) {
        await page.goto(`${base}/docs/${slug}/`, { waitUntil: "load" });
        const m = await page.evaluate(measure);
        const at = `/docs/${slug}/ ${theme} at ${viewport.width}px`;
        assert.ok(m.scrollWidth <= m.innerWidth, `${at}: the page scrolls sideways (${m.scrollWidth} > ${m.innerWidth})`);
        for (const b of [...m.strips, ...m.cases, ...m.rows, ...m.approvals, ...m.figures]) assert.ok(b.left >= 0 && b.right <= m.innerWidth + 0.5, `${at}: a component leaves the screen (${Math.round(b.left)} to ${Math.round(b.right)})`);
        for (const s of m.strips) {
          assert.equal(s.items, 6, `${at}: six stages`);
          assert.equal(s.columns, phone ? 2 : 6, `${at}: the strip has ${s.columns} columns`);
        }
        // No column is squeezed to a sliver: a table either fits with readable columns or scrolls
        // inside its own labelled, focusable region.
        for (const tb of m.tables) {
          assert.ok(tb.narrowest >= 76, `${at}: "${tb.label}" has a column ${Math.round(tb.narrowest)}px wide`);
          if (!tb.fits) assert.ok(tb.label && tb.focusable, `${at}: a table that scrolls is a labelled, focusable region`);
        }
        assert.equal(m.listMarkers, 0, `${at}: no list numbers beside the stages or the case rows`);
        assert.deepEqual(m.low, [], `${at}: text under 4.5:1`);
        assert.deepEqual(m.svgLow, [], `${at}: diagram text under 3:1 on its background`);
        // A diagram is never squeezed under a readable width: on a phone it scrolls inside its own frame.
        for (const f of m.figures) assert.ok(f.svg >= 640 - 1 || !phone, `${at}: the diagram is ${Math.round(f.svg)}px wide`);
        if (m.figures.length && phone) assert.ok(m.figures.every((f) => f.scrolls), `${at}: the diagram scrolls inside its frame`);
        if (m.cardBg) seenBg[theme].add(m.cardBg);
        if (slug === "agent") {
          assert.equal(m.strips.length, 1, `${at}: the strip`);
          assert.equal(m.cases.length, 1, `${at}: the case file`);
          // Code, the model, the model with code (Draft) and a person: four marks, six stages.
          assert.equal(new Set(m.stripTops).size, 4, `${at}: the strip marks who acts (${[...new Set(m.stripTops)].join(" | ")})`);
          assert.equal(m.stripTops[0], m.stripTops[4], `${at}: Detect and Verify are both code`);
          assert.notEqual(m.stripTops[1], m.stripTops[3], `${at}: the Warden and a person are marked apart`);
        }
        if (slug === "autonomy") assert.equal(m.approvals.length, 1, `${at}: the approval message`);
      }
      await ctx.close();
    }
  }
  for (const c of seenBg.dark) assert.ok(!seenBg.light.has(c), `the components change with the theme (${c} in both)`);
});

test("in a browser, with JavaScript off: every Warden page is complete", { skip }, async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  for (const slug of SLUGS) {
    await page.goto(`${base}/docs/${slug}/`);
    const m = await page.evaluate(() => ({
      h2: document.querySelectorAll("article h2").length, next: document.querySelectorAll(".nextsteps a").length,
      hidden: [...document.querySelectorAll(".loop, .casefile, .approval, figure.diagram")].filter((el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.display === "none" || s.visibility === "hidden" || +s.opacity === 0 || r.height === 0; }).length,
      scrollWidth: document.documentElement.scrollWidth, innerWidth,
    }));
    assert.ok(m.h2 >= 5, `/docs/${slug}/: sections (${m.h2})`);
    assert.ok(m.next >= 2, `/docs/${slug}/: next steps`);
    assert.equal(m.hidden, 0, `/docs/${slug}/: a component is hidden without JavaScript`);
    assert.ok(m.scrollWidth <= m.innerWidth, `/docs/${slug}/: scrolls sideways without JavaScript`);
  }
  await ctx.close();
});

test.after(async () => {
  await browser?.close();
  server.close();
});
