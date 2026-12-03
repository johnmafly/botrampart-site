// The published policy versions are one history. The spec's examples and the recordings in
// site/assets/cases/ each show a few versions of site_123's policy file; read together they must
// chain: v12 is the file CASE-0214 starts from, v13 and v14 are its change and the revert, v15 is a
// person's change published by hand, and v16 is the file CASE-0217 starts from. This test reads
// both and fails when an example states a field the chain contradicts, or when a closed case's
// verdict predates the version that carries its change. Nothing here is a typed-in policy file:
// every expected value is computed from a recording. Three more things hang on the same chain and
// are held here: the version numbers themselves (a case that published a change or a revert needs a
// number for each, between the dated versions around it), the sample Slack answer for BR-9Q2X (the
// version it cites is the one live in its window, and the session it describes is challenged by
// that version and released by the one that closes its case), the scale of the simulatePolicy
// example (one day of this site, as the recordings count a day), the inbox example (a page with
// a cursor while older cases exist) and the decision model's fields (ai.confidence is the attack
// answer's confidence, and escalation needs two windows that agree: no page says a directive or a
// rule on ai.* fields acts after one).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { parseYaml } from "../scripts/yaml.mjs";
import { STAGES, WINDOW_SECONDS, replayCase } from "../site/assets/caseloop.mjs";

const root = new URL("..", import.meta.url).pathname;
const spec = parseYaml(readFileSync(join(root, "spec", "openapi.yaml"), "utf8"));
const recording = (name) => JSON.parse(readFileSync(join(root, "site", "assets", "cases", `${name}.json`), "utf8"));
const clone = (v) => JSON.parse(JSON.stringify(v));
const SITE = "site_123";
const at = (iso) => Date.parse(iso);

/* ---------- What the files hold ---------- */
const replay0214 = replayCase(recording("case-0214"));
const rec0217 = recording("case-0217");
const [v12, v13, v14] = replay0214.versions;
const v16 = rec0217.policy;
const json = (path) => spec.paths[path];
const examplesOf = (content) => content["application/json"].examples;
const publish = examplesOf(json("/v1/policy").put.requestBody.content).publish.value;
const published = examplesOf(json("/v1/policy").put.responses["201"].content).v15.value;
const simulated = examplesOf(json("/v1/policy/simulate").post.requestBody.content).draft.value;
const simulation = examplesOf(json("/v1/policy/simulate").post.responses["200"].content).result.value;
const inbox = examplesOf(json("/v1/cases").get.responses["200"].content).inbox.value.cases;

// Every example anywhere in the spec that is a published version: it has a number, a time and a file.
function publishedVersions(node, path = "spec", out = []) {
  if (Array.isArray(node)) node.forEach((n, i) => publishedVersions(n, `${path}[${i}]`, out));
  else if (node && typeof node === "object") {
    if (Number.isInteger(node.version) && typeof node.published_at === "string" && node.policy && typeof node.policy === "object") out.push({ path, value: node });
    for (const [k, n] of Object.entries(node)) publishedVersions(n, `${path}.${k}`, out);
  }
  return out;
}
const versionExamples = publishedVersions(spec.paths).concat(publishedVersions(spec.components.examples, "examples")).filter((e) => e.value.site === SITE);

// Where two policy files differ, as a list of paths; a rule is named by its id, not its position.
function differences(a, b, path = "") {
  if (JSON.stringify(a) === JSON.stringify(b)) return [];
  const plain = (v) => v && typeof v === "object" && !Array.isArray(v);
  if (plain(a) && plain(b)) return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => differences(a[k], b[k], path ? `${path}.${k}` : k));
  const byId = (v) => Array.isArray(v) && v.every((x) => plain(x) && typeof x.id === "string");
  if (byId(a) && byId(b)) return [...new Set([...a, ...b].map((x) => x.id))].flatMap((id) => differences(a.find((x) => x.id === id), b.find((x) => x.id === id), `${path}[${id}]`));
  return [path];
}
const file = (policy) => { const { version, ...rest } = policy; return rest; };

