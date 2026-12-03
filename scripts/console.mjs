// The console's static HTML: fills every <!-- dash:NAME --> block of site/dashboard/index.html, so
// the console reads complete without JavaScript.
//
//   node scripts/console.mjs           write site/dashboard/index.html (and the recorded block of
//                                      site/assets/dashboard-data.mjs when the recording changed)
//   node scripts/console.mjs --check   exit 1 when either is not current
//
// The counters, decisions, the simulation, the Warden's answers, the benchmark grid and the settings
// come from site/assets/dashboard-data.mjs, the same module the browser runs. Its first sample site
// describes the site and the day of the newest case's recording: this script first writes the
// facts of that recording into the module's recorded block (scripts/console-recorded.mjs), then the
// page. The other two sample sites are seeded.
//
// One sample story: the counters tell the same days, the same policy version and the same traffic
// as the cases. story() reads, and never types:
//   - the policy file and its version: the policy CASE-0217's recording carries, printed as YAML;
//   - the version history: that version, the spec's published example before it, and the versions
//     the replay of CASE-0214 publishes.
// It throws when the module's recorded block is not what the sources give, or when the counters'
// window (the recording's 24 hours) ends more than one five-minute window before the Warden's last
// window (the spec's AgentRunning example), so a page is never written with two stories in it. The
// sidebar's policy line and the top bar's range are written here too (data-console="policy",
// data-console="window").
//
// The Cases view is built here and nowhere else, from three sources that are read, not retyped:
//   - the inbox: the `inbox` example of listCases in spec/openapi.yaml, six rows, newest first;
//   - the Warden's status: the `AgentRunning` example of getAgent in the same file;
//   - the case files: replayCase() of the recordings in site/assets/cases/ (CASE-0214, CASE-0217,
//     CASE-0031), the same replay the docs case file and `npm run replay` print.
// The approval choices are the ones of the Slack approval message (scripts/docs.mjs APPROVAL).
// A case in the inbox with no recording shows its inbox entry and no timeline.
// The browser never renders this view: dashboard.js only shows one case at a time and filters rows.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseYaml } from "./yaml.mjs";
import { APPROVAL } from "./docs.mjs";
import { AUTONOMY_LEVELS, STAGES, WINDOW_SECONDS, describeTest, policyLines, replayCase } from "../site/assets/caseloop.mjs";
import { CURRENT_CASE, fillRecorded, recordedFacts } from "./console-recorded.mjs";
import { POLICY_VERSION, RECORDED, REPLAY_BASE, SITES, WINDOW_END, WINDOW_LABEL, WINDOW_START, esc, fillStatic, fmt } from "../site/assets/dashboard-data.mjs";

const root = new URL("..", import.meta.url).pathname;
const PAGE = `${root}site/dashboard/index.html`;
const MODULE = `${root}site/assets/dashboard-data.mjs`;
const read = (p) => readFileSync(`${root}${p}`, "utf8");

/* ---------- Sources ---------- */
// The recorded cases, in the order the "recorded cases" line names them.
export const RECORDINGS = ["case-0217", "case-0214", "case-0031"];
// The case the page opens on, with or without JavaScript: the one every other page tells.
export const DEFAULT_CASE = "CASE-0214";
// The case whose recording carries the policy in force and the day the counters describe: the newest
// in the inbox (scripts/console-recorded.mjs names it).
export { CURRENT_CASE, fillRecorded, recordedFacts };
// Words the inbox table of the plan gives a row beyond the fields of the spec's example
// (MOCK_FIGURES.md lists them): what loosened in CASE-0216, and what opened CASE-0212.
export const INBOX_NOTES = {
  "CASE-0216": { verdict: "rule loosened for sessions with input, approved by MK" },
  "CASE-0212": { state: "weekly pass" },
};
// Who acts, as the chips name it.
export const ACTOR_NAMES = { model: "model", code: "code", person: "you", envelope: "envelope" };

