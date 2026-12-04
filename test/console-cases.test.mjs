// The console's case inbox (/dashboard/, the Cases view): the first view, read from the spec and
// from the recorded cases, never retyped.
//   - the inbox rows are the `inbox` example of listCases in spec/openapi.yaml, in its order;
//   - the Warden's status strip is the `AgentRunning` example of getAgent;
//   - each recorded case file (CASE-0214, CASE-0217, CASE-0031) is replayCase() of its recording,
//     stage by stage, with the change, its approval, the policy versions, the verdict and the
//     indicators;
//   - the same case reads the same on every built page that shows it (the console, the docs case
//     file, and the home page's hero where the home page has one);
//   - the preview is read-only: the approval choices are switched off and nothing is published.
// The static HTML is written by scripts/console.mjs; the first test fails when it is stale.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { extname, join } from "node:path";
import { parseYaml } from "../scripts/yaml.mjs";
import { APPROVAL } from "../scripts/docs.mjs";
import { ACTOR_NAMES, DEFAULT_CASE, RECORDINGS, renderConsole, rowText, sources } from "../scripts/console.mjs";
import { STAGES, describeTest, replayCase } from "../site/assets/caseloop.mjs";

const root = new URL("..", import.meta.url).pathname;
const dist = join(root, "dist");
if (!existsSync(join(dist, "index.html"))) {
  const { execFileSync } = await import("node:child_process");
  execFileSync(process.execPath, [join(root, "scripts", "build.mjs")], { stdio: "inherit" });
}
const src = (p) => readFileSync(join(root, p), "utf8");
const built = (route) => readFileSync(join(dist, route, "index.html"), "utf8");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const unesc = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#10;/g, "\n").replace(/&amp;/g, "&");
// Visible text: a link inside a sentence leaves no gap, every other tag ends a word.
const text = (html) => unesc(html.replace(/<\/?a\b[^>]*>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());

const spec = parseYaml(src("spec/openapi.yaml"));
const INBOX = spec.paths["/v1/cases"].get.responses["200"].content["application/json"].examples.inbox.value.cases;
const AGENT = spec.components.examples.AgentRunning.value;
const replay = (name) => replayCase(JSON.parse(src(`site/assets/cases/${name}.json`)));
const REPLAYS = RECORDINGS.map(replay);
const page = built("dashboard");
const cases = page.split("<!-- dash:cases -->")[1].split("<!-- /dash:cases -->")[0];
const fileOf = (id) => {
  const m = cases.match(new RegExp(`<article class="dcard ci-file[^"]*" id="${id.toLowerCase()}"[\\s\\S]*?</article>`));
  assert.ok(m, `${id}: its case file is in the page`);
  return m[0];
};

test("the committed page is what scripts/console.mjs writes", () => {
  const html = src("site/dashboard/index.html");
  assert.equal(renderConsole(html), html, "run node scripts/console.mjs");
});

test("Cases is the first view and the one the console opens on, with and without JavaScript", () => {
  const nav = [...page.match(/<nav class="side-nav"[\s\S]*?<\/nav>/)[0].matchAll(/<a href="#([a-z]+)"/g)].map((m) => m[1]);
  assert.deepEqual(nav, ["cases", "overview", "decisions", "policy", "agent", "benchmark", "settings"], "Cases leads the menu; every earlier view keeps its link");
  const views = [...page.matchAll(/<section id="([a-z]+)" class="view( on)?"/g)].map((m) => [m[1], Boolean(m[2])]);
  assert.deepEqual(views, [["cases", true], ["overview", false], ["decisions", false], ["policy", false], ["agent", false], ["benchmark", false], ["settings", false]], "only Cases is marked as shown");
  assert.match(page, /<span data-view-title>Cases<\/span>/, "the crumb names it");
  const js = src("site/assets/dashboard.js");
  assert.match(js, /const NAMES = \["cases", "overview", "decisions", "policy", "agent", "benchmark", "settings"\];/);
  assert.match(js, /if \(!views\[name\]\) name = "cases";/, "an unknown or empty hash opens Cases");
  assert.doesNotMatch(js, /caseloop|cases\/case-|fetch\(/, "the browser shows the case files the page already holds; it loads no recording");
  // Without JavaScript: the inbox and the default case are in the HTML, and that case is the open one.
  const open = [...cases.matchAll(/<article class="dcard ci-file( on)?" id="(case-\d{4})"/g)].filter((m) => m[1]).map((m) => m[2]);
  assert.deepEqual(open, [DEFAULT_CASE.toLowerCase()], "CASE-0214 is the case shown before any click");
  const css = src("site/assets/app.css");
  assert.match(css, /\.app\.js \.ci-file:not\(\.on\) \{ display: none; \}/);
  assert.match(css, /\.app:not\(\.js\) \.ci-files:has\(\.ci-file:target\) \.ci-file:not\(:target\)/, "without JavaScript a row link opens its case through :target");
});

test("the inbox is the spec's listCases example: six rows, newest first, nothing retyped", () => {
  const rows = [...cases.matchAll(/<li data-case="(CASE-\d{4})" data-type="([a-z_]+)" data-state="([a-z_]+)" data-verdict="([a-z_]*)"><a class="ci-open" href="#(case-\d{4})"[^>]*><\/a>([\s\S]*?)<\/li>/g)];
  assert.equal(rows.length, 6);
  const field = (html, f) => unesc(html.match(new RegExp(`data-f="${f}">([^<]*)<`))[1]);
  const got = rows.map(([, id, type, state, verdict, href, inner]) => ({
    id, type, state, verdict: verdict || null, href, title: field(inner, "title"), opened_at: inner.match(/<time datetime="([^"]+)"/)[1],
  }));
  assert.deepEqual(got, INBOX.map((c) => ({ id: c.id, type: c.type, state: c.state, verdict: c.verdict, href: c.id.toLowerCase(), title: c.title, opened_at: c.opened_at })));
  assert.deepEqual(got.map((c) => c.id), ["CASE-0217", "CASE-0216", "CASE-0215", "CASE-0214", "CASE-0212", "CASE-0198"]);
  assert.deepEqual([...got].sort((a, b) => b.opened_at.localeCompare(a.opened_at)), got, "newest first");
  // What each row says, as the plan's inbox table words it.
  const said = Object.fromEntries(rows.map(([, id, , , , , inner]) => [id, [field(inner, "type"), field(inner, "state"), field(inner, "verdict")]]));
  assert.deepEqual(said, {
    "CASE-0217": ["attack", "awaiting approval (login is outside the envelope)", "none yet"],
    "CASE-0216": ["false positive", "closed", "worked: rule loosened for sessions with input, approved by MK"],
    "CASE-0215": ["attack (classified organic spike)", "closed", "did nothing, and says why"],
    "CASE-0214": ["attack", "closed", "worked · contained in 22 min"],
    "CASE-0212": ["drift", "open, change drafted (weekly pass)", "none yet"],
    "CASE-0198": ["attack", "closed", "worked"],
  });
  // The words come from the fields: the reason CASE-0217 waits is its envelope check, and 22 is the replay's.
  const r0217 = REPLAYS.find((r) => r.case.id === "CASE-0217");
  assert.equal(r0217.change.envelope.fits_envelope, false);
  assert.equal(r0217.change.params.path_class, "login");
  assert.equal(REPLAYS.find((r) => r.case.id === "CASE-0214").case.minutes_to_verified, 22);
  assert.equal(rowText(INBOX[0], r0217).state, said["CASE-0217"][1]);
  // The row's link is named by the case id and its title, and the whole row opens the case.
  for (const c of INBOX) {
    const n = c.id.slice(5);
    assert.ok(cases.includes(`<a class="ci-open" href="#case-${n}" aria-labelledby="ci-n-${n} ci-t-${n}"`) && cases.includes(`id="ci-n-${n}">${c.id}<`) && cases.includes(`id="ci-t-${n}" data-f="title">`), `${c.id}: the row link has a name`);
  }
  // Filters are the types and states that are present; no page of rows that do not exist.
  assert.deepEqual([...cases.match(/<select data-case-type>([\s\S]*?)<\/select>/)[1].matchAll(/value="([^"]*)"/g)].map((m) => m[1]), ["", "attack", "false_positive", "drift"]);
  assert.deepEqual([...cases.match(/<select data-case-state>([\s\S]*?)<\/select>/)[1].matchAll(/value="([^"]*)"/g)].map((m) => m[1]), ["", "awaiting_approval", "closed", "open"]);
  assert.doesNotMatch(cases, /Next page|Load more|Page \d+ of/i);
  assert.match(cases, /<p class="card-foot" data-case-count>6 cases · newest first · sample data<\/p>/);
});

test("the Warden's status strip is the spec's AgentRunning example, with no token or dollar figure", () => {
  const strip = cases.match(/<section class="dcard ci-status"[\s\S]*?<\/section>/)[0];
  const got = Object.fromEntries([...strip.matchAll(/data-agent="([a-z_]+)">([^<]*)</g)].map((m) => [m[1], unesc(m[2])]));
  assert.deepEqual(got, {
    state: AGENT.state, level: "L2 · Envelope", open_cases: String(AGENT.open_cases), awaiting_approval: String(AGENT.awaiting_approval),
    cases_today: String(AGENT.cases_today), queued_cases: String(AGENT.queued_cases), model: "your key · reachable", last_window: "19 Nov 03:15 UTC",
  });
  assert.equal(AGENT.level, "envelope");
  assert.equal(AGENT.last_window, "2026-11-19T03:15:00Z");
  assert.match(strip, /<dt>Drafts waiting for a person<\/dt>/);
  assert.equal(AGENT.tools.length, 9);
  assert.match(text(strip), /A read-only key and nine tools, none of which publishes\./);
  assert.match(strip, /<span class="sample">Sample data<\/span>/);
  // Open cases and drafts agree with the inbox beside them.
  assert.equal(INBOX.filter((c) => c.state !== "closed").length, AGENT.open_cases);
  assert.equal(INBOX.filter((c) => c.state === "awaiting_approval").length, AGENT.awaiting_approval);
  const t = text(cases);
  assert.doesNotMatch(t, /\$\s?\d|\bUSD\b|\btokens?\b|\bcents?\b/i, "no token or dollar figure anywhere in the Cases view");
});

for (const r of REPLAYS) {
  const id = r.case.id;
  test(`${id}: every stage row is replayCase() of its recording (time, who acts, text, evidence)`, () => {
    const file = fileOf(id);
    const rows = [...file.matchAll(/<li class="ci-stage" data-stage="([a-z_]+)" data-status="([a-z]+)" data-actors="([a-z ]+)">([\s\S]*?)<\/li>/g)].map(([, stage, status, actors, inner]) => ({
      stage, status, actors: actors.split(" "),
      at: inner.match(/<time datetime="([^"]+)">/)[1], time: inner.match(/<time [^>]+>([^<]+)</)[1], label: inner.match(/<b>([^<]+)<\/b>/)[1],
      chips: [...inner.matchAll(/<span class="ci-actor" data-actor="([a-z]+)">([^<]+)</g)].map((m) => [m[1], m[2]]),
      who: inner.match(/<span class="ci-who-t">([^<]*)</)?.[1] ?? null,
      text: text(inner.match(/<p class="ci-st">([\s\S]*?)<\/p>/)[1]),
      evidence: inner.includes('class="ci-ev"') ? unesc(inner.match(/<p class="ci-ev">([^<]*)<\/p>/)[1]) : null,
    }));
    assert.deepEqual(rows.map(({ chips, who, ...row }) => row), r.timeline.map((t) => ({ stage: t.stage, status: t.status, actors: t.actors, at: t.at, time: t.time, label: t.label, text: t.text, evidence: t.evidence })));
    for (const [k, row] of rows.entries()) {
      const t = r.timeline[k];
      assert.deepEqual(row.chips, t.actors.map((a) => [a, ACTOR_NAMES[a]]), `${id} ${t.stage}: one chip per actor`);
      // The replay's own words for who acts sit beside the chips, unless they say the same thing.
      if (t.who === t.actors.map((a) => ACTOR_NAMES[a]).join(", ")) assert.equal(row.who, null);
      else assert.equal(unesc(row.who), t.who, `${id} ${t.stage}`);
    }
    assert.ok(rows.every((row) => STAGES.some((s) => s.id === row.stage)));
    // The head is the header the replay computes.
    const head = file.match(/<header class="ci-head">[\s\S]*?<\/header>/)[0];
    const pills = [...head.matchAll(/<span class="pill[^"]*">([^<]+)</g)].map((m) => unesc(m[1]));
    assert.equal(`${id} · ${unesc(head.match(/<span class="ci-head-t">([^<]*)</)[1])} · ${pills.join(" · ")}`, r.case.header);
    assert.match(head, /<span class="sample">Sample data<\/span>/, `${id}: the sample tag`);
    assert.match(file, /data-mock/);
  });

  test(`${id}: the change, its approval, the policy versions, the verdict and the indicators are the replay's`, () => {
    const file = fileOf(id);
    const c = r.change;
    const t = text(file);
    assert.match(file, new RegExp(`<h4 id="${id.toLowerCase()}-chg">Change <span class="mono">${c.id}</span></h4><span class="pill[^"]*">${c.state.replaceAll("_", " ")}</span>`));
    assert.ok(file.includes(`<p class="ci-sum">${esc(c.summary)}</p>`) && file.includes(`<p class="ci-why">${esc(c.reason)}</p>`), "summary and reason");
    const params = Object.fromEntries([...file.match(/<dl class="kv ci-params">([\s\S]*?)<\/dl>/)[1].matchAll(/<dt>([^<]+)<\/dt><dd class="mono">([^<]*)<\/dd>/g)].map((m) => [m[1], unesc(m[2])]));
    assert.equal(params.change, c.type);
    for (const [k, v] of Object.entries(c.params)) assert.equal(params[k], String(v), `${id}: parameter ${k}`);
    assert.equal(params.expires, c.expires);
    assert.equal(params.base, `policy v${c.base_version}`);
    assert.ok(file.includes(`Diff +${c.diff.added} −${c.diff.removed} against policy v${c.base_version}`));
    assert.equal(unesc(file.match(/<pre[^>]*aria-label="Code: diff of [^"]+"><code>([\s\S]*?)<\/code><\/pre>/)[1]), c.diff.text.trimEnd(), "the diff, line for line");
    const sim = c.simulation;
    const n = (x) => x.toLocaleString("en-US");
    assert.ok(t.includes(`${n(sim.sessions_affected)} of ${n(sim.sessions_evaluated)} sessions affected (${(Math.round(sim.affected_share * 1000) / 10).toFixed(1)}%) · ${sim.signed_in_affected} signed-in`), `${id}: simulation`);
    // The tests: every one the change carries, with its result.
    const tests = [...file.matchAll(/<li data-test="([a-z]+)" data-result="([a-z_]+)">([\s\S]*?)<\/li>/g)].map(([, kind, result, inner]) => ({ kind, result, expr: unesc(inner.match(/<span class="mono">([^<]*)</)[1]), reads: unesc(inner.match(/<span class="ci-reads">([^<]*)</)[1]) }));
    assert.deepEqual(tests, c.tests.map((x) => ({ kind: x.kind, result: x.result, expr: x.expr, reads: `${describeTest(x.expr)} · set by the ${x.source}` })));
    assert.ok(tests.length >= 2 && tests.some((x) => x.kind === "success") && tests.some((x) => x.kind === "harm"), "a success test and a harm test");
    assert.match(file, new RegExp(`data-envelope="${c.envelope.outcome}"`));
    for (const reason of c.envelope.reasons) assert.ok(t.includes(reason.text), `${id}: envelope reason`);
    // Policy versions, in order.
    assert.equal(unesc(file.match(/data-chain>([^<]+)</)[1]), r.versions.map((v) => `v${v.version}`).join(" → "));
    assert.deepEqual([...file.matchAll(/<li(?: class="cur")? data-version="(\d+)">/g)].map((m) => Number(m[1])), r.versions.map((v) => v.version));
    if (id === "CASE-0214") assert.equal(unesc(file.match(/data-chain>([^<]+)</)[1]), "v12 → v13 → v14");
    if (c.approver) {
      const ap = Object.fromEntries([...file.matchAll(/data-approval="([a-z_]+)">([^<]*)</g)].map((m) => [m[1], unesc(m[2])]));
      assert.ok(ap.approver.includes(c.approver.id), `${id}: approver ${c.approver.id}`);
      assert.equal(ap.workflow_run, c.workflow);
      assert.equal(ap.keep, c.keep);
      assert.ok(ap.applied.startsWith(`policy v${c.applied_version} · `));
      if (c.reverted_version) assert.ok(ap.reverted.startsWith(`policy v${c.reverted_version} · `) && ap.reverted.endsWith(c.revert_reason.replaceAll("_", " ")));
      assert.ok(file.includes(`<p class="ci-sum">${esc(c.verdict.note)}</p>`), "the verdict's note");
      assert.match(file, new RegExp(`<h4 id="${id.toLowerCase()}-vd">Verdict</h4><span class="pill[^"]*">${c.verdict.verdict}</span>`));
      assert.ok(t.includes(`${c.verdict.windows} windows`));
    } else {
      assert.doesNotMatch(file, /data-approval=|-vd">Verdict/, `${id}: nothing approved, no verdict`);
    }
    assert.deepEqual([...file.matchAll(/data-indicator="([^"]+)"/g)].map((m) => m[1]), r.indicators.map((i) => `${i.kind}:${i.value}`));
    for (const cohort of r.agent.paused_cohorts) assert.ok(t.includes(`Unattended changes are paused for ${cohort} until a person looks.`));
    assert.ok(file.includes(`<a href="/assets/cases/${RECORDINGS.find((x) => x.endsWith(id.slice(5)))}.json">its recording</a>`), "the file links its recording");
    assert.ok(existsSync(join(dist, "assets", "cases", `case-${id.slice(5)}.json`)), "which the site serves");
  });
}

test("CASE-0214 in the console is the canonical case: six stages, MK in Slack, w_8831, 22 minutes", () => {
  const file = fileOf("CASE-0214");
  const t = text(file);
  assert.equal([...file.matchAll(/<li class="ci-stage"/g)].length, 6);
  for (const s of ["10:05", "10:06", "10:07", "10:12", "10:27", "11:12", "Approved by MK in Slack. Published as policy v13 with a 60-minute expiry.", "approver mk@ · workflow w_8831",
    "lower_cohort_budget", "new-sessions/hosting", "412 of 21,700 sessions affected (1.9%) · 0 signed-in", "AS64501", "t13d1715h2"]) assert.ok(t.includes(s), s);
  assert.match(file, /also in <a href="#case-0198" data-case-link="CASE-0198">CASE-0198<\/a>/, "the networks shared with CASE-0198, as the spec's example lists them");
  assert.match(file, /Same networks appeared in <a href="#case-0198" data-case-link="CASE-0198">CASE-0198<\/a>\./, "a case named in a finding opens from there");
});

test("one case, one text: the console, the docs case file and the home hero say what the recording replays", () => {
  const r = REPLAYS.find((x) => x.case.id === "CASE-0214");
  const want = r.timeline.flatMap((t) => [t.time, t.text, ...(t.evidence ? [t.evidence] : [])]);
  const inOrder = (region, name) => {
    // Compared letter for letter with the spacing taken out: a page may wrap a case id in a tag.
    const squeeze = (x) => x.replace(/\s+/g, "");
    const flat = squeeze(text(region));
    let at = 0;
    for (const s of want) {
      const k = flat.indexOf(squeeze(s), at);
      assert.ok(k >= 0, `${name}: ${JSON.stringify(s)} is missing or out of order`);
      at = k + squeeze(s).length;
    }
  };
  inOrder(fileOf("CASE-0214").match(/<ol class="ci-stages">[\s\S]*?<\/ol>/)[0], "/dashboard/");
  const docs = built("docs/cases").match(/<figure class="casefile"[\s\S]*?<\/figure>/);
  assert.ok(docs, "/docs/cases/ shows the case file");
  inOrder(docs[0], "/docs/cases/");
  // The home page's hero case window (figure[data-case]) tells the same case, stage by stage.
  const hero = built("").match(/<figure[^>]*\bdata-case\b[\s\S]*?<\/figure>/);
  assert.ok(hero, "the home page's hero shows the case");
  inOrder(hero[0], "/");
  // The header line is the same sentence on every one of them.
  const head = `${r.case.id} · ${r.case.title}`;
  for (const [name, region] of [["/", hero[0]], ["/docs/cases/", docs[0]], ["/dashboard/", fileOf("CASE-0214")]]) assert.ok(text(region).includes(r.case.id) && text(region).includes(r.case.title), `${name}: ${head}`);
});

test("a case with no recording shows its inbox entry and no timeline", () => {
  const recorded = new Set(REPLAYS.map((r) => r.case.id));
  const bare = INBOX.filter((c) => !recorded.has(c.id));
  assert.deepEqual(bare.map((c) => c.id), ["CASE-0216", "CASE-0215", "CASE-0212", "CASE-0198"]);
  for (const c of bare) {
    const file = fileOf(c.id);
    assert.doesNotMatch(file, /ci-stage|ci-stages|data-recorded|-chg">|data-approval|ci-choice|data-version/, `${c.id}: no timeline, change, approval or versions`);
    const shown = Object.fromEntries([...file.matchAll(/<dt class="mono">([a-z_]+)<\/dt><dd class="mono">([^<]*)<\/dd>/g)].map((m) => [m[1], unesc(m[2])]));
    assert.deepEqual(shown, Object.fromEntries(["id", "type", "title", "state", "stage", "classification", "verdict", "opened_at", "closed_at"].map((k) => [k, String(c[k] ?? "null")])), `${c.id}: the entry's fields, as listCases returns them`);
    assert.ok(text(file).includes(`This is the entry listCases returns for ${c.id}; the preview holds no stage-by-stage recording of it.`));
  }
  const line = (id) => text(fileOf(id).match(/<p class="ci-entry" data-entry>([\s\S]*?)<\/p>/)[1]);
  assert.equal(line("CASE-0216"), "False positive case, opened 17 Nov 16:40 UTC, closed 18 Nov 08:45 UTC. It reached Verify and the verdict is worked: rule loosened for sessions with input, approved by MK.");
  assert.equal(line("CASE-0215"), "Attack (classified organic spike) case, opened 17 Nov 09:00 UTC, closed 09:04 UTC. It closed at Draft with no verdict: nothing was applied.");
  assert.equal(line("CASE-0212"), "Drift case, opened 15 Nov 07:00 UTC, still open. It is at Draft (weekly pass): a change is drafted and there is no verdict.");
  assert.equal(line("CASE-0198"), "Attack case, opened 12 Nov 14:05 UTC, closed 15:30 UTC. It reached Roll back and the verdict is worked.");
  // CASE-0031 is recorded but belongs to the scenario site: it is reached from a line under the inbox.
  assert.ok(!INBOX.some((c) => c.id === "CASE-0031"));
  assert.match(cases, /<p class="ci-more">Also recorded, on the scenario site: <a href="#case-0031" data-case-link="CASE-0031">CASE-0031<\/a> · harmful · reverted in 10 min\.<\/p>/);
  assert.ok(text(fileOf("CASE-0031")).includes("site_scenarios"));
});

test("CASE-0217 waits for a person: the choices are shown switched off, and nothing is published", () => {
  const file = fileOf("CASE-0217");
  const r = REPLAYS.find((x) => x.case.id === "CASE-0217");
  const choices = [...file.matchAll(/<button type="button" class="ci-choice"( disabled)?>([^<]+)<\/button>/g)];
  assert.deepEqual(choices.map((m) => m[2]), APPROVAL.ask.actions.filter((x) => x !== "Open the case"), "the choices of the Slack approval message");
  assert.deepEqual(choices.map((m) => m[2]), ["Approve for 60 min", "Approve and keep", "Reject"]);
  assert.ok(choices.every((m) => m[1]), "every one is disabled");
  assert.equal([...cases.matchAll(/class="ci-choice"/g)].length, 3, "and no other case has any");
  const t = text(file);
  assert.ok(t.includes("These controls are switched off: the preview is read-only and stores nothing."));
  assert.ok(t.includes(`a person listed under approvers (${r.versions.at(-1).policy.autonomy.approvers.join(", ")}) decides`));
  assert.ok(t.includes("No answer means no change."));
  assert.match(file, /<span class="sample">Sample · read-only<\/span>/);
  assert.equal(r.change.state, "awaiting_approval");
  assert.equal(r.timeline.at(-1).status, "waiting");
  assert.doesNotMatch(t, /Published as policy|Approved by/, "no publish is shown for a change nobody approved");
  assert.ok(t.includes("Nothing is published until a person approves."));
  assert.equal(r.versions.length, 1, "the replay publishes no version for it either");
  const js = src("site/assets/dashboard.js");
  assert.doesNotMatch(js, /ci-choice|decideChange|approve/i, "the script has no handler for the choices");
});

test("the views that were there stay: Overview one click away, deep links, sample tags, the Warden by name", () => {
  for (const id of ["overview", "decisions", "policy", "agent", "benchmark", "settings"]) assert.match(page, new RegExp(`<!-- dash:${id} -->[\\s\\S]+<!-- /dash:${id} -->`), id);
  assert.match(page, /<div class="kpis"><div class="kpi"><p class="kpi-k">Sessions<\/p><p class="kpi-v">22,400<\/p>/, "the counters are there, with the sessions CASE-0217's simulation replays");
  const js = src("site/assets/dashboard.js");
  assert.match(js, /location\.hash\.match\(\/\^#site=/, "#site= from sign-up still works");
  assert.match(page, /<p class="app-banner" role="note"><span class="pill sample-pill">Sample data · preview<\/span>/, "the banner stays");
  assert.match(cases, /<div class="ci-status-h">[\s\S]*?<\/h3><span class="sample">Sample data<\/span><\/div>/, "the status strip carries the sample tag");
  assert.match(cases, /<h3 class="card-h" id="ci-inbox-h">Case inbox<\/h3><span class="sample">Sample data<\/span>/, "so does the inbox");
  assert.equal([...cases.matchAll(/<article class="dcard ci-file/g)].length, [...cases.matchAll(/<article class="dcard ci-file[^>]*>\s*<header class="ci-head">[\s\S]*?<span class="sample">Sample data<\/span>/g)].length, "every case file carries the sample tag");
  const main = text(page.split('<main id="main"')[1].split("</main>")[0]);
  assert.doesNotMatch(main, /Security agent|the agent\b|What the agent/i, "the agent is the Warden wherever the console names it");
  assert.match(page, /<h2 id="agent-h">Ask the Warden<\/h2>/);
  assert.match(page, /<section id="agent" class="view"/, "its #agent link is unchanged");
});

test("the sample-figure ledger still points at the right lines of dashboard-data.mjs", () => {
  // MOCK_FIGURES.md cites the console's grid by line (541 to 558, 575). This package edits the
  // same module, so the lines it cites must not move.
  const lines = src("site/assets/dashboard-data.mjs").split("\n");
  assert.match(lines[539], /^export const BENCH_TOOLS = \[$/);
  assert.match(lines[540], /Headless Chrome/);
  assert.match(lines[548], /^export const BENCH_VENDORS = \[$/);
  assert.match(lines[549], /vendor: "BotRampart"/);
  assert.match(lines[574], /Sample figures for the private preview/);
  const ledger = src("MOCK_FIGURES.md");
  assert.ok(ledger.includes("site/assets/dashboard-data.mjs#L550") && ledger.includes("site/assets/dashboard-data.mjs#L575"));
  assert.match(ledger, /^## The console's case inbox \(2026-12-03\)$/m, "and the Cases view has its own block there");
});

// ---------------------------------------------------------------------------------------------
// In a browser: 1440, 390 and 360
// ---------------------------------------------------------------------------------------------
let browser = null;
for (const dir of [process.env.PLAYWRIGHT_DIR, root, join(homedir(), "workspace/botrampart/greenhouse"), join(homedir(), "workspace/vc-joe/greenhouse")].filter(Boolean)) {
  try { browser = await createRequire(join(dir, "noop.js"))("playwright").chromium.launch(); break; } catch { /* not here */ }
}
const skip = browser ? false : "Playwright with Chromium is not installed";
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".json": "application/json", ".webp": "image/webp" };
const server = createServer((req, res) => {
  let p = join(dist, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (existsSync(p) && statSync(p).isDirectory()) p = join(p, "index.html");
  if (!existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" });
  res.end(readFileSync(p));
});
const base = await new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(`http://127.0.0.1:${server.address().port}`)));
after(async () => { await browser?.close(); server.close(); });

const SIZES = [[1440, 900, false], [390, 844, true], [360, 800, true]];
const open = async (width, height, phone, path, opts = {}) => {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: phone, reducedMotion: "reduce", ...opts });
  const p = await ctx.newPage();
  const errors = [];
  p.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(base + path, { waitUntil: "networkidle" });
  return { ctx, p, errors };
};
const shownFiles = (p) => p.evaluate(() => [...document.querySelectorAll(".ci-file")].filter((f) => f.getClientRects().length).map((f) => f.dataset.caseFile));
const shownView = (p) => p.evaluate(() => [...document.querySelectorAll(".view")].filter((v) => v.getClientRects().length).map((v) => v.id));

test("in a browser: the console opens on the inbox with CASE-0214, a row opens its case, the filters filter", { skip }, async () => {
  for (const [w, h, phone] of SIZES) {
    const { ctx, p, errors } = await open(w, h, phone, "/dashboard/");
    assert.deepEqual(await shownView(p), ["cases"], `${w}px: only Cases is shown`);
    assert.deepEqual(await shownFiles(p), ["CASE-0214"], `${w}px: the default case`);
    assert.equal(await p.locator(".side-nav a[aria-current]").textContent(), "Cases");
    assert.equal(await p.locator("[data-view-title]").textContent(), "Cases");
    for (const id of ["CASE-0217", "CASE-0198", "CASE-0031", "CASE-0214"]) {
      await p.locator(`a[href="#${id.toLowerCase()}"]`).first().click();
      await p.waitForFunction((x) => document.querySelector(".ci-file.on")?.dataset.caseFile === x, id);
      assert.deepEqual(await shownFiles(p), [id], `${w}px: ${id} opens`);
      assert.deepEqual(await shownView(p), ["cases"]);
      assert.equal(await p.evaluate(() => document.activeElement?.closest(".ci-file")?.dataset.caseFile), id, `${w}px: focus moves to the opened file`);
      const current = await p.evaluate(() => [...document.querySelectorAll(".ci-list a[aria-current]")].map((a) => a.closest("li").dataset.case));
      assert.deepEqual(current, id === "CASE-0031" ? [] : [id], `${w}px: the open row is marked`);
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), w, `${w}px: no sideways scroll with ${id} open`);
      if (phone) assert.ok(await p.evaluate((x) => { const r = document.getElementById(x).getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight / 2; }, id.toLowerCase()), `${w}px: the opened file is brought into view`);
    }
    await p.selectOption("[data-case-type]", "attack");
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll(".ci-list li")].filter((li) => li.getClientRects().length).map((li) => li.dataset.case)), ["CASE-0217", "CASE-0215", "CASE-0214", "CASE-0198"]);
    await p.selectOption("[data-case-state]", "awaiting_approval");
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll(".ci-list li")].filter((li) => li.getClientRects().length).map((li) => li.dataset.case)), ["CASE-0217"]);
    assert.equal(await p.locator("[data-case-count]").textContent(), "1 of 6 cases · newest first · sample data");
    // The choices of the waiting case cannot be pressed.
    await p.goto("about:blank");
    await p.goto(base + "/dashboard/#case-0217", { waitUntil: "networkidle" });
    assert.deepEqual(await shownFiles(p), ["CASE-0217"], `${w}px: #case-0217 opens that case on load`);
    if (phone) assert.ok(await p.evaluate(() => { const r = document.getElementById("case-0217").getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight / 2; }), `${w}px: and on a phone the page lands on it`);
    else assert.equal(await p.evaluate(() => scrollY), 0, `${w}px: beside the inbox, at the top`);
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll(".ci-file.on .ci-choice")].map((b) => b.disabled)), [true, true, true]);
    assert.deepEqual(errors, [], `${w}px: no console error`);
    await ctx.close();
  }
});

