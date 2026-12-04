// The console's first sample site (/dashboard/) describes the site and the day of CASE-0217's
// recording: the counters and the newest case are one story.
//   - sessions, the signed-in split, every cohort and every path class's units are the recording's
//     eight groups (sessions times units), read at build time and never typed;
//   - what stands out on Overview is what the inbox explains: the two windows that opened
//     CASE-0217; nothing attack-shaped sits in the window without a case;
//   - every sample decision carries the first rule of the policy file in force that matches what
//     the row shows; no row shows a rule that reads ai.* matching before the sync after the second
//     window that agrees on the answer it names, which for CASE-0217 is where the 24 hours end;
//   - the Policy view simulates the change that case drafted; the Warden's answers, Settings and
//     the sidebar agree; what the recording does not fix is sample data in proportion;
//   - no page of the built site still cites a figure the console showed before.
// The other two sample sites keep their figures (pinned in test/console-align.test.mjs).
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { extname, join } from "node:path";
import { parseYaml } from "../scripts/yaml.mjs";
import { fillRecorded, recordedFacts, sources, story } from "../scripts/console.mjs";
import { recordedSources } from "../scripts/console-recorded.mjs";
import { replayCase } from "../site/assets/caseloop.mjs";
import { PATH_CLASSES, POLICY_VERSION, RECORDED, SITES, WINDOW_END, WINDOW_LABEL, WINDOW_START, decisionDetail, directiveFrom, firstRule, fmt, holds, pct, readsModel, siteData, viewDecisions } from "../site/assets/dashboard-data.mjs";

