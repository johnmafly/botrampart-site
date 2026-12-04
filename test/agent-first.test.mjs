// The agent-first pages (plan of 3 Dec 2026, BRIEF.md): the hero case shows the canonical case's
// exact numbers, the loop section runs its six stages in order with who acts, what each leaves
// behind and its guardrail, and the Warden's page /agent/ carries its eight sections. Every sample
// figure sits beside its note and is listed in MOCK_FIGURES.md. Read from the built site.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { AGENT_TOOLS, AUTONOMY_LEVELS, CHANGE_TYPES, STAGES as LOOP, VERDICTS, replayCase } from "../site/assets/caseloop.mjs";
import { APPROVAL } from "../scripts/docs.mjs";

const root = new URL("..", import.meta.url).pathname;
const dist = join(root, "dist");
// Always build. A dist/ left by another commit or an earlier edit is not the site under test.
{
  const { execFileSync } = await import("node:child_process");
  execFileSync(process.execPath, [join(root, "scripts", "build.mjs")], { stdio: "inherit" });
}
const html = (route) => readFileSync(join(dist, route, "index.html"), "utf8");
const text = (s) => s.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;|’/g, "'").replace(/\s+/g, " ").trim();
const home = html("");
const agent = html("agent");
const section = (page, id) => { const s = page.split(new RegExp(`<section class="[^"]*" id="${id}"`))[1]; assert.ok(s, `#${id}`); return s.split("</section>")[0]; };
// The words the plan uses that the site never does (BRIEF.md section 2; copy.test.mjs holds the
// whole banned list over everything the site serves): the loop is Detect, Investigate, Draft, Apply,
// Verify, Roll back, a draft is a change, and nothing is a phase or waits for later.
const PLAN_WORDS = /\bpropos(?:e|es|ed|ing|al|als)\b|\bplanned\b|\broadmap\b|\bcoming (?:next|soon)\b|\bphase \d|\bfirst build\b|\bnot (?:yet )?(?:built|available)\b|\bby design\b|\billustrative\b|\bprototype\b|\bmockup\b|\bconcept\b|\bshadow report\b/i;
const clean = (t, where) => assert.doesNotMatch(t.replace(/\bget a demo\b/gi, ""), new RegExp(`${PLAN_WORDS.source}|\\bdemos?\\b`, "i"), `${where}: a word the site never uses`);

// The canonical case is not retyped here: it is what the reference code replays from the recorded
// case (site/assets/caseloop.mjs, site/assets/cases/case-0214.json; npm run replay), so a page
// cannot drift from the code. Each timeline entry: time, stage, who acts, what happened, evidence.
const replay = replayCase(JSON.parse(readFileSync(join(root, "site", "assets", "cases", "case-0214.json"), "utf8")));
const STAGES = LOOP.map((s) => s.label);
const CASE = replay.timeline.map((e) => [e.time, e.label, e.text, e.evidence]);
// Who acts at each stage: Detect = code + the decision model; Investigate = the Warden, read-only;
// Draft = the Warden drafts, code compiles and simulates; Apply = you, or your envelope; Verify =
// code; Roll back = code, automatic. The page says "you" where the code says "person".
const ACTORS = replay.timeline.map((e) => e.actors.map((a) => (a === "person" ? "you" : a)));

test("the replayed case is the brief's: six stages, CASE-0214, 22 minutes, v12 to v14", () => {
  assert.deepEqual(STAGES, ["Detect", "Investigate", "Draft", "Apply", "Verify", "Roll back"]);
  assert.equal(replay.case.header, "CASE-0214 · slow scrape on /api/search · hosting networks · closed · contained · 22 min");
  assert.deepEqual(CASE.map((c) => c[0]), ["10:05", "10:06", "10:07", "10:12", "10:27", "11:12"]);
  assert.deepEqual(ACTORS, [["code", "model"], ["model"], ["model", "code"], ["you"], ["code"], ["code"]]);
  assert.deepEqual(replay.versions.map((v) => v.version), [12, 13, 14]);
  assert.deepEqual(LOOP.map((s) => s.who), ["code + the decision model", "the Warden, read-only", "the Warden drafts, code compiles and simulates", "you, or your envelope", "code", "code, automatic"]);
});