export function sources() {
  const spec = parseYaml(read("spec/openapi.yaml"));
  const inbox = spec.paths["/v1/cases"].get.responses["200"].content["application/json"].examples.inbox.value.cases;
  const agent = spec.components.examples.AgentRunning.value;
  const example0214 = spec.components.examples.Case0214.value;
  // The version a person published by hand between the two recorded cases (putPolicy's example).
  const published = spec.paths["/v1/policy"].put.responses["201"].content["application/json"].examples.v15.value;
  const recordings = new Map();
  const replays = new Map(RECORDINGS.map((name) => {
    const recording = JSON.parse(read(`site/assets/cases/${name}.json`));
    const r = replayCase(recording);
    recordings.set(r.case.id, recording);
    return [r.case.id, { ...r, file: name }];
  }));
  // A recorded case that is also in the inbox says the same thing in both places.
  for (const row of inbox) {
    const r = replays.get(row.id);
    if (!r) continue;
    for (const k of ["type", "title", "state", "classification", "verdict", "opened_at", "closed_at"]) {
      if ((r.case[k] ?? null) !== (row[k] ?? null)) throw new Error(`console: ${row.id} ${k} is ${JSON.stringify(row[k])} in the spec's inbox and ${JSON.stringify(r.case[k])} in its recording`);
    }
  }
  return { inbox, agent, example0214, published, replays, recordings };
}

