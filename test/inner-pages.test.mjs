// The inner marketing pages at the agent-first truth (plan §5, §8, §10 "Other pages"; brief §1 to §4):
// /meter/ is the Warden's dial and why it is safe to turn, /field/ says what each vendor's AI does
// from that vendor's own documentation, /own/ changes copy and no number, each /solutions/ page is
// a playbook, and /autoinstall/ is the Warden's first job. Every case a page shows is replayCase's
// output for a recording in site/assets/cases/, and every name is the one caseloop.mjs exports.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { AGENT_TOOLS, CHANGE_TYPES, METRICS, STAGES, formatTimeline, parseTest, replayCase } from "../site/assets/caseloop.mjs";
import { buildPrompt } from "../site/assets/ai-install.js";
import { readClaims } from "../scripts/claims.mjs";

const root = new URL("..", import.meta.url).pathname;
const dist = join(root, "dist");
if (!existsSync(join(dist, "index.html"))) execFileSync(process.execPath, [join(root, "scripts", "build.mjs")], { stdio: "inherit" });
const html = (route) => readFileSync(join(dist, route, "index.html"), "utf8");
const src = (route) => readFileSync(join(root, "site", route, "index.html"), "utf8");
const decode = (s) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;|’/g, "'").replace(/&quot;/g, '"');
const text = (s) => decode(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const section = (page, id) => { const s = page.split(new RegExp(`<section class="[^"]*" id="${id}"`))[1]; assert.ok(s, `#${id}`); return s.split("</section>")[0]; };
const replay = (id) => replayCase(JSON.parse(readFileSync(join(root, "site", "assets", "cases", `${id}.json`), "utf8")));
const PLAYBOOKS = ["commerce", "saas", "publishers", "accounts"];
const INNER = ["meter", "field", "own", "autoinstall", "solutions", ...PLAYBOOKS.map((p) => `solutions/${p}`)];
const LIVE_DOCS = ["agent", "cases", "playbooks", "changes", "autonomy", "verify", "models", "agent-security"];
// The same word list the home page is held to (test/agent-first.test.mjs), over these pages too.
const PLAN_WORDS = /\bpropos(?:e|es|ed|ing|al|als)\b|\bplanned\b|\broadmap\b|\bcoming (?:next|soon)\b|\bphase \d|\bfirst build\b|\bnot (?:yet )?(?:built|available)\b|\bby design\b|\billustrative\b|\bagentic\b|\bprototype\b|\bmockup\b/i;

// The entries of a case file as the pages mark them up: time, stage, statement, evidence.
const entries = (block) => [...block.matchAll(/<li class="cf-row[^"]*">([\s\S]*?)<\/li>/g)].map(([, li]) => [
  li.match(/<time>([^<]+)<\/time>/)?.[1], li.match(/<p class="cf-sh"><time>[^<]+<\/time><b>([^<]+)<\/b>/)?.[1],
  decode(li.match(/<p class="cf-st">([\s\S]*?)<\/p>/)?.[1] ?? ""), li.includes('class="cf-ev"') ? decode(li.match(/<p class="cf-ev">([\s\S]*?)<\/p>/)[1]) : null,
]);
const timeline = (r) => r.timeline.map((e) => [e.time, e.label, e.text, e.evidence]);

test("every inner page speaks agent-first: it names the Warden, links a live Warden docs page or /agent/, and uses no plan word", () => {
  for (const route of INNER) {
    const page = html(route);
    const main = page.slice(page.indexOf("<main"), page.indexOf("</main>"));
    // The sources block quotes other vendors' own titles and sentences; it is not the site's voice.
    const t = text(main.replace(/<code data-ai-prompt>[\s\S]*?<\/code>/, "").split(/<h2[^>]*id="sources-h"/)[0]);
    assert.match(t, /\bthe Warden\b/i, `/${route}/ names the Warden`);
    assert.ok(/href="\/agent\/[^"]*"/.test(main) || LIVE_DOCS.some((d) => main.includes(`href="/docs/${d}/`)), `/${route}/ links the Warden's page or its docs`);
    assert.doesNotMatch(t.replace(/\bget a demo\b/gi, ""), PLAN_WORDS, `/${route}/: a word the site never uses`);
    assert.doesNotMatch(t, /\b(the|an) agent (sends|suggests|answers|runs)\b/, `/${route}/: BotRampart's agent is called the Warden`);
  }
  // The live Warden docs pages are each linked from at least one inner page.
  const all = INNER.map((r) => html(r)).join("\n");
  for (const d of LIVE_DOCS) assert.ok(all.includes(`href="/docs/${d}/`), `/docs/${d}/ is linked from an inner page`);
});

