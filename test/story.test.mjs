// Audit B2, the story and the page content (#6, #7, #9, #15, #21), read from the built site, brought
// to the agent-first plan (2026-12): one sample dataset (the canonical case and the case inbox) and
// one vocabulary on the home page and the Warden's page, one position (an agent runs the defense,
// the foundations hold without it), an action per plan, linked cards that go somewhere real, Sources
// after the closing call to action, and the copy slips the audit listed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const dist = join(root, "dist");
if (!existsSync(join(dist, "index.html"))) {
  const { execFileSync } = await import("node:child_process");
  execFileSync(process.execPath, [join(root, "scripts", "build.mjs")], { stdio: "inherit" });
}
const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});
const pages = walk(dist).filter((f) => f.endsWith(".html")).map((f) => ({ name: relative(dist, f), html: readFileSync(f, "utf8") }));
const html = (route) => readFileSync(join(dist, route, "index.html"), "utf8");
const text = (s) => s.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#39;|’/g, "'").replace(/\s+/g, " ").trim();
const home = html("");
const own = html("own");
const marketing = pages.filter(({ name }) => !name.startsWith("docs/"));
const anchors = new Set(readFileSync(join(root, "test", "docs-anchors.txt"), "utf8").split("\n").map((l) => l.trim()).filter(Boolean));
const idsOf = (route) => new Set([...html(route.replace(/^\/|\/$/g, "")).matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
// A same-site link resolves when its page is built and, for /docs/ anchors, the anchor is listed in
// docs-anchors.txt (the docs Session's list) or present in the built page.
const resolves = (href) => {
  const [path, hash] = href.split("#");
  const file = join(dist, path, path.endsWith("/") ? "index.html" : "");
  if (!existsSync(file)) return false;
  if (!hash) return true;
  return anchors.has(`${path}#${hash}`) || idsOf(path).has(hash);
};

const agent = html("agent");
const mainOf = (h) => h.split('<main id="main">')[1].split("</main>")[0];
// The console's case inbox (sample data), newest first, as the spec's listCases example carries it
// (spec/openapi.yaml), so the pages, the console and the API reference show the same six cases.
const INBOX = [...readFileSync(join(root, "spec", "openapi.yaml"), "utf8").matchAll(/^\s+- \{ id: (CASE-\d{4}), type: ([a-z_]+), title: "([^"]+)", state: ([a-z_]+),[^}]*classification: ([a-z_]+),[^}]*verdict: ([a-z_]+)/gm)].map((m) => ({ id: m[1], type: m[2].replace("_", " "), title: m[3], state: m[4], classification: m[5], verdict: m[6] }));
assert.deepEqual(INBOX.map((c) => c.id), ["CASE-0217", "CASE-0216", "CASE-0215", "CASE-0214", "CASE-0212", "CASE-0198"], "the spec's six-row inbox");

test("one dataset: the same six cases, newest first, on the home page and the Warden's page (#9)", () => {
  const homeRows = [...home.matchAll(/<li><code>(CASE-\d{4})<\/code><span class="ib-t">([^<]+)<\/span><span class="pill[^"]*">([^<]+)<\/span><\/li>/g)].map((m) => [m[1], m[2], m[3]]);
  assert.deepEqual(homeRows.map((r) => [r[0], r[1]]), INBOX.map((c) => [c.id, c.title]), "home: the inbox's cases and titles, in order");
  const table = agent.match(/<table class="cases-t">([\s\S]*?)<\/table>/)[1];
  const rows = [...table.matchAll(/<tr><th scope="row"><code>(CASE-\d{4})<\/code><\/th><td data-label="Type">([\s\S]*?)<\/td><td data-label="Title">([\s\S]*?)<\/td><td data-label="State">([\s\S]*?)<\/td><td data-label="Verdict">([\s\S]*?)<\/td><\/tr>/g)].map((m) => m.slice(1).map(text));
  assert.deepEqual(rows.map((r) => [r[0], r[2]]), INBOX.map((c) => [c.id, c.title]), "/agent/: the inbox's cases and titles, in order");
  rows.forEach((r, i) => {
    const c = INBOX[i];
    assert.ok(r[1].startsWith(c.type), `/agent/: ${c.id} is a ${c.type} case`);
    assert.ok(r[3].startsWith(c.state.replace("_", " ")), `/agent/: ${c.id} is ${c.state}`);
    assert.equal(r[4].startsWith("worked"), c.verdict === "worked", `/agent/: ${c.id} verdict ${c.verdict}`);
    assert.equal(/worked/.test(homeRows[i][2]), c.verdict === "worked", `home: ${c.id} verdict ${c.verdict}`);
  });
  const by = Object.fromEntries(rows.map((r) => [r[0], r]));
  assert.match(by["CASE-0217"][3], /^awaiting approval login is outside the envelope$/);
  assert.equal(by["CASE-0217"][4], "none yet");
  assert.match(by["CASE-0216"][4], /^worked rule loosened for sessions with input, approved by MK$/);
  assert.match(by["CASE-0215"][1], /^attack classified organic spike$/);
  assert.equal(by["CASE-0215"][4], "did nothing, and says why");
  assert.match(by["CASE-0214"][4], /^worked contained in 22 min$/);
  assert.match(by["CASE-0212"][3], /^open, change drafted weekly pass$/);
  assert.equal(by["CASE-0198"][4], "worked");
  // The Slack answer for BR-9Q2X stays true word for word, and is filed as CASE-0216.
  assert.match(text(agent), /Rule risk-5 , policy v15\. The browser reported its automation flag \(\+4\), and the session changed network five times in the hour \(\+2\): risk 6\. Its 34 requests came with pointer and key input, which this rule does not read\./);
  assert.match(text(agent), /query explain_decision · 4 rows · window 16:16–16:21 · policy v15 · filed as CASE-0216/);
  // The figures of the hero console and the earlier decision log are gone.
  for (const stale of ["55,342", "42,143", "11,742", "52,640", "41,208", "26,105", "12,380"]) assert.ok(!home.includes(stale) && !agent.includes(stale), `no stale figure ${stale}`);
});

test("one vocabulary: six stage names, three levels, four verdicts; the plan's words for them never appear (#9)", () => {
  for (const [name, page] of [["home", mainOf(home)], ["/agent/", mainOf(agent)]]) {
    const t = text(page);
    // The brief's fixed words: Draft and a change, L1 Approve, the Warden. Never the plan's.
    assert.doesNotMatch(t, /\bagentic\b|\bL3\b|\bSentinel\b|\bautopilot\b/i, `${name}: a word the brief rules out`);
    assert.doesNotMatch(t, /rate-limited|\b\d[\d,]* stopped\b/i, `${name}: no second word for throttle or block on a number`);
    assert.match(t, /worked, partly, no effect or harmful/, `${name}: the four verdicts`);
    for (const level of ["L0", "L1", "L2"]) assert.match(page, new RegExp(`<span class="lvl-n">${level}</span>`), `${name}: ${level}`);
    assert.deepEqual([...page.matchAll(/<li class="cell lvl l\d">[\s\S]*?<h3>([^<]+)<\/h3>/g)].map((m) => m[1]), ["Explain", "Approve", "Envelope"], `${name}: the ladder's three names`);
    assert.match(t, /L1 default/, `${name}: approve-each is the default`);
    assert.match(t, /L2 opt-in · off until you turn it on/, `${name}: L2 is described exactly`);
    // Who acts is said with three labels and no others.
    const who = new Set([...page.matchAll(/<span class="who who-(model|code|you)">([^<]+)<\/span>/g)].map((m) => `${m[1]}:${m[2]}`));
    assert.deepEqual([...who].sort(), ["code:code", "model:decision model", "model:model", "model:the Warden", "you:you"].filter((w) => who.has(w)).sort());
    assert.ok(who.has("code:code") && who.has("model:the Warden") && who.has("you:you"), `${name}: model, code and you`);
  }
});

test("the hero case is told once on the home page, Sources follow the closing band (#9)", () => {
  assert.equal((home.match(/class="[^"]*\bhero-case\b/g) ?? []).length, 1, "one hero case");
  assert.doesNotMatch(home, /data-feed|id="threat"|class="fs-console"|data-gate/, "no console counters, gate or decision log beside it");
  const band = home.indexOf('class="cta-band"');
  const sources = home.indexOf('id="sources-h"');
  const footer = home.indexOf('<footer class="foot">');
  assert.ok(band > 0 && band < sources && sources < footer, "Sources sit between the closing band and the footer");
  assert.ok(home.indexOf("</main>") < band, "and after the page's main content");
  for (const page of [home, agent]) for (const [, n] of page.matchAll(/<a href="#src-(\d+)"/g)) assert.match(page, new RegExp(`<li id="src-${n}">`), `footnote ${n} resolves`);
  const agentBand = agent.indexOf('class="cta-band"');
  assert.ok(agentBand > 0 && agentBand < agent.indexOf('id="sources-h"'), "/agent/: Sources after the closing band too");
  const ownBand = own.indexOf('class="cta-band"');
  assert.ok(ownBand > 0 && ownBand < own.indexOf('id="sources-h"'), "/own/: Sources after the closing band too");
});

test("one position: an agent runs the defense, the foundations hold without it; the contradicting lines are gone (#7)", () => {
  for (const { name, html: h } of marketing) {
    const t = text(h);
    assert.doesNotMatch(t, /doesn't decide who is a bot/i, `${name}: says it doesn't detect`);
    assert.doesNotMatch(t, /raises the price when an attack starts/i, `${name}: "raises the price"`);
    assert.doesNotMatch(t, /Add-on · request budgets/i, `${name}: budgets as an add-on`);
    assert.doesNotMatch(t, /Deploy on BotRampart Cloud/i, `${name}: "Deploy on BotRampart Cloud"`);
  }
  const t = text(mainOf(home));
  // The agent leads, by what it finishes.
  assert.match(text(home.split('id="top"')[1].split("</section>")[0]), /The bot defense that runs itself\. BotRampart's agent, the Warden, investigates every attack, writes the fix, tests it on yesterday's traffic and ships it when you say yes\. Then it checks its own work, and undoes it if real people got caught\. Open source, on your own servers\./);
  // The old agent section sold it on what it cannot do; the trust line replaces it.
  assert.doesNotMatch(t, /Read-only, always|It can't change a policy|One product, six parts/);
  for (const page of [t, text(mainOf(agent))]) {
    assert.match(page, /The model plans\. Code executes\. You approve\./);
    assert.match(page, /It can raise a bot's price\. It cannot lock a person out\./);
    assert.match(page, /The model never blocks or allows a client\./);
  }
  // Request economics is the Warden's dial and the floor: not the headline, and not an add-on.
  const found = text(home.split('id="foundations"')[1].split("</section>")[0]);
  assert.match(found, /Foundations, built in\. They defend the site with the Warden paused\./);
  assert.match(found, /The dial it turns, and the floor that holds without it\./);
  assert.match(found, /are a complete defense alone/);
  assert.match(text(own), /BotRampart is the one deciding who is a bot/);
  // The Warden is in every edition, and never priced per case.
  const price = text(home.split('id="pricing"')[1].split("</section>")[0]);
  assert.match(price, /The Warden is in every edition, Community included, with every rung of the ladder\./);
  assert.match(price, /the unit stays the protected session: never a price per case/);
});

test("pricing: nav and eyebrow agree, one action per plan, self-hosting guide, home cards link to plans (#6)", () => {
  assert.match(home, /<a href="\/own\/">Pricing<\/a>/, "the nav says Pricing");
  assert.match(own, /<p class="label">Pricing · editions and Cloud plans<\/p>/);
  assert.match(own, /<title>Pricing: /);
  const want = {
    community: [/^\/docs\/getting-started\/$/, "Start free"],
    "white-label": [/^https:\/\/github\.com\/johnmafly\/botrampart-site\/issues\/new\?title=White-label%20request/, "Request White-label"],
    enterprise: [/^https:\/\/github\.com\/johnmafly\/botrampart-site\/issues\/new\?title=Enterprise%20request/, "Request Enterprise"],
    "cloud-plan": [/^https:\/\/github\.com\/johnmafly\/botrampart-site\/issues\/new\?title=Cloud%20waitlist/, "Join the waitlist"],
  };
  for (const [id, [href, label]] of Object.entries(want)) {
    const card = own.match(new RegExp(`<div class="ed[^"]*" id="${id}">([\\s\\S]*?)\\n            </div>`))?.[1];
    assert.ok(card, `/own/ has the #${id} card`);
    const acts = [...card.matchAll(/<a class="btn[^"]*" href="([^"]+)">([\s\S]*?)<\/a>/g)];
    assert.equal(acts.length, 1, `#${id}: one action`);
    assert.match(acts[0][1].replace(/&amp;/g, "&"), href, `#${id} goes to the right place`);
    assert.equal(text(acts[0][2]).replace(/\s*→$/, ""), label);
  }
  assert.ok(!pages.some(({ html: h }) => /mailto:/i.test(h)), "no contact email anywhere");
  assert.match(own, /<a class="btn btn-ghost" href="\/docs\/self-hosting\/">Self-hosting guide<\/a>/);
  const plans = [...home.matchAll(/<a class="plan[^"]*" href="([^"]+)">\s*<span class="plan-k">[^<]*<\/span>\s*<h3>([^<]+)<\/h3>/g)].map((m) => [m[2], m[1]]);
  assert.deepEqual(plans, [["Community", "/own/#community"], ["White-label", "/own/#white-label"], ["Enterprise", "/own/#enterprise"], ["Cloud", "/own/#cloud"]]);
  for (const [, href] of plans) assert.ok(resolves(href), `${href} resolves`);
});

test("linked cards: every foundation, interface, solution and plan card is a link that resolves (#15)", () => {
  const cells = (page, id) => [...page.split(`id="${id}"`)[1].split("</section>")[0].matchAll(/<h3><a class="cell-link" href="([^"]+)">/g)].map((m) => m[1]);
  const foundations = cells(home, "foundations");
  assert.deepEqual(foundations, ["/docs/features/#detection", "/docs/features/#sessions", "/meter/", "/docs/policy/"], "four foundations, each to its page");
  const work = cells(home, "work");
  assert.deepEqual(work, ["/docs/operate/", "/dashboard/", "/docs/changes/", "/docs/mcp/", "/docs/models/"], "Slack, the console, a pull request, MCP and the CLI, models");
  const solutions = [...home.matchAll(/<a class="prod" href="([^"]+)">/g)].map((m) => m[1]);
  assert.deepEqual(solutions, ["/solutions/commerce/", "/solutions/saas/", "/solutions/publishers/", "/solutions/accounts/"], "four playbooks");
  const interfaces = cells(agent, "interfaces");
  assert.deepEqual(interfaces, ["/docs/operate/", "/docs/changes/", "/dashboard/", "/docs/mcp/", "/docs/mcp/"]);
  for (const href of [...foundations, ...work, ...solutions, ...interfaces]) assert.ok(resolves(href), `${href} resolves`);
  // Each solution card is a playbook: what the Warden does when that attack starts.
  for (const [, title, body] of home.matchAll(/<a class="prod" href="\/solutions\/[^"]+"><span class="prod-n">[^<]+<\/span><b>([^<]+)<\/b><span class="prod-s">([^<]+)<\/span>/g)) {
    assert.match(title, /^When /, `"${title}" names the attack`);
    assert.match(body, /\b(The Warden|It|The draft)\b/, `"${title}" says what the Warden does`);
  }
  const css = readFileSync(join(root, "site", "assets", "home.css"), "utf8");
  assert.match(css, /\.prod::after, a\.plan::after, \.int-link::after \{ content: "→"; content: "→" \/ "";/, "linked cards show an arrow, hidden from screen readers");
  assert.match(css, /\.prod \{ align-content: start;/, "card rows start at the top, so headings line up");
  const kit = readFileSync(join(root, "site", "assets", "agent.css"), "utf8");
  assert.match(kit, /\.cell:has\(\.cell-link\)::after \{ content: "→"; content: "→" \/ "";/, "linked cells show the same arrow");
  assert.match(kit, /\.cell-link::after \{ content: ""; position: absolute; inset: 0;/, "and the whole cell is the link's target");
});

test("copy slips (#21): no external-link arrow on internal links, no footnote mid-sentence, data quotes as code", () => {
  for (const { name, html: h } of marketing) {
    for (const [, href, label] of h.matchAll(/<a href="(\/[^"]*)"[^>]*>([\s\S]*?)<\/a>/g)) assert.doesNotMatch(label, /↗/, `${name}: internal link ${href} with ↗`);
    assert.doesNotMatch(h, /:<sup class="ref">/, `${name}: a footnote number after a colon, mid-sentence`);
    assert.doesNotMatch(h, /<q>&quot;/, `${name}: a quoted quote`);
  }
  assert.match(home, /<code>&quot;verify_p99_us&quot;: 2\.58,<\/code>/, "the benchmark JSON line is shown as code");
});