/* ---------- Words ---------- */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n) => String(n).padStart(2, "0");
const clock = (iso) => { const d = new Date(iso); return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; };
const dayOf = (iso) => { const d = new Date(iso); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };
const stamp = (iso) => `${dayOf(iso)} ${clock(iso)}`;
const span = (from, to) => !to ? `${stamp(from)} UTC` : dayOf(from) === dayOf(to) ? `${stamp(from)} to ${clock(to)} UTC` : `${stamp(from)} to ${stamp(to)} UTC`;
// What opened a case, in words.
const OPENED_BY = { five_minute_loop: "the five-minute loop", weekly_pass: "the weekly pass", quoted_reference: "a quoted reference", harm_signal: "a harm signal", tripwire: "a tripwire", person: "a person" };
const words = (s) => String(s).replaceAll("_", " ");
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const anchor = (id) => id.toLowerCase();
const share = (x) => `${(Math.round(x * 1000) / 10).toFixed(1)}%`;
const NUMBER = [null, "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const stageName = (id) => STAGES.find((s) => s.id === id).label;

// What an inbox row says, from the spec's fields (and the replay, where the case is recorded).
export function rowText(c, replay) {
  const note = INBOX_NOTES[c.id] ?? {};
  const type = words(c.type) + (c.classification && c.classification !== c.type ? ` (classified ${words(c.classification)})` : "");
  let state = c.state === "open" && c.stage === "draft" ? "open, change drafted" : words(c.state);
  const env = replay?.change?.envelope;
  const why = note.state ?? (c.state === "awaiting_approval" && env && !env.fits_envelope ? `${replay.change.params.path_class} is outside the envelope` : null);
  if (why) state += ` (${why})`;
  let verdict;
  if (c.verdict) {
    const min = replay?.case.minutes_to_verified;
    verdict = c.verdict === "worked" && min ? `worked · contained in ${min} min` : note.verdict ? `${words(c.verdict)}: ${note.verdict}` : words(c.verdict);
  } else verdict = c.state === "closed" ? "did nothing, and says why" : "none yet";
  return { type, state, verdict };
}

const pillClass = (word) => /^(contained|worked|met|clear|running)$/.test(word) ? " a-ok"
  : /^(harmful|tripped)/.test(word) ? " a-block" : /^(awaiting approval|paused|waiting)$/.test(word) ? " a-challenge" : "";
const pill = (word) => `<span class="pill${pillClass(word)}">${esc(word)}</span>`;
const sample = `<span class="sample">Sample data</span>`;

/* ---------- The Warden's status ---------- */
function statusStrip(agent) {
  const level = AUTONOMY_LEVELS.indexOf(agent.level);
  if (level < 0) throw new Error(`console: unknown autonomy level ${agent.level}`);
  const model = `${agent.model.source === "own_key" ? "your key" : "local"} · ${agent.model.reachable ? "reachable" : "unreachable"}`;
  const stats = [
    ["Level", `L${level} · ${cap(agent.level)}`, "level"],
    ["Open cases", agent.open_cases, "open_cases"],
    ["Drafts waiting for a person", agent.awaiting_approval, "awaiting_approval"],
    ["Cases today", agent.cases_today, "cases_today"],
    ["Queued", agent.queued_cases, "queued_cases"],
    ["Model", model, "model"],
    ["Last window", `${stamp(agent.last_window)} UTC`, "last_window"],
  ];
  return `<section class="dcard ci-status" data-mock aria-labelledby="ci-status-h">
  <div class="ci-status-h"><h3 id="ci-status-h"><span class="dot${agent.state === "running" ? "" : " off"}" aria-hidden="true"></span>The Warden <span class="ci-run" data-agent="state">${esc(agent.state)}</span></h3>${sample}</div>
  <dl class="ci-stats">${stats.map(([k, v, f]) => `<div><dt>${k}</dt><dd data-agent="${f}">${esc(v)}</dd></div>`).join("")}</dl>
  <p class="card-foot">A read-only key and ${NUMBER[agent.tools.length] ?? agent.tools.length} tools, none of which publishes. Paused, or with its model unreachable, the site is still defended: budgets, the challenge ladder and the policy file keep working, cases queue and nothing is applied. <a href="/docs/autonomy/">How the level is set</a> · <a href="/docs/operate/">Pause and resume</a></p>
  </section>`;
}

/* ---------- The inbox ---------- */
function inboxList({ inbox, replays }) {
  const types = [...new Set(inbox.map((c) => c.type))];
  const states = [...new Set(inbox.map((c) => c.state))];
  const rows = inbox.map((c) => {
    const t = rowText(c, replays.get(c.id));
    // The link is an empty layer over the row, named by the case id and its title, so the row reads as
    // text and the whole of it opens the case.
    const n = c.id.slice(5);
    return `<li data-case="${c.id}" data-type="${c.type}" data-state="${c.state}" data-verdict="${c.verdict ?? ""}"><a class="ci-open" href="#${anchor(c.id)}" aria-labelledby="ci-n-${n} ci-t-${n}"${c.id === DEFAULT_CASE ? ' aria-current="true"' : ""}></a>` +
      `<span class="ci-r1"><b class="mono" id="ci-n-${n}">${c.id}</b><span class="ci-type" data-f="type">${esc(t.type)}</span><time datetime="${c.opened_at}">${stamp(c.opened_at)}</time></span>` +
      `<span class="ci-title" id="ci-t-${n}" data-f="title">${esc(c.title)}</span>` +
      `<span class="ci-kv"><span class="ci-k">State</span><span class="ci-v" data-f="state">${esc(t.state)}</span></span>` +
      `<span class="ci-kv"><span class="ci-k">Verdict</span><span class="ci-v" data-f="verdict">${esc(t.verdict)}</span></span></li>`;
  }).join("\n");
  const others = [...replays.values()].filter((r) => !inbox.some((c) => c.id === r.case.id));
  const more = others.map((r) => {
    const tail = r.case.header.slice(`${r.case.id} · ${r.case.title} · `.length);
    return `<p class="ci-more">Also recorded, on the scenario site: <a href="#${anchor(r.case.id)}" data-case-link="${r.case.id}">${r.case.id}</a> · ${esc(tail.replace(/^closed · /, ""))}.</p>`;
  }).join("");
  const opt = (v) => `<option value="${v}">${esc(words(v))}</option>`;
  return `<div class="dcard ci-inbox">
  <div class="ci-inbox-h"><h3 class="card-h" id="ci-inbox-h">Case inbox</h3>${sample}</div>
  <div class="toolbar" data-js-only hidden>
  <label class="sel"><span>Type</span><select data-case-type><option value="">All</option>${types.map(opt).join("")}</select></label>
  <label class="sel"><span>State</span><select data-case-state><option value="">All</option>${states.map(opt).join("")}</select></label>
  </div>
  <ol class="ci-list" aria-labelledby="ci-inbox-h">
${rows}
  </ol>
  <p class="card-foot" data-case-count>${inbox.length} cases · newest first · sample data</p>
  ${more}
  </div>`;
}

/* ---------- A case file ---------- */
// Case ids in a sentence link to that case when the console holds it.
const linkCases = (html, self, known) => html.replace(/CASE-\d{4}/g, (id) => id !== self && known.has(id) ? `<a href="#${anchor(id)}" data-case-link="${id}">${id}</a>` : id);

const metricText = (metric, x) => x === null || x === undefined ? null
  : metric.endsWith("pass_rate") ? `${Math.round(x * 100)}%`
  : metric.endsWith("_share") ? `${(x * 100).toFixed(2)}%`
  : metric.endsWith("vs_baseline") ? `×${x}` : String(x);

function head(id, title, pills, sub) {
  const a = anchor(id);
  return `<header class="ci-head"><h3 id="${a}-h" tabindex="-1"><span class="mono">${id}</span><span class="ci-head-t">${esc(title)}</span></h3>` +
    `<p class="ci-pills">${pills.map(pill).join("")}${sample}</p><p class="detail-sub">${esc(sub)}</p></header>`;
}
const back = `<p class="ci-back"><a href="#cases">Back to the inbox</a></p>`;
const fields = (rows) => `<details class="fields"><summary>Case fields</summary><dl>${rows.map(([k, v]) => `<div><dt class="mono">${k}</dt><dd class="mono">${esc(v ?? "null")}</dd></div>`).join("")}</dl></details>`;

function timeline(r, known) {
  return `<ol class="ci-stages">${r.timeline.map((t) => `<li class="ci-stage" data-stage="${t.stage}" data-status="${t.status}" data-actors="${t.actors.join(" ")}">` +
    `<p class="ci-sh"><time datetime="${t.at}">${t.time}</time><b>${esc(t.label)}</b>${t.status === "done" ? "" : pill(t.status)}</p>` +
    `<div class="ci-sb"><p class="ci-who">${t.actors.map((a) => `<span class="ci-actor" data-actor="${a}">${ACTOR_NAMES[a]}</span>`).join("")}${t.who === t.actors.map((x) => ACTOR_NAMES[x]).join(", ") ? "" : `<span class="ci-who-t">${esc(t.who)}</span>`}</p>` +
    `<p class="ci-st">${linkCases(esc(t.text), r.case.id, known)}</p>${t.evidence ? `<p class="ci-ev">${esc(t.evidence)}</p>` : ""}</div></li>`).join("\n")}</ol>`;
}

function changeBlock(r) {
  const c = r.change;
  const a = anchor(r.case.id);
  const sim = c.simulation;
  const params = [["change", c.type], ...Object.entries(c.params).map(([k, v]) => [k, String(v)]), ["expires", c.expires ?? "none"],
    ["drafted", `${stamp(c.drafted_at)} UTC by ${c.drafted_by}`], ["base", `policy v${c.base_version}`]];
  const tests = c.tests.map((t) => {
    const metric = t.expr.split(" ")[0];
    const seen = t.observed === undefined || t.observed === null ? "nothing is applied, so nothing is measured"
      : [`observed ${metricText(metric, t.observed)}`, `threshold ${metricText(metric, t.threshold)}`, t.baseline !== null && t.baseline !== undefined ? `baseline ${metricText(metric, t.baseline)}` : null].filter(Boolean).join(" · ");
    return `<li data-test="${t.kind}" data-result="${t.result}"><span class="ci-tk">${t.kind}</span>${pill(words(t.result))}` +
      `<span class="ci-tb"><span class="mono">${esc(t.expr)}</span><span class="ci-reads">${esc(describeTest(t.expr))} · set by the ${t.source}</span><span class="ci-seen mono">${esc(seen)}</span></span></li>`;
  }).join("");
  const wait = c.tests.find((t) => t.kind === "success")?.after_windows;
  const env = c.envelope;
  const envLine = [`level ${env.level}`, env.fits_envelope ? `inside the envelope: rule ${env.rule}` : "outside the envelope",
    env.outcome === "fits" ? "applied unattended" : "needs a person", ...env.reasons.map((x) => x.text)].join(" · ");
  return `<section class="ci-sec" aria-labelledby="${a}-chg">
  <div class="ci-sec-h"><h4 id="${a}-chg">Change <span class="mono">${c.id}</span></h4>${pill(words(c.state))}</div>
  <p class="ci-sum">${esc(c.summary)}</p>
  <p class="ci-why">${esc(c.reason)}</p>
  <div class="ci-two">
  <dl class="kv ci-params">${params.map(([k, v]) => `<div><dt>${k}</dt><dd class="mono">${esc(v)}</dd></div>`).join("")}</dl>
  <div><p class="q-label">Diff +${c.diff.added} −${c.diff.removed} against policy v${c.base_version}</p>
  <pre tabindex="0" role="region" aria-label="Code: diff of ${c.id}"><code>${esc(c.diff.text.trimEnd()).replace(/\n/g, "&#10;")}</code></pre></div>
  </div>
  <p class="q-label">Simulation</p>
  <p class="ci-sim">${fmt(sim.sessions_affected)} of ${fmt(sim.sessions_evaluated)} sessions affected (${share(sim.affected_share)}) · ${fmt(sim.signed_in_affected)} signed-in · replayed on ${span(sim.window.from, sim.window.to)}</p>
  <p class="q-label">Tests</p>
  <ul class="ci-tests">${tests}</ul>
  <p class="ci-fine">Harm tests are checked on every five-minute window and trip on the first. The success test waits ${wait} windows.</p>
  <p class="q-label">Envelope check</p>
  <p class="ci-sim" data-envelope="${env.outcome}">${esc(envLine)}</p>
  </section>`;
}

function approvalBlock(r) {
  const c = r.change;
  const a = anchor(r.case.id);
  if (!c.approver) {
    // Waiting for a person. The preview is read-only: the choices are shown, switched off.
    const approvers = r.versions.at(-1).policy.autonomy.approvers;
    const choices = APPROVAL.ask.actions.filter((x) => x !== "Open the case");
    if (!choices[0].includes(`${parseInt(c.expires, 10)} min`)) throw new Error(`console: the approval choices are for ${choices[0]}, the change expires in ${c.expires}`);
    return `<section class="ci-sec ci-approve" aria-labelledby="${a}-ap">
  <div class="ci-sec-h"><h4 id="${a}-ap">Approval</h4>${pill("awaiting approval")}<span class="sample">Sample · read-only</span></div>
  <div class="ci-choices" role="group" aria-labelledby="${a}-ap">${choices.map((x) => `<button type="button" class="ci-choice" disabled>${esc(x)}</button>`).join("")}</div>
  <p class="ci-fine">These controls are switched off: the preview is read-only and stores nothing. On a live site a person listed under <code>approvers</code> (${approvers.map(esc).join(", ")}) decides, in Slack, here or on a pull request. No answer means no change.</p>
  </section>`;
  }
  const who = c.approver.kind === "person" ? `${c.approver.id} · a person · via ${words(c.approver.via)}` : `envelope rule ${c.approver.id} · ${c.approver.change}`;
  const rows = [["Approver", `${who} · ${stamp(c.approver.at)} UTC`], ["Keep", c.keep], ["Workflow run", c.workflow],
    ["Applied", `policy v${c.applied_version} · ${stamp(c.applied_at)} UTC · expires ${clock(c.expires_at)} UTC`]];
  if (c.reverted_version) rows.push(["Reverted", `policy v${c.reverted_version} · ${stamp(c.reverted_at)} UTC · ${words(c.revert_reason)}`]);
  return `<section class="ci-sec" aria-labelledby="${a}-ap">
  <div class="ci-sec-h"><h4 id="${a}-ap">Approval and workflow</h4></div>
  <dl class="kv">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd class="mono" data-approval="${k.toLowerCase().replace(/ /g, "_")}">${esc(v)}</dd></div>`).join("")}</dl>
  </section>`;
}

// One policy version as a list item: what its record says, and nothing else. `what` is its comment;
// `more` is HTML that follows the facts (a link to the case that published it).
function versionItem(v, { current = false, what = v.comment ?? "", more = "" } = {}) {
  const by = v.approver ? (v.approver.kind === "person" ? `approved by ${v.approver.id} via ${words(v.approver.via)}` : `approved by envelope rule ${v.approver.id}`) : null;
  const meta = [`${stamp(v.published_at)} UTC`, v.published_by, by, v.reverts ? `reverts v${v.reverts.version} (${words(v.reverts.reason)})` : null,
    v.expires_at ? `expires ${clock(v.expires_at)} UTC` : null, v.workflow ?? null].filter(Boolean).join(" · ");
  return `<li${current ? ' class="cur"' : ""} data-version="${v.version}"><p class="v-n mono">v${v.version}</p><div>${what ? `<p class="v-c">${esc(what)}</p>` : ""}<p class="v-m">${esc(meta)}${more}</p></div></li>`;
}

function versionsBlock(r) {
  const a = anchor(r.case.id);
  const items = r.versions.map((v, k) => versionItem(v, { current: k === r.versions.length - 1,
    what: v.comment ?? (v.version === r.change.base_version ? "The version this case starts from." : "") })).join("");
  const chain = r.versions.map((v) => `v${v.version}`).join(" → ");
  return `<section class="ci-sec" aria-labelledby="${a}-ver">
  <div class="ci-sec-h"><h4 id="${a}-ver">Policy versions <span class="mono" data-chain>${chain}</span></h4></div>
  <ol class="versions">${items}</ol>${r.change.applied_version ? "" : `\n  <p class="ci-fine">Nothing is published until a person approves.</p>`}
  </section>`;
}

function verdictBlock(r) {
  const v = r.change.verdict;
  if (!v) return "";
  const a = anchor(r.case.id);
  const paused = r.agent.paused_cohorts.length ? `<p class="ci-fine">Unattended changes are paused for ${r.agent.paused_cohorts.map((c) => `<span class="mono">${esc(c)}</span>`).join(", ")} until a person looks.</p>` : "";
  return `<section class="ci-sec" aria-labelledby="${a}-vd">
  <div class="ci-sec-h"><h4 id="${a}-vd">Verdict</h4>${pill(words(v.verdict))}</div>
  <p class="ci-sum">${esc(v.note)}</p>
  <p class="ci-sim">${v.windows} windows · ${stamp(v.at)} UTC · action ${words(v.action)}</p>${paused}
  </section>`;
}

function indicatorsBlock(r, example, known) {
  if (!r.indicators.length) return "";
  const a = anchor(r.case.id);
  const items = r.indicators.map((i) => {
    const ex = example?.id === r.case.id ? example.indicators.find((x) => x.kind === i.kind && x.value === i.value) : null;
    if (example?.id === r.case.id && !ex) throw new Error(`console: indicator ${i.kind}:${i.value} of ${r.case.id} is not in the spec's example`);
    const also = (ex?.cases ?? []).filter((id) => id !== r.case.id);
    return `<li data-indicator="${i.kind}:${esc(i.value)}"><span class="ci-ik">${esc(i.kind)}</span><span class="mono">${esc(i.value)}</span>${also.length ? `<span class="ci-also">also in ${linkCases(also.join(", "), r.case.id, known)}</span>` : ""}</li>`;
  }).join("");
  return `<section class="ci-sec" aria-labelledby="${a}-ind">
  <div class="ci-sec-h"><h4 id="${a}-ind">Indicators</h4></div>
  <ul class="ci-inds">${items}</ul>
  <p class="ci-fine">Saved ${stamp(r.indicators[0].first_seen)} UTC. The next case that meets one of them finds this case.</p>
  </section>`;
}