test("in a browser: earlier views and deep links still work, and the sign-up link lands on the case inbox", { skip }, async () => {
  const { ctx, p, errors } = await open(1440, 900, false, "/dashboard/#decisions");
  assert.deepEqual(await shownView(p), ["decisions"]);
  for (const id of ["overview", "policy", "agent", "benchmark", "settings", "cases"]) {
    await p.locator(`.side-nav a[href="#${id}"]`).click();
    await p.waitForFunction((x) => document.querySelector(".view.on")?.id === x, id);
    assert.deepEqual(await shownView(p), [id]);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 1440, `${id}: no sideways scroll`);
  }
  assert.deepEqual(await shownFiles(p), ["CASE-0214"], "back on Cases, the case that was open is still open");
  await p.goto(base + "/dashboard/#nonsense", { waitUntil: "networkidle" });
  assert.deepEqual(await shownView(p), ["cases"], "an unknown hash opens Cases");
  // Another sample site has no cases, and says whose they are; back on the first one they return.
  await p.selectOption("[data-site]", "site_tickets");
  assert.equal(await p.locator("[data-cases]").isHidden(), true);
  assert.match(await p.locator("[data-case-none]").textContent(), /^No cases for tickets\.example\.org in this preview\./);
  await p.selectOption("[data-site]", "site_123");
  assert.equal(await p.locator("[data-cases]").isVisible(), true);
  assert.deepEqual(await shownFiles(p), ["CASE-0214"]);
  assert.deepEqual(errors, []);
  await ctx.close();
  const s = await open(1440, 900, false, "/dashboard/#site=shop.acme.com");
  assert.deepEqual(await shownView(s.p), ["cases"], "from sign-up the console opens on the case inbox, as it does for everyone");
  assert.equal(await s.p.locator("h1[data-site-name]").textContent(), "shop.acme.com", "under the domain entered");
  assert.equal(new URL(s.p.url()).hash, "#cases", "and the domain has left the address bar");
  assert.deepEqual(await shownFiles(s.p), ["CASE-0214"]);
  assert.equal(await s.p.locator("[data-cases]").isVisible(), true, "the sample cases stand in for the first sample site, which the domain replaces");
  await s.p.locator('.side-nav a[href="#overview"]').click();
  await s.p.waitForFunction(() => document.querySelector(".view.on")?.id === "overview");
  assert.equal(await s.p.locator("#overview .kpi-v").first().textContent(), "22,400", "and the counters are one click away");
  assert.deepEqual(s.errors, []);
  await s.ctx.close();
});