/* ---------- The chain, from the recordings ---------- */
// The rule an inbox case is about, when its title names one ("… · rule risk-5").
const ruleOf = (c) => /· rule (\S+)$/.exec(c.title)?.[1] ?? null;
// v15 is not in a recording. It is what is left of v16 once the change of every case that opened
// after v15 was published is taken out again: such a case cannot have a change in v15.
function expectedV15(publishedAt) {
  const policy = clone(v16.policy);
  policy.version = 15;
  for (const c of inbox) {
    const rule = ruleOf(c);
    if (!rule || at(c.opened_at) <= at(publishedAt)) continue;
    const then = v14.policy.rules.find((r) => r.id === rule);
    policy.rules = policy.rules.map((r) => (r.id === rule ? clone(then) : r));
  }
  return policy;
}
const v15 = { site: SITE, version: 15, parent_version: 14, policy: expectedV15(published.published_at) };
const CHAIN = new Map([[12, v12], [13, v13], [14, v14], [15, v15], [16, v16]]);
// When each was published. v15's time is the only one no recording holds: the spec's example gives it.
const publishedAt = (n) => (n === 15 ? published.published_at : CHAIN.get(n).published_at);
// The version an SDK holds at a moment: the newest one published by then.
const liveAt = (ms) => [...CHAIN.keys()].filter((n) => at(publishedAt(n)) <= ms).at(-1) ?? null;
// The version that carries a case's change: the one a recording or an example stamps with the
// case's id, or the one whose difference from its parent is the rule the case's title names.
const carrier = (c) => {
  for (const [n, v] of CHAIN) {
    if (v.case_id === c.id && !v.reverts) return { version: n, published_at: publishedAt(n) };
    const rule = ruleOf(c);
    const parent = CHAIN.get(n - 1);
    if (rule && parent && differences(file(parent.policy), file(v.policy)).some((d) => d.startsWith(`rules[${rule}]`))) return { version: n, published_at: publishedAt(n) };
  }
  return null;
};
const verifyMs = v16.policy.autonomy.envelope.verify.after_windows * WINDOW_SECONDS * 1000;

test("the recordings chain: v14 is v12's file again, and v16 differs from it in two places", () => {
  assert.deepEqual([v12, v13, v14].map((v) => [v.version, v.parent_version]), [[12, 11], [13, 12], [14, 13]]);
  assert.deepEqual(file(v14.policy), file(v12.policy), "v14 reverts v13, so its file is v12's");
  assert.deepEqual([v16.site, v16.version, v16.parent_version], [SITE, 16, 15], "CASE-0217 starts from v16, whose parent is v15");
  assert.deepEqual(differences(file(v14.policy), file(v16.policy)).sort(), ["autonomy.level", "rules[risk-5].when"], "two versions, two changes");
  assert.deepEqual([v14.policy.autonomy.level, v16.policy.autonomy.level], ["approve", "envelope"]);
  // The second of them belongs to a case that opened after v15 was published, so it is v16's.
  const about = inbox.filter((c) => ruleOf(c) === "risk-5");
  assert.deepEqual(about.map((c) => c.id), ["CASE-0216"]);
  assert.ok(at(about[0].opened_at) > at(published.published_at), "CASE-0216 opens after v15 is published");
  assert.deepEqual(differences(file(v15.policy), file(v16.policy)), ["rules[risk-5].when"], "v16 is v15 plus the risk-5 change");
  assert.deepEqual(differences(file(v14.policy), file(v15.policy)), ["autonomy.level"], "which leaves v15 one change: the level");
});

test("spec: every published-version example states what the chain holds for that version", () => {
  assert.deepEqual(versionExamples.map((e) => e.value.version).sort(), [12, 13, 15], "the versions the spec shows in full");
  for (const { path, value } of versionExamples) {
    const link = CHAIN.get(value.version);
    assert.ok(link, `${path}: v${value.version} is in the chain`);
    assert.equal(value.parent_version, value.version - 1, `${path}: parent`);
    assert.equal(value.policy.version, value.version, `${path}: the file carries its own number`);
    // Every field of the policy file the example states, and it states the whole file.
    for (const k of Object.keys(value.policy)) assert.deepEqual(value.policy[k], link.policy[k], `${path}: policy.${k} of v${value.version}`);
    assert.deepEqual(Object.keys(value.policy).sort(), Object.keys(link.policy).sort(), `${path}: the fields of v${value.version}`);
    // Who published it and when, where a recording says.
    for (const k of ["published_at", "published_by", "approver", "expires_at", "change_id", "case_id"]) if (k in link) assert.deepEqual(value[k], link[k], `${path}: ${k}`);
    // An approval is not later than the publish it allows, and a save in the console is both at once.
    if (value.approver?.at) assert.ok(at(value.approver.at) <= at(value.published_at), `${path}: approved before it is published`);
    if (value.approver?.via === "console") assert.equal(value.approver.at, value.published_at, `${path}: a console save publishes when it is approved`);
    // The compiled trees are an excerpt, and an excerpt of this file: a rule it has, a score it has.
    const ids = value.policy.rules.map((r) => r.id);
    for (const r of value.compiled.rules) assert.ok(ids.includes(r.id), `${path}: compiled rule ${r.id} is in the file`);
    assert.equal(value.compiled.rules.at(-1).id, ids.at(-1), `${path}: the compiled rules end on the file's last rule`);
    assert.ok(value.compiled.risk_score.length >= 1 && value.compiled.risk_score.length <= value.policy.risk_score.length, `${path}: compiled risk_score is an excerpt of the file's`);
    assert.ok(value.compiled.risk_score.every((c) => value.policy.risk_score.some((s) => s.add === c.add)), `${path}: each compiled score is one of the file's`);
  }
  // Versions are published in order.
  const times = [...CHAIN.keys()].map((n) => [n, publishedAt(n)]);
  for (let i = 1; i < times.length; i++) assert.ok(at(times[i - 1][1]) < at(times[i][1]), `v${times[i - 1][0]} is published before v${times[i][0]}`);
});