function recordedFile(r, { example0214, known }, on) {
  const k = r.case;
  const a = anchor(k.id);
  const tail = k.header.slice(`${k.id} · ${k.title} · `.length);
  if (!k.header.startsWith(`${k.id} · ${k.title} · `)) throw new Error(`console: unexpected case header: ${k.header}`);
  const sub = [words(k.type), `opened by ${OPENED_BY[k.opened_by] ?? words(k.opened_by)}`, `cohort ${k.cohort}`, `path class ${k.path_class}`, span(k.opened_at, k.closed_at), k.scenario ? `scenario ${k.scenario} · ${k.site}` : null].filter(Boolean).join(" · ");
  return `<article class="dcard ci-file${on ? " on" : ""}" id="${a}" data-case-file="${k.id}" data-recorded data-mock aria-labelledby="${a}-h">
  ${head(k.id, k.title, tail.split(" · "), sub)}
  <section class="ci-sec ci-tl" aria-labelledby="${a}-tl">
  <div class="ci-sec-h"><h4 id="${a}-tl">Timeline</h4></div>
  ${timeline(r, known)}
  </section>
  ${[changeBlock(r), approvalBlock(r), versionsBlock(r), verdictBlock(r), indicatorsBlock(r, example0214, known)].filter(Boolean).join("\n  ")}
  ${fields([["id", k.id], ["type", k.type], ["classification", k.classification], ["state", k.state], ["verdict", k.verdict], ["opened_by", k.opened_by], ["cohort", k.cohort], ["path_class", k.path_class], ["opened_at", k.opened_at], ["closed_at", k.closed_at], ["minutes_to_verified", k.minutes_to_verified]])}
  <p class="card-foot">Sample data, replayed from <a href="/assets/cases/${r.file}.json">its recording</a> by the reference loop. The model's answers are read from the recording; code does the rest. <a href="/docs/cases/">How a case is filed</a></p>
  ${back}
  </article>`;
}