test("/meter/: the dial the Warden turns, the typed change list as caseloop.mjs has it, and why it is safe", () => {
  const page = html("meter");
  const head = page.match(/<div class="page-head ph[^"]*">([\s\S]*?)\n      <\/div>\n/)[1];
  assert.match(head, /<h1>It can raise a bot's price\. <span class="tt">It cannot lock a person out\.<\/span><\/h1>/);
  assert.match(head, /<p class="label" id="core">The meter · the dial the Warden turns<\/p>/, "the #core anchor the menu links stays");
  const t = text(page);
  assert.doesNotMatch(t, /\badd-on\b/i, "request economics is the Warden's dial, not an add-on");
  const dial = page.slice(page.indexOf('<h2 id="dial"'), page.indexOf('<h2 id="idea"'));
  assert.ok(dial.length > 0 && page.indexOf('<h2 id="dial"') < page.indexOf('<h2 id="idea"'), "the dial opens the page; the meter follows whole");
  const rows = [...dial.matchAll(/<tr><th scope="row"><code>([a-z_]+)<\/code><\/th><td[^>]*>([^<]+)<\/td><td[^>]*>([^<]+)<\/td><\/tr>/g)];
  assert.deepEqual(rows.map((r) => r[1]).sort(), Object.keys(CHANGE_TYPES).sort(), "the seven typed changes");
  for (const [, name, does, when] of rows) {
    const def = CHANGE_TYPES[name];
    assert.equal(decode(does), def.does, `${name}: what it moves, in caseloop.mjs's words`);
    if (def.unattended) assert.equal(when.toLowerCase(), def.condition, `${name}: its condition inside an envelope`);
    else assert.equal(when, "A person, always", `${name} is never applied unattended`);
  }
  assert.match(text(dial), /Nothing on the list blocks or allows a client\./);
  // The bound on an unattended change is the expiry the owner writes in the envelope (allow[].expires,
  // a duration with no cap), never a fixed hour. 60 minutes is what the example envelope gives a lower budget.
  assert.match(text(dial), /each one carries an expiry no longer than the one your envelope sets for it\./);
  assert.match(text(dial), /the worst a wrong one does is slow a person down until that expiry/);
  assert.match(text(head), /the worst an unattended wrong turn does is slow someone until the expiry your envelope sets\./);
  const described = decode(page.match(/<meta name="description" content="([^"]*)"/)[1]);
  assert.match(described, /an unattended change ends at the expiry you set\./);
  for (const [where, s] of [["description", described], ["page", t]]) {
    assert.doesNotMatch(s, /\b(?:for|within|after) (?:an|one|1) hour\b|\b(?:an|one|1) hour at most\b|\bat most (?:an|one|1) hour\b/i, `/meter/ ${where}: no hour stated as a fixed limit`);
  }
  const example = readFileSync(join(root, "site/docs/autonomy.md"), "utf8").match(/- change: lower_cohort_budget[\s\S]*?expires: (\d+)m/)[1];
  assert.match(text(dial), new RegExp(`the example envelope gives a lower budget ${example} minutes\\.`), "the example's value is the one in /docs/autonomy/");
  assert.match(text(dial), /Login and checkout always wait for a person, and so does a visible human check\./);
  assert.match(text(dial), /with it paused, or its model down, they still defend the site\./);
  // The recorded harmful case is the timeline `npm run replay -- case-0031` prints, wrapped to the
  // column (88 characters); the case's title sits in the caption above it.
  const pre = dial.match(/<pre[^>]*data-mock[^>]*><code class="language-text">([\s\S]*?)<\/code><\/pre>/)?.[1];
  assert.ok(pre, "the replay, marked as sample data");
  const r31 = replay("case-0031");
  // The header (the case line and the sample note) ends at the first blank line.
  assert.equal(decode(pre), formatTimeline(r31, { width: 88 }).split("\n\n").slice(1).join("\n\n"));
  assert.ok(Math.max(...decode(pre).split("\n").map((l) => l.length)) <= 88, "no line is wider than the column");
  assert.ok(dial.includes(`<span>${r31.case.id} · ${r31.case.title} · sample data</span>`), "the caption carries the case's id and title");
  assert.deepEqual([r31.case.verdict, r31.change.revert_reason, r31.change.approver.kind], ["harmful", "harm_test", "envelope_rule"]);
  assert.match(dial, /<code>npm run replay -- case-0031<\/code>/);
  // The meter itself stays whole: its sections, its tables and its reference numbers.
  for (const id of ["idea", "session", "economics", "ceiling", "mint", "window", "explain", "not"]) assert.match(page, new RegExp(`<h[23] id="${id}"`), `#${id} stays`);
  assert.match(page, /<b class="num">35,363<\/b>/);
  assert.match(page, /"ref": "BR-7F3K2Q", "ts": "2026-11-16T10:02:41Z"/, "the decision is stamped before v13 went live at 10:12:00");
  assert.match(page, /"policy_version": 12/);
});

test("/field/: what each vendor's AI does, every cell from that vendor's own docs through claims.yaml or 'not documented'", () => {
  const page = src("field");
  const ai = page.slice(page.indexOf('<h2 id="ai">'), page.indexOf('<h2 id="cloudflare">'));
  assert.ok(ai.length > 0, "#ai sits before the vendor sections");
  assert.deepEqual([...ai.match(/<thead>[\s\S]*?<\/thead>/)[0].matchAll(/<th scope="col">([^<]+)<\/th>/g)].map((m) => m[1]),
    ["Explains", "Drafts a change", "Applies with approval", "Verifies and reverts", "Runs in your infrastructure"]);
  const rows = [...ai.match(/<tbody>[\s\S]*?<\/tbody>/)[0].matchAll(/<tr><th scope="row">([^<]+)<\/th>([\s\S]*?)<\/tr>/g)].map(([, name, cells]) => [name, [...cells.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => c[1])]);
  assert.deepEqual(rows.map((r) => r[0].split(" · ")[0]), ["BotRampart", "Cloudflare", "DataDome", "Netacea", "Anubis"], "the same five as the table above it");
  const claims = new Map(readClaims(join(root, "claims.yaml")).map((c) => [c.id, c]));
  const HOSTS = { Cloudflare: /(^|\.)cloudflare\.com$/, DataDome: /(^|\.)datadome\.co$/, Netacea: /(^|\.)netacea\.com$/ };
  for (const [name, cells] of rows.slice(1)) {
    const vendor = name.split(" · ")[0];
    for (const cell of cells) {
      if (cell === "not documented") continue;
      const ids = [...cell.matchAll(/\{\{c:([a-z0-9-]+)\}\}/g)].map((m) => m[1]);
      assert.ok(ids.length > 0, `${name}: "${cell}" cites a claim or says not documented`);
      for (const id of ids) {
        assert.ok(claims.has(id), `claim ${id}`);
        assert.match(new URL(claims.get(id).source_url).hostname, HOSTS[vendor], `${name}: ${id} is sourced from the vendor's own site`);
      }
    }
  }
  assert.match(text(ai), /Not documented means we found no statement in that vendor's own documentation on 3 December 2026\. It makes no claim about the product\./);
  // "Not documented" is itself a statement about a competitor: it stands only where that vendor's own pages
  // were read and say nothing, and the ledger says which pages and when.
  const byVendor = Object.fromEntries(rows.map(([name, cells]) => [name.split(" · ")[0], cells]));
  assert.deepEqual(byVendor.Netacea.map((c) => (c === "not documented" ? null : c.match(/\{\{c:([a-z0-9-]+)\}\}/)[1])), [null, "net-ai-adapts", "net-autonomous", null, "net-protector-api"], "Netacea: what its own pages say about its AI, and not documented for the rest");
  assert.deepEqual(byVendor.Anubis, ["not documented"], "Anubis: its documentation describes no AI for the operator");
  const ledger = readFileSync(join(root, "claims.yaml"), "utf8");
  assert.match(ledger, /# --- What was read before a cell in the \/field\/ AI table says "not documented" \(2026-12-03\)\. ---/);
  assert.match(ledger, /# Netacea: 48 product and datasheet pages[\s\S]*?all 56 pages of docs\.netacea\.com/);
  assert.match(ledger, /# Anubis: [\s\S]*?the 61 Markdown files under docs\/docs in github\.com\/TecharoHQ\/anubis/);
  assert.match(text(ai), /For Netacea we read its product and datasheet pages and its documentation site; for Anubis, the documentation source in its repository and the README/);
  // Where a vendor is ahead: agent-traffic identity and network scale, each sourced.
  const ahead = ai.slice(ai.indexOf('<h3 id="ahead">'));
  for (const id of ["cf-verified-agents", "dd-agent-policies", "net-trust-layer", "cf-reach"]) assert.ok(ahead.includes(`{{c:${id}}}`), `"Where they are ahead" cites ${id}`);
  assert.match(text(ahead), /Knowing which AI agent is calling\./);
  assert.match(text(ahead), /Scale\./);
  // No sweeping claim about the field: nothing of the form "no vendor does X" or "the only".
  const whole = text(page);
  assert.doesNotMatch(whole, /\b[Nn]o (other )?(vendor|product|competitor|one else)\b[^.]*\b(does|has|offers|can|verif|revert|draft)/, "no 'no vendor does X' sentence");
  assert.doesNotMatch(whole, /\bthe only (bot defense|product|vendor|one)\b/i);
  // The sourced prices are untouched.
  for (const price of ["$200 a month billed annually{{c:cf-business-price}}", "$3,830 a month (Essentials){{c:dd-entry-price}}", "$3,830 a month,{{c:dd-entry-price}}", "US$50 a month", "€99 to €799 a month"]) assert.ok(page.includes(price), `price kept: ${price}`);
  // Each new claim was fetched for this page and is dated.
  for (const id of ["cf-cloudy", "cf-verified-agents", "dd-mcp", "dd-mcp-scope", "dd-agent-policies", "net-trust-layer", "net-ai-adapts", "net-autonomous", "net-protector-api"]) {
    assert.equal(claims.get(id)?.checked, "2026-12-03", `${id} was fetched on 3 December 2026`);
    assert.deepEqual(claims.get(id).where, ["/field/"]);
  }
});

test("/own/: the Warden is in every edition and runs on your model key; copy only, no agent price", () => {
  const page = html("own");
  const t = text(page);
  assert.match(t, /The Warden is in every edition, Community included, with every rung of its ladder ?: Explain, Approve and Envelope\./);
  assert.match(t, /The unit stays the protected session: there is no price per case, per change or per attack contained/);
  assert.match(t, /It runs on your own model key or a local model/);
  assert.match(t, /The Warden is never a paid feature\./);
  assert.match(page, /<li>Your bucket, your model key or a local model<\/li>/);
  // No dollar or token figure for the Warden, a case or an investigation, and no case allowance.
  const blocks = [...page.slice(page.indexOf("<main"), page.indexOf("</main>")).matchAll(/<(p|li|dd|h[1-3])\b[^>]*>([\s\S]*?)<\/\1>/g)].flatMap((m) => text(m[2]).split(/(?<=[.!?])\s+/));
  assert.ok(blocks.filter((x) => /\bWarden\b/.test(x)).length >= 6, "the Warden is named in the header, the editions, the billing note and the promises");
  for (const s of blocks.filter((x) => /\b(Warden|case|cases|investigation)\b/.test(x))) {
    assert.doesNotMatch(s, /\$\s?\d|\d[\d,.]*\s?(USD|dollars|cents|tokens)\b/i, `no price or token figure beside the Warden: ${s}`);
    assert.doesNotMatch(s, /\b\d[\d,]*\s+cases\b/i, `no case allowance figure: ${s}`);
  }
  // Every fee and table cell is what test/cost-model.test.mjs holds; spot-check that none moved.
  for (const cell of ["$49<small>a month per organisation</small>", "$799+<small>a month</small>", '<td class="num" data-label="Monthly fee">$249</td>', '<td class="num" data-label="Then, per 1,000">$0.10</td>', '<td class="num">up to about $80</td>']) assert.ok(page.includes(cell), cell);
});

test("/solutions/: four playbooks, each named for what the Warden does when the attack starts", () => {
  const page = html("solutions");
  const cards = [...page.matchAll(/<a class="card" href="(\/solutions\/[a-z]+\/)"><p class="label">([^<]+)<\/p><h3>([^<]+)<\/h3><p>([^<]+)<\/p><\/a>/g)];
  assert.deepEqual(cards.map((c) => c[1]), PLAYBOOKS.map((p) => `/solutions/${p}/`));
  for (const [, , , title] of cards) assert.match(title, /^When /, `"${title}" names the attack`);
  assert.match(text(page), /Each page is a playbook: what opens the case, the named queries the Warden runs, the typed change it drafts, the two tests code checks afterwards, and who approves\./);
  assert.match(page, /<div><dt>Login and checkout<\/dt><dd>A person, always<\/dd><\/div>/);
  assert.match(page, /href="\/docs\/playbooks\/"/);
});

for (const name of PLAYBOOKS) {
  test(`/solutions/${name}/: a playbook in six stages with real queries, a typed change, the two tests and who approves`, () => {
    const page = html(`solutions/${name}`);
    const head = page.match(/<div class="page-head ph[^"]*">([\s\S]*?)\n      <\/div>\n/)[1];
    assert.match(head, /<p class="label">Playbook · [^<]+<\/p>/);
    assert.match(head, /<h1>What the Warden does <span class="muted">when [^<]+\.<\/span><\/h1>/);
    const facts = Object.fromEntries([...head.matchAll(/<div><dt>([^<]+)<\/dt><dd>([\s\S]*?)<\/dd><\/div>/g)].map((m) => [m[1], text(m[2])]));
    assert.ok(facts["Opens on"] && facts.Drafts && facts.Approves, "the trigger, the typed change and who approves, before scrolling");
    const pb = section(page, "playbook");
    assert.ok(page.indexOf('id="playbook"') < page.indexOf('id="replay"'), "the playbook comes first; the floor's sections follow");
    const cells = [...pb.match(/<ol class="cells c3 pb">[\s\S]*?<\/ol>/)[0].matchAll(/<li class="cell">\s*<p class="cell-k"><span class="job-n">(\d\d)<\/span> ([A-Za-z ]+?) <span[\s\S]*?<\/p>\s*<h3>([^<]+)<\/h3>\s*<p>([\s\S]*?)<\/p>\s*<p class="rule-a">([^<]+)<\/p>/g)];
    assert.deepEqual(cells.map((c) => c[2]), STAGES.map((s) => s.label), "the six stages, in order");
    assert.deepEqual(cells.map((c) => c[1]), ["01", "02", "03", "04", "05", "06"]);
    const [detect, investigate, draft, apply, verify, rollBack] = cells.map((c) => c[4]);
    // Who acts, as the code says: the model in Detect, Investigate and Draft only.
    cells.forEach((c, i) => assert.equal(/who who-model/.test(c[0].split("<h3>")[0]), STAGES[i].actors.includes("model"), `${c[2]}: who acts`));
    assert.ok(detect.length > 60);
    // Named queries and tools that exist.
    for (const q of ["spend_by_path_class", "session_samples", "pass_rates", "mint_pressure"]) assert.ok(investigate.includes(`<code>${q}</code>`), `Investigate runs ${q}`);
    for (const tool of ["metric", "prior_cases"]) { assert.ok(AGENT_TOOLS[tool]); assert.ok(investigate.includes(`<code>${tool}</code>`), `Investigate uses ${tool}`); }
    // The typed change is on the list, and who approves follows the list.
    const types = [...draft.matchAll(/<code>([a-z_]+)<\/code>/g)].map((m) => m[1]).filter((c) => CHANGE_TYPES[c]);
    assert.ok(types.length > 0, "Draft names a typed change");
    assert.ok(facts.Drafts.includes(types[0]), "the header names the same change");
    if (types.some((c) => !CHANGE_TYPES[c].unattended)) assert.match(text(apply), /always waits for a person|never applied unattended/, `${types.join(", ")} needs a person, and the page says so`);
    // The tests are ones the code can evaluate.
    const tests = [...verify.matchAll(/<code>((?:[a-z_]+\.[a-z_]+)[^<]*)<\/code>/g)].map((m) => decode(m[1]));
    assert.ok(tests.length >= 2, "a success test and a harm test");
    for (const expr of tests) assert.ok(METRICS[expr.split(" ")[0]], `${expr} uses a metric the code computes`);
    assert.match(text(verify), /Success: .* Harm[:,] /);
    for (const expr of tests) assert.doesNotThrow(() => parseTest(expr), `${expr} parses`);
    if (name === "saas") assert.ok(tests.includes("priced_paths.completion_rate < baseline - 2pt"), "real sign-ups still completing is a test code evaluates");
    assert.match(text(rollBack), /takes (that one|the) change out/);
    assert.doesNotMatch(text(pb), /previous version/, "rolling back takes one change out; it does not go back a version");
    // Login and checkout always wait for a person.
    if (name === "accounts") assert.match(text(apply), /login is in the envelope's never list ?, so Core refuses to apply this change unattended at every level\./);
    if (name === "commerce") assert.match(text(apply), /Anything on checkout ?, and any visible human check, always waits for a person\./);
    assert.doesNotMatch(text(pb), /\b(block|blocks|ban|bans) (the|a|every|these) (client|session|network|ip)/i, "the Warden prices; it does not block");
    // The floor is kept: the replay, the ladder, the policy file and the Slack answer.
    for (const id of ["replay", "stop", "policy", "console", "features", "integrate", "faq"]) assert.match(page, new RegExp(`<section class="[^"]*" id="${id}"`), `#${id} stays`);
    assert.match(page, /href="\/assets\/agent\.[0-9a-f]{10}\.css"/, "the case kit's stylesheet");
    // Sample figures sit beside the sample tag.
    for (const [fig] of pb.matchAll(/<(figure|div) class="[^"]*"[^>]*data-mock[^>]*>[\s\S]*?<\/\1>/g)) assert.match(fig, /Sample data/, "a data-mock block carries the sample tag");
  });
}

test("/solutions/accounts/ shows CASE-0217 exactly as replayCase tells it: drafted, outside the envelope, nothing applied", () => {
  const r = replay("case-0217");
  const pb = section(html("solutions/accounts"), "playbook");
  const fig = pb.match(/<figure class="ui casefile cf-full" data-mock[\s\S]*?<\/figure>/)[0];
  assert.deepEqual(entries(fig), timeline(r));
  assert.equal(r.timeline.length, 4, "the case stops at Apply");
  assert.equal(r.timeline[3].status, "waiting");
  assert.match(fig, /<p class="cf-sh"><time>03:12<\/time><b>Apply<\/b> <span class="pill wait">waiting<\/span><\/p>/);
  assert.ok(fig.includes(`<p class="cf-id">${r.case.id}</p>`) && fig.includes(`<p class="cf-title">${r.case.title}</p>`));
  const c = r.change;
  for (const v of [c.type, c.params.path_class, c.params.cohort, String(c.params.budget_factor), c.expires, c.envelope.reasons[0].code]) assert.ok(fig.includes(`<code>${v}</code>`), `the side panel shows ${v}`);
  assert.ok(text(fig).includes(c.envelope.reasons[0].text), "why it waits, in the code's words");
  assert.ok(text(fig).includes(`${(c.simulation.affected_share * 100).toFixed(1)}% of sessions affected, ${c.simulation.signed_in_affected} signed-in`));
  for (const tst of c.tests) assert.ok(decode(fig).includes(`<code>${tst.expr}</code>`), tst.expr);
  assert.equal(c.applied_version, null, "nothing was applied");
  assert.match(text(fig), /Sample data: CASE-0217 is made up to show the format/);
});

test("/solutions/publishers/ shows CASE-0214 exactly as replayCase tells it, the same case as the home page", () => {
  const r = replay("case-0214");
  const pb = section(html("solutions/publishers"), "playbook");
  const fig = pb.match(/<figure class="ui casefile cf-full" data-mock[\s\S]*?<\/figure>/)[0];
  assert.deepEqual(entries(fig), timeline(r));
  assert.equal(r.case.header, "CASE-0214 · slow scrape on /api/search · hosting networks · closed · contained · 22 min");
  assert.match(fig, /<p class="cf-state"><span class="pill">closed<\/span><span class="pill good">contained<\/span><span class="pill">22 min<\/span><\/p>/);
  assert.match(text(fig), /Sample data: CASE-0214 is made up to show the format/);
});

test("/autoinstall/: the Warden's first job; the prompt ends by replaying the recorded case and still installs nothing", () => {
  const page = html("autoinstall");
  const head = page.match(/<div class="page-head ph[^"]*">([\s\S]*?)\n      <\/div>\n/)[1];
  assert.match(head, /<p class="label">Autoinstall · the Warden's first job<\/p>/);
  assert.match(head, /<h1>It installs itself\. <span class="tt">One prompt to your coding agent\.<\/span><\/h1>/);
  assert.match(text(head), /Install is the first of the Warden's four jobs/);
  assert.match(page, /<a href="\/agent\/#jobs">One agent, four jobs<\/a>/);
  assert.match(page, /<h3>Replay, report and stop<\/h3><p>Replays the recorded case <code>CASE-0214<\/code> with <code>npm run replay<\/code>/);
  const p = buildPrompt();
  const last = p.slice(p.indexOf("## Step 5. STOP and report"));
  assert.match(last, /run `npm run replay`: it replays the recorded case CASE-0214 through the six stages from stored answers, with no key and no account/);
  assert.match(last, /Do not install, provision or deploy anything from the plan\./);
  assert.ok(p.trimEnd().endsWith("the path of the plan file."), "the prompt still ends at the report");
  assert.match(p, /the Warden, works each attack as a case in six stages: detect, investigate, draft, apply, verify, roll back/);
  assert.ok(existsSync(join(root, "site", "assets", "caseloop.mjs")), "the file the prompt names is in the repository");
  assert.match(JSON.parse(readFileSync(join(root, "package.json"), "utf8")).scripts.replay, /caseloop\.mjs/, "npm run replay exists");
  // What the replay prints ends with a line the report can carry.
  assert.match(formatTimeline(replay("case-0214")).trimEnd().split("\n\n").at(-1), /^policy v12 → v13 → v14/);
});

test("the inner pages' sample figures are listed in MOCK_FIGURES.md", () => {
  const mock = readFileSync(join(root, "MOCK_FIGURES.md"), "utf8");
  const block = mock.slice(mock.indexOf("## The inner pages: playbooks and the meter (agent-first)"));
  assert.ok(block.length > 100, "the block is there");
  assert.ok(mock.trimEnd().endsWith(block.trimEnd()), "it is the last block: appended, nothing above it changed");
  for (const [route, needles] of Object.entries({
    "/solutions/accounts/": ["CASE-0217", "a_01JDEQ", "1,876 rows", "budget factor 0.25", "path_class_never"],
    "/solutions/publishers/": ["CASE-0214"], "/solutions/commerce/": ["CASE-0215", "cart to 80 units"], "/solutions/saas/": ["baseline_x2"],
    "/meter/": ["CASE-0031", "a_01JDMX", "1,745 rows", "w_0457"],
  })) for (const n of needles) assert.ok(block.split("\n").some((l) => l.includes(`\`${route}\``) && l.includes(n)), `${route}: ${n}`);
});

test("/access/: the console card names the Warden, not 'the agent'", () => {
  const page = html("access");
  assert.match(text(page), /Sessions, challenges by tier, decision records and the Warden's answers, generated in your browser\./);
  assert.doesNotMatch(text(page), /the agent's answers/);
});