test("spec: v15 is a person turning autonomy.level from approve to envelope, published by hand", () => {
  // The answer of putPolicy.
  assert.deepEqual(published.policy, v15.policy);
  assert.deepEqual(differences(file(v14.policy), file(published.policy)), ["autonomy.level"]);
  assert.equal(published.policy.autonomy.level, "envelope");
  assert.deepEqual([published.approver.kind, published.approver.via, published.expires_at], ["person", "console", null], "a person, not the Warden, and nothing temporary");
  assert.deepEqual([published.approver.at, published.published_by], [published.published_at, published.approved_by]);
  assert.ok(!("change_id" in published) && !("case_id" in published), "no case drafted it: the Warden may not change the autonomy block");
  assert.match(published.comment, /autonomy\.level/);
  assert.match(json("/v1/policy").put.responses["201"].headers.Location.schema.examples[0], /version=15$/);
  // The request that made it: the same file, without the number Core gives it.
  assert.deepEqual(publish.policy, file(v15.policy));
  assert.deepEqual([publish.base_version, publish.comment, publish.approved_by], [published.parent_version, published.comment, published.approved_by]);
  assert.deepEqual(json("/v1/policy").put.security, [{ consoleToken: [] }], "publishing takes a person's credential");
});

test("spec: the simulatePolicy example replays that same draft, and a change of level changes no decision", () => {
  assert.deepEqual(simulated.policy, publish.policy, "the draft that is simulated is the draft that is published");
  assert.equal(simulated.against_version, publish.base_version);
  assert.ok(at(simulated.window.to) <= at(published.published_at), "it is replayed before it is published");
  assert.equal(at(simulated.window.to) - at(simulated.window.from), 24 * 3600 * 1000, "over 24 hours");
  assert.deepEqual(simulation.window, simulated.window);
  assert.equal(simulation.current_version, simulated.against_version);
  // The draft and v14 have the same path classes, budget, mint limits, risk score and rules, so the
  // evaluator the SDKs use gives the same answer on every session.
  for (const k of ["path_classes", "budget", "mint", "risk_score", "rules"]) assert.deepEqual(simulated.policy[k], v14.policy[k], k);
  for (const k of ["challenged", "blocked", "throttled"]) assert.equal(simulation[`${k}_share_draft`], simulation[`${k}_share_current`], `${k} share`);
  for (const m of simulation.rule_matches) assert.equal(m.draft, m.current, `rule ${m.rule_id}`);
  assert.equal(simulation.signed_in_affected, 0);
  assert.match(simulation.summary, /autonomy\.level/);
  assert.doesNotMatch(simulation.summary, /\d%/, "no share of sessions moves");
});

test("spec: a closed case with verdict worked closes after the version carrying its change is verified", () => {
  const windows = v16.policy.autonomy.envelope.verify.after_windows;
  const closedWorked = inbox.filter((c) => c.state === "closed" && c.verdict === "worked");
  const checked = [];
  for (const c of closedWorked) {
    const v = carrier(c);
    if (!v) continue;
    checked.push([c.id, v.version]);
    assert.ok(at(c.opened_at) <= at(v.published_at), `${c.id} opens before v${v.version} is published`);
    assert.ok(at(c.closed_at) >= at(v.published_at) + verifyMs, `${c.id} closes at ${c.closed_at}, and v${v.version} is published at ${v.published_at} and verified ${windows} windows later`);
  }
  // CASE-0198 is closed and worked too. No example or recording shows its two versions, so there is
  // no file to compare: the next test holds it by its version numbers.
  assert.deepEqual(checked, [["CASE-0216", 16], ["CASE-0214", 13]]);
  assert.deepEqual(closedWorked.map((c) => c.id), ["CASE-0216", "CASE-0214", "CASE-0198"]);
  // The recorded case says the same in its own example.
  const c0214 = spec.components.examples.Case0214.value;
  assert.deepEqual([c0214.closed_at, c0214.verdict], [inbox.find((c) => c.id === "CASE-0214").closed_at, "worked"]);
  // CASE-0217 starts from v16, so the case that made v16 is closed by then.
  assert.ok(at(inbox.find((c) => c.id === "CASE-0216").closed_at) < at(inbox.find((c) => c.id === "CASE-0217").opened_at), "CASE-0216 is closed when CASE-0217 opens on v16");
});