// A case in the inbox with no recording: its inbox entry in one line, and nothing made up around it.
function entryFile(c, { example0214, replays, known }) {
  const a = anchor(c.id);
  const t = rowText(c, null);
  const note = INBOX_NOTES[c.id] ?? {};
  const stage = stageName(c.stage);
  const applied = STAGES.findIndex((s) => s.id === c.stage) >= STAGES.findIndex((s) => s.id === "apply");
  const when = `opened ${stamp(c.opened_at)} UTC${c.closed_at ? `, closed ${dayOf(c.closed_at) === dayOf(c.opened_at) ? clock(c.closed_at) : stamp(c.closed_at)} UTC` : ", still open"}`;
  const rest = c.verdict ? `It reached ${stage} and the verdict is ${words(c.verdict)}${note.verdict ? `: ${note.verdict}` : ""}.`
    : c.closed_at ? `It closed at ${stage} with no verdict${applied ? "" : ": nothing was applied"}.`
    : `It is at ${stage}${note.state ? ` (${note.state})` : ""}: ${c.stage === "draft" ? "a change is drafted and " : ""}there is no verdict.`;
  const line = `${cap(t.type)} case, ${when}. ${rest}`;
  const shared = example0214.indicators.filter((i) => i.cases.includes(c.id) && i.kind === "asn").map((i) => i.value);
  const related = shared.length ? `<p class="ci-entry">${linkCases(esc(example0214.id), c.id, known)} met the same networks: ${shared.map((v) => `<span class="mono">${esc(v)}</span>`).join(", ")}.</p>` : "";
  const recorded = [...replays.keys()].map((id) => `<a href="#${anchor(id)}" data-case-link="${id}">${id}</a>`);
  return `<article class="dcard ci-file" id="${a}" data-case-file="${c.id}" data-mock aria-labelledby="${a}-h">
  ${head(c.id, c.title, [words(c.state), c.verdict ? words(c.verdict) : null].filter(Boolean), `${words(c.type)} · ${span(c.opened_at, c.closed_at)}`)}
  <p class="ci-entry" data-entry>${esc(line)}</p>${related}
  ${fields(["id", "type", "title", "state", "stage", "classification", "verdict", "opened_at", "closed_at"].map((k) => [k, c[k]]))}
  <p class="card-foot">This is the entry <code>listCases</code> returns for ${c.id}; the preview holds no stage-by-stage recording of it. Recorded: ${recorded.slice(0, -1).join(", ")} and ${recorded.at(-1)}.</p>
  ${back}
  </article>`;
}