const root = new URL("..", import.meta.url).pathname;
const dist = join(root, "dist");
if (!existsSync(join(dist, "index.html"))) {
  const { execFileSync } = await import("node:child_process");
  execFileSync(process.execPath, [join(root, "scripts", "build.mjs")], { stdio: "inherit" });
}
const src = (p) => readFileSync(join(root, p), "utf8");
const unesc = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#10;/g, "\n").replace(/&amp;/g, "&");
const text = (html) => unesc(html.replace(/<!--\/?email_off-->/g, "").replace(/<wbr>/g, "").replace(/<\/?(?:a|b)\b[^>]*>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());

const REC = JSON.parse(src("site/assets/cases/case-0217.json"));
const R0217 = replayCase(REC);
const T = REC.recorded.traffic_24h;
const POLICY = REC.policy.policy;
const AGENT = parseYaml(src("spec/openapi.yaml")).components.examples.AgentRunning.value;
const page = readFileSync(join(dist, "dashboard", "index.html"), "utf8");
const view = (name) => page.split(`<!-- dash:${name} -->`)[1].split(`<!-- /dash:${name} -->`)[0];
const D = siteData();
const HOUR = 3_600_000;
const PRICED = POLICY.path_classes.filter((p) => p.cost > 0);
const price = Object.fromEntries(POLICY.path_classes.map((p) => [p.name, p.cost]));
// The recording's own arithmetic, done here without the module: a group's sessions times the units
// one of its sessions spent on a path class.
const units = (k, keep = () => true) => T.groups.filter(keep).reduce((s, g) => s + g.sessions * (g.spend[k] ?? 0), 0);
const sessionsOf = (keep) => T.groups.filter(keep).reduce((s, g) => s + g.sessions, 0);
const CASE = REC.case;
const inCohort = (g) => g.cohort === CASE.cohort;

test("the counters run on facts read from the recording, its replay and the spec, written into the module and never typed", () => {
  assert.equal(SITES[0].recorded, true);
  assert.deepEqual([SITES[0].id, D.site.id], [CASE.site, CASE.site]);
  assert.deepEqual(SITES.slice(1).map((s) => Boolean(s.recorded)), [false, false], "the other two sites are seeded");
  const facts = recordedFacts(sources());
  assert.deepEqual(RECORDED, facts, "the recorded block is what the sources give today");
  assert.deepEqual(recordedFacts(recordedSources()), facts, "and scripts/console-recorded.mjs reads the same on its own");
  const mod = src("site/assets/dashboard-data.mjs");
  assert.equal(fillRecorded(mod, facts), mod, "writing it again changes nothing");
  assert.notEqual(fillRecorded(mod, { ...facts, sessions: facts.sessions + 1 }), mod, "and a recording that changes rewrites it");
  // What it carries, against the files themselves.
  assert.deepEqual([RECORDED.window, RECORDED.sessions, RECORDED.groups, RECORDED.rule_matches], [{ from: T.from, to: T.to }, T.sessions, T.groups, T.rule_matches]);
  assert.deepEqual(RECORDED.detect_windows, REC.recorded.detect_windows);
  assert.deepEqual(RECORDED.answers.map((a) => [a.window_to, a.answer_id, a.cache, a.attack, a.confidence, a.intent, a.action]),
    REC.model.decision_model.map((a) => [a.window_to, a.answer_id, a.cache, a.answers.attack.noul, a.answers.attack.confidence, a.answers.intent.choice, a.answers.action.choice]));
  assert.deepEqual([RECORDED.policy.version, RECORDED.policy.rules, RECORDED.policy.risk_score], [REC.policy.version, POLICY.rules, POLICY.risk_score]);
  assert.deepEqual(RECORDED.policy.path_classes, POLICY.path_classes.map(({ name, cost }) => ({ name, cost })));
  assert.deepEqual([RECORDED.policy.provisional, RECORDED.policy.grant_pow], [POLICY.budget.provisional, POLICY.budget.grants.pow]);
  assert.deepEqual(RECORDED.change.simulation, R0217.change.simulation);
  assert.deepEqual([RECORDED.case.detected, RECORDED.case.waiting], [R0217.timeline[0].text, R0217.timeline.at(-1).text], "the sentences are the replay's");
  assert.equal(RECORDED.last_window, AGENT.last_window);
  // Outside that block the module types none of it.
  const typed = mod.replace(/\/\/ recorded:begin[\s\S]*\/\/ recorded:end/, "");
  assert.doesNotMatch(typed, /22[,_]?400|8[,_]?175|2[,_]?950[,_]?605|a_01JDEQ|CASE-0217"|AS6450\d/, "no figure of the recording is typed beside it");
  assert.doesNotMatch(src("site/assets/dashboard.js"), /fetch\(|with \{ type: "json" \}|case-0217\.json/, "and the browser loads no recording");
  // A recording the counters could not describe stops the build instead of writing a page.
  const S = sources();
  assert.throws(() => story({ ...S, agent: { ...S.agent, last_window: "2026-11-19T04:00:00Z" } }), /console: the recorded block of site\/assets\/dashboard-data\.mjs is not current/);
});

test("sessions, the signed-in split and every path class's units are the recording's groups", () => {
  assert.equal(D.sessionsActive, T.sessions);
  assert.equal(sessionsOf(() => true), T.sessions, "the eight groups are all of the sessions");
  assert.equal(D.hours.reduce((s, h) => s + h.sessions, 0), T.sessions, "the hours add up to them");
  assert.equal(D.signedIn, sessionsOf((g) => g.signed_in));
  assert.equal(D.sessionsNew, sessionsOf((g) => g.cohort.startsWith("new-sessions/")));
  let all = 0, requests = 0;
  for (const p of PRICED) {
    const want = units(p.name);
    assert.equal(D.hours.reduce((s, h) => s + h.spend[p.name], 0), want, `${p.name}: the 24 hourly bars add up to the recording's units`);
    assert.equal(want % p.cost, 0, `${p.name}: a whole number of requests at ${p.cost} units`);
    assert.equal(D.hours.reduce((s, h) => s + h.req[p.name], 0), want / p.cost);
    for (const h of D.hours) assert.equal(h.spend[p.name], h.req[p.name] * p.cost);
    all += want;
    requests += want / p.cost;
  }
  assert.equal(D.spendTotal, all);
  assert.equal(D.pricedRequests, requests);
  // Cohorts: the groups added up, and nothing else.
  const names = [...new Set(T.groups.map((g) => g.cohort))];
  assert.deepEqual(D.cohortRows.map((c) => c.cohort).sort(), names.toSorted());
  for (const c of D.cohortRows) {
    const mine = (g) => g.cohort === c.cohort;
    assert.deepEqual([c.sessions, c.signed_in], [sessionsOf(mine), sessionsOf((g) => mine(g) && g.signed_in)], c.cohort);
    for (const p of PRICED) assert.equal(c.spend[p.name], units(p.name, mine), `${c.cohort} ${p.name}`);
    assert.equal(c.units, PRICED.reduce((s, p) => s + units(p.name, mine), 0));
  }
  // The built page shows those figures.
  const ov = view("overview");
  const kpi = (k) => text(ov.match(new RegExp(`<div class="kpi"><p class="kpi-k">${k}</p>[\\s\\S]*?</p>(?=<svg)`))[0]);
  assert.equal(kpi("Sessions"), `Sessions ${fmt(T.sessions)} ${fmt(sessionsOf((g) => g.signed_in))} signed in`);
  assert.ok(kpi("Requests").endsWith(`${fmt(requests)} on priced paths`));
  const table = ov.match(/<figure class="dcard span-all" data-cohorts>[\s\S]*?<\/figure>/)[0];
  const rows = [...table.matchAll(/<tr(?: class="co-sum")?><th scope="row">([\s\S]*?)<\/th>([\s\S]*?)<\/tr>/g)].map((m) => [text(m[1]).split(" ")[0], ...[...m[2].matchAll(/<td class="num[^"]*">([^<]*)<\/td>/g)].map((x) => x[1])]);
  assert.equal(rows.length, names.length + 1);
  const order = ["general", "search", "login", "checkout"];
  for (const [name, ...cells] of rows.slice(0, -1)) {
    const mine = (g) => g.cohort === name;
    assert.deepEqual(cells, [sessionsOf(mine), sessionsOf((g) => mine(g) && g.signed_in), ...order.map((k) => units(k, mine)), order.reduce((s, k) => s + units(k, mine), 0)].map(fmt), name);
  }
  assert.deepEqual(rows.at(-1), ["All", T.sessions, sessionsOf((g) => g.signed_in), ...order.map((k) => units(k)), all].map((x) => (typeof x === "number" ? fmt(x) : x)), "the row of totals");
  assert.match(table, /<span class="cap-x">22,400 sessions in 8 recorded groups<\/span>/);
  assert.match(table, /<td class="num hot">69,400<\/td>/, "the case's cohort and path class is the cell that is marked");
  assert.match(ov, /aria-label="Stacked bars of spend by path class for each hour of the last 24 hours, sample data\. Total 2,950,605 units;/);
});

test("the Policy view simulates the change CASE-0217 drafted, with the replay's numbers", () => {
  const s = R0217.change.simulation;
  assert.deepEqual([s.sessions_evaluated, s.window], [T.sessions, { from: T.from, to: T.to }], "the simulation replays the sessions and the hours the counters show");
  assert.deepEqual((({ draft, current_version, ...x }) => [draft, current_version, x])(D.simulation), [R0217.change.id, POLICY_VERSION, s]);
  const sim = text(view("policy").match(/<section class="dcard" data-policy-sim[\s\S]*?<\/section>/)[0]);
  assert.equal(sim, `Simulation · ${R0217.change.id} The change CASE-0217 drafted against v${POLICY_VERSION}, replayed on ${WINDOW_LABEL}. Sample data. ${R0217.change.summary} Sessions Draft on v${POLICY_VERSION} Evaluated ${fmt(s.sessions_evaluated)} Would meet a challenge or throttle they did not meet ${fmt(s.sessions_affected)} Share of sessions ${pct(s.affected_share)} Signed-in among them ${s.signed_in_affected} ${s.signed_in_affected} signed-in sessions would newly be challenged. The draft is awaiting approval: nothing is published.`);
  assert.match(view("policy"), /<section class="dcard" data-policy-sim[\s\S]*?<a href="#case-0217">CASE-0217<\/a>/);
  // The same share the case file prints.
  assert.ok(text(view("cases")).includes(`${fmt(s.sessions_affected)} of ${fmt(s.sessions_evaluated)} sessions affected (${pct(s.affected_share)})`));
});

test("what stands out on Overview is what the inbox explains: the two windows that opened CASE-0217", () => {
  const card = view("overview").match(/<figure class="dcard span-all ov-hot" data-standout>[\s\S]*?<\/figure>/)[0];
  assert.ok(view("overview").indexOf("data-standout") < view("overview").indexOf("chart-card"), "it is the first card under the four figures");
  assert.match(card, /<span class="cap-t">Standing out: login spend from new sessions on consumer broadband networks<\/span><span class="sample">Sample data<\/span>/);
  assert.ok(text(card).includes(`${R0217.timeline[0].text} CASE-0217 is open on it: awaiting approval.`), "the sentence is the case's Detect line");
  assert.ok(text(card).includes(R0217.timeline.at(-1).text), "and its Apply line says why nothing is applied");
  assert.equal([...card.matchAll(/<a href="#case-0217">CASE-0217<\/a>/g)].length, 2);
  const rows = [...card.matchAll(/<tr><th scope="row" class="mono">([^<]+)<\/th><td class="num hot">([^<]+)<\/td><td class="num">([^<]+)<\/td><td class="num">([^<]+)<\/td><td>([\s\S]*?)<\/td><\/tr>/g)];
  const clock = (isoTime) => isoTime.slice(11, 16);
  assert.deepEqual(rows.map((m) => [m[1], m[2], m[3], m[4], text(m[5])]), REC.recorded.detect_windows.map((w) => {
    const a = REC.model.decision_model.find((x) => x.window_to === w.to);
    return [`${clock(w.from)} to ${clock(w.to)}`, `×${(w.cohort.cost_spent / w.cohort.cost_baseline).toFixed(1)}`, fmt(w.cohort.cost_spent), fmt(w.cohort.cost_baseline), `${a.answers.intent.choice} ${a.answers.attack.noul.toFixed(2)} ${a.answer_id} · logged, not acted on`];
  }));
  assert.equal(rows.length, 2);
  // The hours agree with it: the case's sessions spend in the hour of those windows, and only there.
  const touched = T.groups.filter((g) => inCohort(g) && (g.spend[CASE.path_class] ?? 0) > R0217.change.params.budget_factor * POLICY.budget.grants.pow);
  assert.equal(sessionsOf((g) => touched.includes(g)), R0217.change.simulation.sessions_affected, "the groups over the drafted cap are the sessions the simulation counts");
  const own = units(CASE.path_class, (g) => touched.includes(g));
  assert.deepEqual([D.hot.sessions, D.hot.units], [R0217.change.simulation.sessions_affected, own]);
  assert.deepEqual(D.hours.filter((h) => h.attacking).map((h) => h.i), [23], "the last hour holds the windows that opened the case");
  const last = D.hours[23];
  assert.ok(last.t + HOUR === WINDOW_END && last.spend[CASE.path_class] >= own, "that hour carries the units of the case's sessions");
  assert.ok(last.spend[CASE.path_class] >= REC.recorded.detect_windows.reduce((s, w) => s + w.cohort.cost_spent, 0), "which is at least what the two windows spent");
  // Nothing attack-shaped sits in the window without a case: outside that hour and path class, no
  // hour of any priced class is more than twice the class's mean hour (the daily curve alone), and
  // the cohort's login spend stays under its five-minute baseline.
  for (const p of PRICED) {
    const series = D.hours.filter((h) => !(h.attacking && p.name === CASE.path_class)).map((h) => h.spend[p.name]);
    const mean = series.reduce((s, x) => s + x, 0) / series.length;
    assert.ok(Math.max(...series) <= 2 * mean, `${p.name}: no hour stands out beside the case's`);
  }
  for (const h of D.hours.slice(0, 23)) assert.ok(h.spend[CASE.path_class] / 12 <= REC.recorded.detect_windows[0].cohort.cost_baseline, `hour ${h.i}: login spend per five minutes is under the baseline`);
  // The scrape the counters showed before belonged to CASE-0214's day and is gone.
  assert.ok(units("search", (g) => g.cohort === "new-sessions/hosting") / units("search") < 0.05);
  assert.doesNotMatch(text(view("overview")), /content_scraping|×4\.\d/);
  assert.equal(D.site.attack.path_class, CASE.path_class);
});

// The rules of the file in force, read here by hand: a second reading beside the module's own.
const byHand = (f) => (f.net.verified_bot === "search_engine" || f.net.verified_bot === "monitoring") ? "verified-bots"
  : (!f.ua.is_browser || f.ua.browser_age_years > 3) ? "not-a-browser"
  : (f.risk.score >= 5 && !f.signals.any_input) ? "risk-5"
  : (f.ai.attack >= 0.9 && f.ai.confidence >= 0.7 && ["search", "login"].includes(f.request.path_class)) ? "ai-escalation"
  : (f.session.credits < f.request.cost) ? "over-budget" : "default";

test("every sample decision carries the first rule of the file in force that matches what the row shows", () => {
  assert.deepEqual(POLICY.rules.map((r) => [r.id, r.when]), [
    ["verified-bots", "net.verified_bot in ['search_engine', 'monitoring']"], ["not-a-browser", "!ua.is_browser || ua.browser_age_years > 3"],
    ["risk-5", "risk.score >= 5 && !signals.any_input"], ["ai-escalation", "ai.attack >= 0.9 && ai.confidence >= 0.7 && request.path_class in ['search', 'login']"],
    ["over-budget", "session.credits < request.cost"], ["default", "true"],
  ], "the hand reading below is of these six conditions: revisit it when the file changes");
  const weight = Object.fromEntries(POLICY.risk_score.map((l) => [l.when, l.add]));
  assert.equal(D.decisions.length, 28);
  const seen = new Set();
  for (const d of D.decisions) {
    const f = d.facts;
    // What the row shows is what the rules read.
    assert.deepEqual([f.risk.score, f.session.credits, f.request.cost, f.request.path_class], [d.risk_score, d.credits, d.cost, d.path_class], d.ref);
    assert.equal(d.cost, price[d.path_class], `${d.ref}: the request costs what the file prices its path class`);
    for (const p of d.risk_parts) assert.equal(p.add, weight[p.when], `${d.ref}: ${p.when} adds what the file says`);
    assert.equal(d.risk_score, d.risk_parts.reduce((s, p) => s + p.add, 0), `${d.ref}: the score is its lines added up`);
    if (d.risk_parts.some((p) => p.when === "signals.no_input_after_30_requests")) assert.equal(f.signals.any_input, false, `${d.ref}: a session with the no-input line has sent no input`);
    assert.equal(f.ua.is_browser, !/requests|http-client|curl/i.test(d.ua), `${d.ref}: ${d.ua}`);
    // The rule it carries is the first that matches, by the module's reading and by hand.
    const rule = POLICY.rules.find((r) => holds(r.when, f));
    assert.equal(firstRule(f).id, rule.id);
    assert.deepEqual([d.rule_id, rule.id], [byHand(f), byHand(f)], `${d.ref}: ${JSON.stringify(f)}`);
    // And the record does what that rule says.
    if (rule.mode === "log") assert.deepEqual([d.action, d.tier, d.outcome], ["log", "human", "served"], d.ref);
    else if (rule.then === "block") assert.deepEqual([d.action, d.tier], ["block", null], d.ref);
    else if (rule.then === "challenge(human)") assert.deepEqual([d.action, d.tier], ["challenge", "human"], d.ref);
    else if (rule.then === "challenge(next_tier) || throttle") assert.ok((d.action === "challenge" && ["pow", "human"].includes(d.tier)) || (d.action === "throttle" && d.tier === null), d.ref);
    else assert.fail(`${d.ref}: ${rule.id} is an allow rule, and allow decisions are not listed`);
    // The finding this package answers: no row at risk 5 or more with no input carries a later rule.
    if (d.risk_score >= 5) assert.equal(d.rule_id, d.facts.ua.is_browser && d.facts.ua.browser_age_years <= 3 ? "risk-5" : "not-a-browser", `${d.ref}: risk ${d.risk_score}`);
    seen.add(d.rule_id);
  }
  assert.deepEqual([...seen].sort(), ["not-a-browser", "over-budget", "risk-5"], "every rule that can match inside the window has a row");
  assert.ok(D.decisions.some((d) => d.action === "throttle"));
  for (let k = 1; k < D.decisions.length; k++) assert.ok(D.decisions[k].t < D.decisions[k - 1].t, "newest first");
  for (const d of D.decisions) assert.match(d.ts, /^2026-11-1[89]T\d\d:\d\d:\d\dZ$/);
  // The detail shows the reading: the rules in file order down to the first match.
  const risky = D.decisions.find((d) => d.rule_id === "risk-5");
  const trace = (d) => [...decisionDetail(d).matchAll(/<li( class="on")?><p class="rt-h">([\s\S]*?)<\/p><p class="rt-fs mono">([\s\S]*?)<\/p><\/li>/g)].map((m) => [Boolean(m[1]), text(m[2]), text(m[3])]);
  assert.deepEqual(trace(risky), [
    [false, "verified-bots no", "net.verified_bot unset"], [false, "not-a-browser no", "ua.is_browser true ua.browser_age_years 2"],
    [true, "risk-5 match", `risk.score ${risky.risk_score} signals.any_input false`],
  ]);
  const budget = D.decisions.find((d) => d.rule_id === "over-budget");
  assert.deepEqual(trace(budget).map((x) => x[1]), ["verified-bots no", "not-a-browser no", "risk-5 no", "ai-escalation mode: log no", "over-budget match"]);
  assert.equal(trace(budget)[3][2], `ai.attack unset ai.confidence unset request.path_class ${budget.path_class}`, "the rule that reads the model's answer found none");
  assert.equal(trace(budget).at(-1)[2], `session.credits ${budget.credits} request.cost ${budget.cost}`);
  // A condition or a field the preview cannot read stops the build.
  assert.throws(() => holds("request.path matches '/x'", risky.facts), /console: a rule condition this preview cannot read/);
  assert.throws(() => holds("geo.country in ['xx']", risky.facts), /console: a decision row shows no geo\.country/);
  // The seeded sites' rows are as they were and show no reading.
  assert.doesNotMatch(decisionDetail(siteData("site_news").decisions[0]), /rule-trace/);
});

test("no decision shows a rule that reads ai.* matching before two windows agree on the answer it names", () => {
  // Two windows must agree: the answer is a directive from the sync after the second of them.
  const answers = REC.model.decision_model.map((x) => ({ window_to: x.window_to, answer_id: x.answer_id, intent: x.answers.intent.choice, action: x.answers.action.choice }));
  const second = REC.recorded.detect_windows[1];
  assert.deepEqual(directiveFrom(), { at: Date.parse(second.to), answer_id: answers[1].answer_id });
  assert.deepEqual(directiveFrom(answers), directiveFrom(), "the module's facts and the recording give the same");
  assert.equal(directiveFrom().at, Date.parse(R0217.case.opened_at), "the case opens when the second window closes");
  assert.equal(directiveFrom().at, WINDOW_END, "and that is where the counters' 24 hours end");
  assert.equal(directiveFrom(answers.slice(0, 1)), null, "one window is not enough");
  assert.equal(directiveFrom([answers[0], { ...answers[1], intent: "normal" }]), null, "nor two that disagree");
  assert.equal(directiveFrom([answers[0], { ...answers[1], window_to: "2026-11-19T03:20:00Z" }]), null, "nor two that are not consecutive");
  assert.deepEqual(directiveFrom([answers[0], { ...answers[1], intent: "normal" }, { ...answers[1], window_to: "2026-11-19T03:15:00Z", intent: "normal" }]), { at: Date.parse("2026-11-19T03:15:00Z"), answer_id: answers[1].answer_id });
  const aiRules = POLICY.rules.filter(readsModel).map((r) => r.id);
  assert.deepEqual(aiRules, ["ai-escalation"]);

  // Every site: a row whose rule reads ai.* names an answer, and is dated at or after the end of
  // the second window that agreed on it. A row whose rule does not read ai.* names none.
  let read = 0;
  for (const site of SITES) {
    const S = siteData(site.id);
    // The recorded site's answer has its two windows. A seeded site's answer is for the cohort of
    // its attack, whose first two five-minute windows end ten minutes after the attack's first hour starts.
    const from = site.recorded ? directiveFrom() : { at: S.hours.find((h) => h.attacking).t + 2 * 300_000, answer_id: S.cohorts[0].answer.answer_id };
    for (const d of S.decisions) {
      if (!aiRules.includes(d.rule_id)) { assert.deepEqual([d.ai_answer_id, d.directive_id], [null, null], `${site.id} ${d.ref}: no directive on a rule that reads none`); continue; }
      read++;
      assert.equal(d.ai_answer_id, from.answer_id, `${site.id} ${d.ref}: the answer it names`);
      assert.ok(d.t >= from.at, `${site.id} ${d.ref}: ${d.ts} is before the second agreeing window ended`);
    }
  }
  assert.ok(read >= 5, "the seeded sites hold such rows, so the check reads something");

  // The first site: every row is inside the window, so none carries the answer, a directive or the rule.
  for (const d of D.decisions) {
    assert.ok(d.t >= WINDOW_START && d.t < directiveFrom().at, `${d.ref}: decided inside the 24 hours`);
    assert.deepEqual([d.ai_answer_id, d.directive_id, d.facts.ai.attack, d.facts.ai.confidence, d.case_id], [null, null, null, null, undefined], d.ref);
    assert.notEqual(d.action, "log", `${d.ref}: no log-mode match`);
    assert.doesNotMatch(decisionDetail(d), /shadow-note|Model answer|a_01JD/, `${d.ref}: its detail names no model answer`);
  }
  const dec = view("decisions");
  assert.doesNotMatch(dec, /a_01JD|d_01JD|badge-log|shadow mode/, "the Decisions view of the page names no answer and no directive");
  assert.doesNotMatch(page.split("<!-- dash:decisions -->")[1].split("<!-- /dash:decisions -->")[0], /<td class="mono">ai-escalation<\/td>/);

  // What it said before is gone, from the page and from the module.
  const gone = ["matching sessions were logged, not challenged", "The same answer opened", "so the match was logged and the request", "Rule ai-escalation matched: the decision model", "BR-ZHYKS7", "BR-U55Q77", "d_01JD17X31VXAKC"];
  for (const s of gone) {
    assert.ok(!page.includes(s) && !text(page).includes(s), `the page: ${s}`);
    assert.ok(!src("site/assets/dashboard-data.mjs").includes(s), `the module: ${s}`);
    for (const x of [...D.agent.items, ...D.agent.more]) assert.ok(!x.a.includes(s), `${x.q}: ${s}`);
  }

  // The case's own sessions are not in the list, and the view says why: the rules allowed them.
  const group = T.groups.find((g) => inCohort(g) && g.risk_lines.length);
  assert.equal(T.rule_matches["ai-escalation"].sessions, sessionsOf((g) => g === group), "the rule's replayed matches are that group's sessions");
  const facts = { net: { verified_bot: null }, ua: { is_browser: true, browser_age_years: 2 }, risk: { score: group.risk }, signals: { any_input: false }, ai: { attack: null, confidence: null }, request: { path_class: CASE.path_class, cost: price[CASE.path_class] }, session: { credits: group.credits_left } };
  assert.deepEqual([byHand(facts), firstRule(facts).then], ["default", "allow"], "with no answer to read, the first rule that matches the group allows it");
  const live = { ...facts, ai: { attack: REC.model.decision_model[1].answers.attack.noul, confidence: REC.model.decision_model[1].answers.attack.confidence } };
  assert.equal(byHand(live), "ai-escalation", "and with the agreed answer the staged rule matches it: the replay count");
  assert.equal(group.risk, group.risk_lines.reduce((s, k) => s + POLICY.risk_score.find((l) => l.when === k).add, 0));
  const note = dec.match(/<p class="card-foot dec-note" data-unlisted>[\s\S]*?<\/p>/)[0];
  assert.equal(text(note).replace(/ \./g, "."), `The ${group.sessions} sessions CASE-0217 is about are not in this list. Version ${POLICY_VERSION} allowed their login requests: risk ${group.risk}, ${group.credits_left} credits left, ${price.login} units a request, so the first rule to match was default. Rule ai-escalation reads the decision model's answer once two windows agree: from the sync after ${second.to.slice(11, 16)} UTC, where these 24 hours end.`);
  assert.match(note, /<a href="#case-0217">CASE-0217<\/a>/);
  assert.doesNotMatch(viewDecisions(siteData("site_news")), /data-unlisted/, "a seeded site has no such note");
  // The case file names the answer; the page opens the Decisions view on its newest row.
  assert.ok(text(view("cases")).includes(`answer ${answers[0].answer_id}`));
  assert.match(dec, new RegExp(`<tr data-row="${D.decisions[0].ref}"[^>]* class="on">`));
});

test("the Warden's answers, Settings and the sidebar agree with those figures", () => {
  const t = D.tiers;
  const [why, rates, flagged] = D.agent.items, [spend, block, replay] = D.agent.more;
  const first = D.decisions.find((d) => d.rule_id === "over-budget" && d.action === "challenge");
  assert.equal(why.q, `Why was ${first.ref} challenged?`);
  assert.ok(why.a.includes(`The session had ${first.credits} credits and the request to ${first.path} (${first.path_class}) costs ${first.cost}, so over-budget matched`));
  assert.equal(rates.a, `Proof-of-work passed ${pct(t.powPassed / t.powIssued)} of ${fmt(t.powIssued)} issued. Human checks passed ${pct(t.humanPassed / t.humanIssued)} of ${fmt(t.humanIssued)}, level with the baseline of 94% that the harm test of CASE-0217 compares against.`);
  assert.deepEqual(R0217.change.tests.find((x) => x.kind === "harm").expr, "human_check.pass_rate < baseline - 2pt", "that harm test is the case's");
  const w = REC.recorded.detect_windows.at(-1), a = REC.model.decision_model.at(-1).answers;
  assert.equal(flagged.a, `Yes, one cohort: new sessions on consumer broadband networks on login, ${(w.cohort.cost_spent / w.cohort.cost_baseline).toFixed(1)} times its baseline in the five minutes to 03:10 UTC. The model answered intent ${a.intent.choice}, attack ${a.attack.noul.toFixed(2)}, action ${a.action.choice}. It runs in shadow mode: rule ai-escalation would act on that answer and is staged with mode: log. Replayed on these 24 hours, the rule's condition holds for ${T.rule_matches["ai-escalation"].sessions} sessions, none signed in. The two windows agreed at ${w.to.slice(11, 16)} UTC, where the 24 hours end, so no decision in them carries the answer. CASE-0217 is open on this cohort.`);
  assert.equal(T.rule_matches["ai-escalation"].signed_in, 0);
  assert.deepEqual(flagged.rows.map((r) => [r[0], r[1].split(" ")[0], r[2], r[3]]), REC.model.decision_model.map((x) => [x.window_to.slice(11, 16), x.answer_id, x.answers.intent.choice, x.answers.attack.noul.toFixed(2)]));
  const total = PRICED.reduce((s, p) => s + units(p.name), 0);
  const login = units("login");
  assert.ok(spend.a.startsWith(`Search took ${pct(units("search") / total, 0)} of ${fmt(total)} units spent; general ${pct(units("general") / total, 0)}. Login took ${pct(login / total)}: ${fmt(D.hot.units)} of its ${fmt(login)} units came from the ${D.hot.sessions} sessions CASE-0217 is about.`), spend.a);
  assert.deepEqual(spend.rows, PRICED.map((p) => [p.name, units(p.name)]).sort((x, y) => y[1] - x[1]).map(([k, v]) => [k, fmt(v), pct(v / total)]));
  assert.equal(block.rows[1][1], "not-a-browser");
  assert.ok(replay.tool.includes(first.sid_hash));
  for (const x of [rates, flagged, spend]) assert.deepEqual([x.meta.window, x.meta.policy_version], [WINDOW_LABEL, POLICY_VERSION]);
  // On the built page.
  const ag = text(view("agent"));
  for (const x of D.agent.items) assert.ok(ag.includes(x.a), x.q);
  const st = view("settings");
  assert.match(st, new RegExp(`<dt>Site</dt><dd class="mono">${CASE.site} · shop\\.example\\.com</dd>`));
  assert.equal([...st.matchAll(/synced 03:09:\d\d UTC · v16<\/span>/g)].length, 3);
  assert.match(page, /<p class="fine" data-console="policy">Policy v16 · decision model in shadow mode<\/p>/);
  assert.match(page, new RegExp(`<p class="range mono" data-console="window">Last 24 h · ${WINDOW_LABEL}</p>`));
  assert.match(page, /the first site's counters follow the newest case's recording, and the rest is generated in your browser from a fixed seed/, "the banner says which numbers come from where");
});

test("what the recording does not fix is sample data in proportion to its sessions", () => {
  const t = D.tiers;
  const perSession = D.requests / T.sessions;
  assert.ok(D.requests > D.pricedRequests && perSession > 40 && perSession < 150, `requests per session: ${perSession.toFixed(0)}`);
  assert.equal(t.provisional, D.sessionsNew, "every new session starts provisional");
  assert.ok(T.groups.every((g) => g.tier === 1), "every recorded group holds tier 1");
  assert.ok(t.powPassed >= D.sessionsNew && t.powPassed <= t.powIssued && t.powIssued < 1.2 * T.sessions, "so each new session passed a proof-of-work at least once");
  const base = REC.recorded.baseline.human_check;
  assert.ok(Math.abs(t.humanPassed / t.humanIssued - base.passed / base.issued) < 0.005, "the human-check pass rate is the baseline's");
  assert.ok(t.humanIssued > 0.02 * T.sessions && t.humanIssued < 0.1 * T.sessions);
  assert.ok(t.throttled + t.blocked < 0.02 * T.sessions);
  for (const s of D.signals) {
    const recorded = sessionsOf((g) => g.risk_lines.includes(`signals.${s.key}`));
    assert.ok(s.n >= recorded && s.n - recorded < 0.01 * T.sessions, `${s.key}: the recorded sessions and a little sample beside them`);
    assert.equal(s.add, POLICY.risk_score.find((l) => l.when === `signals.${s.key}`).add);
  }
  assert.equal(D.signals.find((s) => s.key === "no_input_after_30_requests").n >= R0217.change.simulation.sessions_affected, true);
  // The same on every load.
  assert.deepEqual([D.requests, t.powIssued, t.humanIssued, t.throttled + t.blocked, D.decisions[0].ref], [2026814, 19694, 1140, 169, "BR-KS730J"]);
  // Every sample surface still carries its tag.
  for (const name of ["overview", "decisions", "policy"]) assert.match(view(name), /Sample data|sample data/, name);
  for (const fig of view("overview").match(/<figure[\s\S]*?<\/figure>/g)) assert.match(fig, /<span class="sample">Sample data<\/span>/);
});

// What the first site's counters showed before this package. None of it may be cited anywhere.
const BEFORE = ["55,342", "2,753,892", "5,872,227", "24,585", "11,742", "1,457", "10,582", "10,366", "1,024,060", "204,812", "198,484", "BR-L4F4P6", "BR-DKXMN4", "BR-NELE0Q", "inst_eafbe4", "site_shop"];
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));

test("no page of the built site still cites a figure the console showed before", () => {
  const files = walk(dist).filter((f) => /\.(html|md|txt|json|js|mjs|yaml|svg)$/.test(f));
  assert.ok(files.length > 100);
  const hits = [];
  for (const f of files) {
    const body = readFileSync(f, "utf8");
    for (const k of BEFORE) {
      // A figure, not a run of digits inside a longer number.
      if (new RegExp(`(?<![\\d,.])${k.replace(/[.,]/g, "\\$&")}(?![\\d])`).test(body)) hits.push(`${f.slice(dist.length)}: ${k}`);
    }
  }
  assert.deepEqual(hits, []);
  // And the source pages of the site, the console included.
  for (const f of walk(join(root, "site")).filter((x) => /\.(html|md|js|mjs)$/.test(x))) {
    const body = readFileSync(f, "utf8");
    for (const k of BEFORE) assert.ok(!body.includes(k), `${f.slice(root.length)}: ${k}`);
  }
});

test("the sample-figure ledger lists what changed and what it supersedes", () => {
  const ledger = src("MOCK_FIGURES.md");
  const title = "## The console's first site: the site and the day of CASE-0217 (2026-12-04)";
  assert.ok(ledger.includes(`\n${title}\n`));
  assert.ok(ledger.indexOf("## The console's counters: one story with the cases (2026-12-03)") < ledger.indexOf(title), "appended after the earlier blocks");
  // It is the newest block about the console; later blocks cover other pages (the hero chart, 2026-12-04).
  assert.equal(ledger.trimEnd().split("\n## ").map((b) => b.split("\n")[0]).filter((h) => /console/i.test(h)).at(-1), title.slice(3), "it is the last console block");
  const block = ledger.split(title)[1].split("\n## ")[0];
  const t = D.tiers;
  for (const n of [T.sessions, D.signedIn, D.pricedRequests, D.requests, D.requests - D.pricedRequests, D.spendTotal, t.powIssued + t.humanIssued, t.humanIssued, t.powIssued, t.powPassed, t.humanPassed, t.provisional, t.throttled + t.blocked, t.throttled, t.blocked,
    ...PRICED.map((p) => units(p.name)), ...PRICED.map((p) => units(p.name) / p.cost), ...D.signals.map((s) => s.n), D.hot.units, D.hot.sessions, ...REC.recorded.detect_windows.map((w) => w.cohort.cost_spent)]) assert.ok(block.includes(fmt(n)), `the block lists ${fmt(n)}`);
  for (const s of [WINDOW_LABEL, D.decisions[0].ref, "a_01JDEQ", "chg_0217_1", "site_123", ...D.instances.map((i) => i.id), "supersedes", "55,342", "BR-L4F4P6", "site_tickets", "site_news"]) assert.ok(block.includes(s), s);
  // The earlier blocks are as they were: this one only adds.
  assert.ok(ledger.includes("| `/dashboard/` | 55,342 sessions, 2,753,892 requests, 11,742 challenges, 1,457 throttled or blocked, the 28 decision records (BR-L4F4P6 first) and every other counter |"));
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
const sideways = (p) => p.evaluate(() => document.documentElement.scrollWidth);

test("in a browser: Overview leads with what stands out, fits, and its case link opens CASE-0217", { skip }, async () => {
  for (const [w, h, phone] of SIZES) {
    const { ctx, p, errors } = await open(w, h, phone, "/dashboard/#overview");
    assert.equal(await p.locator("#overview .kpi-v").first().textContent(), fmt(T.sessions));
    assert.equal(await p.locator("#overview [data-standout]").isVisible(), true);
    assert.equal(await sideways(p), w, `${w}px: no sideways scroll`);
    const m = await p.evaluate(() => {
      const box = (sel) => document.querySelector(sel).getBoundingClientRect();
      const wraps = [...document.querySelectorAll("#overview [data-standout] .tablewrap, #overview [data-cohorts] .tablewrap")];
      return { kpis: box("#overview .kpis").bottom, hot: box("#overview [data-standout]").top, chart: box("#overview .chart-card").top, cohorts: box("#overview [data-cohorts]").top,
        wraps: wraps.map((x) => [x.tabIndex, x.getAttribute("role"), x.getBoundingClientRect().right <= innerWidth + 1]) };
    });
    assert.ok(m.kpis <= m.hot && m.hot < m.chart && m.chart < m.cohorts, `${w}px: the four figures, what stands out, the chart, the cohorts`);
    for (const x of m.wraps) assert.deepEqual(x, [0, "region", true], `${w}px: a table scrolls in its own labelled region`);
    // Rendered again by the browser (another site and back), the views read as the generator wrote them.
    const read = () => p.evaluate(() => Object.fromEntries(["overview", "decisions", "agent", "settings"].map((id) => [id, document.querySelector(`#${id} [data-body]`).textContent.replace(/\s+/g, " ").trim()]).concat([["sim", document.querySelector("[data-policy-sim]").textContent.replace(/\s+/g, " ").trim()]])));
    const written = await read();
    await p.selectOption("[data-site]", "site_news");
    assert.equal(await p.locator("#overview [data-standout]").count(), 0, `${w}px: a seeded site has no recorded card`);
    assert.equal(await p.locator("#overview [data-cohorts]").count(), 0);
    assert.match(await p.locator("#overview figure").last().textContent(), /Top cohorts by spend against baseline/);
    assert.equal(await sideways(p), w, `${w}px: no sideways scroll on the seeded site`);
    await p.selectOption("[data-site]", CASE.site);
    assert.deepEqual(await read(), written, `${w}px: the browser's render equals the page`);
    await p.locator("#overview [data-standout] .ov-lead a").click();
    await p.waitForFunction(() => document.querySelector(".view.on")?.id === "cases");
    assert.equal(await p.evaluate(() => document.querySelector(".ci-file.on")?.dataset.caseFile), "CASE-0217");
    assert.deepEqual(errors, [], `${w}px: no console error`);
    await ctx.close();
  }
});

test("in a browser: a decision shows the rules read down to its match, its scorecard fits a phone, and the note opens the case", { skip }, async () => {
  const risky = D.decisions.find((d) => d.rule_id === "risk-5" && d.risk_parts.some((p) => p.when === "signals.no_input_after_30_requests"));
  const blocks = D.decisions.filter((d) => d.action === "block").length;
  for (const [w, h, phone] of SIZES) {
    const { ctx, p, errors } = await open(w, h, phone, "/dashboard/#decisions");
    assert.equal(await p.locator("#decisions tr[data-row]").count(), 28);
    assert.equal(await p.locator("#decisions .detail h3").textContent(), D.decisions[0].ref);
    assert.deepEqual(await p.locator("#decisions .rule-trace li.on .rt-h").allTextContents(), [`${D.decisions[0].rule_id}match`]);
    assert.equal(await p.locator("#decisions .shadow-note").count(), 0);
    await p.locator(`#decisions button[data-ref="${risky.ref}"]`).click();
    assert.equal(await p.locator("#decisions .detail h3").textContent(), risky.ref);
    assert.deepEqual(await p.locator("#decisions .rule-trace li .rt-h").allTextContents(), ["verified-botsno", "not-a-browserno", "risk-5match"]);
    assert.equal(await sideways(p), w, `${w}px: no sideways scroll`);
    assert.ok(await p.evaluate(() => document.querySelector("#decisions .rule-trace").getBoundingClientRect().right <= innerWidth), `${w}px: the reading fits its card`);
    // The scorecard and the timeline fit their boxes: the add column of the longest line is in view.
    const tables = await p.evaluate(() => [...document.querySelectorAll("#decisions .mini-tables .tablewrap")].map((x) => {
      const last = x.querySelector("tbody tr td:last-child").getBoundingClientRect(), box = x.getBoundingClientRect();
      return [x.scrollWidth <= x.clientWidth, last.right <= box.right + 0.5 && last.left >= box.left, x.textContent.includes("signals.no_input_after_30_requests")];
    }));
    assert.deepEqual(tables, [[true, true, true], [true, true, false]], `${w}px: neither small table scrolls sideways`);
    // The filter still works on the new rows.
    await p.selectOption("#decisions [data-filter]", "block");
    assert.equal(await p.locator("#decisions tr[data-row]:not([hidden])").count(), blocks);
    assert.equal(await p.locator("#decisions [data-count]").textContent(), `${blocks} of 28 records · sample data · allow decisions are not listed`);
    await p.selectOption("#decisions [data-filter]", "log");
    assert.equal(await p.locator("#decisions [data-count]").textContent(), "0 of 28 records · sample data · allow decisions are not listed");
    assert.equal(await p.locator("#decisions [data-unlisted]").isVisible(), true, `${w}px: the note stays under the list`);
    await p.locator("#decisions [data-unlisted] a").click();
    await p.waitForFunction(() => document.querySelector(".view.on")?.id === "cases");
    assert.equal(await p.evaluate(() => document.querySelector(".ci-file.on")?.dataset.caseFile), "CASE-0217");
    // A seeded site's records show no reading and no note.
    await p.evaluate(() => { location.hash = "decisions"; });
    await p.waitForFunction(() => document.querySelector(".view.on")?.id === "decisions");
    await p.selectOption("[data-site]", "site_tickets");
    assert.equal(await p.locator("#decisions .rule-trace").count(), 0);
    assert.equal(await p.locator("#decisions [data-unlisted]").count(), 0);
    assert.deepEqual(errors, [], `${w}px: no console error`);
    await ctx.close();
  }
});

test("in a browser: with JavaScript off the first site's counters read complete", { skip }, async () => {
  const { ctx, p } = await open(390, 844, true, "/dashboard/", { javaScriptEnabled: false });
  assert.equal(await p.locator("#overview [data-standout]").isVisible(), true);
  assert.equal(await p.locator("#overview [data-cohorts] tbody tr").count(), 5);
  assert.equal(await p.locator("#decisions .rule-trace li").count(), POLICY.rules.findIndex((r) => r.id === D.decisions[0].rule_id) + 1);
  assert.equal(await p.locator("#decisions [data-unlisted]").count(), 1);
  assert.match(await p.locator("[data-policy-sim]").textContent(), /Simulation · chg_0217_1/);
  assert.equal(await sideways(p), 390);
  await ctx.close();
});