test("spec: every case that published a version has the numbers for it, between the dated versions around it", () => {
  // Every version number the spec or a recording dates: the chain, and each Change example's
  // applied and reverted versions. The Change examples are all site_123's: the inbox, the receipts
  // and the revert example are one person's console on one site.
  const dated = new Map();
  const date = (n, when, where) => {
    if (dated.has(n)) assert.equal(at(dated.get(n).when), at(when), `${where}: v${n} is dated ${dated.get(n).when} in ${dated.get(n).where}`);
    else dated.set(n, { when, where });
  };
  for (const n of CHAIN.keys()) date(n, publishedAt(n), "the chain");
  const changes = [];
  (function walk(node, path) {
    if (Array.isArray(node)) node.forEach((x, i) => walk(x, `${path}[${i}]`));
    else if (node && typeof node === "object") {
      if (Number.isInteger(node.applied_version)) changes.push({ path, value: node });
      for (const [k, x] of Object.entries(node)) walk(x, `${path}.${k}`);
    }
  })(spec, "spec");
  assert.deepEqual([...new Set(changes.map((c) => c.value.id))].sort(), ["chg_0187_1", "chg_0214_1"], "the applied changes the spec shows");
  for (const { path, value: c } of changes) {
    assert.equal(c.applied_version, c.base_version + 1, `${path}: a change is published as the version after the one it was drafted against`);
    if (c.applied_at) date(c.applied_version, c.applied_at, path);
    if (c.reverted_version != null) {
      assert.equal(c.reverted_version, c.applied_version + 1, `${path}: nothing was published between this change and its revert`);
      if (c.reverted_at) date(c.reverted_version, c.reverted_at, path);
    }
  }
  // Numbers and times run the same way.
  const order = [...dated.keys()].sort((a, b) => a - b);
  for (let i = 1; i < order.length; i++) assert.ok(at(dated.get(order[i - 1]).when) < at(dated.get(order[i]).when), `v${order[i - 1]} (${dated.get(order[i - 1]).when}) is published before v${order[i]} (${dated.get(order[i]).when})`);

  // What a case in the inbox published, by the stage it reached: nothing before Apply, its change
  // from Apply on, and the revert too once it reached Roll back.
  const stage = (id) => STAGES.findIndex((s) => s.id === id);
  const needs = (c) => (stage(c.stage) >= stage("roll_back") ? 2 : stage(c.stage) >= stage("apply") ? 1 : 0);
  assert.deepEqual(inbox.map((c) => [c.id, needs(c)]), [["CASE-0217", 0], ["CASE-0216", 1], ["CASE-0215", 0], ["CASE-0214", 2], ["CASE-0212", 0], ["CASE-0198", 2]]);
  // A case whose change the chain carries has its numbers there: the change, and the revert after it.
  for (const c of inbox.filter((x) => carrier(x))) {
    const n = carrier(c).version;
    if (needs(c) === 2) assert.equal(CHAIN.get(n + 1).reverts.version, n, `${c.id}: v${n + 1} reverts v${n}`);
  }
  // A case the chain does not carry still used numbers. Its versions are published between its
  // opening and the last verification before it closes (the rule CASE-0214 follows: closed three
  // windows after v14), so they lie between the dated version before it opens and the next dated
  // version after that. Every number in such a gap is one of them, and none is left over.
  const unshown = inbox.filter((c) => needs(c) > 0 && !carrier(c));
  assert.deepEqual(unshown.map((c) => c.id), ["CASE-0198"]);
  const placed = new Map(unshown.map((c) => [c.id, null]));
  for (let i = 1; i < order.length; i++) {
    const [a, b] = [order[i - 1], order[i]];
    const inGap = unshown.filter((c) => at(dated.get(a).when) <= at(c.opened_at) && at(c.closed_at) - verifyMs <= at(dated.get(b).when));
    const fits = inGap.filter((c) => !order.some((n) => at(dated.get(n).when) > at(c.opened_at) && n < b));
    assert.equal(b - a - 1, fits.reduce((n, c) => n + needs(c), 0), `between v${a} (${dated.get(a).when}) and v${b} (${dated.get(b).when}) there are ${b - a - 1} version numbers, and the cases that published between them are ${fits.map((c) => `${c.id} (${needs(c)})`).join(", ") || "none"}`);
    for (const c of fits) placed.set(c.id, [a + 1, b - 1]);
  }
  // CASE-0198's change and its revert are v10 and v11: after CASE-0187's revert, before v12.
  assert.deepEqual([...placed], [["CASE-0198", [v12.parent_version - 1, v12.parent_version]]]);
  assert.ok(at(inbox.find((c) => c.id === "CASE-0198").closed_at) < at(v12.published_at), "v12 is published by hand after CASE-0198 closes");
});