/* ---------- The view ---------- */
export function viewCases(S = sources()) {
  const known = new Set([...S.inbox.map((c) => c.id), ...S.replays.keys()]);
  const ctx = { ...S, known };
  const files = [
    ...S.inbox.map((c) => S.replays.has(c.id) ? recordedFile(S.replays.get(c.id), ctx, c.id === DEFAULT_CASE) : entryFile(c, ctx)),
    ...[...S.replays.values()].filter((r) => !S.inbox.some((c) => c.id === r.case.id)).map((r) => recordedFile(r, ctx, false)),
  ];
  return `
  <div data-cases>
  ${statusStrip(S.agent)}
  <div class="ci-layout">
  ${inboxList(S)}
  <div class="ci-files" data-case-files>
  ${files.join("\n  ")}
  </div>
  </div>
  </div>
  <p class="dcard ci-none" data-case-none hidden>No cases for <span class="mono" data-none-site></span> in this preview. The sample cases belong to the first sample site.</p>`;
}

/* ---------- One story: the window, the policy file and its history ---------- */
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const must = (ok, message) => { if (!ok) throw new Error(`console: ${message}`); };

export function story(S = sources()) {
  // The policy in force is the one the newest case is drafted against; its recording carries the file.
  const now = S.replays.get(CURRENT_CASE);
  const current = now.versions.find((v) => v.version === now.change.base_version);
  // Newest first: that version, the hand-published one before it, and what CASE-0214's replay publishes.
  const chain = [current, S.published, ...S.replays.get(DEFAULT_CASE).versions.toReversed()];
  chain.slice(0, -1).forEach((v, k) => {
    must(v.parent_version === chain[k + 1].version, `policy v${v.version} follows v${v.parent_version}, and the version before it in the sources is v${chain[k + 1].version}`);
    must(v.site === chain[k + 1].site, `policy v${v.version} and v${chain[k + 1].version} belong to different sites`);
    must(Date.parse(v.published_at) > Date.parse(chain[k + 1].published_at), `policy v${v.version} is dated before v${chain[k + 1].version}`);
  });
  // What the counters run on: the recorded block of dashboard-data.mjs is the one these sources give.
  must(same(recordedFacts(S), RECORDED), "the recorded block of site/assets/dashboard-data.mjs is not current: run node scripts/console.mjs");
  must(current.site === SITES[0].id, `the first sample site is ${SITES[0].id}, the recorded cases belong to ${current.site}`);
  must(current.version === POLICY_VERSION, `the counters are stamped policy v${POLICY_VERSION}, ${CURRENT_CASE} is drafted against v${current.version}`);
  // The counters cover the 24 hours the recording counted; the Warden's last window is the next one.
  const behind = Date.parse(S.agent.last_window) - WINDOW_END;
  must(behind >= 0 && behind <= WINDOW_SECONDS * 1000, `the counters' window ends ${new Date(WINDOW_END).toISOString()}, the Warden's last window is ${S.agent.last_window}: more than one five-minute window apart`);
  // The sample replay answer: which rules differ between the file in force and the base it names.
  const base = chain.find((v) => v.version === REPLAY_BASE.version)?.policy;
  must(base, `policy v${REPLAY_BASE.version} is in no recording`);
  const differs = current.policy.rules.filter((r) => !same(r, base.rules.find((x) => x.id === r.id))).map((r) => r.id);
  must(same(differs, REPLAY_BASE.rules) && base.rules.length === current.policy.rules.length, `v${REPLAY_BASE.version} and v${current.version} differ in ${differs.join(", ") || "no rule"}, the replay answer says ${REPLAY_BASE.rules.join(", ")}`);
  must(same(base.path_classes, current.policy.path_classes) && same(base.budget, current.policy.budget), `v${REPLAY_BASE.version} and v${current.version} differ in path prices or budgets, and the replay answer says they do not`);
  // The decision model: live when a rule that reads ai.* acts, in shadow mode when every one of them logs.
  const ai = current.policy.rules.filter((r) => /\bai\./.test(r.when));
  const live = ai.filter((r) => r.mode !== "log");
  const known = new Set([...S.inbox.map((c) => c.id), ...S.replays.keys()]);
  // The case a version carries the change of. A version the workflow published for a case names it.
  // One a person published by hand does not: its case is the inbox case whose title names a rule
  // ("… · rule risk-5") that this version changed from the one before, opened before the version was
  // published and closed with a verdict after it.
  const ruleOf = (c) => / · rule (\S+)$/.exec(c.title)?.[1] ?? null;
  const caseOf = (v, before) => v.case_id ?? (before && S.inbox.find((c) => {
    const id = ruleOf(c), at = Date.parse(v.published_at);
    return id && !same(v.policy.rules.find((r) => r.id === id), before.policy.rules.find((r) => r.id === id)) && Date.parse(c.opened_at) < at && c.verdict && Date.parse(c.closed_at) >= at;
  })?.id) ?? null;
  const cases = chain.map((v, k) => caseOf(v, chain[k + 1]));
  const history = `<ol class="versions">${chain.map((v, k) => versionItem(v, { current: k === 0,
    more: cases[k] && known.has(cases[k]) ? ` · <a href="#${anchor(cases[k])}" data-case-link="${cases[k]}">${cases[k]}</a>` : "" })).join("")}</ol>`;
  return {
    version: current.version, published_at: current.published_at, site: current.site,
    window: { from: new Date(WINDOW_START).toISOString().replace(".000Z", "Z"), to: new Date(WINDOW_END).toISOString().replace(".000Z", "Z") },
    yaml: policyLines(current.policy).join("\n"), history, chain, cases,
    model: { rules: ai.map((r) => r.id), live: live.map((r) => r.id) },
    // Outside the views: the sidebar's policy line and the top bar's range.
    chrome: {
      policy: `Policy v${current.version} · ${live.length ? `decision model live on ${live.length} ${live.length === 1 ? "rule" : "rules"}` : "decision model in shadow mode"}`,
      window: `Last 24 h · ${WINDOW_LABEL}`,
    },
  };
}

