// One sample story in the console (/dashboard/): the counters tell the same days and the same
// policy version as the cases.
//   - the window is the 24 hours CASE-0217's recording counted, which end one five-minute window
//     before the Warden's last window (the spec's AgentRunning example), and every view names it;
//   - the policy is the version CASE-0217 is drafted against, published when its recording says;
//     a decision carries the version in force when it was made;
//   - the Policy view's file is the policy that recording carries, printed and never typed, and
//     its version history is the recorded cases' and the spec's;
//   - the two seeded sample sites keep every count, share, reference and id: their numbers are
//     pinned. The first site's counters are the recording's: test/console-traffic.test.mjs.
// The static HTML is written by scripts/console.mjs (test/console-cases.test.mjs fails when it is
// stale).
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { extname, join } from "node:path";
import { parseYaml } from "../scripts/yaml.mjs";
import { CURRENT_CASE, DEFAULT_CASE, fillChrome, sources, story } from "../scripts/console.mjs";
import { policyLines, replayCase } from "../site/assets/caseloop.mjs";
import { PATH_CLASSES, POLICY_PUBLISHED, POLICY_VERSION, REPLAY_BASE, SITES, WINDOW_END, WINDOW_LABEL, WINDOW_START, decisionDetail, fillStatic, siteData, versionAt } from "../site/assets/dashboard-data.mjs";