test("spec: the simulatePolicy example is one day of site_123, at the scale the recordings count a day", () => {
  // A recorded day: its sessions, and its requests on the path classes that cost something. A group
  // records the units each session spent per path class, and the policy gives the cost of one
  // request there, so requests are spend over cost. Requests that cost nothing are not recorded.
  const day = (rec) => {
    const t = rec.recorded.traffic_24h;
    const cost = Object.fromEntries(rec.policy.policy.path_classes.map((c) => [c.name, c.cost]));
    assert.equal(t.groups.reduce((n, g) => n + g.sessions, 0), t.sessions, `${rec.case.id}: the groups are the day's sessions`);
    const perSession = (g) => Object.entries(g.spend).reduce((n, [k, units]) => n + units / cost[k], 0);
    for (const g of t.groups) assert.ok(Number.isInteger(perSession(g)), `${rec.case.id}: whole requests in ${g.cohort}`);
    return { site: rec.case.site, mid: (at(t.from) + at(t.to)) / 2, sessions: t.sessions, requests: t.groups.reduce((n, g) => n + g.sessions * perSession(g), 0) };
  };
  const [before, after] = [recording("case-0214"), rec0217].map(day);
  assert.deepEqual([before.site, after.site], [SITE, SITE]);
  // The simulated day lies between the two recorded days, so its counts lie between theirs.
  const mid = (at(simulation.window.from) + at(simulation.window.to)) / 2;
  assert.ok(before.mid < mid && mid < after.mid, "the simulated day is between the recorded ones");
  const between = (x, a, b) => x >= Math.min(a, b) && x <= Math.max(a, b);
  assert.ok(between(simulation.sessions_evaluated, before.sessions, after.sessions), `${simulation.sessions_evaluated} sessions, between ${before.sessions} and ${after.sessions}`);
  assert.ok(between(simulation.requests_evaluated, before.requests, after.requests), `${simulation.requests_evaluated} requests, between ${before.requests} and ${after.requests}`);
  assert.ok(between(simulation.requests_evaluated / simulation.sessions_evaluated, before.requests / before.sessions, after.requests / after.sessions), "requests per session, between the recorded days'");
  // The two rule counts are sessions, and they are the shares of that total: the sessions the
  // blocking rule ends, and the sessions the budget rule sends to a challenge.
  const shareOf = (rule) => (rule.then === "block" ? simulation.blocked_share_current : simulation.challenged_share_current);
  assert.deepEqual(simulation.rule_matches.map((m) => m.rule_id).sort(), ["not-a-browser", "over-budget"]);
  for (const m of simulation.rule_matches) {
    const rule = v14.policy.rules.find((r) => r.id === m.rule_id);
    assert.equal(m.current, Math.round(shareOf(rule) * simulation.sessions_evaluated), `rule ${m.rule_id}: ${m.current} sessions`);
  }
});

test("pages: the Slack answer for BR-9Q2X cites the version live in its window, on the day CASE-0216 opens", () => {
  // The exchange opens CASE-0216 ("BR-9Q2X quoted in Slack"), so its day is the case's. Both pages
  // print clock times only.
  const c0216 = inbox.find((c) => c.id === "CASE-0216");
  assert.match(c0216.title, /^BR-9Q2X quoted in Slack/);
  const dayOf = c0216.opened_at.slice(0, 10);
  const on = (clock) => at(`${dayOf}T${clock}:00Z`);
  const read = (name) => readFileSync(join(root, "site", name), "utf8");
  const card = read("agent/index.html").split('<li class="cell if-slack">')[1].split("</li>")[0].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const answer = read("docs/operate.md").split("{#why}")[1].split("```")[1];
  const seen = [];
  for (const [where, text] of [["/agent/", card], ["/docs/operate/", answer]]) {
    assert.ok(text.includes("BR-9Q2X"), `${where}: the conversation is about BR-9Q2X`);
    const w = /window (\d\d:\d\d)–(\d\d:\d\d)/.exec(text);
    assert.ok(w, `${where}: the answer names its window`);
    const [from, to] = [on(w[1]), on(w[2])];
    assert.equal(to - from, WINDOW_SECONDS * 1000, `${where}: one five-minute window`);
    const cited = [...text.matchAll(/policy v(\d+)/g)].map((m) => Number(m[1]));
    assert.ok(cited.length >= 2, `${where}: the answer and its citation both name the version`);
    assert.equal(liveAt(from), liveAt(to), `${where}: one version is live through the window`);
    for (const n of cited) assert.equal(n, liveAt(to), `${where}: policy v${n} is cited for ${dayOf} ${w[1]} to ${w[2]}, when v${liveAt(to)} is live`);
    // The rule it names reads the same in that version as in v12, so the +4, +2 and risk 6 stand.
    const rule = /Rule ([\w-]+)/.exec(text)[1];
    assert.deepEqual(CHAIN.get(liveAt(to)).policy.rules.find((r) => r.id === rule), v12.policy.rules.find((r) => r.id === rule), `${where}: rule ${rule}`);
    assert.deepEqual(CHAIN.get(liveAt(to)).policy.risk_score, v12.policy.risk_score, `${where}: the risk scorecard`);
    // The case is opened by the question, so the window is over by then.
    assert.ok(to <= at(c0216.opened_at), `${where}: the window ends before CASE-0216 opens`);
    seen.push([w[1], w[2], ...new Set(cited)]);
  }
  assert.deepEqual(seen[0], seen[1], "the two pages show the same window and version");
  // /agent/ also prints when the customer was challenged and when each message was sent.
  const challenged = /challenged at (\d\d:\d\d)/.exec(card)[1];
  assert.equal(challenged, seen[0][1], "the challenge closes the window the answer read");
  const sent = [...card.matchAll(/(?:Support|APP) (\d\d:\d\d)/g)].map((m) => m[1]);
  assert.equal(sent.length, 2, "the question and the answer each carry a time");
  for (const t of sent) assert.ok(on(t) >= Math.floor(at(c0216.opened_at) / 60000) * 60000, `the message at ${t} is not earlier than the minute CASE-0216 opens (${c0216.opened_at})`);
  assert.ok(on(sent[0]) <= on(sent[1]) && on(sent[1]) < at(c0216.closed_at), "the answer follows the question, the same day");
});