// The two lines of the page's frame that tell the window and the version.
export function fillChrome(html, chrome) {
  const seen = new Set();
  const out = html.replace(/(<p [^>]*data-console="([a-z]+)"[^>]*>)[^<]*(<\/p>)/g, (all, open, name, close) => {
    must(chrome[name] !== undefined, `unknown data-console="${name}"`);
    seen.add(name);
    return `${open}${esc(chrome[name])}${close}`;
  });
  for (const name of Object.keys(chrome)) must(seen.has(name), `the page has no data-console="${name}"`);
  return out;
}

export function renderConsole(html, S = sources()) {
  const st = story(S);
  return fillChrome(fillStatic(html, undefined, { cases: viewCases(S), story: st }), st.chrome);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes("--check");
  // First the recorded block of the module the page is written with. This process has already loaded
  // that module, so after writing the block it starts again to write the page from the new facts.
  const S = sources();
  const mod = readFileSync(MODULE, "utf8");
  const nextMod = fillRecorded(mod, recordedFacts(S));
  if (nextMod !== mod) {
    if (check) { console.error("site/assets/dashboard-data.mjs: the recorded block is not current: run node scripts/console.mjs"); process.exit(1); }
    writeFileSync(MODULE, nextMod);
    console.log("site/assets/dashboard-data.mjs: recorded block written");
    process.exit(spawnSync(process.execPath, process.argv.slice(1), { stdio: "inherit" }).status ?? 1);
  }
  const html = readFileSync(PAGE, "utf8");
  const next = renderConsole(html, S);
  if (check) {
    if (next !== html) { console.error("site/dashboard/index.html is not current: run node scripts/console.mjs"); process.exit(1); }
    console.log("site/assets/dashboard-data.mjs and site/dashboard/index.html are current");
  } else {
    writeFileSync(PAGE, next);
    console.log(next === html ? "site/dashboard/index.html unchanged" : "site/dashboard/index.html written");
  }
}