const root = new URL("..", import.meta.url).pathname;
const dist = join(root, "dist");
if (!existsSync(join(dist, "index.html"))) {
  const { execFileSync } = await import("node:child_process");
  execFileSync(process.execPath, [join(root, "scripts", "build.mjs")], { stdio: "inherit" });
}
const src = (p) => readFileSync(join(root, p), "utf8");
const unesc = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#10;/g, "\n").replace(/&amp;/g, "&");
const text = (html) => unesc(html.replace(/<!--\/?email_off-->/g, "").replace(/<\/?a\b[^>]*>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());

const spec = parseYaml(src("spec/openapi.yaml"));
const AGENT = spec.components.examples.AgentRunning.value;
const V15 = spec.paths["/v1/policy"].put.responses["201"].content["application/json"].examples.v15.value;
const REC = JSON.parse(src("site/assets/cases/case-0217.json"));
const R0217 = replayCase(REC);
const R0214 = replayCase(JSON.parse(src("site/assets/cases/case-0214.json")));
const page = readFileSync(join(dist, "dashboard", "index.html"), "utf8");
const view = (name) => page.split(`<!-- dash:${name} -->`)[1].split(`<!-- /dash:${name} -->`)[0];
const HOUR = 3_600_000;
const iso = (ms) => new Date(ms).toISOString().replace(".000Z", "Z");

test("the window is the 24 hours CASE-0217's recording counted, one window before the Warden's last, and the page says so in one way", () => {
  const T = REC.recorded.traffic_24h;
  assert.deepEqual([iso(WINDOW_START), iso(WINDOW_END)], [T.from, T.to], "the counters cover the hours the recording counted");
  assert.equal(WINDOW_END - WINDOW_START, 24 * HOUR);
  assert.equal(Date.parse(AGENT.last_window) - WINDOW_END, 5 * 60_000, "the Warden's last window closes one five-minute window later");
  assert.equal(WINDOW_LABEL, "18 Nov 03:10 to 19 Nov 03:10 UTC");
  assert.equal(text(page.match(/<p class="range mono" data-console="window">[^<]*<\/p>/)[0]), `Last 24 h · ${WINDOW_LABEL}`);
  assert.match(view("cases"), /<dd data-agent="last_window">19 Nov 03:15 UTC<\/dd>/, "the status strip names the Warden's own last window");
  assert.ok(text(view("overview")).includes("These counters cover the 24 hours to 19 Nov 03:10 UTC, the ones the simulation in CASE-0217 replays; the Warden's last window closed at 03:15."), "and the Overview says how the two moments relate");
  // The newest case opens as the window closes, and its own simulation replays the same 24 hours.
  assert.equal(Date.parse(R0217.case.opened_at), WINDOW_END, "CASE-0217 opens as the window closes");
  assert.deepEqual(R0217.change.simulation.window, { from: T.from, to: T.to });
  for (const s of SITES) {
    const D = siteData(s.id);
    assert.deepEqual(D.simulation.window, { from: iso(WINDOW_START), to: iso(WINDOW_END) }, `${s.id}: the simulation replays the same window`);
    assert.equal(D.hours.length, 24);
    assert.equal(D.hours[0].t, WINDOW_START);
    assert.equal(D.hours[23].t + HOUR, WINDOW_END);
    for (const d of D.decisions) assert.ok(d.t > WINDOW_START && d.t < WINDOW_END && d.ts === new Date(d.t).toISOString().replace(".000Z", "Z"), `${s.id} ${d.ref}: decided in the window`);
    for (const x of [...D.agent.items, ...D.agent.more]) if (/window: "24h"/.test(x.tool)) assert.equal(x.meta.window, WINDOW_LABEL, `${s.id}: "${x.q}" cites the window`);
    for (const i of D.instances) assert.match(i.last_sync, /^03:09:\d\d$/, `${s.id}: instances synced in the last minute of the window`);
  }
  // No view still tells the earlier days.
  for (const name of ["overview", "decisions", "policy", "agent", "settings"]) assert.doesNotMatch(text(view(name)), /17 Nov 10:00|18 Nov 10:00|2026-11-17T|18 Nov 03:15/, `${name}: no trace of an earlier window`);
});

test("the policy version is the one CASE-0217 is drafted against, published when its recording says", () => {
  assert.equal(REC.policy.version, POLICY_VERSION);
  assert.deepEqual([SITES[0].id, REC.policy.site, R0214.case.site], [REC.case.site, REC.case.site, REC.case.site], "the first sample site carries the id the recordings give it");
  assert.match(view("settings"), new RegExp(`<dt>Site</dt><dd class="mono">${REC.case.site} · `));
  assert.equal(R0217.change.base_version, POLICY_VERSION, "the newest case is drafted against the version in force");
  assert.equal(Date.parse(REC.policy.published_at), POLICY_PUBLISHED);
  assert.equal(REC.policy.parent_version, POLICY_VERSION - 1);
  assert.equal(R0217.change.applied_version, null, "nothing newer is published: CASE-0217 waits for a person");
  // The recording dates the publication inside the window, so a decision before it carries the
  // version before. The sample's decisions all fall in the window's last ten hours, after it.
  assert.ok(POLICY_PUBLISHED > WINDOW_START && POLICY_PUBLISHED < WINDOW_END);
  assert.equal(versionAt(POLICY_PUBLISHED - 1), POLICY_VERSION - 1);
  assert.equal(versionAt(POLICY_PUBLISHED), POLICY_VERSION);
  for (const s of SITES) {
    const D = siteData(s.id);
    for (const d of D.decisions) {
      assert.equal(d.policy_version, versionAt(d.t), `${s.id} ${d.ref}`);
      assert.ok(d.t >= POLICY_PUBLISHED && d.policy_version === POLICY_VERSION, `${s.id} ${d.ref}: decided after v${POLICY_VERSION} went live`);
    }
    assert.equal(D.simulation.current_version, POLICY_VERSION);
    for (const i of D.instances) assert.equal(i.policy_version, POLICY_VERSION);
    const replayed = D.agent.more.find((x) => x.tool.startsWith("replay("));
    for (const x of [...D.agent.items, ...D.agent.more]) assert.equal(x.meta.policy_version, x === replayed ? REPLAY_BASE.version : POLICY_VERSION, `${s.id}: "${x.q}"`);
  }
});

test("every counter view names that version: sidebar, Decisions, Policy, the Warden's answers, Settings", () => {
  const v = `v${POLICY_VERSION}`;
  assert.equal(text(page.match(/<p class="fine" data-console="policy">[^<]*<\/p>/)[0]), `Policy ${v} · decision model in shadow mode`);
  assert.match(view("decisions"), new RegExp(`<p class="detail-sub">[^<]* · policy ${v}</p>`));
  assert.match(view("decisions"), new RegExp(`<dt class="mono">policy_version</dt><dd class="mono">${POLICY_VERSION}</dd>`));
  assert.match(view("policy"), new RegExp(`<span class="pill a-ok">${v} · current</span>`));
  assert.match(view("policy"), new RegExp(`<th scope="col" class="num">Draft on ${v}</th>`), "the simulation is of a draft on it");
  const metas = [...view("agent").matchAll(/<p class="meta mono">([^<]+)<\/p>/g)].map((m) => unesc(m[1]));
  assert.equal(metas.length, 3);
  for (const m of metas) assert.ok(m.includes(` · policy ${v} · `), m);
  assert.equal([...view("settings").matchAll(new RegExp(` UTC · ${v}</span>`, "g"))].length, 3, "each SDK instance has synced it");
  // The one earlier version a counter view names is the one the replay question replays against.
  assert.match(text(view("agent")), new RegExp(`Replay [0-9a-f]{6}… against version ${REPLAY_BASE.version}\\b`));
  for (const name of ["overview", "decisions", "agent", "settings"]) assert.doesNotMatch(text(view(name)).replace(`against version ${REPLAY_BASE.version}`, ""), /\bv1[1-5]\b|version 1[1-5]\b|policy v?1[1-5]\b/, `${name}: no earlier version named`);
  // Shown again in the browser: the same function the page was written with.
  const html = src("site/dashboard/index.html");
  assert.equal(fillStatic(html), html, "the views the browser renders are current without the generator's sources");
});

test("the Policy view's file is the policy CASE-0217's recording carries, printed and not typed", () => {
  const pre = view("policy").match(/<pre [^>]*aria-label="Code: policy file version (\d+)"><code>([\s\S]*?)<\/code><\/pre>/);
  assert.equal(Number(pre[1]), REC.policy.version);
  const want = policyLines(REC.policy.policy).join("\n");
  assert.equal(unesc(pre[2]), want, "line for line, indentation included");
  assert.match(want, /^ {4}when: "risk\.score >= 5 && !signals\.any_input"$/m, "the rule CASE-0216 loosened reads as version 16 has it");
  assert.match(want, /^ {4}never: \[login, checkout\]$/m, "and the envelope that makes CASE-0217 wait is in the file");
  assert.match(view("policy"), new RegExp(`botrampart\\.policy\\.yaml <span class="file-n">${want.split("\n").length} lines</span>`));
  assert.match(view("policy"), /<div class="dcard pol-file" data-mock>[\s\S]*?<span class="sample">Sample data<\/span><\/div>/, "the file carries the sample tag");
  // The counters charge what the file prices.
  assert.deepEqual(PATH_CLASSES, REC.policy.policy.path_classes.map(({ name, cost }) => ({ name, cost })));
  // The module the browser runs holds no copy of the file.
  // (Its recorded block, which scripts/console.mjs writes, carries the prices, rules and risk lines.)
  const mod = src("site/assets/dashboard-data.mjs").replace(/\/\/ recorded:begin[\s\S]*\/\/ recorded:end/, "");
  assert.doesNotMatch(mod, /POLICY_YAML|refill_per_min|grant_decay|verified-bots|Date\.UTC\(2026/, "dashboard-data.mjs types no policy file, version or window");
  assert.doesNotMatch(src("site/assets/dashboard.js"), /viewPolicy|fetch\(|with \{ type: "json" \}/, "and the browser renders neither the file nor its history, and loads no recording");
});

test("the version history is the recorded cases' and the spec's: v16, v15, v14, v13, v12", () => {
  const S0 = sources();
  const st = story(S0);
  assert.deepEqual(st.chain.map((v) => v.version), [16, 15, 14, 13, 12]);
  assert.deepEqual(st.chain[0], R0217.versions[0], "v16 is the version CASE-0217's replay starts from");
  assert.deepEqual(st.chain[1], V15, "v15 is the spec's published example");
  assert.deepEqual(st.chain.slice(2), R0214.versions.toReversed(), "v14, v13 and v12 are what CASE-0214's replay publishes");
  for (let k = 0; k < st.chain.length - 1; k++) assert.equal(st.chain[k].parent_version, st.chain[k + 1].version);
  const list = view("policy").match(/<section class="dcard" data-policy-history[\s\S]*?<\/section>/)[0];
  const items = [...list.matchAll(/<li( class="cur")? data-version="(\d+)">([\s\S]*?)<\/li>/g)];
  assert.deepEqual(items.map((m) => [Number(m[2]), Boolean(m[1])]), [[16, true], [15, false], [14, false], [13, false], [12, false]]);
  const t = Object.fromEntries(items.map((m) => [m[2], text(m[3])]));
  assert.equal(t[16], "v16 18 Nov 08:30 UTC · core-workflow · approved by mk via pull request · CASE-0216");
  assert.equal(t[15], `v15 ${V15.comment} 17 Nov 09:30 UTC · ${V15.published_by} · approved by ops via console`);
  assert.equal(t[14], "v14 Revert chg_0214_1 (expiry). 16 Nov 11:12 UTC · core-workflow · reverts v13 (expiry) · w_8831");
  assert.equal(t[13], `v13 ${R0214.change.summary} 16 Nov 10:12 UTC · core-workflow · approved by mk via slack · expires 11:12 UTC · w_8831 · CASE-0214`);
  // v12 is dated by CASE-0214's recording, so its line is read from the replay and not typed here.
  const v12 = R0214.versions[0], d12 = new Date(v12.published_at);
  const stamp12 = `${d12.getUTCDate()} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d12.getUTCMonth()]} ${v12.published_at.slice(11, 16)}`;
  assert.equal(t[12], `v12 ${stamp12} UTC · ${v12.published_by} · approved by ${v12.approver.id} via ${v12.approver.via}`);
  assert.ok(Date.parse(v12.published_at) < Date.parse(R0214.case.opened_at), "v12 is in force before CASE-0214 opens");
  assert.match(items[3][3], /<a href="#case-0214" data-case-link="CASE-0214">CASE-0214<\/a>/, "the version a case published links to that case");
  // v16 names no case in its record. Its case is found, not typed: the inbox case about the rule
  // v16 changed from v15, opened before v16 was published and closed with a verdict after it.
  assert.deepEqual(st.cases, ["CASE-0216", null, null, "CASE-0214", null]);
  assert.match(items[0][3], /<a href="#case-0216" data-case-link="CASE-0216">CASE-0216<\/a>/, "the version that carries a case's change links to that case");
  const c0216 = S0.inbox.find((c) => c.id === "CASE-0216");
  assert.match(c0216.title, / · rule risk-5$/);
  assert.notDeepEqual(st.chain[0].policy.rules.find((r) => r.id === "risk-5"), st.chain[1].policy.rules.find((r) => r.id === "risk-5"), "v16 changed risk-5 from v15");
  assert.ok(Date.parse(c0216.opened_at) < Date.parse(st.chain[0].published_at) && Date.parse(c0216.closed_at) >= Date.parse(st.chain[0].published_at) + 3 * 5 * 60_000, "CASE-0216 closes three windows after v16 goes live");
  // A case that closed before the version went live is not linked to it.
  assert.deepEqual(story({ ...S0, inbox: S0.inbox.map((c) => (c.id === "CASE-0216" ? { ...c, closed_at: "2026-11-18T08:10:00Z" } : c)) }).cases[0], null);
  assert.doesNotMatch(list, /\(sample\)|ana|ravi/, "the made-up version list is gone");
  // A source that stops agreeing with the module stops the build.
  const S = sources();
  assert.throws(() => story({ ...S, agent: { ...S.agent, last_window: "2026-11-19T03:20:00Z" } }), /console: the recorded block of site\/assets\/dashboard-data\.mjs is not current/);
  assert.throws(() => story({ ...S, published: { ...S.published, version: 14 } }), /console: policy v16 follows v15/);
  assert.throws(() => fillChrome("<p>no marks</p>", st.chrome), /console: the page has no data-console="policy"/);
});

test("the Warden's sample answers and the Settings agree with that file", () => {
  // The replay answer compares the file in force with the oldest version the recordings carry whole.
  const base = R0214.versions.find((v) => v.version === REPLAY_BASE.version).policy;
  const now = REC.policy.policy;
  assert.equal(R0214.change.base_version, REPLAY_BASE.version, "CASE-0214 starts from it");
  assert.deepEqual(now.rules.filter((r) => JSON.stringify(r) !== JSON.stringify(base.rules.find((x) => x.id === r.id))).map((r) => r.id), REPLAY_BASE.rules, "the two files differ in the rules the answer names");
  assert.deepEqual([now.path_classes, now.budget], [base.path_classes, base.budget], "and in no path price or budget");
  for (const s of SITES) {
    const D = siteData(s.id);
    const x = D.agent.more.find((m) => m.tool.startsWith("replay("));
    assert.equal(x.q, `Replay ${x.tool.match(/sid_hash: "([0-9a-f]{6})/)[1]}… against version ${REPLAY_BASE.version}`);
    assert.match(x.a, new RegExp(`^Under version ${REPLAY_BASE.version} the same session would have spent the same units on \\w+ and hit over-budget at the same minute\\. Path prices and budgets are the same in both files\\. They differ in one rule, risk-5, which in version ${POLICY_VERSION} also asks that the session has sent no input; that does not alter what this session was asked\\.$`));
    assert.deepEqual(x.rows.map((r) => r[0]), [String(POLICY_VERSION), String(REPLAY_BASE.version)]);
    // True of the decision it replays: risk-5 reads the same for it in both versions.
    const d = D.decisions.find((k) => x.tool.includes(k.sid_hash));
    assert.ok(d.risk_score < 5 || d.risk_parts.some((p) => p.when === "signals.no_input_after_30_requests"), `${s.id}: the replayed session is under risk 5 or sent no input`);
  }
  // One rule reads the model's answer, and it logs: the model runs in shadow mode everywhere the page says so.
  const ai = now.rules.filter((r) => /\bai\./.test(r.when));
  assert.deepEqual(ai.map((r) => [r.id, r.mode]), [["ai-escalation", "log"]]);
  assert.match(view("settings"), /<dt>Decision model<\/dt><dd>Gemini Decision 1 · shadow mode: rule <span class="mono">ai-escalation<\/span> runs with <span class="mono">mode: log<\/span><\/dd>/);
  assert.match(view("overview"), /The decision model runs in shadow mode/);
  assert.doesNotMatch(text(page.split('<main id="main"')[1].split("</main>")[0]), /live on 2 rules/);
  // The explanation of a risk-5 decision reads the rule as version 16 has it.
  const risky = SITES.flatMap((s) => siteData(s.id).decisions).find((d) => d.rule_id === "risk-5");
  assert.match(text(decisionDetail(risky)), /Rule risk-5 asks for a human check at 5 or more from a session that has sent no input, so the request/);
});

// What the seed gives, pinned: every count, share, reference and id of the two seeded sample
// sites, with the fields the window and the version moved (times, policy versions, the version
// labels of the replay answer) left out. The digests are the ones the module produced before the
// window moved. The first site is not seeded: its counters are the recording's.
const counts = (D) => ({
  requests: D.requests, sessionsActive: D.sessionsActive, sessionsNew: D.sessionsNew, botSessions: D.botSessions, spendTotal: D.spendTotal,
  tiers: D.tiers, signals: D.signals.map((s) => [s.key, s.n, s.share, s.add]),
  hours: D.hours.map((h) => [h.i, h.requests, h.req, h.spend, h.attacking, h.sessions]),
  cohorts: D.cohorts,
  decisions: D.decisions.map(({ ts, t, policy_version, timeline, ...d }) => [d, timeline.map((m) => [m.requests, m.spend])]),
  simulation: (({ window, current_version, ...s }) => s)(D.simulation),
  instances: D.instances.map((i) => [i.id, i.framework]),
  answers: [...D.agent.items, ...D.agent.more].map((x) => [x.meta.rows, x.meta.answer_id, x.cols, x.tool.startsWith("replay(") ? x.rows.map((r) => r.slice(1)) : x.rows.map((r) => r.filter((c) => !/^\d\d:\d\d$/.test(c)))]),
});
const SEED = { site_tickets: "e5837fd7606b8703", site_news: "48f048c158254a86" };

test("the two seeded sites keep every count, share, reference and id", () => {
  assert.deepEqual(SITES.filter((s) => !s.recorded).map((s) => s.id), Object.keys(SEED));
  for (const id of Object.keys(SEED)) assert.equal(createHash("sha256").update(JSON.stringify(counts(siteData(id)))).digest("hex").slice(0, 16), SEED[id], id);
  // Their hourly curve still counts its hours from the seed's own clock.
  assert.match(src("site/assets/dashboard-data.mjs"), /const h = \(SEED_HOUR \+ i\) % 24;/);
});

test("the sample-figure ledger lists the story's sources", () => {
  const ledger = src("MOCK_FIGURES.md");
  assert.match(ledger, /^## The console's counters: one story with the cases \(2026-12-03\)$/m);
  const block = ledger.split("## The console's counters: one story with the cases (2026-12-03)")[1];
  for (const s of ["18 Nov 03:15 to 19 Nov 03:15 UTC", "policy v16", "`AgentRunning`", "site/assets/cases/case-0217.json", "v16, v15, v14, v13, v12", "55,342"]) assert.ok(block.includes(s), s);
  assert.ok(ledger.indexOf("## The console's case inbox (2026-12-03)") < ledger.indexOf("## The console's counters: one story with the cases (2026-12-03)"), "appended after the earlier blocks");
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

test("in a browser: the Policy view fits, the file scrolls in its box, and another site keeps the file and drops the history", { skip }, async () => {
  for (const [w, h, phone] of SIZES) {
    const { ctx, p, errors } = await open(w, h, phone, "/dashboard/#policy");
    const before = await p.locator("#policy .pol-file pre").textContent();
    assert.equal(before, policyLines(REC.policy.policy).join("\n"), `${w}px: the file reads as printed`);
    const m = await p.evaluate(() => {
      const pre = document.querySelector("#policy .pol-file pre");
      return { sw: document.documentElement.scrollWidth, pre: [pre.scrollWidth, pre.clientWidth, pre.scrollHeight, pre.clientHeight], tab: pre.tabIndex, range: document.querySelector(".range").getClientRects().length };
    });
    assert.equal(m.sw, w, `${w}px: no sideways scroll`);
    assert.ok(m.pre[0] <= m.pre[1] + 1, `${w}px: the file wraps inside its box`);
    assert.ok(m.pre[2] > m.pre[3] && m.tab === 0, `${w}px: and scrolls there, reachable from the keyboard`);
    assert.equal(m.range, 1, `${w}px: the window is on screen beside the counters`);
    assert.equal(await p.locator("[data-policy-history] li").count(), 5);
    assert.equal(await p.locator("[data-policy-history]").isVisible(), true);
    assert.equal(await p.locator("[data-policy-history-none]").isHidden(), true);
    const simText = async () => (await p.locator("[data-policy-sim]").textContent()).replace(/\s+/g, " ").trim();
    const sim = await simText();
    // Another sample site: its own simulation, the same file, and no history borrowed from the first site's cases.
    await p.selectOption("[data-site]", "site_tickets");
    assert.equal(await p.locator("#policy .pol-file pre").textContent(), before, `${w}px: the file is left as written`);
    assert.equal(await p.locator("[data-policy-history]").isHidden(), true);
    assert.match(await p.locator("[data-policy-history-none]").textContent(), /^No version history for tickets\.example\.org in this preview\./);
    const other = await simText();
    assert.notEqual(other, sim);
    assert.match(other, /14,576 sessions/);
    assert.match(other, new RegExp(`v${POLICY_VERSION}`));
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), w, `${w}px: no sideways scroll on the other site`);
    await p.selectOption("[data-site]", "site_123");
    assert.equal(await p.locator("[data-policy-history]").isVisible(), true);
    assert.equal(await simText(), sim, `${w}px: back on the first site the page reads as it was written`);
    // The history's case link opens that case.
    await p.locator('[data-policy-history] a[href="#case-0214"]').click();
    await p.waitForFunction(() => document.querySelector(".view.on")?.id === "cases");
    assert.equal(await p.evaluate(() => document.querySelector(".ci-file.on")?.dataset.caseFile), "CASE-0214");
    assert.deepEqual(errors, [], `${w}px: no console error`);
    await ctx.close();
  }
});

test("in a browser: every counter view shows the window and the version it was written with, and fits", { skip }, async () => {
  for (const [w, h, phone] of SIZES) {
    const { ctx, p, errors } = await open(w, h, phone, "/dashboard/#overview");
    assert.equal(await p.locator(".range").textContent(), `Last 24 h · ${WINDOW_LABEL}`);
    assert.equal(await p.locator(".dchart .tick[text-anchor=middle]").first().textContent(), "03:10", `${w}px: the chart starts where the window does`);
    for (const id of ["decisions", "agent", "settings", "overview"]) {
      await p.evaluate((x) => { location.hash = x; }, id);
      await p.waitForFunction((x) => document.querySelector(".view.on")?.id === x, id);
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), w, `${w}px ${id}: no sideways scroll`);
    }
    // Rendered again by the browser (another site and back), the views read as the generator wrote them.
    const read = () => p.evaluate(() => Object.fromEntries(["overview", "decisions", "agent", "settings"].map((id) => [id, document.querySelector(`#${id} [data-body]`).textContent.replace(/\s+/g, " ").trim()])));
    const written = await read();
    await p.selectOption("[data-site]", "site_news");
    assert.notDeepEqual(await read(), written);
    await p.selectOption("[data-site]", "site_123");
    assert.deepEqual(await read(), written, `${w}px: the browser's render equals the page`);
    assert.deepEqual(errors, [], `${w}px: no console error`);
    await ctx.close();
  }
  // The other answers the Warden gives on request carry the same window and version.
  const { ctx, p } = await open(1440, 900, false, "/dashboard/#agent");
  for (let k = 0; k < 3; k++) await p.locator("button[data-more]").first().click();
  const metas = await p.locator("#agent .meta").allTextContents();
  assert.equal(metas.length, 6);
  assert.equal(metas.filter((m) => m.includes(` · policy v${POLICY_VERSION} · `)).length, 5);
  assert.ok(metas[5].includes(` · policy v${REPLAY_BASE.version} · `), "the replay answer names the version it replayed against");
  assert.equal(metas.filter((m) => m.includes(WINDOW_LABEL)).length, 3, "the three 24-hour queries cite the window");
  await ctx.close();
});