/* ---------- The session the Slack answer describes, under the version that closes its case ---------- */
// The words the answer uses for a scored signal, and the field of the scorecard line they mean.
const SIGNAL_WORDS = [
  [/reported its automation flag/, "signals.automation_flag"],
  [/requests with no pointer, touch or key input/, "signals.no_input_after_30_requests"],
  [/changed network (\w+) times in the hour/, "session.network_changes_1h"],
];
const COUNT_WORDS = { three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };
// A `when` of the policy file over the facts the answer states: terms joined by &&, each a field,
// a negated field, a field compared with a number or a field in a list of names. A field the
// answer says nothing about throws, so the test cannot pass on a guess.
function holds(when, facts) {
  return when.split("&&").every((raw) => {
    const list = /^([a-z_.0-9]+) in \[([^\]]*)\]$/.exec(raw.trim());
    if (list) {
      assert.ok(list[1] in facts, `"${when}" reads ${list[1]}, which is not stated`);
      return list[2].split(",").map((s) => s.trim().replace(/^'|'$/g, "")).includes(facts[list[1]]);
    }
    const m = /^(!?)([a-z_.0-9]+)(?:\s*(>=|<=|>|<|==)\s*(-?[\d.]+))?$/.exec(raw.trim());
    assert.ok(m, `"${when}": the term "${raw.trim()}" is outside what this test evaluates`);
    const [, not, field, op, n] = m;
    assert.ok(field in facts, `"${when}" reads ${field}, which the Slack answer does not state`);
    const v = facts[field];
    const is = op ? { ">=": v >= Number(n), "<=": v <= Number(n), ">": v > Number(n), "<": v < Number(n), "==": v === Number(n) }[op] : Boolean(v);
    return not ? !is : is;
  });
}
// The session as the answer describes it: what scored, the sum, and whether it sent input.
function describedSession(text, policy, where) {
  const body = /Rule [\w-]+\s*, policy v\d+\.(.*?): risk (\d+)\./.exec(text);
  assert.ok(body, `${where}: the answer lists what scored and the sum`);
  const facts = {};
  let score = 0;
  for (const [, clause, add] of body[1].matchAll(/([^()]+)\(\+(\d+)\)/g)) {
    const known = SIGNAL_WORDS.filter(([words]) => words.test(clause));
    assert.equal(known.length, 1, `${where}: "${clause.trim()}" names one signal this test knows`);
    const [words, field] = known[0];
    const line = policy.risk_score.find((r) => r.when.split(/\s/)[0] === field);
    assert.ok(line, `${where}: ${field} is a line of the policy's risk_score; the answer may not cite a signal the file does not score`);
    assert.equal(Number(add), line.add, `${where}: ${line.when} adds ${line.add}`);
    const count = words.exec(clause)[1];
    facts[field] = count === undefined ? true : COUNT_WORDS[count] ?? Number(count);
    assert.ok(holds(line.when, facts), `${where}: "${clause.trim()}" satisfies ${line.when}`);
    score += line.add;
  }
  assert.equal(score, Number(body[2]), `${where}: the parts add up to the risk printed`);
  // Input: the answer says it, and the no-input signal must agree with what it says.
  const none = /made (\d+) requests with no pointer, touch or key input/.exec(text);
  const some = /Its (\d+) requests came with pointer and key input/.exec(text);
  assert.ok(Boolean(none) !== Boolean(some), `${where}: the answer says whether the session sent input, once`);
  const requests = Number((none ?? some)[1]);
  const after = Number(/no_input_after_(\d+)_requests/.exec(policy.risk_score.map((r) => r.when).join(" "))[1]);
  assert.equal(Boolean(facts["signals.no_input_after_30_requests"]), Boolean(none) && requests >= after, `${where}: signals.no_input_after_${after}_requests scores exactly when ${requests} requests came with no input`);
  return { "risk.score": score, "signals.any_input": Boolean(some), requests };
}

