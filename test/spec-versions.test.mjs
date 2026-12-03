// The published policy versions are one history. The spec's examples and the recordings in
// site/assets/cases/ each show a few versions of site_123's policy file; read together they must
// chain: v12 is the file CASE-0214 starts from, v13 and v14 are its change and the revert, v15 is a
// person's change published by hand, and v16 is the file CASE-0217 starts from. This test reads
// both and fails when an example states a field the chain contradicts, or when a closed case's
// verdict predates the version that carries its change. Nothing here is a typed-in policy file:
// every expected value is computed from a recording.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseYaml } from "../scripts/yaml.mjs";
import { WINDOW_SECONDS, replayCase } from "../site/assets/caseloop.mjs";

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
    // The compiled trees are an excerpt, and an excerpt of this file: a rule it has, a score it has.
    const ids = value.policy.rules.map((r) => r.id);
    for (const r of value.compiled.rules) assert.ok(ids.includes(r.id), `${path}: compiled rule ${r.id} is in the file`);
    assert.equal(value.compiled.rules.at(-1).id, ids.at(-1), `${path}: the compiled rules end on the file's last rule`);
    assert.ok(value.compiled.risk_score.length >= 1 && value.compiled.risk_score.length <= value.policy.risk_score.length, `${path}: compiled risk_score is an excerpt of the file's`);
    assert.ok(value.compiled.risk_score.every((c) => value.policy.risk_score.some((s) => s.add === c.add)), `${path}: each compiled score is one of the file's`);
  }
  // Versions are published in order.
  const times = [...CHAIN.keys()].map((n) => [n, n === 15 ? published.published_at : CHAIN.get(n).published_at]);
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
  const verifyMs = windows * WINDOW_SECONDS * 1000;
  // The version that carries a case's change: the one a recording or an example stamps with the
  // case's id, or the one whose difference from its parent is the rule the case's title names.
  const carrier = (c) => {
    for (const [n, v] of CHAIN) {
      if (v.case_id === c.id && !v.reverts) return { version: n, published_at: v.published_at };
      const rule = ruleOf(c);
      const parent = CHAIN.get(n - 1);
      if (rule && parent && differences(file(parent.policy), file(v.policy)).some((d) => d.startsWith(`rules[${rule}]`))) return { version: n, published_at: v.published_at ?? published.published_at };
    }
    return null;
  };
  const closedWorked = inbox.filter((c) => c.state === "closed" && c.verdict === "worked");
  const checked = [];
  for (const c of closedWorked) {
    const v = carrier(c);
    if (!v) continue;
    checked.push([c.id, v.version]);
    assert.ok(at(c.opened_at) <= at(v.published_at), `${c.id} opens before v${v.version} is published`);
    assert.ok(at(c.closed_at) >= at(v.published_at) + verifyMs, `${c.id} closes at ${c.closed_at}, and v${v.version} is published at ${v.published_at} and verified ${windows} windows later`);
  }
  // CASE-0198 is closed and worked too; no example or recording shows a version from it.
  assert.deepEqual(checked, [["CASE-0216", 16], ["CASE-0214", 13]]);
  assert.deepEqual(closedWorked.map((c) => c.id), ["CASE-0216", "CASE-0214", "CASE-0198"]);
  // The recorded case says the same in its own example.
  const c0214 = spec.components.examples.Case0214.value;
  assert.deepEqual([c0214.closed_at, c0214.verdict], [inbox.find((c) => c.id === "CASE-0214").closed_at, "worked"]);
  // CASE-0217 starts from v16, so the case that made v16 is closed by then.
  assert.ok(at(inbox.find((c) => c.id === "CASE-0216").closed_at) < at(inbox.find((c) => c.id === "CASE-0217").opened_at), "CASE-0216 is closed when CASE-0217 opens on v16");
});