test("in a browser, JavaScript off: the inbox and CASE-0214 read from the HTML, and a row link opens its case", { skip }, async () => {
  for (const [w, h, phone] of SIZES) {
    const { ctx, p } = await open(w, h, phone, "/dashboard/", { javaScriptEnabled: false });
    assert.deepEqual(await shownFiles(p), ["CASE-0214"], `${w}px`);
    assert.equal(await p.locator(".ci-list li").count(), 6);
    assert.ok(await p.locator("#case-0214 .ci-stage").first().isVisible());
    assert.equal(await p.locator("#case-0214 .ci-stage").count(), 6);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), w, `${w}px: no sideways scroll`);
    assert.equal(await p.locator(".ci-inbox .toolbar").isHidden(), true, "the filters need JavaScript and stay hidden");
    await p.goto(base + "/dashboard/#case-0217");
    assert.deepEqual(await shownFiles(p), ["CASE-0217"], `${w}px: :target opens the case`);
    await ctx.close();
  }
});

test("in a browser: the case file fits, its small text has contrast, and phone targets are 44px", { skip }, async () => {
  for (const [w, h, phone] of SIZES) {
    for (const hash of ["", "#case-0217", "#case-0031", "#case-0216"]) {
      const { ctx, p, errors } = await open(w, h, phone, `/dashboard/${hash}`);
      const m = await p.evaluate(() => {
        const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        const ctx2 = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
        const rgba = (css) => { ctx2.clearRect(0, 0, 1, 1); ctx2.fillStyle = "#000"; ctx2.fillStyle = css; ctx2.fillRect(0, 0, 1, 1); return [...ctx2.getImageData(0, 0, 1, 1).data]; };
        const over = (top, under) => { const a = top[3] / 255; return [0, 1, 2].map((k) => top[k] * a + under[k] * (1 - a)).concat(255); };
        const bgOf = (el) => {
          const stack = [];
          for (let n = el; n; n = n.parentElement) { const c = rgba(getComputedStyle(n).backgroundColor); if (c[3] > 0) stack.push(c); if (c[3] === 255) break; }
          let out = [245, 245, 242, 255]; // the canvas (Signal Paper)
          for (const c of stack.reverse()) out = over(c, out);
          return out;
        };
        const contrast = (el) => { const bg = bgOf(el); const fg = over(rgba(getComputedStyle(el).color), bg); const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x); return (a + 0.05) / (b + 0.05); };
        const seen = (el) => el.getClientRects().length > 0;
        const low = [];
        for (const sel of [".ci-stats dt", ".ci-stats dd", ".ci-run", ".ci-r1", ".ci-r1 b", ".ci-title", ".ci-k", ".ci-v", ".ci-more", ".ci-head-t", ".ci-file .detail-sub", ".ci-sec-h h4", ".ci-sh time", ".ci-sh b", ".ci-actor", ".ci-who-t", ".ci-st", ".ci-ev", ".ci-sum", ".ci-why", ".ci-sim", ".ci-fine", ".ci-tk", ".ci-reads", ".ci-seen", ".ci-ik", ".ci-also", ".ci-entry", ".ci-file .card-foot", ".ci-file .pill", ".ci-file .sample", ".ci-params dt", ".ci-params dd", ".ci-file .v-m", ".ci-file .v-c"]) {
          for (const el of document.querySelectorAll(sel)) if (seen(el)) { const c = contrast(el); if (c < 4.5) low.push(`${sel} ${c.toFixed(2)}`); }
        }
        const file = document.querySelector(".ci-file.on");
        const box = (el) => { const r = el.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), Math.round(r.width), Math.round(r.height)]; };
        const small = [...document.querySelectorAll("#cases .ci-list a, #cases select, #cases .ci-choice, #cases .ci-back a, .side-nav a")].filter(seen).map((el) => [el.textContent.trim().slice(0, 24), ...box(el)]).filter(([, , , bw, bh]) => bw < 44 || bh < 44);
        const pre = [...file.querySelectorAll("pre")].map((e) => [e.scrollWidth, e.clientWidth]);
        return { sw: document.documentElement.scrollWidth, file: box(file), inbox: box(document.querySelector(".ci-inbox")), low: [...new Set(low)], small, pre,
          inside: [...file.querySelectorAll(".ci-stage, .ci-sec, .ci-tests li, .ci-inds li, .ci-choice")].map(box).filter(([l, r]) => l < file.getBoundingClientRect().left - 1 || r > file.getBoundingClientRect().right + 1) };
      });
      const at = `${w}px ${hash || "default"}`;
      assert.equal(m.sw, w, `${at}: no sideways scroll`);
      assert.ok(m.file[0] >= 0 && m.file[1] <= w, `${at}: the case file is on the page (${m.file})`);
      assert.deepEqual(m.inside, [], `${at}: nothing pokes out of the case file`);
      assert.deepEqual(m.low, [], `${at}: text contrast under 4.5`);
      for (const [sw, cw] of m.pre) assert.ok(sw <= cw + 1, `${at}: the diff fits its box (${sw} in ${cw})`);
      if (phone) assert.deepEqual(m.small, [], `${at}: targets under 44px`);
      if (!phone) assert.ok(m.inbox[1] <= m.file[0], `${at}: the inbox sits beside the case file`);
      else assert.ok(m.inbox[2] > w - 60 && m.file[2] > w - 60, `${at}: the inbox and the file each take the width`);
      assert.deepEqual(errors, [], `${at}: no console error`);
      await ctx.close();
    }
  }
});