test("pages: the session the Slack answer describes is challenged by the version it cites and released by the version that closes CASE-0216", () => {
  const c0216 = inbox.find((c) => c.id === "CASE-0216");
  assert.deepEqual([c0216.type, c0216.state, c0216.verdict], ["false_positive", "closed", "worked"], "the case is a false positive whose fix worked");
  const fix = carrier(c0216);
  assert.ok(fix && at(fix.published_at) < at(c0216.closed_at), "the version carrying its change is published before it closes");
  const read = (name) => readFileSync(join(root, "site", name), "utf8");
  const flat = (t) => t.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const card = flat(read("agent/index.html").split('<li class="cell if-slack">')[1].split("</li>")[0]);
  const answer = flat(read("docs/operate.md").split("{#why}")[1].split("```")[1]);
  const seen = [];
  for (const [where, text] of [["/agent/", card], ["/docs/operate/", answer]]) {
    const cited = Number(/policy v(\d+)/.exec(text)[1]);
    const ruleId = /Rule ([\w-]+)/.exec(text)[1];
    assert.equal(ruleId, ruleOf(c0216), `${where}: the rule the answer names is the rule the case is about`);
    const [then, now] = [CHAIN.get(cited).policy, CHAIN.get(fix.version).policy];
    const rule = (policy) => policy.rules.find((r) => r.id === ruleId);
    const session = describedSession(text, then, where);
    assert.match(rule(then).then, /^challenge\(/, `${where}: ${ruleId} challenges`);
    assert.ok(holds(rule(then).when, session), `${where}: v${cited} challenges the session the answer describes (${rule(then).when})`);
    // The fix scores the session the same way; only the rule changed.
    assert.deepEqual(now.risk_score, then.risk_score, `v${fix.version} scores as v${cited} does`);
    assert.ok(!holds(rule(now).when, session), `${where}: v${fix.version} closes ${c0216.id} as worked, yet "${rule(now).when}" still challenges the session the answer describes (risk ${session["risk.score"]}, any_input ${session["signals.any_input"]})`);
    // "which this rule does not read": true of the cited version, and the fix is that it now does.
    if (/which this rule does not read/.test(text)) assert.ok(!/input/.test(rule(then).when) && /input/.test(rule(now).when), `${where}: ${ruleId} reads input in v${fix.version} and not in v${cited}`);
    seen.push(session);
  }
  assert.deepEqual(seen[0], seen[1], "the two pages describe the same session");
});

test("spec: the inbox example is one full page with a cursor, since older cases exist", () => {
  const example = examplesOf(json("/v1/cases").get.responses["200"].content).inbox;
  const { cases, next } = example.value;
  const number = (id) => Number(/^CASE-(\d+)$/.exec(id)[1]);
  for (let i = 1; i < cases.length; i++) assert.ok(at(cases[i - 1].opened_at) > at(cases[i].opened_at) && number(cases[i - 1].id) > number(cases[i].id), `${cases[i - 1].id} is newer than ${cases[i].id}`);
  // Every case the spec or a recording names. One older than the page's last is on a later page.
  const named = new Set([...readFileSync(join(root, "spec", "openapi.yaml"), "utf8").matchAll(/CASE-\d{4,}/g)].map((m) => m[0]));
  for (const name of ["case-0031", "case-0214", "case-0217"]) named.add(recording(name).case.id);
  const last = cases.at(-1);
  const older = [...named].filter((id) => number(id) < number(last.id)).sort();
  assert.ok(older.includes("CASE-0187"), "the spec's own change chg_0187_1 belongs to an older case");
  assert.equal(typeof next, "string", `${older.join(", ")} are older than ${last.id}, so this is not the last page: next is a cursor, not null`);
  // A page that is not the last is full, and six is not the default: the example says its limit.
  const limit = spec.paths["/v1/cases"].get.parameters.find((p) => p.name === "limit").schema;
  const stated = /limit=(\d+)/.exec(example.summary);
  assert.ok(stated, "the example's summary states the limit it was asked with");
  assert.equal(Number(stated[1]), cases.length, "a page with a cursor holds as many cases as its limit");
  assert.ok(cases.length !== limit.default && cases.length >= limit.minimum && cases.length <= limit.maximum);
  // The cursor is opaque to a client. In the sample it names where the next page starts.
  assert.deepEqual(JSON.parse(Buffer.from(next, "base64url").toString("utf8")), { before: last.id }, "the sample cursor continues after the page's last case");
});

/* ---------- The decision model's fields, and the rules that read them ---------- */
// The ai.* fields a directive sets from one stored answer, as the Directive schema defines them.
const fieldsOf = (answers) => ({ "ai.attack": answers.attack.noul, "ai.intent": answers.intent.choice, "ai.action": answers.action.choice, "ai.confidence": answers.attack.confidence });
// Every object anywhere in a tree that passes a test.
function every(node, is, out = []) {
  if (Array.isArray(node)) node.forEach((n) => every(n, is, out));
  else if (node && typeof node === "object") { if (is(node)) out.push(node); Object.values(node).forEach((n) => every(n, is, out)); }
  return out;
}

test("spec: ai.confidence is the attack answer's confidence, in the schema, the page and every directive example", () => {
  const set = spec.components.schemas.Directive.properties.set.properties;
  assert.match(set["ai.confidence"].description, /confidence in its `attack` answer/);
  const policyPage = readFileSync(join(root, "site", "docs", "policy.md"), "utf8");
  assert.match(policyPage, /^\| `ai\.confidence` \| 0 to 1: the model's confidence in its `ai\.attack` answer \|$/m);
  // Each directive example names the answer it came from; where the spec shows that answer, the
  // directive's fields are that answer's.
  const stored = new Map(every(spec, (n) => typeof n.answer_id === "string" && n.answers?.attack).map((a) => [a.answer_id, a.answers]));
  const directives = every(spec, (n) => n.set && "ai.attack" in n.set && typeof n.answer === "string");
  assert.ok(directives.length >= 2 && directives.every((d) => stored.has(d.answer)), "the spec shows a directive and the answer it came from");
  for (const d of directives) {
    const want = fieldsOf(stored.get(d.answer));
    for (const [k, v] of Object.entries(want)) assert.equal(d.set[k], v, `directive ${d.id}: ${k} is the answer's (${d.answer})`);
  }
  // The two guide pages that print the same sync reply print the same fields.
  for (const page of ["architecture", "inside"]) {
    const line = /"set": (\{[^}]*\})/.exec(readFileSync(join(root, "site", "docs", `${page}.md`), "utf8"));
    assert.ok(line, `/docs/${page}/ prints the directive`);
    for (const [k, v] of Object.entries(JSON.parse(line[1]))) assert.equal(v, directives[0].set[k], `/docs/${page}/: ${k}`);
  }
});

// Text of a source file as a reader meets it: tags dropped, wrapped lines joined.
const prose = (file) => readFileSync(file, "utf8").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
function filesUnder(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) filesUnder(join(dir, e.name), out);
    else if (/\.(md|html|yaml|mjs|svg)$/.test(e.name)) out.push(join(dir, e.name));
  }
  return out;
}
// Ways of saying a directive, or a rule that reads one, acts on a single window's answer.
const ONE_WINDOW = /(from|after|on|at|in) (the |its |a |one |every |each )?(sync after )?(the |its )?(first|single|one|own) (window|answer)\b|after (its|one|an|each|every) answer\b|(before|without) (a |the )?second window/i;
const ABOUT_DIRECTIVES = /directive|\bai\.|escalat|in force|\bmatch|log.{0,2} mode/i;