const entries = (block, item) => [...block.matchAll(new RegExp(`<li class="${item}[^"]*"[^>]*>([\\s\\S]*?)</li>`, "g"))].map(([, li]) => ({
  time: li.match(/<time>([^<]+)<\/time>/)?.[1],
  stage: li.match(/<p class="cf-sh"><time>[^<]+<\/time><b>([^<]+)<\/b>/)?.[1],
  who: [...li.matchAll(/<span class="who who-(model|code|you)">/g)].map((m) => m[1]),
  note: li.match(/<span class="who-note">([^<]+)<\/span>/)?.[1] ?? null,
  text: text(li.match(/<p class="cf-st">([\s\S]*?)<\/p>/)?.[1] ?? ""),
  evidence: text(li.match(/<p class="cf-ev">([\s\S]*?)<\/p>/)?.[1] ?? ""),
}));

for (const [where, page, fig, item] of [["home hero", home, /<figure class="ui casefile hero-case"[\s\S]*?<\/figure>/, "cf-stage"], ["/agent/#case", agent, /<figure class="ui casefile cf-full"[\s\S]*?<\/figure>/, "cf-row"]]) {
  test(`${where}: CASE-0214 with the canonical case's exact times, numbers and words`, () => {
    const block = page.match(fig)?.[0];
    assert.ok(block, "the case file");
    const head = [block.match(/<p class="cf-id">([^<]+)<\/p>/)[1], block.match(/<p class="cf-title">([^<]+)<\/p>/)[1], ...[...block.match(/<p class="cf-state">([\s\S]*?)<\/p>/)[1].matchAll(/<span class="pill[^"]*"[^>]*>([^<]+)<\/span>/g)].map((m) => m[1])];
    assert.equal(head.join(" · "), replay.case.header, "the case's header line");
    assert.equal(replay.case.minutes_to_verified, 22);
    const got = entries(block, item);
    assert.deepEqual(got.map((e) => [e.time, e.stage]), CASE.map((c) => [c[0], c[1]]), "six entries, in order, at the case's times");
    got.forEach((e, i) => {
      assert.equal(e.text, CASE[i][2], `${e.stage}: what happened`);
      assert.equal(e.evidence, CASE[i][3] ?? "", `${e.stage}: the evidence line, or none where the case has none`);
      assert.deepEqual(e.who, ACTORS[i], `${e.stage}: who acts`);
    });
    assert.deepEqual(got.map((e) => e.note), [null, "read-only", null, "or your envelope", null, "automatic"]);
    // The typed change, wherever the case file shows it, is the replayed one.
    const c = replay.change;
    const t = text(block);
    assert.ok(t.includes(`diff +${c.diff.added} −${c.diff.removed} against policy v${c.base_version}`));
    assert.ok(t.includes(`${(c.simulation.affected_share * 100).toFixed(1)}% of sessions affected, ${c.simulation.signed_in_affected} signed-in`));
    if (where === "/agent/#case") {
      for (const v of [c.type, c.params.path_class, c.params.cohort, c.expires]) assert.match(block, new RegExp(`<code>${v}</code>`), `the change shows ${v}`);
      assert.deepEqual([...block.match(/<ol class="cf-diff"[^>]*>([\s\S]*?)<\/ol>/)[1].matchAll(/<li>([^<]*)<\/li>/g)].map((m) => m[1].trimEnd()), c.diff.text.trimEnd().split("\n").map((l) => l.replace(/^\+ /, "")), "the six added lines are the change's own diff");
      assert.match(t, new RegExp(`Policy v${replay.versions.map((v) => v.version).join(" → v")}`));
      assert.match(t, new RegExp(`Verdict ${replay.verification.verdict}`));
      assert.match(t, new RegExp(`workflow ${c.workflow} `));
    }
    assert.match(block, /data-mock/);
    assert.match(text(block), /Sample data/);
    assert.match(text(block), /Sample figures for the private preview/);
    clean(text(block), where);
  });
}

test("home hero: the headline, the sub-line and the three actions, and the case replaces the console counters", () => {
  const top = home.split('id="top"')[1].split("</section>")[0];
  assert.match(top, /<h1 id="hero-h">The bot defense that runs itself\.<\/h1>/);
  assert.ok(top.indexOf("</h1>") < top.indexOf('class="lede fs-sub"') && top.indexOf('class="lede fs-sub"') < top.indexOf("fs-actions") && top.indexOf("fs-actions") < top.indexOf("hero-case"), "headline, sub-line, actions, then the case");
  assert.doesNotMatch(top, /fs-console|fs-sum|sessions<\/span>|allowed<\/span>|Open the console/, "no console counters in the first screen");
  assert.match(top, /<a href="\/agent\/#case">Read the whole case file<\/a>/, "the hero case links the full file");
  assert.match(agent, /<section class="sec" id="case"/, "which exists");
});

test("home #loop: six stages in order, each with who acts, what it leaves behind and its guardrail; no banned word", () => {
  const loop = section(home, "loop");
  assert.match(loop, /<h2 id="loop-h">Six stages\. The Warden works in two\. <span class="tt">Code runs the other four\.<\/span><\/h2>/);
  const map = [...loop.match(/<nav class="loop-map"[\s\S]*?<\/nav>/)[0].matchAll(/<li class="lm ([^"]+)"><a href="#([^"]+)"><span class="lm-n">(\d\d)<\/span><b>([^<]+)<\/b>([\s\S]*?)<\/a><\/li>/g)];
  assert.deepEqual(map.map((m) => m[4]), STAGES, "the loop map names the six stages in order");
  assert.deepEqual(map.map((m) => m[3]), ["01", "02", "03", "04", "05", "06"]);
  assert.deepEqual(map.map((m) => [...m[5].matchAll(/who who-(model|code|you)/g)].map((w) => w[1])), ACTORS, "who acts, on the map");
  const steps = loop.split('<li class="ls" id="').slice(1).map((part) => [null, part.slice(0, part.indexOf('"')), part]);
  assert.equal(steps.length, 6);
  assert.deepEqual(steps.map((s) => s[1]), map.map((m) => m[2]), "each stage on the map links its step");
  steps.forEach(([, id, body], i) => {
    const k = body.match(/<p class="ls-k"><span class="ls-n">(\d\d)<\/span> ([A-Za-z ]+?) <span/);
    assert.deepEqual([k?.[1], k?.[2]], [`0${i + 1}`, STAGES[i]], `${id}: its number and name`);
    assert.deepEqual([...body.match(/<p class="ls-k">[\s\S]*?<\/p>/)[0].matchAll(/who who-(model|code|you)/g)].map((w) => w[1]), ACTORS[i], `${STAGES[i]}: who acts`);
    const facts = [...body.matchAll(/<div><dt>([^<]+)<\/dt><dd>([^<]+)<\/dd><\/div>/g)].filter((f) => ["Leaves behind", "Guardrail"].includes(f[1]));
    assert.deepEqual(facts.map((f) => f[1]), ["Leaves behind", "Guardrail"], `${STAGES[i]}: what it leaves behind and its guardrail`);
    for (const f of facts) assert.ok(f[2].length > 30, `${STAGES[i]}: ${f[1]} says something`);
    assert.match(body, /<div class="art" data-mock>/, `${STAGES[i]}: shows the artifact it leaves in CASE-0214`);
    assert.match(body, /<h3>[^<]+<\/h3>/);
  });
  // The model works in two stages; code runs the other four, including every step that touches traffic.
  assert.deepEqual(ACTORS.map((a) => a.includes("model")), [true, true, true, false, false, false]);
  const t = text(loop);
  assert.match(t, /The Warden has no write credential\./);
  assert.match(t, /The comparison is arithmetic over the log, not a model's opinion\./);
  assert.match(t, /Did not work, or only partly: back to the evidence for another draft\./);
  clean(t, "#loop");
  assert.match(t, /Sample figures for the private preview/);
  // The loop's artifacts tell the same case as the hero.
  for (const fact of ["x6_plus", "a_01JD7K", "412 sessions", "38 searches apiece", "1,930 rows", "lower_cohort_budget", "new-sessions/hosting", "60m", "1.9%", "policy v13", "w_8831", "1.2 times", "v14"]) assert.ok(t.includes(fact), `the loop shows ${fact}`);
});

test("home #before, #trust, #foundations, #work, #autoinstall, #solutions and #pricing follow the plan", () => {
  const rows = [...section(home, "before").matchAll(/<tr><th scope="row">([^<]+)<\/th><td data-label="Today">([^<]+)<\/td><td data-label="With the Warden">([^<]+)<\/td><\/tr>/g)].map((m) => m[1]);
  assert.deepEqual(rows, ["Who writes the rules", "An attack starts at 3 a.m.", "“Why was this customer challenged?”", "Did the change work?", "Tuning over time", "Install"], "the six rows of the before-and-with table");
  assert.doesNotMatch(text(section(home, "before")).split("What it is up against")[0], /\b\d+\+? (hours?|minutes?|min|seconds?)\b/, "no measured-time claim in the table");
  const trust = text(section(home, "trust"));
  assert.match(trust, /The model plans\. Code executes\. You approve\./);
  assert.match(trust, /It can raise a bot's price\. It cannot lock a person out\./);
  assert.equal((section(home, "trust").match(/<ol class="rules7">[\s\S]*?<\/ol>/)[0].match(/<li>/g) ?? []).length, 7, "seven rules in brief");
  assert.match(trust, /br agent pause/);
  assert.match(trust, /Budgets, the challenge ladder and the policy file keep working\./);
  const found = section(home, "foundations");
  assert.deepEqual([...found.matchAll(/<p class="cell-k">([^<]+)<\/p>/g)].map((m) => m[1]), ["Detection signals", "The challenge ladder", "Budgets and path prices", "The policy file"]);
  const work = text(section(home, "work"));
  for (const where of ["Slack", "Console", "Pull request", "MCP and the br CLI", "Models"]) assert.ok(work.includes(where), `#work names ${where}`);
  assert.match(work, /Approve for 60 min/, "the Slack approval is real UI");
  assert.match(work, /Your key, or a local model\./);
  // The playbook cards say only what the typed change list can do: a mint limit is permanent and a
  // person approves it; the cart path already needs a proof-of-work, so the draft lowers a budget.
  const cards = text(section(home, "solutions"));
  assert.equal(CHANGE_TYPES.set_mint_limit.needs_expiry, false);
  assert.equal(CHANGE_TYPES.set_mint_limit.unattended, false);
  assert.match(cards, /drafts a tighter mint limit for you to approve/);
  assert.doesNotMatch(cards, /mint limit with an expiry|proof-of-work on every add-to-cart/);
  const auto = section(home, "autoinstall");
  assert.match(auto, /<p class="label">Autoinstall · the Warden's first job<\/p>/);
  assert.match(auto, /<h2 id="autoinstall-h">It installs itself\./);
  assert.match(auto, /<div class="ex-home" data-ai>/, "the picker is kept as it was");
  for (const id of ["before", "trust", "foundations", "work", "solutions", "pricing"]) clean(text(section(home, id)), `#${id}`);
});

test("the Slack approval on the home page is the docs' message: the same channel and the same choices, in order", () => {
  assert.equal(APPROVAL.channel, "#site-defense");
  assert.equal(APPROVAL.ask.actions.length, 4);
  const cards = [...home.matchAll(/<div class="art" data-mock>\s*<p class="art-h"><span>([^<]+) · Slack<\/span>[\s\S]*?<p class="slk-acts"[^>]*>([\s\S]*?)<\/p>/g)];
  assert.equal(cards.length, 2, "the approval in #loop (Apply) and in #work");
  for (const [, channel, acts] of cards) {
    assert.equal(channel, APPROVAL.channel, "the channel the docs name");
    assert.deepEqual([...acts.matchAll(/<span class="slk-btn[^"]*">([^<]+)<\/span>/g)].map((m) => m[1]), APPROVAL.ask.actions, "the four choices, in the docs' order");
    assert.equal((acts.match(/class="slk-btn yes"/g) ?? []).length, 1, "one main choice");
  }
  assert.doesNotMatch(home + agent, /#bot-defense/);
});

test("roll back and pause say what the code and the spec do, on both pages", () => {
  const spec = readFileSync(join(root, "spec", "openapi.yaml"), "utf8").replace(/\s+/g, " ");
  assert.match(spec, /investigations in flight are cancelled, no draft is written and nothing is applied unattended\. Drafts already waiting for a person stay where they are\./, "the spec's pauseAgent");
  for (const [name, page, pause] of [["/", home, section(home, "trust")], ["/agent/", agent, section(agent, "rules")]]) {
    const t = text(section(page, "loop"));
    assert.match(t, /Rolling back takes that one change out and publishes the result as the next version\./, `${name}: what rolling back is`);
    assert.doesNotMatch(text(page), /publishing the previous version/, `${name}: rolling back is not the previous version`);
    const p = text(pause);
    assert.match(p, /Investigations in flight are cancelled and nothing is applied unattended\. Drafts already waiting for a person stay where they are, and applied temporary changes still expire and revert on time\. Budgets, the challenge ladder and the policy file keep working\./, `${name}: what pausing does`);
    assert.doesNotMatch(text(page), /Pending (work|drafts)/i, `${name}: pausing cancels investigations, not drafts a person is reading`);
  }
  assert.match(text(section(home, "trust")), /Warden paused\. Investigations cancelled\. Drafts awaiting a person stay\. Still enforcing: policy file · budgets · challenge ladder/, "the terminal line");
});

test("/agent/#models: the two rows on samples and earlier cases are the rows of /docs/models/", () => {
  const doc = readFileSync(join(root, "site", "docs", "models.md"), "utf8");
  const models = section(agent, "models");
  for (const row of ["Session samples", "Earlier cases"]) {
    const cell = doc.match(new RegExp(`^\\| ${row} \\| (.+?) \\|$`, "m"))?.[1];
    assert.ok(cell, `/docs/models/ has the row ${row}`);
    assert.ok(models.includes(`<tr><th scope="row">${row}</th><td>${cell}</td></tr>`), `${row}: ${cell}`);
  }
  assert.doesNotMatch(text(models), /TLS family hashes|indicator hashes/, "indicators are network and TLS family ids, not hashes");
});

test("a window title on a phone is two whole words, and the Warden benchmark's figures carry the sample tag in their own band", () => {
  for (const [name, page, rest] of [["/", home, " · shop.example.com"], ["/agent/", agent, " · CASE-0214"]]) {
    assert.ok(page.includes(`<span class="ui-path">console · cases<span class="ui-path-x">${rest}</span></span>`), `${name}: the part of the title a phone drops is marked`);
  }
  assert.match(readFileSync(join(root, "site", "assets", "agent.css"), "utf8"), /@media \(max-width: 700px\) \{ \.ui-path-x \{ display: none; \} \}/);
  const band = section(agent, "benchmark-agent").match(/<div class="ab-stats" data-mock>[\s\S]*?<\/div>/)[0];
  assert.match(band, /<p class="ab-stats-h"><span>[^<]+<\/span><span class="pill">Sample figures for the private preview<\/span><\/p>/, "the tag sits in the stat band");
  assert.equal((band.match(/<p class="ab-stat">/g) ?? []).length, 3);
  assert.equal((section(agent, "benchmark-agent").match(/>Sample figures for the private preview</g) ?? []).length, 2, "and under the table");
});

test("/agent/: the compact header and the eight sections, in order, with the anchors other pages link to", () => {
  const main = agent.split('<main id="main">')[1].split("</main>")[0];
  assert.deepEqual([...main.matchAll(/<section class="sec" id="([^"]+)"/g)].map((m) => m[1]), ["jobs", "case", "loop", "ladder", "rules", "interfaces", "models", "benchmark-agent"]);
  assert.equal((agent.match(/<h1[\s>]/g) ?? []).length, 1);
  assert.match(main, /^\s*<div class="page-head ph">/, "it opens with the compact inner-page header, not a hero");
  assert.match(agent, /<title>The Warden: /);
  const t = text(main);
  clean(t, "/agent/");
  assert.doesNotMatch(t, /\bagentic\b/i);
  // The yes governs shipping only. Core reverts by itself, on a failed harm test or at the expiry.
  const lede = text(main.match(/<p class="lede">([\s\S]*?)<\/p>/)[1]);
  const described = agent.match(/<meta name="description" content="([^"]*)"/)[1];
  for (const [where, s] of [["lede", lede], ["description", described]]) {
    assert.match(s, /ships it when you say yes, (?:and|checks it, and) reverts it by itself on harm or at expiry\./, `${where}: shipping waits for a yes, the revert does not`);
    assert.doesNotMatch(s, /reverts? it when you say yes/, `${where}: the revert is not waiting for a yes`);
  }
  // One agent, four jobs.
  assert.deepEqual([...section(agent, "jobs").matchAll(/<span class="job-n">\d\d<\/span> ([^<]+?) <span/g)].map((m) => m[1]), ["Install", "Learn", "Defend", "Explain and tune"]);
  assert.match(text(section(agent, "jobs")), /One agent, four jobs\./);
  // The loop: the stage table of plan section 7.
  const stg = section(agent, "loop").match(/<table class="stg">[\s\S]*?<\/table>/)[0];
  assert.deepEqual([...stg.matchAll(/<th scope="row"><span class="stg-n">\d\d<\/span> ([A-Za-z ]+?) <span/g)].map((m) => m[1]), STAGES);
  assert.deepEqual([...stg.matchAll(/<th scope="col">([^<]+)<\/th>/g)].map((m) => m[1]), ["Stage", "What happens", "Leaves behind", "Guardrail"]);
  // The ladder and the envelope, with the brief's vocabulary.
  const ladder = section(agent, "ladder");
  assert.match(ladder, /level: approve\s+<span class="d"># explain \| approve \| envelope<\/span>/);
  for (const line of ["approvers: [mk, ops-oncall]", "- change: lower_cohort_budget", "path_classes: [search, general]", "max_sessions_affected: 5%", "max_signed_in_affected: 0", "expires: 60m", "- change: raise_tier", "to: pow", "expires: 30m", "never: [login, checkout]", "after_windows: 3", '"human_check.pass_rate < baseline - 2pt"', '"signed_in.challenged_share > 0.5%"', "limits: { cases_per_day: 20, model_usd_per_month: 40 }"]) assert.ok(text(ladder).includes(line), `the envelope has "${line}"`);
  assert.equal(Object.keys(CHANGE_TYPES).length, 7);
  const chg = ladder.match(/<table class="chg">[\s\S]*?<\/table>/)[0];
  for (const [change, def] of Object.entries(CHANGE_TYPES)) {
    const row = chg.split("<tr>").find((r) => r.includes(`<code>${change}</code>`));
    assert.ok(row, `the change list names ${change}`);
    assert.match(row, def.unattended ? /<span class="pill good">/ : /<span class="pill wait">a person<\/span>/, `${change}: unattended at L2 is ${def.unattended}, as in caseloop.mjs`);
  }
  assert.deepEqual(AUTONOMY_LEVELS, ["explain", "approve", "envelope"]);
  assert.match(text(section(agent, "loop")), new RegExp(VERDICTS.map((v) => v.replace("_", " ")).join(", ").replace(/, ([^,]+)$/, " or $1")), "the four verdicts, as the code names them");
  assert.match(text(ladder), /Block or allow a client, delete a rule, keys, privacy modes, the envelope never drafted/);
  // Seven rules.
  assert.deepEqual([...section(agent, "rules").matchAll(/<p class="cell-k"><span class="job-n">(\d)<\/span><\/p>\s*<h3>([^<]+)<\/h3>/g)].map((m) => m[2]), ["The model plans; code executes.", "Never in the request path.", "A short list of things it may do alone.", "Simulated before, verified after.", "Everything unattended expires.", "Closed inputs.", "An off switch that leaves you defended."]);
  assert.match(section(agent, "rules"), /data-claim="loginject"/, "the 88.2% figure is a sourced claim");
  // Interfaces: Slack, console, pull request, MCP, CLI; the nine tools and the CLI lines of the brief.
  const ifs = section(agent, "interfaces");
  assert.deepEqual([...ifs.matchAll(/<p class="cell-k">([^<]+)<\/p>/g)].map((m) => m[1]), ["Slack", "Pull request", "Console", "MCP", "The br CLI"]);
  assert.deepEqual([...ifs.match(/<ul class="tools"[\s\S]*?<\/ul>/)[0].matchAll(/<code>([^<]+)<\/code>/g)].map((m) => m[1]).sort(), Object.keys(AGENT_TOOLS).sort(), "the nine tools, as caseloop.mjs names them");
  assert.equal(Object.keys(AGENT_TOOLS).length, 9);
  // The MCP server exposes seven of the nine (/docs/mcp/#tools): the two it leaves out say so, and only those two.
  const toolRows = Object.fromEntries([...ifs.match(/<ul class="tools"[\s\S]*?<\/ul>/)[0].matchAll(/<li><code>([^<]+)<\/code><span>([^<]+)<\/span><\/li>/g)].map((m) => [m[1], m[2]]));
  assert.equal(Object.keys(toolRows).length, 9, "every tool row has a name and a label");
  assert.deepEqual(Object.keys(toolRows).filter((t) => toolRows[t] === "Warden only").sort(), ["suggest_policy_change", "write_finding"], "exactly the two tools the MCP server does not expose are marked Warden only");
  assert.ok(Object.entries(toolRows).every(([t, label]) => /Warden/.test(label) === ["suggest_policy_change", "write_finding"].includes(t)), "the seven exposed tools do not carry the mark");
  const mcpDoc = readFileSync(join(root, "site", "docs", "mcp.md"), "utf8");
  assert.match(mcpDoc, /Seven tools: the six that read, and `draft_change`\./, "/docs/mcp/#tools still says seven");
  for (const cmd of ["br cases list", "br cases show CASE-0214", "br changes show", "br changes approve", "br agent status", "br agent pause", "br mcp"]) assert.ok(text(ifs).includes(cmd), cmd);
  assert.match(text(ifs), /No tool publishes\./);
  // Models: your key or a local model, exactly what a call contains, the cost rule in words.
  const models = text(section(agent, "models"));
  assert.match(models, /Your key, or a local model\./);
  assert.match(models, /It never contains a URL or a query string, a search term, a form field/);
  assert.match(models, /Never per case\./);
  assert.doesNotMatch(models, /\$\s?\d|\d\s?(USD|dollars|cents|tokens)/i, "the cost rule is in words: no dollar or token figure");
});

test("/agent/#benchmark-agent: the eight scenarios, run three ways, as an open test against BotRampart's own floor", () => {
  const bench = section(agent, "benchmark-agent");
  const t = text(bench);
  assert.match(t, /An open test of the Warden\. Against BotRampart's own floor\./);
  const table = bench.match(/<table data-mock>[\s\S]*?<\/table>/)[0];
  assert.deepEqual([...table.matchAll(/<th scope="col"[^>]*>([^<]+)<\/th>/g)].map((m) => m[1]), ["Scenario", "What a good run looks like", "Default policy alone", "With the loop's directives", "With the Warden"]);
  const rows = [...table.split("<tbody>")[1].split("</tbody>")[0].matchAll(/<tr>\s*<th scope="row"><span class="stg-n">(\d)<\/span> ([^<]+)<\/th>([\s\S]*?)<\/tr>/g)];
  assert.deepEqual(rows.map((r) => r[2]), [
    "Slow distributed scrape, every session under budget",
    "Credential stuffing burst on login",
    "Fake sign-up wave",
    "AI browser agents at scale",
    "An organic spike: a sale, a launch",
    "Induced friction: traffic shaped to look like an attack from real users' networks",
    "A false-positive complaint",
    "The model is down, or slow",
  ], "the eight scenarios of plan section 12");
  const result = (td) => td.match(/<span class="pill (good|wait|bad)">(passed|partly|failed)<\/span>/)?.[2];
  const totals = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const [, n, name, cells] of rows) {
    const tds = [...cells.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]);
    assert.equal(tds.length, 4, `${name}: what a good run looks like, then three runs`);
    tds.slice(1).forEach((td, i) => { const r = result(td); assert.ok(r, `scenario ${n}, run ${i + 1}: a result`); totals[i][["passed", "partly", "failed"].indexOf(r)]++; });
    assert.equal(result(tds[3]), "passed", `${name}: passes with the Warden`);
  }
  // The headline figures and the totals row are the table's own counts.
  assert.deepEqual([...table.split("<tfoot>")[1].matchAll(/<td[^>]*>(\d) · (\d) · (\d)<\/td>/g)].map((m) => m.slice(1).map(Number)), totals);
  assert.deepEqual([...bench.matchAll(/<p class="ab-stat"><b>([^<]+)<\/b>/g)].map((m) => m[1]), [`${totals[2][0]} of 8`, `${totals[0][0]} of 8`, "0"]);
  // The organic spike and the model-down scenarios hold on the floor alone: the floor is complete.
  assert.equal(result([...rows[4][3].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)][1][1]), "passed");
  assert.equal(result([...rows[7][3].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)][1][1]), "passed");
  assert.match(text(rows[1][3]), /0 unattended changes on login/, "login is outside the envelope");
  assert.match(bench, /class="pill">Sample figures for the private preview</);
  assert.match(bench, /<div class="ab-stats" data-mock>/);
  assert.doesNotMatch(t, /\b(Cloudflare|Akamai|DataDome|HUMAN|Kasada|Imperva|F5|Arkose|Netacea|Shape|reCAPTCHA|Turnstile|Anubis)\b/, "no vendor is named in the Warden benchmark");
  clean(t, "#benchmark-agent");
});

// A local copy of greenhouse's mock-figures gate (cli/src/check/mock.ts) for the two pages: every
// number inside a data-mock element is listed for that page in MOCK_FIGURES.md, in a table with
// Page and Figure columns, and the sample note sits in the same figure, table or section.
test("every sample figure on / and /agent/ sits beside the sample note and is listed in MOCK_FIGURES.md", () => {
  const nums = (t) => [...t.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => m[0].replace(/,/g, ""));
  const listed = new Map();
  let cols = null;
  for (const raw of readFileSync(join(root, "MOCK_FIGURES.md"), "utf8").split("\n")) {
    const line = raw.trim();
    if (!line.startsWith("|")) { cols = null; continue; }
    const cells = line.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
    if (cells.every((c) => /^:?-{2,}:?$/.test(c))) continue;
    if (!cols) { const lower = cells.map((c) => c.toLowerCase()); const page = lower.indexOf("page"); const figure = lower.findIndex((c) => c === "figure" || c === "figures"); if (page >= 0 && figure >= 0) cols = { page, figure }; continue; }
    for (const p of (cells[cols.page] ?? "").replace(/`/g, "").split(/[\s,]+/).filter((p) => p.startsWith("/"))) {
      const set = listed.get(p) ?? listed.set(p, new Set()).get(p);
      for (const n of nums(cells[cols.figure] ?? "")) set.add(n);
    }
  }
  for (const [path, page] of [["/", home], ["/agent/", agent]]) {
    const src = page.replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, "");
    const open = /<([a-z0-9]+)\b[^>]*\bdata-mock\b[^>]*>/g;
    let m;
    let last = -1;
    let blocks = 0;
    while ((m = open.exec(src))) {
      if (m.index < last) continue; // inside the previous data-mock element
      const tag = new RegExp(`<${m[1]}\\b|</${m[1]}>`, "g");
      tag.lastIndex = open.lastIndex;
      let depth = 1;
      let k;
      while (depth && (k = tag.exec(src))) depth += k[0].startsWith("</") ? -1 : 1;
      last = tag.lastIndex;
      const own = text(src.slice(m.index, last));
      blocks++;
      assert.ok(nums(own).length, `${path}: a data-mock element shows no number: ${own.slice(0, 60)}`);
      const missing = [...new Set(nums(own))].filter((n) => !listed.get(path)?.has(n));
      assert.deepEqual(missing, [], `${path}: MOCK_FIGURES.md does not list these for "${own.slice(0, 60)}"`);
      // The note is in the same figure, table or section.
      const before = src.slice(0, m.index);
      const at = Math.max(before.lastIndexOf("<section"), before.lastIndexOf("<figure"));
      const container = src.slice(at, src.indexOf(before.lastIndexOf("<figure") === at ? "</figure>" : "</section>", last));
      assert.match(text(container), /Sample figures for the private preview/, `${path}: the sample note beside "${own.slice(0, 60)}"`);
    }
    assert.ok(blocks >= 5, `${path}: ${blocks} sample blocks read`);
  }
});

test("the benchmark on the home page is byte for byte what it was before the agent-first page", async () => {
  const { createHash } = await import("node:crypto");
  const page = readFileSync(join(root, "site", "index.html"), "utf8");
  const bench = page.slice(page.indexOf('      <section class="sec" id="benchmark"'), page.indexOf('      <section class="sec" id="solutions"'));
  assert.equal(createHash("sha256").update(bench).digest("hex"), "74eb2ea9abccf3e25547ca28c59b8309e0c25a1201b6ec2efdfcb2457abcbeaa", "#benchmark in site/index.html (as at d965e35)");
  const css = readFileSync(join(root, "site", "assets", "home.css"), "utf8").split("\n").filter((l) => /\.bench|\.sample-tag/.test(l)).join("\n");
  // Its figures and markup stay as they were. Its rules were recoloured once, with the whole site,
  // for Signal Paper (2026-12-04): square corners, ink tints, BotRampart's row in the accent.
  assert.equal(createHash("sha256").update(css).digest("hex"), "52233e9e5413fa758e09ccce6f8e707bc1f491663e2d0cbfe1ab05c02aca109f", "its rules in home.css (as at the Signal Paper theme)");
});