test("recordings: every rule on ai.* fields with log-mode matches is satisfied by the answer two windows agreed on, and no page lets one window escalate", () => {
  let checked = 0;
  for (const name of ["case-0214", "case-0217", "case-0031"]) {
    const rec = recording(name);
    const traffic = rec.recorded.traffic_24h;
    for (const [ruleId, matches] of Object.entries(traffic.rule_matches ?? {})) {
      const rule = rec.policy.policy.rules.find((r) => r.id === ruleId);
      assert.equal(rule?.mode, "log", `${rec.case.id}: ${ruleId} is a rule in log mode`);
      if (!/\bai\./.test(rule.when)) continue;
      checked++;
      // The sessions the case is about, as the Warden sampled them.
      const call = rec.model.warden.tool_calls.find((c) => c.args.query === "session_samples");
      const sample = rec.recorded.tool_results.find((r) => r.call === call.call).result;
      // Escalation needs two windows that agree: each detect window has an answer, and they are
      // the same answer. That answer is what a replay count for the rule is taken under.
      const given = rec.recorded.detect_windows.map((w) => rec.model.decision_model.find((a) => a.window_to === w.to));
      assert.ok(given.length >= 2 && given.every(Boolean), `${rec.case.id}: each detect window has a decision-model answer`);
      const agreed = fieldsOf(given[0].answers);
      for (const a of given) assert.deepEqual(fieldsOf(a.answers), agreed, `${rec.case.id}: the detect windows agree (${a.window_to})`);
      const facts = { ...agreed, "request.path_class": call.args.path_class };
      assert.ok(holds(rule.when, facts), `${rec.case.id}: "${rule.when}" does not hold for the answer the windows agreed on (attack ${facts["ai.attack"]}, confidence ${facts["ai.confidence"]}, ${facts["request.path_class"]}), yet the recording lists ${matches.sessions} matches`);
      // And no more sessions matched than the cohort held.
      assert.ok(matches.sessions <= sample.sessions && matches.signed_in <= sample.signed_in, `${rec.case.id}: ${matches.sessions} matches among the ${sample.sessions} sessions sampled`);
    }
  }
  assert.equal(checked, 3, "each of the three recordings lists matches for its ai.* rule");
  // The owner's rule, as /meter/, /docs/overview/ and the five-minute-loop diagram state it.
  const directives = readFileSync(join(root, "site", "docs", "policy.md"), "utf8").split("{#directives}")[1].split("\n## ")[0];
  assert.match(directives, /Escalation needs two windows that agree; stepping down follows three calm windows\./);
  // Nothing a reader or an integrator reads says a directive, or a rule on ai.* fields, is in
  // force or records matches after one window.
  const files = [...["docs", "meter", "solutions"].flatMap((d) => filesUnder(join(root, "site", d))), ...filesUnder(join(root, "spec")), join(root, "site", "assets", "caseloop.mjs")];
  assert.ok(files.length > 20, "the scan reads the docs, /meter/, the solutions pages and the spec");
  for (const file of files) {
    const text = prose(file);
    for (const m of text.matchAll(new RegExp(ONE_WINDOW.source, "gi"))) {
      const around = text.slice(Math.max(0, m.index - 200), m.index + m[0].length + 200);
      assert.ok(!ABOUT_DIRECTIVES.test(around), `${file.slice(root.length)}: "…${text.slice(Math.max(0, m.index - 80), m.index + m[0].length + 40)}…" lets one window act; escalation needs two windows that agree`);
    }
  }
});
