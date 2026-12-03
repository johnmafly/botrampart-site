// Console preview: sample data and the views that render it.
// Everything here is sample data, the same on every load and in the HTML written for readers
// without JavaScript (fillStatic below). The first site's counters describe the site and the day of
// CASE-0217's recording (the last section); the other two are generated from a fixed seed per site.
// Field names and shapes follow spec/openapi.yaml: Decision, StateV1, Directive, AnswerV1, Change.
// Nothing here talks to a network or stores anything.

/* ---------- Seeded numbers ---------- */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const REF_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const pick = (r, list) => list[Math.floor(r() * list.length)];
const hex = (r, n) => Array.from({ length: n }, () => "0123456789abcdef"[Math.floor(r() * 16)]).join("");
const refOf = (r) => "BR-" + Array.from({ length: 6 }, () => REF_CHARS[Math.floor(r() * 36)]).join("");
const ulid = (r) => Array.from({ length: 10 }, () => "0123456789ABCDEFGHJKMNPQRSTVWXYZ"[Math.floor(r() * 32)]).join("");

/* ---------- Formatting (fixed, locale-independent) ---------- */
export const fmt = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
export const compact = (n) => n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}k` : `${Math.round(n)}`;
export const pct = (x, d = 1) => `${(x * 100).toFixed(d)}%`;
const pad = (n) => String(n).padStart(2, "0");
const hhmm = (ms) => { const d = new Date(ms); return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; };
const hhmmss = (ms) => { const d = new Date(ms); return `${hhmm(ms)}:${pad(d.getUTCSeconds())}`; };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const day = (ms) => { const d = new Date(ms); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };
const iso = (ms) => new Date(ms).toISOString().replace(".000Z", "Z");
export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/* ---------- The sample window and policy ---------- */
// One sample story with the Cases view. The window, the policy version and the path prices are read
// from RECORDED: the facts of CASE-0217's recording, which scripts/console.mjs writes at the end of
// this module (the browser runs this module and loads no recording). The window is the 24 hours
// that recording counted, the ones its simulation replays. The Warden's last window (the spec's
// AgentRunning example) closes one five-minute window later; scripts/console.mjs refuses to write
// the page when it does not, and test/console-traffic.test.mjs holds the same.
export const RECORDED = recordedFacts();
const HOUR = 3_600_000;
export const WINDOW_END = Date.parse(RECORDED.window.to);
export const WINDOW_START = Date.parse(RECORDED.window.from);
export const WINDOW_LABEL = `${day(WINDOW_START)} ${hhmm(WINDOW_START)} to ${day(WINDOW_END)} ${hhmm(WINDOW_END)} UTC`;
export const POLICY_VERSION = RECORDED.policy.version;
export const POLICY_PUBLISHED = Date.parse(RECORDED.policy.published_at);
// A decision carries the version in force when it was made.
export const versionAt = (ms) => (ms < POLICY_PUBLISHED ? POLICY_VERSION - 1 : POLICY_VERSION);
// The sample replay answer compares the current file with the oldest version the recordings carry
// whole (CASE-0214 starts from it). `rules` are the rules in which the two files differ.
export const REPLAY_BASE = { version: 12, rules: ["risk-5"] };
// The seed's own clock. The hourly curve of the two seeded sites was first generated for a window
// that began at 10:00 UTC; it still counts its hours from there, so moving the window changes none
// of their counts, shares or bars.
const SEED_HOUR = 10;

// The path classes of the policy file in force, as the recording carries them: units per request.
export const PATH_CLASSES = RECORDED.policy.path_classes;
const SPEND_CLASSES = ["general", "search", "login", "checkout"];
const PATHS = {
  static: ["/favicon.ico", "/img/hero.webp"], general: ["/", "/products/oak-desk", "/products/linen-sheets", "/about", "/articles/2026/11/winter-guide"],
  search: ["/api/search", "/api/search/suggest"], login: ["/login", "/api/session"], checkout: ["/api/checkout", "/api/checkout/quote"],
};

// The file itself is not typed here: scripts/console.mjs prints the policy CASE-0217's recording
// carries into the Policy view, with the version history. The browser leaves both as written.
/* ---------- Sites ---------- */
// Three sample sites. The first is the site of the recorded cases; the others see what their seed says.
export const SITES = [
  { id: RECORDED.site, domain: "shop.example.com", seed: 1201, recorded: true },
  { id: "site_tickets", domain: "tickets.example.org", seed: 4417, base: 64_000, attack: { kind: "credential_stuffing", path_class: "login", network_class: "hosting", from: 13, to: 18, x: 9.5 } },
  { id: "site_news", domain: "news.example.net", seed: 9083, base: 320_000, attack: { kind: "content_scraping", path_class: "general", network_class: "hosting", from: 5, to: 12, x: 1.9 } },
];

const MIX = { static: 0.30, general: 0.55, search: 0.11, login: 0.025, checkout: 0.015 };

/* ---------- Generation ---------- */
const cache = new Map();
export function siteData(siteId = SITES[0].id) {
  if (cache.has(siteId)) return cache.get(siteId);
  const site = SITES.find((s) => s.id === siteId) || SITES[0];
  if (site.recorded) return cache.set(siteId, recordedSite(site)).get(siteId);
  const r = rng(site.seed), a = site.attack;

  // Hourly requests and spend per path class over the 24 hours.
  const hours = [];
  for (let i = 0; i < 24; i++) {
    const t = WINDOW_START + i * HOUR;
    const h = (SEED_HOUR + i) % 24;
    const diurnal = 0.55 + 0.45 * Math.sin(((h - 9) / 24) * 2 * Math.PI);
    const noise = 0.9 + r() * 0.2;
    const attacking = i >= a.from && i < a.to;
    const req = {}, spend = {};
    let total = 0;
    for (const pc of PATH_CLASSES) {
      let n = site.base * MIX[pc.name] * diurnal * noise;
      if (attacking && pc.name === a.path_class) n *= a.x * (0.85 + r() * 0.3);
      n = Math.round(n);
      req[pc.name] = n;
      spend[pc.name] = n * pc.cost;
      total += n;
    }
    hours.push({ t, i, requests: total, req, spend, attacking, sessions: Math.round(total / (attacking ? 26 : 38)) });
  }
  const sum = (f) => hours.reduce((s, x) => s + f(x), 0);
  const requests = sum((x) => x.requests);
  const attackRequests = sum((x) => (x.attacking ? x.req[a.path_class] * (1 - 1 / a.x) : 0));
  const sessionsActive = Math.round(sum((x) => x.sessions) * 0.62);
  const sessionsNew = Math.round(sessionsActive * (0.41 + r() * 0.06));
  const botSessions = Math.round(attackRequests / 160);

  // Challenges by tier. Tier 0 is the provisional allowance every new session starts with.
  const provisional = sessionsNew;
  const powIssued = Math.round(sessionsNew * 0.34 + botSessions * 0.9);
  const powPassed = Math.round(powIssued * (0.962 + r() * 0.02));
  const humanIssued = Math.round(botSessions * 0.38 + sessionsActive * 0.004);
  const humanPassed = Math.round(sessionsActive * 0.004 * 0.93 + botSessions * 0.38 * 0.07);
  const throttled = Math.round(botSessions * 0.31);
  const blocked = Math.round(botSessions * 0.22 + sessionsNew * 0.006);

  // Risk signals from the browser SDK (sessions in which each was seen).
  const signals = [
    { key: "automation_flag", label: "Automation flag", sub: "The browser reported it is driven by automation", n: Math.round(botSessions * 0.18 + sessionsActive * 0.0011), add: 4 },
    { key: "no_input_after_30_requests", label: "No input after 30 requests", sub: "30 requests in, no pointer, touch or key events", n: Math.round(botSessions * 0.71 + sessionsActive * 0.0042), add: 2 },
    { key: "pow_ms_implausible", label: "Implausible proof-of-work timing", sub: "Solved faster than the device class allows", n: Math.round(botSessions * 0.26 + sessionsActive * 0.0006), add: 1 },
  ];
  for (const s of signals) s.share = s.n / sessionsActive;

  // Cohorts the five-minute loop watched, with the model's shadow answer for each.
  const cohortDefs = [
    { network_class: a.network_class, session_age: "under_10m", path_class: a.path_class, x: a.x * 0.92, hot: true },
    { network_class: "hosting", session_age: "under_10m", path_class: a.path_class === "login" ? "search" : "login", x: 1.7 + r() * 0.6 },
    { network_class: "consumer_broadband", session_age: "over_1h", path_class: "checkout", x: 1.1 + r() * 0.2 },
    { network_class: "mobile", session_age: "10m_to_1h", path_class: "general", x: 0.94 + r() * 0.12 },
    { network_class: "consumer_broadband", session_age: "under_10m", path_class: "search", x: 1.02 + r() * 0.15 },
  ];
  const intentFor = (c) => c.hot ? a.kind : c.x > 1.5 ? "resource_exhaustion" : "normal";
  const cohorts = cohortDefs.map((c, k) => {
    const cost = PATH_CLASSES.find((p) => p.name === c.path_class).cost || 1;
    const base = Math.round(site.base * 24 * MIX[c.path_class] * (0.05 + r() * 0.08));
    const reqs = Math.round(base * c.x);
    const intent = intentFor(c);
    const attack = c.hot ? 0.9 + r() * 0.08 : intent === "normal" ? 0.02 + r() * 0.06 : 0.4 + r() * 0.3;
    return {
      cohort: { network_class: c.network_class, session_age: c.session_age, path_class: c.path_class },
      requests: reqs, requests_baseline: base, cost_spent: reqs * cost, cost_baseline: base * cost,
      sessions_over_budget: Math.round(c.hot ? botSessions * 0.4 : reqs * 0.0004 * (1 + k)),
      answer: { answer_id: `a_01JD${ulid(r)}`, intent, attack: +attack.toFixed(2), action: c.hot ? "human_check" : intent === "normal" ? "none" : "raise_pow", confidence: +(c.hot ? 0.72 + r() * 0.2 : 0.5 + r() * 0.3).toFixed(2) },
    };
  }).sort((x, y) => y.cost_spent / y.cost_baseline - x.cost_spent / x.cost_baseline);

  // Decision records (non-allow decisions), newest first.
  const decisions = [];
  const RULES = [
    { rule_id: "over-budget", w: 0.42 }, { rule_id: "risk-5", w: 0.2 }, { rule_id: "not-a-browser", w: 0.16 },
    { rule_id: "ai-escalation", w: 0.12 }, { rule_id: "over-budget-throttle", w: 0.1 },
  ];
  let t = WINDOW_END - 40_000;
  for (let k = 0; k < 28; k++) {
    t -= Math.round(60_000 + r() * 2_400_000);
    let x = r(), rule = RULES[0];
    for (const R of RULES) { if ((x -= R.w) <= 0) { rule = R; break; } }
    const hot = r() < 0.7;
    const path_class = hot ? a.path_class : pick(r, ["general", "search", "login", "checkout"]);
    const cost = PATH_CLASSES.find((p) => p.name === path_class).cost;
    const parts = [];
    if (rule.rule_id !== "not-a-browser") {
      if (r() < 0.75) parts.push({ when: "signals.no_input_after_30_requests", add: 2 });
      if (r() < 0.35 || rule.rule_id === "risk-5") parts.push({ when: "signals.automation_flag", add: 4 });
      if (r() < 0.4) parts.push({ when: "signals.pow_ms_implausible", add: 1 });
      if (r() < 0.5) parts.push({ when: "net.mint_pressure", add: 2 });
    }
    const risk = Math.min(10, parts.reduce((s, p) => s + p.add, 0));
    const base = { ts: iso(t), t, ref: refOf(r), sid_hash: hex(r, 12), uid_hash: path_class === "login" && r() < 0.3 ? hex(r, 12) : null, policy_version: versionAt(t), risk_score: risk, risk_parts: parts, cost, path_class, path: pick(r, PATHS[path_class]), ai_answer_id: null, directive_id: null };
    let rec;
    switch (rule.rule_id) {
      case "over-budget": rec = { ...base, action: "challenge", tier: risk >= 2 || r() < 0.4 ? "human" : "pow", rule_id: "over-budget", credits: Math.floor(r() * cost), outcome: pick(r, ["failed", "abandoned", "abandoned", "passed"]) }; break;
      case "over-budget-throttle": rec = { ...base, action: "throttle", tier: null, rule_id: "over-budget", credits: Math.floor(r() * cost), outcome: "served" }; break;
      case "risk-5": rec = { ...base, risk_score: Math.max(5, risk), action: "challenge", tier: "human", rule_id: "risk-5", credits: Math.round(40 + r() * 200), outcome: pick(r, ["failed", "abandoned", "pending"]) }; break;
      case "not-a-browser": rec = { ...base, action: "block", tier: null, rule_id: "not-a-browser", credits: 30, risk_parts: [], risk_score: 0, outcome: "served" }; break;
      default: rec = { ...base, action: "log", tier: "human", rule_id: "ai-escalation", credits: Math.round(60 + r() * 240), outcome: "served", ai_answer_id: cohorts[0].answer.answer_id, directive_id: `d_01JD${ulid(r)}` };
    }
    rec.ua = rec.rule_id === "not-a-browser" ? pick(r, ["python-requests/2.32", "Go-http-client/2.0", "Chrome 96 (3 years old)", "curl/8.7"]) : pick(r, ["Chrome 131", "Chrome 130", "Firefox 132", "Safari 18"]);
    rec.network_class = hot ? a.network_class : pick(r, ["consumer_broadband", "mobile", "hosting"]);
    rec.timeline = Array.from({ length: 5 }, (_, m) => {
      const minute = t - (4 - m) * 60_000;
      const reqs = Math.round(8 + r() * (hot ? 50 : 14));
      return { minute: hhmm(minute), requests: reqs, spend: reqs * Math.max(1, cost) };
    });
    decisions.push(rec);
  }

  // Four draws the seed spends here (once the checksums of a made-up version list; the history now
  // comes from the recorded cases and the spec). They stay, so every later number is the seed's.
  for (let k = 0; k < 4; k++) hex(r, 8);
  // A simulation of a stricter draft.
  const evaluated = sessionsActive;
  const chCur = (powIssued + humanIssued) / evaluated / 2.4;
  const simulation = {
    draft: "risk-5 at risk.score >= 4",
    window: { from: iso(WINDOW_START), to: iso(WINDOW_END) },
    current_version: POLICY_VERSION, sessions_evaluated: evaluated, requests_evaluated: requests,
    challenged_share_current: +chCur.toFixed(4), challenged_share_draft: +(chCur * 1.21).toFixed(4),
    blocked_share_current: +(blocked / evaluated).toFixed(4), blocked_share_draft: +(blocked / evaluated).toFixed(4),
    throttled_share_current: +(throttled / evaluated).toFixed(4), throttled_share_draft: +(throttled / evaluated * 0.88).toFixed(4),
    signed_in_affected: 3 + Math.floor(r() * 9),
    rule_matches: [
      { rule_id: "not-a-browser", current: blocked, draft: blocked },
      { rule_id: "risk-5", current: Math.round(humanIssued * 0.31), draft: Math.round(humanIssued * 0.31 * 1.9) },
      { rule_id: "ai-escalation", current: Math.round(botSessions * 0.2), draft: Math.round(botSessions * 0.2) },
      { rule_id: "over-budget", current: powIssued, draft: Math.round(powIssued * 0.93) },
    ],
  };

  // Instances of the Node SDK reporting to Core.
  const instances = Array.from({ length: 3 }, (_, k) => ({ id: `inst_${hex(r, 6)}`, framework: ["Express", "Express", "Next.js"][k], last_sync: hhmmss(WINDOW_END - 4_000 - k * 9_000), policy_version: POLICY_VERSION }));

  const data = {
    site, hours, requests, sessionsActive, sessionsNew, botSessions,
    tiers: { provisional, powIssued, powPassed, humanIssued, humanPassed, throttled, blocked },
    signals, cohorts, decisions, simulation, instances,
    spendTotal: sum((x) => SPEND_CLASSES.reduce((s, c) => s + x.spend[c], 0)),
  };
  data.agent = agentThread(data, r);
  cache.set(siteId, data);
  return data;
}

/* ---------- The Warden's answers (sample) ---------- */
// The Warden uses fixed, named tools (explain_decision, session_timeline, replay, metric) and
// attaches the query, row count, window, policy version and answer id to every answer.
function explain(d) {
  const r = d.rule_id;
  const parts = d.risk_parts.map((p) => `${p.when} (+${p.add})`).join(", ");
  let text;
  if (r === "not-a-browser") text = `The request came from ${d.ua}, which the bundled release table does not treat as a current browser, so the first matching rule was not-a-browser and it was blocked before any budget was charged.`;
  else if (r === "risk-5") text = `The session's risk score reached ${d.risk_score} from ${parts || "its scorecard"}. Rule risk-5 asks for a human check at 5 or more from a session that has sent no input, so the request to ${d.path} was answered with a tier 2 challenge. The outcome was ${d.outcome}.`;
  else if (r === "ai-escalation") text = `Rule ai-escalation matched, but it runs with mode: log, so the decision was logged and the request was served. The model's shadow answer for this cohort was ${d.network_class} ${d.path_class}: likely automated. That answer was logged, not acted on.`;
  else if (d.action === "throttle") text = `The session had ${d.credits} credits and the request to ${d.path} costs ${d.cost}. No grant was left worth offering, so the fallback of over-budget applied: throttle, a 429 with Retry-After until the budget refills.`;
  else text = `The session had ${d.credits} credits and the request to ${d.path} (${d.path_class}) costs ${d.cost}, so over-budget matched and asked for the next tier: ${d.tier === "human" ? "a human check (tier 2)" : "an invisible proof-of-work (tier 1)"}.${parts ? ` Its scorecard showed ${parts}.` : ""} The outcome was ${d.outcome}.`;
  return text;
}

function agentThread(D, r) {
  const ans = () => `a_01JD${ulid(r)}`;
  const first = D.decisions.find((d) => d.rule_id === "over-budget" && d.action === "challenge") || D.decisions[0];
  const block = D.decisions.find((d) => d.rule_id === "not-a-browser") || D.decisions[1];
  const t = D.tiers;
  const topCohort = D.cohorts[0];
  const spendBy = SPEND_CLASSES.map((c) => ({ c, v: D.hours.reduce((s, h) => s + h.spend[c], 0) })).sort((x, y) => y.v - x.v);
  const peak = D.hours.reduce((m, h) => (h.requests > m.requests ? h : m), D.hours[0]);
  const win = WINDOW_LABEL;
  const items = [
    {
      q: `Why was ${first.ref} challenged?`,
      a: explain(first),
      tool: `explain_decision(ref: "${first.ref}")`,
      cols: ["minute", "requests", "spend", "rule"],
      rows: first.timeline.map((m, k) => [m.minute, fmt(m.requests), fmt(m.spend), k === 4 ? first.rule_id : "default"]),
      meta: { rows: 5, window: `${first.timeline[0].minute} to ${hhmm(first.t)} UTC`, policy_version: first.policy_version, answer_id: ans() },
    },
    {
      q: "What were the pass rates in the last 24 hours?",
      a: `Proof-of-work passed ${pct(t.powPassed / t.powIssued)} of ${fmt(t.powIssued)} issued. Human checks passed ${pct(t.humanPassed / t.humanIssued)} of ${fmt(t.humanIssued)}: most failures came from the ${topCohort.cohort.network_class} cohort on ${topCohort.cohort.path_class}, where sessions showed no input before the check.`,
      tool: `metric(name: "pass_rates", window: "24h")`,
      cols: ["tier", "issued", "passed", "rate"],
      rows: [["1 · pow", fmt(t.powIssued), fmt(t.powPassed), pct(t.powPassed / t.powIssued)], ["2 · human", fmt(t.humanIssued), fmt(t.humanPassed), pct(t.humanPassed / t.humanIssued)]],
      meta: { rows: 2, window: win, policy_version: POLICY_VERSION, answer_id: ans() },
    },
    {
      q: "Did the model flag anything?",
      a: `Yes, one cohort: ${topCohort.cohort.network_class} sessions under 10 minutes old on ${topCohort.cohort.path_class}, ${(topCohort.requests / topCohort.requests_baseline).toFixed(1)} times their baseline. The model answered intent ${topCohort.answer.intent}, attack ${topCohort.answer.attack}, action ${topCohort.answer.action}. It runs in shadow mode: that answer was logged, not acted on. Rule ai-escalation would act on it and is staged with mode: log.`,
      tool: `metric(name: "shadow_answers", window: "24h")`,
      cols: ["cohort", "intent", "attack", "status"],
      rows: D.cohorts.slice(0, 3).map((c) => [`${c.cohort.network_class} · ${c.cohort.path_class}`, c.answer.intent, c.answer.attack.toFixed(2), "logged, not acted on"]),
      meta: { rows: 3, window: win, policy_version: POLICY_VERSION, answer_id: ans() },
    },
  ];
  const more = [
    {
      q: "Where did the spend go?",
      a: `${spendBy[0].c} took ${pct(spendBy[0].v / D.spendTotal, 0)} of ${fmt(D.spendTotal)} units spent; ${spendBy[1].c} ${pct(spendBy[1].v / D.spendTotal, 0)}. The busiest hour started at ${hhmm(peak.t)} UTC with ${fmt(peak.requests)} requests. Static files cost 0 and are left out.`,
      tool: `metric(name: "spend_by_path_class", window: "24h")`,
      cols: ["path class", "units", "share"],
      rows: spendBy.map((s) => [s.c, fmt(s.v), pct(s.v / D.spendTotal)]),
      meta: { rows: 4, window: win, policy_version: POLICY_VERSION, answer_id: ans() },
    },
    {
      q: `Explain ${block.ref}`,
      a: explain(block),
      tool: `explain_decision(ref: "${block.ref}")`,
      cols: ["field", "value"],
      rows: [["ua", block.ua], ["rule_id", block.rule_id], ["action", block.action], ["path", block.path]],
      meta: { rows: 4, window: `${hhmm(block.t)} UTC`, policy_version: block.policy_version, answer_id: ans() },
    },
    {
      q: `Replay ${first.sid_hash.slice(0, 6)}… against version ${REPLAY_BASE.version}`,
      a: `Under version ${REPLAY_BASE.version} the same session would have spent the same units on ${first.path_class} and hit over-budget at the same minute. Path prices and budgets are the same in both files. They differ in one rule, ${REPLAY_BASE.rules.join(", ")}, which in version ${POLICY_VERSION} also asks that the session has sent no input; that does not alter what this session was asked.`,
      tool: `replay(sid_hash: "${first.sid_hash}", version: ${REPLAY_BASE.version})`,
      cols: ["version", "decision", "tier"],
      rows: [[String(first.policy_version), first.action, first.tier || "none"], [String(REPLAY_BASE.version), first.action, first.tier || "none"]],
      meta: { rows: 2, window: `${first.timeline[0].minute} to ${hhmm(first.t)} UTC`, policy_version: REPLAY_BASE.version, answer_id: ans() },
    },
  ];
  return { items, more };
}

/* ---------- SVG charts ---------- */
const BAR_COLORS = { general: "c-general", search: "c-search", login: "c-login", checkout: "c-checkout" };

export function spendChart(D) {
  const W = 760, H = 345, L = 52, R = 8, T = 14, B = 28;
  const iw = W - L - R, ih = H - T - B;
  const totals = D.hours.map((h) => SPEND_CLASSES.reduce((s, c) => s + h.spend[c], 0));
  const max = Math.max(...totals);
  const step = niceStep(max / 4);
  const top = Math.ceil(max / step) * step;
  const y = (v) => T + ih - (v / top) * ih;
  const bw = iw / 24;
  let g = "";
  for (let v = 0; v <= top; v += step) g += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/><text class="tick" x="${L - 8}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${compact(v)}</text>`;
  let bars = "";
  D.hours.forEach((h, i) => {
    let acc = 0;
    const x = L + i * bw + 3;
    const label = `${hhmm(h.t)} UTC: ${SPEND_CLASSES.map((c) => `${c} ${fmt(h.spend[c])}`).join(", ")}; total ${fmt(totals[i])} units`;
    bars += `<g class="bar${h.attacking ? " hot" : ""}" data-i="${i}" data-label="${esc(label)}"><title>${esc(label)}</title><rect class="hit" x="${(L + i * bw).toFixed(1)}" y="${T}" width="${bw.toFixed(1)}" height="${ih}"/>`;
    for (const c of SPEND_CLASSES) {
      const v = h.spend[c];
      if (!v) continue;
      const y1 = y(acc + v), y0 = y(acc);
      bars += `<rect class="${BAR_COLORS[c]}" x="${x.toFixed(1)}" y="${y1.toFixed(1)}" width="${(bw - 6).toFixed(1)}" height="${Math.max(0.5, y0 - y1).toFixed(1)}" rx="1.5"/>`;
      acc += v;
    }
    bars += "</g>";
    if (i % 3 === 0) bars += `<text class="tick" x="${(x + (bw - 6) / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle">${hhmm(h.t)}</text>`;
  });
  const peak = totals.indexOf(max);
  const summary = `Stacked bars of spend by path class for each hour of the last 24 hours, sample data. Total ${fmt(D.spendTotal)} units; the peak hour starts at ${hhmm(D.hours[peak].t)} UTC with ${fmt(max)} units.`;
  return `<svg class="dchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(summary)}" preserveAspectRatio="xMidYMid meet">${g}${bars}</svg>`;
}

function niceStep(raw) {
  const p = 10 ** Math.floor(Math.log10(raw));
  const n = raw / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

export function spark(values, cls = "") {
  const W = 120, H = 34;
  const max = Math.max(...values), min = Math.min(...values);
  const pts = values.map((v, i) => [(i / (values.length - 1)) * W, H - 3 - ((v - min) / (max - min || 1)) * (H - 6)]);
  const line = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return `<svg class="spark ${cls}" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false" preserveAspectRatio="none"><polygon class="area" points="0,${H} ${line} ${W},${H}"/><polyline class="line" points="${line}"/></svg>`;
}

// A horizontal bar as SVG: width set by attribute, which the CSP allows (style attributes are not).
export function hbar(share, cls = "") {
  const w = Math.max(0.6, Math.min(100, share * 100));
  return `<svg class="hbar ${cls}" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect class="track" width="100" height="8" rx="2"/><rect class="fill" width="${w.toFixed(2)}" height="8" rx="2"/></svg>`;
}

/* ---------- Views ---------- */
const badge = (action) => `<span class="pill a-${esc(action)}">${esc(action)}</span>`;
const tierName = (t) => (t === "pow" ? "1 · pow" : t === "human" ? "2 · human" : "none");
const cohortName = (c) => `${c.network_class} · ${c.session_age} · ${c.path_class}`;
const caption = (title, extra = "") => `<figcaption><span class="cap-t">${title}</span><span class="sample">Sample data</span>${extra}</figcaption>`;
const regionTable = (label, inner, cls = "") => `<div class="tablewrap${cls}" tabindex="0" role="region" aria-label="Table: ${esc(label)}">${inner}</div>`;

export function viewOverview(D) {
  const t = D.tiers;
  const reqSeries = D.hours.map((h) => h.requests);
  const sesSeries = D.hours.map((h) => h.sessions);
  const decided = t.powIssued + t.humanIssued + t.throttled + t.blocked;
  const kpis = [
    { k: "Sessions", v: fmt(D.sessionsActive), s: D.recorded ? `${fmt(D.signedIn)} signed in` : `${fmt(D.sessionsNew)} new`, sp: spark(sesSeries, "frost") },
    { k: "Requests", v: compact(D.requests), s: D.recorded ? `${fmt(D.pricedRequests)} on priced paths` : `${fmt(D.requests)} in 24 h`, sp: spark(reqSeries) },
    { k: "Challenges", v: fmt(t.powIssued + t.humanIssued), s: D.recorded ? `${fmt(t.humanIssued)} human checks` : `${pct((t.powIssued + t.humanIssued) / D.sessionsActive)} of sessions`, sp: spark(D.hours.map((h) => h.req[D.site.attack.path_class]), "ember") },
    { k: "Throttled or blocked", v: fmt(t.throttled + t.blocked), s: `${pct((t.throttled + t.blocked) / decided)} of decisions`, sp: spark(D.hours.map((h) => (h.attacking ? 3 : 1) + (h.i % 5) / 10), "amber") },
  ];
  const legend = SPEND_CLASSES.map((c) => `<li><i class="${BAR_COLORS[c]}"></i>${c} <span class="mono">${PATH_CLASSES.find((p) => p.name === c).cost}u</span></li>`).join("");
  const tierRows = [
    { n: "0", name: "Provisional", sub: "Every new session starts here: 30 units, general paths only", issued: t.provisional, passed: null },
    { n: "1", name: "Proof-of-work", sub: "Invisible: the browser solves a puzzle in the background", issued: t.powIssued, passed: t.powPassed },
    { n: "2", name: "Human check", sub: "One accessible checkbox; the session's spend decides when", issued: t.humanIssued, passed: t.humanPassed },
  ];
  const tiers = tierRows.map((x) => `<li><span class="tier-n">${x.n}</span><div class="tier-b"><p class="tier-t">${x.name}</p><p class="tier-s">${x.sub}</p>${hbar(x.issued / t.provisional, x.n === "2" ? "ember" : x.n === "1" ? "amber" : "frost")}</div><p class="tier-v"><b>${fmt(x.issued)}</b><span>${x.passed === null ? "sessions" : `${pct(x.passed / x.issued)} passed`}</span></p></li>`).join("");
  const maxSig = Math.max(...D.signals.map((s) => s.n));
  const signals = D.signals.map((s) => `<li><div class="sig-h"><p class="sig-t">${s.label}</p><p class="sig-v"><b>${fmt(s.n)}</b> sessions</p></div><p class="sig-s">${s.sub} · <code>signals.${s.key}</code> +${s.add} risk</p>${hbar(s.n / maxSig, "ember")}</li>`).join("");
  const cohortRows = D.cohorts.map((c) => `<tr><th scope="row"><span class="co-1">${esc(c.cohort.network_class)}</span><span class="co-2">${esc(c.cohort.session_age)} · ${esc(c.cohort.path_class)}</span></th><td class="num">${fmt(c.requests)}</td><td class="num${c.requests / c.requests_baseline > 2 ? " hot" : ""}">×${(c.requests / c.requests_baseline).toFixed(1)}</td><td class="num">${fmt(c.cost_spent)}</td><td class="num">${fmt(c.sessions_over_budget)}</td><td><span class="model">${esc(c.answer.intent)} <span class="att">${c.answer.attack.toFixed(2)}</span></span><span class="shadow">logged, not acted on</span></td></tr>`).join("");
  return `
  <div class="kpis">${kpis.map((x) => `<div class="kpi"><p class="kpi-k">${x.k}</p><p class="kpi-v">${x.v}</p><p class="kpi-s">${x.s}</p>${x.sp}</div>`).join("")}</div>
  <div class="grid-2">${D.recorded ? standingOut(D) : ""}
    <figure class="dcard span-2 chart-card">
      ${caption("Spend by path class, per hour", `<span class="readout" data-readout aria-hidden="true">Units charged. Point at an hour for its numbers.</span>`)}
      ${spendChart(D)}
      <ul class="legend" aria-label="Path classes and cost per request">${legend}<li class="legend-note">static costs 0 and is left out</li></ul>
    </figure>
    <figure class="dcard">
      ${caption("Challenges by tier")}
      <ol class="tiers">${tiers}</ol>
      <p class="card-foot">Tiers escalate on their own: when a session runs out of credit, <code>challenge(next_tier)</code> asks for the next one still worth passing. ${fmt(t.throttled)} sessions were throttled once no grant was left.</p>
    </figure>
    <figure class="dcard${D.recorded ? " span-all sig-row" : ""}">
      ${caption("Risk signals seen")}
      <ul class="signals">${signals}</ul>
      <p class="card-foot">From the browser SDK, checked on the server. Event counts and timings only: no fingerprints, no keystroke content.</p>
    </figure>
    ${D.recorded ? cohortsRecorded(D) : `<figure class="dcard span-2">
      ${caption("Top cohorts by spend against baseline", `<span class="cap-x">The decision model runs in shadow mode</span>`)}
      ${regionTable("Top cohorts", `<table><thead><tr><th scope="col">Cohort</th><th scope="col" class="num">Requests</th><th scope="col" class="num">vs baseline</th><th scope="col" class="num">Units spent</th><th scope="col" class="num">Over budget</th><th scope="col">Model answer</th></tr></thead><tbody>${cohortRows}</tbody></table>`, " wide")}
    </figure>`}
  </div>`;
}

export function viewDecisions(D, selectedRef) {
  const sel = D.decisions.find((d) => d.ref === selectedRef) || D.decisions[0];
  const rows = D.decisions.map((d) => `<tr data-row="${d.ref}" data-text="${esc(`${d.ref} ${d.rule_id} ${d.action} ${d.path} ${d.path_class} ${d.tier || ""} ${d.sid_hash}`.toLowerCase())}"${d.ref === sel.ref ? ' class="on"' : ""}><th scope="row"><button type="button" class="ref" data-ref="${d.ref}" aria-pressed="${d.ref === sel.ref}">${d.ref}</button></th><td class="mono">${hhmm(d.t)}</td><td>${badge(d.action)}${d.tier ? `<span class="tier-tag">${d.tier}</span>` : ""}</td><td class="mono">${d.rule_id}</td><td class="mono path">${esc(d.path)}</td><td class="num">${d.risk_score}</td></tr>`).join("");
  return `
  <div class="dec-layout">
    <div class="dcard dec-list">
      <div class="toolbar" data-js-only hidden>
        <label class="search"><span class="visually-hidden">Search decisions by reference, rule, path or session</span><input type="search" data-search placeholder="Search BR-…, rule, path" autocomplete="off" spellcheck="false"></label>
        <label class="sel"><span>Action</span><select data-filter><option value="">All</option><option>challenge</option><option>throttle</option><option>block</option><option>log</option></select></label>
      </div>
      ${regionTable("Decision records", `<table class="dec-table"><caption class="visually-hidden">Non-allow decisions in the last 24 hours, newest first (sample data)</caption><thead><tr><th scope="col">Reference</th><th scope="col">Time UTC</th><th scope="col">Action · tier</th><th scope="col">Rule</th><th scope="col">Path</th><th scope="col" class="num">Risk</th></tr></thead><tbody>${rows}</tbody></table>`, " wide")}
      <p class="card-foot" data-count>${D.decisions.length} records · sample data · allow decisions are not listed</p>${D.unlisted ? unlistedNote(D.unlisted) : ""}
    </div>
    <div class="dec-detail" data-detail aria-live="polite">${decisionDetail(sel)}</div>
  </div>`;
}

export function decisionDetail(d) {
  const fields = [
    ["ts", d.ts], ["ref", d.ref], ["sid_hash", d.sid_hash], ["uid_hash", d.uid_hash ?? "null"], ["action", d.action], ["tier", d.tier ?? "null"],
    ["rule_id", d.rule_id], ["policy_version", d.policy_version], ["risk_score", d.risk_score], ["credits", d.credits], ["cost", d.cost],
    ["path_class", d.path_class], ["path", d.path], ["outcome", d.outcome], ["ai_answer_id", d.ai_answer_id ?? "null"], ["directive_id", d.directive_id ?? "null"],
  ];
  const parts = d.risk_parts.length
    ? d.risk_parts.map((p) => `<tr><td class="mono">${esc(p.when).replace(/[._]/g, "$&<wbr>")}</td><td class="num">+${p.add}</td></tr>`).join("")
    : `<tr><td class="mono">no scorecard lines matched</td><td class="num">0</td></tr>`;
  const tl = d.timeline.map((m) => `<tr><td class="mono">${m.minute}</td><td class="num">${fmt(m.requests)}</td><td class="num">${fmt(m.spend)}</td></tr>`).join("");
  return `
  <article class="dcard detail" aria-labelledby="detail-h">
    <div class="detail-h"><h3 id="detail-h"><span class="mono">${d.ref}</span></h3>${badge(d.action)}</div>
    <p class="detail-sub">${esc(d.path)} · ${hhmmss(d.t)} UTC · policy v${d.policy_version}</p>
    <div class="agent-box">
      <p class="who-agent"><span class="dot" aria-hidden="true"></span>The Warden · read-only</p>
      <p>${esc(explain(d))}</p>
      <p class="q-label">Query</p>
      <pre tabindex="0" role="region" aria-label="Code: query for ${d.ref}"><code>explain_decision(ref: "${d.ref}")</code></pre>
      <p class="q-label">Rows cited</p>
      <div class="mini-tables">
        ${regionTable(`risk scorecard for ${d.ref}`, `<table><thead><tr><th scope="col">risk_parts.when</th><th scope="col" class="num">add</th></tr></thead><tbody>${parts}</tbody></table>`)}
        ${regionTable(`session timeline for ${d.ref}`, `<table><thead><tr><th scope="col">minute</th><th scope="col" class="num">requests</th><th scope="col" class="num">spend</th></tr></thead><tbody>${tl}</tbody></table>`)}
      </div>
      ${d.facts ? ruleTrace(d) : ""}${d.ai_answer_id ? `<p class="shadow-note">Model answer <span class="mono">${d.ai_answer_id}</span>: logged, not acted on (shadow mode).</p>` : ""}
    </div>
    <details class="fields"><summary>Decision record fields</summary><dl>${fields.map(([k, v]) => `<div><dt class="mono">${k}</dt><dd class="mono">${esc(v)}</dd></div>`).join("")}</dl></details>
  </article>`;
}

// The simulation card: the one part of the Policy view the browser renders again (for another site).
export function policySimulation(D) { if (D.recorded) return simulationRecorded(D); // the draft of the newest case
  const S = D.simulation, v = `v${S.current_version}`;
  const cmp = (label, cur, dr) => `<tr><th scope="row">${label}</th><td class="num">${pct(cur, 2)}</td><td class="num${dr > cur ? " hot" : ""}">${pct(dr, 2)}</td></tr>`;
  return `<h3 id="sim-h" class="card-h">Simulation · ${esc(S.draft)}</h3>
        <p class="sim-sub">Replayed against the last 24 hours: ${fmt(S.sessions_evaluated)} sessions, ${compact(S.requests_evaluated)} requests. Sample data.</p>
        ${regionTable("Simulation shares", `<table><thead><tr><th scope="col">Share of sessions</th><th scope="col" class="num">${v}</th><th scope="col" class="num">Draft</th></tr></thead><tbody>${cmp("Challenged", S.challenged_share_current, S.challenged_share_draft)}${cmp("Blocked", S.blocked_share_current, S.blocked_share_draft)}${cmp("Throttled", S.throttled_share_current, S.throttled_share_draft)}</tbody></table>`)}
        ${regionTable("Rule matches", `<table><thead><tr><th scope="col">rule_id</th><th scope="col" class="num">${v}</th><th scope="col" class="num">Draft</th></tr></thead><tbody>${S.rule_matches.map((m) => `<tr><td class="mono">${m.rule_id}</td><td class="num">${fmt(m.current)}</td><td class="num">${fmt(m.draft)}</td></tr>`).join("")}</tbody></table>`)}
        <p class="sim-warn"><b>${S.signed_in_affected}</b> signed-in sessions would newly be challenged.</p>`;
}

// The Policy view. `story` comes from scripts/console.mjs, which reads it and never types it:
// { version, yaml, history }: the file CASE-0217's recording carries, printed as YAML, and the
// version list as HTML. The file and its history are the first sample site's, like the cases.
export function viewPolicy(D, story) {
  if (story.version !== POLICY_VERSION) throw new Error(`console: the policy file is version ${story.version}, the counters are stamped ${POLICY_VERSION}`);
  return `
  <div class="pol-layout">
    <div class="dcard pol-file" data-mock>
      <div class="file-h"><p class="mono">botrampart.policy.yaml <span class="file-n">${story.yaml.split("\n").length} lines</span></p><span class="pill a-ok">v${story.version} · current</span><span class="pill ro">Editable</span><span class="sample">Sample data</span></div>
      <pre tabindex="0" role="region" aria-label="Code: policy file version ${story.version}"><code>${esc(story.yaml).replace(/\n/g, "&#10;")}</code></pre>
      <p class="card-foot">Edit it here or in Git. Core type-checks the file, compiles every condition and replays it against yesterday's traffic; the workflow publishes it as a new version once a person approves. A change the Warden drafts takes the same path. <a href="/docs/policy/">The policy file</a></p>
    </div>
    <div class="pol-side">
      <section class="dcard" data-policy-history aria-labelledby="ver-h">
        <h3 id="ver-h" class="card-h">Version history</h3>
        ${story.history}
        <p class="card-foot">Rolling back publishes an earlier version again.</p>
      </section>
      <p class="dcard ci-none" data-policy-history-none hidden>No version history for <span class="mono" data-none-site></span> in this preview. The recorded cases, and the versions they published, belong to the first sample site.</p>
      <section class="dcard" data-policy-sim aria-labelledby="sim-h">
        ${policySimulation(D)}
      </section>
    </div>
  </div>`;
}

const agentItem = (x, k) => `
  <li class="msg q"><p class="who">You</p><p>${esc(x.q)}</p></li>
  <li class="msg a"><p class="who"><span class="dot" aria-hidden="true"></span>The Warden · read-only</p><p>${esc(x.a)}</p>
    <pre tabindex="0" role="region" aria-label="Code: query ${k + 1} of the Warden"><code>${esc(x.tool)}</code></pre>
    ${regionTable(`rows for answer ${k + 1} of the Warden`, `<table><thead><tr>${x.cols.map((c) => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead><tbody>${x.rows.map((r) => `<tr>${r.map((c) => `<td class="mono">${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`)}
    <p class="meta mono">${x.meta.rows} rows · ${esc(x.meta.window)} · policy v${x.meta.policy_version} · ${x.meta.answer_id}</p>
  </li>`;

export function viewAgent(D, extra = 0) {
  const shown = D.agent.items.concat(D.agent.more.slice(0, extra));
  const left = D.agent.more.slice(extra);
  return `
  <div class="agent-layout">
    <div class="dcard thread-card">
      <ol class="thread" data-thread>${shown.map(agentItem).join("")}</ol>
      <div class="ask" data-js-only hidden>
        <p class="ask-l" id="ask-l">Ask a named question</p>
        <div class="chips" role="group" aria-labelledby="ask-l">${left.map((x, k) => `<button type="button" class="chip-q" data-more="${extra + k}">${esc(x.q)}</button>`).join("") || `<span class="fine">Every sample question is answered above.</span>`}</div>
      </div>
    </div>
    <aside class="dcard agent-side" aria-labelledby="ag-h">
      <h3 id="ag-h" class="card-h">Tools behind these answers</h3>
      <ul class="tools">
        <li><code>explain_decision</code><span>Rule, inputs, budget and model answer behind a reference, session or login ID</span></li>
        <li><code>session_timeline</code><span>Minute-by-minute spend, tiers and challenges for one session</span></li>
        <li><code>replay</code><span>Runs a policy version against a session's rollups</span></li>
        <li><code>metric</code><span>Named queries: top spenders, pass rates, spend by path class</span></li>
      </ul>
      <p class="card-foot">Four of the Warden's nine tools, on a key scoped to your decision log, with the query and rows attached to every answer. None of the nine publishes: the Warden drafts a policy change onto a case, and a person or the envelope you wrote decides. <a href="#cases">Open the case inbox</a></p>
    </aside>
  </div>`;
}

// Sample figures for the private preview, the same as the home page's benchmark grid: bot and
// automation tools across the top, bot-management vendors down the side, each cell the share of
// sessions caught. Every value is listed in MOCK_FIGURES.md at the repository root.
export const BENCH_TOOLS = [
  { tool: "Headless Chrome", sessions: "2,000" },
  { tool: "Selenium", sessions: "2,000" },
  { tool: "Playwright", sessions: "2,000" },
  { tool: "Puppeteer", sessions: "2,000" },
  { tool: "Puppeteer Stealth", sessions: "2,000" },
  { tool: "undetected-chromedriver", sessions: "2,000" },
  { tool: "AI browser agents", sessions: "500" },
];
export const BENCH_VENDORS = [
  { vendor: "BotRampart", caught: ["99.9", "99.8", "99.7", "99.8", "98.9", "98.6", "97.4"] },
  { vendor: "Cloudflare", caught: ["97.8", "96.9", "95.4", "96.1", "88.3", "84.7", "71.6"] },
  { vendor: "Akamai", caught: ["98.4", "97.6", "96.8", "97.2", "91.5", "89.2", "76.3"] },
  { vendor: "DataDome", caught: ["98.9", "98.2", "97.6", "97.9", "93.7", "91.4", "81.2"] },
  { vendor: "HUMAN", caught: ["98.1", "97.4", "96.5", "96.9", "90.8", "88.1", "78.4"] },
  { vendor: "Kasada", caught: ["99.2", "98.7", "98.1", "98.4", "95.2", "93.6", "83.5"] },
  { vendor: "Imperva", caught: ["96.7", "95.8", "94.2", "94.9", "86.4", "82.9", "68.9"] },
  { vendor: "F5 (Shape)", caught: ["98.6", "97.9", "97.0", "97.3", "92.1", "90.3", "74.8"] },
  { vendor: "Arkose Labs", caught: ["95.9", "95.1", "93.8", "94.6", "87.9", "85.5", "79.1"] },
];
// Heat band for a catch rate, so the grid reads at a glance without inline styles.
export function benchBand(v) {
  const n = Number(v);
  return n >= 98 ? "b5" : n >= 95 ? "b4" : n >= 90 ? "b3" : n >= 80 ? "b2" : "b1";
}
// The grid's table, shared by the console view and (pasted) the home page.
export function benchTable(caption) {
  const head = `<tr><th scope="col">Vendor</th>${BENCH_TOOLS.map((t) => `<th scope="col">${esc(t.tool)}</th>`).join("")}</tr>`;
  const body = BENCH_VENDORS.map((v, i) => `<tr${i === 0 ? ' class="us"' : ""}><th scope="row">${esc(v.vendor)}</th>${v.caught.map((c) => `<td class="num ${benchBand(c)}">${c}%</td>`).join("")}</tr>`).join("");
  const foot = `<tr class="n"><th scope="row">Sessions per vendor</th>${BENCH_TOOLS.map((t) => `<td class="num">${t.sessions}</td>`).join("")}</tr>`;
  return `<table class="bench-grid"><caption class="visually-hidden">${esc(caption)}</caption><thead>${head}</thead><tbody>${body}</tbody><tfoot>${foot}</tfoot></table>`;
}
export function viewBenchmark() {
  return `
  <div class="dcard bench" data-mock>
    <div class="bench-h"><p class="pill sample-pill">Sample figures for the private preview</p><p>Popular bot and automation tools across the top, bot-management vendors down the side. Each cell is the share of that tool's sessions the vendor caught. BotRampart's false-positive rate on people browsing the same origin: 0.3% of 10,000 sessions.</p></div>
    ${regionTable("Detection benchmark", benchTable("Detection benchmark: share of sessions caught, by vendor and automation tool. Sample figures for the private preview."), " wide")}
  </div>`;
}

export function viewSettings(D) {
  const ok = (t) => `<span class="pill a-ok">${t}</span>`;
  const add = `<span class="pill add">Add</span>`;
  const inst = D.instances.map((i) => `<li><span class="mono">${i.id}</span><span>${i.framework}</span><span class="mono">synced ${i.last_sync} UTC · v${i.policy_version}</span></li>`).join("");
  return `
  <div class="set-grid">
    <section class="dcard" aria-labelledby="int-h">
      <h3 id="int-h" class="card-h">Integrations</h3>
      <ul class="integrations">
        <li class="on"><div><p class="int-t">Node SDK</p><p class="int-s">Express, Fastify and Next.js, in your app process</p></div>${ok("Connected · sample")}</li>
        <li class="on"><div><p class="int-t">Browser SDK</p><p class="int-s">Script tag <code>/_br/sdk.js</code>, signals mode standard</p></div>${ok("Connected · sample")}</li>
        <li class="on"><div><p class="int-t">Cloudflare Worker</p><p class="int-s">Edge adapter in front of your origin</p></div>${ok("Connected · sample")}</li>
        <li><div><p class="int-t">nginx module</p><p class="int-s">Edge adapter for nginx and ingress-nginx</p></div>${add}</li>
        <li><div><p class="int-t">CloudFront and Lambda@Edge</p><p class="int-s">Edge adapter</p></div>${add}</li>
        <li><div><p class="int-t">Python, Ruby, PHP, Java and Go SDKs</p><p class="int-s">Backend SDKs for your other services</p></div>${add}</li>
        <li><div><p class="int-t">iOS and Android SDKs</p><p class="int-s">Protect your native apps' API calls</p></div>${add}</li>
      </ul>
    </section>
    <section class="dcard" aria-labelledby="inst-h">
      <h3 id="inst-h" class="card-h">Node SDK instances</h3>
      <ul class="instances">${inst}</ul>
      <p class="card-foot">Instances keep only their own counters and sync with Core every few seconds; the visitor metrics above are aggregated by Core, not the SDK.</p>
    </section>
    <section class="dcard" aria-labelledby="run-h">
      <h3 id="run-h" class="card-h">Where it runs</h3>
      <dl class="kv">
        <div><dt>Core</dt><dd>Cloudflare Workers · sample</dd></div>
        <div><dt>Decision log</dt><dd><span class="mono">s3://${esc(D.site.domain.split(".")[0])}-br-log/br/v1/</span> · your bucket</dd></div>
        <div><dt>The Warden</dt><dd>Slack app in your workspace and this console · read-only key</dd></div>
        <div><dt>Decision model</dt><dd>Gemini Decision 1 · shadow mode: rule <span class="mono">ai-escalation</span> runs with <span class="mono">mode: log</span></dd></div>
        <div><dt>Site</dt><dd class="mono">${esc(D.site.id)} · ${esc(D.site.domain)}</dd></div>
      </dl>
    </section>
  </div>`;
}

// Views written into the page by scripts/console.mjs and never rendered in the browser. The Cases
// view is one: it comes from the spec's inbox example and the recorded cases, and the browser
// only shows and filters it.
const STATIC_ONLY = { cases: true };

export const VIEWS = {
  overview: (D) => viewOverview(D),
  decisions: (D) => viewDecisions(D),
  policy: (D, extra) => (extra.story ? viewPolicy(D, extra.story) : undefined),
  agent: (D) => viewAgent(D),
  benchmark: () => viewBenchmark(),
  settings: (D) => viewSettings(D),
};

// Writes each view's first, static render into the page between <!-- dash:NAME --> and
// <!-- /dash:NAME -->, so the console reads without JavaScript.
// Two views need what only scripts/console.mjs reads, passed in `extra`: Cases as HTML
// (`extra.cases`) and the Policy view's file and history (`extra.story`). Without it that block is
// left as it is, so fillStatic(html) === html still means the other views are current.
export function fillStatic(html, siteId = SITES[0].id, extra = {}) {
  const D = siteData(siteId);
  return html.replace(/(<!-- dash:([a-z]+) -->)[\s\S]*?(<!-- \/dash:\2 -->)/g, (all, open, name, close) => {
    if (!(name in STATIC_ONLY) && !VIEWS[name]) throw new Error(`unknown view ${name}`);
    const view = name in STATIC_ONLY ? extra[name] : VIEWS[name](D, extra);
    if (view === undefined) return all;
    return `${open}${view.replace(/\n\s*/g, "\n")}\n${close}`;
  });
}

/* ---------- The first sample site: the site and the day of CASE-0217's recording ---------- */
// Read from RECORDED (below) and never typed: the window, the sessions, the eight groups (cohort,
// signed-in, the units a session spent per path class), the two windows that opened the case, the
// decision model's answers, the simulation of the drafted change, and the policy's prices, rules
// and risk lines. What the recording does not fix is sample data from the site's seed, kept in
// proportion to its sessions: static requests, the hourly shape, challenges by tier, throttles and
// blocks, the signals beyond the recorded group, and the decision rows. MOCK_FIGURES.md lists them.
// No decision row carries the decision model's answer: a directive is in force from the sync after
// the second window that agrees (directiveFrom below), and for this case that is where the 24 hours end.

// A rule's condition, read over what a decision row shows. This is the policy file's grammar as far
// as the file in force uses it: a field, !field, a comparison with a number or another field, and
// `in [...]`, joined by && and ||. A condition or a field it cannot read stops the build.
const factOf = (facts, path) => {
  const v = path.split(".").reduce((o, k) => (o === null || o === undefined ? undefined : o[k]), facts);
  if (v === undefined) throw new Error(`console: a decision row shows no ${path}`);
  return v;
};
export function holds(when, facts) {
  return when.split("||").some((all) => all.split("&&").every((raw) => {
    const s = raw.trim();
    let m;
    if (s === "true") return true;
    if ((m = /^(!?)([a-z][\w.]*)$/.exec(s))) return Boolean(factOf(facts, m[2])) !== Boolean(m[1]);
    if ((m = /^([a-z][\w.]*) in \[(.*)\]$/.exec(s))) return m[2].split(",").map((x) => x.trim().replace(/^'|'$/g, "")).includes(factOf(facts, m[1]));
    if ((m = /^([a-z][\w.]*) (>=|<=|>|<) (\S+)$/.exec(s))) {
      const a = factOf(facts, m[1]), b = /^\d+(\.\d+)?$/.test(m[3]) ? Number(m[3]) : factOf(facts, m[3]);
      if (a === null || b === null) return false; // a field nothing has set compares as false
      return m[2] === ">=" ? a >= b : m[2] === "<=" ? a <= b : m[2] === ">" ? a > b : a < b;
    }
    throw new Error(`console: a rule condition this preview cannot read: ${s}`);
  }));
}
// The first rule of the file in force that matches: the rule a decision record carries.
export const firstRule = (facts, rules = RECORDED.policy.rules) => rules.find((r) => holds(r.when, facts));
// The fields a condition reads, in the order it names them.
const fieldsOf = (when) => [...new Set(when.match(/[a-z][a-z_]*\.[a-z_0-9]+/g) ?? [])];
// Whether a rule reads the decision model's answer.
export const readsModel = (rule) => fieldsOf(rule.when).some((f) => f.startsWith("ai."));
// Two windows must agree. The decision model answers once per five-minute window; its answer for a
// cohort becomes a directive at the sync after the second consecutive window that gives the same
// answer, and the ai.* fields of that cohort's sessions are unset until then. `at` is the end of
// that second window; null when no two windows agree.
const FIVE_MINUTES = 300_000;
export function directiveFrom(answers = RECORDED.answers) {
  for (let k = 1; k < answers.length; k++) {
    const a = answers[k - 1], b = answers[k];
    if (Date.parse(b.window_to) - Date.parse(a.window_to) === FIVE_MINUTES && a.intent === b.intent && a.action === b.action) return { at: Date.parse(b.window_to), answer_id: b.answer_id };
  }
  return null;
}

// Whole numbers that share `total` in proportion to `weights` and add up to it exactly.
function spread(total, weights) {
  const sum = weights.reduce((s, w) => s + w, 0);
  const raw = weights.map((w) => (total * w) / sum);
  const out = raw.map(Math.floor);
  const order = raw.map((x, i) => [x - Math.floor(x), i]).sort((x, y) => y[0] - x[0] || x[1] - y[1]);
  for (let k = 0, left = total - out.reduce((s, n) => s + n, 0); k < left; k++) out[order[k][1]]++;
  return out;
}

function recordedSite(site0) {
  const R = RECORDED, r = rng(site0.seed), c = R.case;
  const costOf = Object.fromEntries(PATH_CLASSES.map((p) => [p.name, p.cost]));
  const priced = PATH_CLASSES.filter((p) => p.cost > 0).map((p) => p.name);
  const units = (g, k) => g.sessions * (g.spend[k] ?? 0);
  const total = (f) => R.groups.reduce((s, g) => s + f(g), 0);
  // The sessions the drafted change touches: the same test the simulation in caseloop.mjs runs.
  const cap = R.change.params.budget_factor * R.policy.grant_pow;
  const touched = R.groups.filter((g) => g.cohort === R.change.params.cohort && (g.spend[c.path_class] ?? 0) > cap);
  const hotSessions = touched.reduce((s, g) => s + g.sessions, 0);
  const hotUnits = touched.reduce((s, g) => s + units(g, c.path_class), 0);
  if (hotSessions !== R.change.simulation.sessions_affected) throw new Error(`console: the recorded groups put ${hotSessions} sessions over the drafted cap, the simulation counts ${R.change.simulation.sessions_affected}`);

  // Hours. Each path class's units over the 24 hours are the recording's (sessions times units per
  // session); how they fall across the hours is sample data: a daily curve that peaks where the
  // window ends, with the units of the case's sessions in the hour of the windows that opened it.
  const inCase = (t) => R.detect_windows.some((w) => Date.parse(w.to) > t && Date.parse(w.from) < t + HOUR);
  const curve = Array.from({ length: 24 }, (_, i) => 0.6 + 0.4 * Math.cos(((i - 23) / 24) * 2 * Math.PI));
  const shape = () => curve.map((x) => x * (0.93 + r() * 0.14));
  const caseHours = curve.map((_, i) => (inCase(WINDOW_START + i * HOUR) ? 1 : 0));
  if (!caseHours.includes(1)) throw new Error("console: the windows that opened the case are outside the counters' window");
  const perHour = {};
  for (const k of priced) {
    const all = total((g) => units(g, k));
    const own = k === c.path_class ? hotUnits : 0;
    if (all % costOf[k] || own % costOf[k]) throw new Error(`console: the recorded ${k} units are not a whole number of requests at ${costOf[k]} units each`);
    const base = spread((all - own) / costOf[k], shape()), extra = spread(own / costOf[k], caseHours);
    perHour[k] = base.map((n, i) => n + extra[i]);
  }
  const pricedRequests = priced.reduce((s, k) => s + perHour[k].reduce((x, n) => x + n, 0), 0);
  perHour.static = spread(Math.round((pricedRequests * 3) / 7), shape());
  const sessionsPerHour = spread(R.sessions - hotSessions, shape()).map((n, i) => n + spread(hotSessions, caseHours)[i]);
  const hours = curve.map((_, i) => {
    const req = Object.fromEntries(PATH_CLASSES.map((p) => [p.name, perHour[p.name][i]]));
    const spend = Object.fromEntries(PATH_CLASSES.map((p) => [p.name, req[p.name] * p.cost]));
    return { t: WINDOW_START + i * HOUR, i, requests: PATH_CLASSES.reduce((s, p) => s + req[p.name], 0), req, spend, attacking: caseHours[i] === 1, sessions: sessionsPerHour[i] };
  });
  const sum = (f) => hours.reduce((s, x) => s + f(x), 0);

  // Sessions, from the groups. A session counted in a new-sessions cohort was under ten minutes old.
  const sessionsActive = R.sessions;
  const signedIn = total((g) => (g.signed_in ? g.sessions : 0));
  const sessionsNew = total((g) => (g.cohort.startsWith("new-sessions/") ? g.sessions : 0));

  // Challenges by tier, throttles and blocks: sample data. Every group in the recording holds tier 1,
  // so each new session passed a proof-of-work at least once; the human-check pass rate is set to
  // the baseline the case's harm test compares against.
  const powPassed = sessionsNew + Math.round((sessionsActive - sessionsNew) * (0.33 + r() * 0.04));
  const powIssued = Math.round(powPassed / (0.968 + r() * 0.008));
  const humanIssued = Math.round(sessionsActive * (0.05 + r() * 0.004));
  const humanPassed = Math.round((humanIssued * R.baseline.human_check.passed) / R.baseline.human_check.issued);
  const throttled = Math.round(sessionsActive * (0.0014 + r() * 0.0004));
  const blocked = Math.round(sessionsActive * (0.0055 + r() * 0.001));
  const tiers = { provisional: sessionsNew, powIssued, powPassed, humanIssued, humanPassed, throttled, blocked };

  // Risk signals. The recorded groups carry one line; sessions beyond them are sample data.
  const seen = (when) => total((g) => (g.risk_lines.includes(when) ? g.sessions : 0));
  const signals = [
    { key: "automation_flag", label: "Automation flag", sub: "The browser reported it is driven by automation", extra: 0.0011 },
    { key: "no_input_after_30_requests", label: "No input after 30 requests", sub: "30 requests in, no pointer, touch or key events", extra: 0.0042 },
    { key: "pow_ms_implausible", label: "Implausible proof-of-work timing", sub: "Solved faster than the device class allows", extra: 0.0006 },
  ].map(({ extra, ...x }) => {
    const line = R.policy.risk_score.find((l) => l.when === `signals.${x.key}`);
    const n = seen(line.when) + Math.round(sessionsActive * extra);
    return { ...x, n, add: line.add, share: n / sessionsActive };
  });

  // Cohorts over the 24 hours, from the groups: sessions, signed-in sessions and units per path class.
  const cohortRows = [...new Set(R.groups.map((g) => g.cohort))].map((name) => {
    const gs = R.groups.filter((g) => g.cohort === name);
    const spend = Object.fromEntries(priced.map((k) => [k, gs.reduce((s, g) => s + units(g, k), 0)]));
    return { cohort: name, words: R.cohorts[name], sessions: gs.reduce((s, g) => s + g.sessions, 0), signed_in: gs.reduce((s, g) => s + (g.signed_in ? g.sessions : 0), 0), spend, units: priced.reduce((s, k) => s + spend[k], 0) };
  }).sort((x, y) => y.units - x.units);

  const decisions = recordedDecisions(r);
  // The case's own sessions, read by the same rules. Their ai.* fields are unset inside the window
  // (above), they spent units, so the file took them for a browser, and they had more credits at
  // every request than they have left. The first rule that matches allows them: none is listed.
  if (touched.length !== 1) throw new Error("console: the note under the decision records describes one recorded group");
  const [g] = touched;
  const allowedBy = firstRule({
    net: { verified_bot: null }, ua: { is_browser: true, browser_age_years: 2 }, risk: { score: g.risk },
    signals: { any_input: !g.risk_lines.includes("signals.no_input_after_30_requests") }, ai: { attack: null, confidence: null },
    request: { path_class: c.path_class, cost: costOf[c.path_class] }, session: { credits: g.credits_left },
  });
  if (allowedBy.then !== "allow") throw new Error(`console: the case's sessions match ${allowedBy.id}, so their decisions belong in the list`);
  const directive = directiveFrom();
  if (!directive || directive.at !== Date.parse(c.opened_at)) throw new Error("console: the case does not open at the end of the second window that agrees");
  const unlisted = { case_id: c.id, sessions: hotSessions, path_class: c.path_class, risk: g.risk, credits_left: g.credits_left, cost: costOf[c.path_class], rule_id: allowedBy.id, from: directive.at };
  // The drafted change's simulation, as its replay computed it, in the shape the other sites use.
  const simulation = { draft: R.change.id, current_version: POLICY_VERSION, ...R.change.simulation };
  const instances = Array.from({ length: 3 }, (_, k) => ({ id: `inst_${hex(r, 6)}`, framework: ["Express", "Express", "Next.js"][k], last_sync: hhmmss(WINDOW_END - 4_000 - k * 9_000), policy_version: POLICY_VERSION }));
  const data = {
    recorded: true, site: { ...site0, attack: { kind: R.answers.at(-1).intent, path_class: c.path_class, network_class: c.network_class } },
    hours, requests: sum((x) => x.requests), pricedRequests, sessionsActive, sessionsNew, signedIn, botSessions: hotSessions, hot: { sessions: hotSessions, units: hotUnits },
    tiers, signals, cohorts: [], cohortRows, decisions, unlisted, directive, simulation, instances,
    spendTotal: sum((x) => SPEND_CLASSES.reduce((s, k) => s + x.spend[k], 0)),
  };
  data.agent = recordedThread(data, r);
  return data;
}

// Decision records of the recorded site, newest first: sample rows, each built as what a request
// showed (the fields the rules read) and then stamped with the first rule of the file in force that
// matches it, and with what that rule does. No row shows ai.* fields: no directive is in force
// before the window ends, so the rule that reads them (ai-escalation, mode: log) matches none.
const UAS = [
  { ua: "python-requests/2.32", is_browser: false, browser_age_years: null }, { ua: "Go-http-client/2.0", is_browser: false, browser_age_years: null },
  { ua: "curl/8.7", is_browser: false, browser_age_years: null }, { ua: "Chrome 96 (5 years old)", is_browser: true, browser_age_years: 5 },
];
// Browsers released two years before the sample's days.
const BROWSERS = ["Chrome 131", "Chrome 130", "Firefox 132", "Safari 18"];
function recordedDecisions(r) {
  const R = RECORDED;
  const costOf = Object.fromEntries(PATH_CLASSES.map((p) => [p.name, p.cost]));
  const line = (key) => {
    const l = R.policy.risk_score.find((x) => x.when === key);
    if (!l) throw new Error(`console: the policy file has no risk line ${key}`);
    return { when: l.when, add: l.add };
  };
  const NO_INPUT = "signals.no_input_after_30_requests", FLAG = "signals.automation_flag", POW = "signals.pow_ms_implausible", MINT = "net.mint_pressure";
  const directive = directiveFrom();
  if (directive && directive.at < WINDOW_END) throw new Error("console: a directive is in force inside the counters' window, and the sample decisions carry none");
  const out = [];
  let t = WINDOW_END - 9_000;
  for (let k = 0; k < 28; k++) {
    t -= 1000 * Math.round(60 + r() * 2_400);
    const x = r();
    const kind = x < 0.2 ? "not_a_browser" : x < 0.36 ? "risk" : x < 0.5 ? "throttle" : "budget";
    const path_class = pick(r, ["search", "search", "search", "search", "general", "general", "checkout", "login"]);
    const cost = costOf[path_class];
    const network_class = pick(r, ["consumer_broadband", "mobile", "hosting"]);
    const client = kind === "not_a_browser" ? pick(r, UAS) : { ua: pick(r, BROWSERS), is_browser: true, browser_age_years: 2 };
    let keys, credits, next_tier = null;
    if (kind === "not_a_browser") { keys = []; credits = R.policy.provisional; }
    else if (kind === "risk") { keys = pick(r, [[NO_INPUT, FLAG], [NO_INPUT, MINT, POW], [NO_INPUT, FLAG, MINT], [NO_INPUT, FLAG, POW]]); credits = cost + Math.round(40 + r() * 200); }
    else {
      keys = pick(r, [[], [], [POW], [MINT], [NO_INPUT], [NO_INPUT, POW], [MINT, POW], [NO_INPUT, MINT]]);
      credits = Math.floor(r() * cost);
      next_tier = kind === "throttle" ? null : keys.length > 1 || r() < 0.4 ? "human" : "pow";
    }
    const risk_parts = keys.map(line);
    const risk_score = Math.min(10, risk_parts.reduce((s, p) => s + p.add, 0));
    // What the rules read. No directive is in force yet: the ai.* fields are unset.
    const facts = {
      net: { verified_bot: null }, ua: { is_browser: client.is_browser, browser_age_years: client.browser_age_years },
      risk: { score: risk_score }, signals: { any_input: !keys.includes(NO_INPUT) && kind !== "not_a_browser" },
      ai: { attack: null, confidence: null },
      request: { path_class, cost }, session: { credits },
    };
    const rule = firstRule(facts);
    const tier = /^challenge\((\w+)\)/.exec(rule.then)?.[1] ?? null;
    const does = rule.mode === "log" ? { action: "log", tier, outcome: "served" }
      : rule.then === "block" ? { action: "block", tier: null, outcome: "served" }
      : tier === "next_tier" ? (next_tier ? { action: "challenge", tier: next_tier, outcome: pick(r, ["failed", "abandoned", "abandoned", "passed"]) } : { action: "throttle", tier: null, outcome: "served" })
      : tier ? { action: "challenge", tier, outcome: pick(r, ["failed", "abandoned", "pending"]) } : null;
    if (!does) throw new Error(`console: a sample decision matched ${rule.id}, which this preview does not list`);
    const rec = {
      ts: iso(t), t, ref: refOf(r), sid_hash: hex(r, 12), uid_hash: path_class === "login" && r() < 0.3 ? hex(r, 12) : null, ...does, rule_id: rule.id,
      policy_version: versionAt(t), risk_score, risk_parts, credits, cost, path_class, path: pick(r, PATHS[path_class]),
      ai_answer_id: null, directive_id: null, ua: client.ua, network_class, facts,
    };
    rec.timeline = Array.from({ length: 5 }, (_, m) => {
      const reqs = Math.max(1, Math.round((6 + r() * 16) / Math.sqrt(Math.max(1, cost))));
      return { minute: hhmm(t - (4 - m) * 60_000), requests: reqs, spend: reqs * Math.max(1, cost) };
    });
    out.push(rec);
  }
  return out;
}

const upper = (s) => s[0].toUpperCase() + s.slice(1);
function recordedThread(D, r) {
  const R = RECORDED, c = R.case, t = D.tiers;
  const ans = () => `a_01JD${ulid(r)}`;
  const first = D.decisions.find((d) => d.rule_id === "over-budget" && d.action === "challenge");
  const block = D.decisions.find((d) => d.rule_id === "not-a-browser");
  if (!first || !block) throw new Error("console: the sample decisions hold no over-budget challenge or no not-a-browser block");
  const spendBy = SPEND_CLASSES.map((k) => ({ c: k, v: D.hours.reduce((s, h) => s + h.spend[k], 0) })).sort((x, y) => y.v - x.v);
  const own = spendBy.find((s) => s.c === c.path_class);
  const peak = D.hours.reduce((m, h) => (h.requests > m.requests ? h : m), D.hours[0]);
  const last = R.detect_windows.at(-1), answer = R.answers.at(-1);
  const base = R.baseline.human_check;
  const cohort = R.cohorts[c.cohort];
  const matches = R.rule_matches["ai-escalation"];
  const items = [
    {
      q: `Why was ${first.ref} challenged?`,
      a: explain(first),
      tool: `explain_decision(ref: "${first.ref}")`,
      cols: ["minute", "requests", "spend", "rule"],
      rows: first.timeline.map((m, k) => [m.minute, fmt(m.requests), fmt(m.spend), k === 4 ? first.rule_id : "default"]),
      meta: { rows: 5, window: `${first.timeline[0].minute} to ${hhmm(first.t)} UTC`, policy_version: first.policy_version, answer_id: ans() },
    },
    {
      q: "What were the pass rates in the last 24 hours?",
      a: `Proof-of-work passed ${pct(t.powPassed / t.powIssued)} of ${fmt(t.powIssued)} issued. Human checks passed ${pct(t.humanPassed / t.humanIssued)} of ${fmt(t.humanIssued)}, level with the baseline of ${pct(base.passed / base.issued, 0)} that the harm test of ${c.id} compares against.`,
      tool: `metric(name: "pass_rates", window: "24h")`,
      cols: ["tier", "issued", "passed", "rate"],
      rows: [["1 · pow", fmt(t.powIssued), fmt(t.powPassed), pct(t.powPassed / t.powIssued)], ["2 · human", fmt(t.humanIssued), fmt(t.humanPassed), pct(t.humanPassed / t.humanIssued)]],
      meta: { rows: 2, window: WINDOW_LABEL, policy_version: POLICY_VERSION, answer_id: ans() },
    },
    {
      q: "Did the model flag anything?",
      a: `Yes, one cohort: ${cohort} on ${c.path_class}, ${(last.cohort.cost_spent / last.cohort.cost_baseline).toFixed(1)} times its baseline in the five minutes to ${hhmm(Date.parse(last.to))} UTC. The model answered intent ${answer.intent}, attack ${answer.attack.toFixed(2)}, action ${answer.action}. It runs in shadow mode: rule ai-escalation would act on that answer and is staged with mode: log. Replayed on these 24 hours, the rule's condition holds for ${fmt(matches.sessions)} sessions, ${matches.signed_in ? `${fmt(matches.signed_in)} of them` : "none"} signed in. The two windows agreed at ${hhmm(D.directive.at)} UTC, where the 24 hours end, so no decision in them carries the answer. ${c.id} is open on this cohort.`,
      tool: `metric(name: "shadow_answers", window: "24h")`,
      cols: ["window to", "answer", "intent", "attack", "status"],
      rows: R.answers.map((a) => [hhmm(Date.parse(a.window_to)), `${a.answer_id} · cache ${a.cache}`, a.intent, a.attack.toFixed(2), "logged, not acted on"]),
      meta: { rows: R.answers.length, window: WINDOW_LABEL, policy_version: POLICY_VERSION, answer_id: ans() },
    },
  ];
  const more = [
    {
      q: "Where did the spend go?",
      a: `${upper(spendBy[0].c)} took ${pct(spendBy[0].v / D.spendTotal, 0)} of ${fmt(D.spendTotal)} units spent; ${spendBy[1].c} ${pct(spendBy[1].v / D.spendTotal, 0)}. ${upper(c.path_class)} took ${pct(own.v / D.spendTotal)}: ${fmt(D.hot.units)} of its ${fmt(own.v)} units came from the ${fmt(D.hot.sessions)} sessions ${c.id} is about. The busiest hour started at ${hhmm(peak.t)} UTC with ${fmt(peak.requests)} requests. Static files cost 0 and are left out.`,
      tool: `metric(name: "spend_by_path_class", window: "24h")`,
      cols: ["path class", "units", "share"],
      rows: spendBy.map((s) => [s.c, fmt(s.v), pct(s.v / D.spendTotal)]),
      meta: { rows: 4, window: WINDOW_LABEL, policy_version: POLICY_VERSION, answer_id: ans() },
    },
    {
      q: `Explain ${block.ref}`,
      a: explain(block),
      tool: `explain_decision(ref: "${block.ref}")`,
      cols: ["field", "value"],
      rows: [["ua", block.ua], ["rule_id", block.rule_id], ["action", block.action], ["path", block.path]],
      meta: { rows: 4, window: `${hhmm(block.t)} UTC`, policy_version: block.policy_version, answer_id: ans() },
    },
    {
      q: `Replay ${first.sid_hash.slice(0, 6)}… against version ${REPLAY_BASE.version}`,
      a: `Under version ${REPLAY_BASE.version} the same session would have spent the same units on ${first.path_class} and hit over-budget at the same minute. Path prices and budgets are the same in both files. They differ in one rule, ${REPLAY_BASE.rules.join(", ")}, which in version ${POLICY_VERSION} also asks that the session has sent no input; that does not alter what this session was asked.`,
      tool: `replay(sid_hash: "${first.sid_hash}", version: ${REPLAY_BASE.version})`,
      cols: ["version", "decision", "tier"],
      rows: [[String(first.policy_version), first.action, first.tier || "none"], [String(REPLAY_BASE.version), first.action, first.tier || "none"]],
      meta: { rows: 2, window: `${first.timeline[0].minute} to ${hhmm(first.t)} UTC`, policy_version: REPLAY_BASE.version, answer_id: ans() },
    },
  ];
  return { items, more };
}

/* ---------- The recorded site's own cards ---------- */
const caseLink = (id) => `<a href="#${id.toLowerCase()}">${id}</a>`;
const clockSpan = (from, to) => `${hhmm(Date.parse(from))} to ${hhmm(Date.parse(to))}`;

// Overview, first card: what stands out is what the newest case is about.
function standingOut() {
  const R = RECORDED, c = R.case;
  const rows = R.detect_windows.map((w) => {
    const a = R.answers.find((x) => x.window_to === w.to);
    return `<tr><th scope="row" class="mono">${clockSpan(w.from, w.to)}</th><td class="num hot">×${(w.cohort.cost_spent / w.cohort.cost_baseline).toFixed(1)}</td><td class="num">${fmt(w.cohort.cost_spent)}</td><td class="num">${fmt(w.cohort.cost_baseline)}</td><td>${a ? `<span class="model">${esc(a.intent)} <span class="att">${a.attack.toFixed(2)}</span></span><span class="shadow">${esc(a.answer_id)} · logged, not acted on</span>` : "none"}</td></tr>`;
  }).join("");
  return `
    <figure class="dcard span-all ov-hot" data-standout>
      ${caption(`Standing out: ${esc(c.path_class)} spend from ${esc(R.cohorts[c.cohort])}`, `<span class="cap-x">The decision model runs in shadow mode</span>`)}
      <p class="ov-lead">${esc(c.detected)} ${caseLink(c.id)} is open on it: ${esc(c.state.replace(/_/g, " "))}.</p>
      ${regionTable("The windows that opened the case", `<table><thead><tr><th scope="col">Window UTC</th><th scope="col" class="num">vs baseline</th><th scope="col" class="num">Units spent</th><th scope="col" class="num">Baseline</th><th scope="col">Model answer</th></tr></thead><tbody>${rows}</tbody></table>`)}
      <p class="card-foot">${esc(c.waiting)} These counters cover the 24 hours to ${day(WINDOW_END)} ${hhmm(WINDOW_END)} UTC, the ones the simulation in ${caseLink(c.id)} replays; the Warden's last window closed at ${hhmm(Date.parse(R.last_window))}.</p>
    </figure>`;
}

// Overview, last card: the recorded groups by cohort.
function cohortsRecorded(D) {
  const R = RECORDED, c = R.case;
  const cell = (row, k) => `<td class="num${row.cohort === c.cohort && k === c.path_class ? " hot" : ""}">${fmt(row.spend[k])}</td>`;
  const rows = D.cohortRows.map((x) => `<tr><th scope="row"><span class="co-1">${esc(x.cohort).replace("/", "/<wbr>")}</span><span class="co-2">${esc(x.words)}</span></th><td class="num">${fmt(x.sessions)}</td><td class="num">${fmt(x.signed_in)}</td>${SPEND_CLASSES.map((k) => cell(x, k)).join("")}<td class="num">${fmt(x.units)}</td></tr>`).join("");
  const all = (f) => D.cohortRows.reduce((s, x) => s + f(x), 0);
  const foot = `<tr class="co-sum"><th scope="row">All sessions</th><td class="num">${fmt(all((x) => x.sessions))}</td><td class="num">${fmt(all((x) => x.signed_in))}</td>${SPEND_CLASSES.map((k) => `<td class="num">${fmt(all((x) => x.spend[k]))}</td>`).join("")}<td class="num">${fmt(all((x) => x.units))}</td></tr>`;
  return `<figure class="dcard span-all" data-cohorts>
      ${caption("Cohorts over the 24 hours, by units spent", `<span class="cap-x">${fmt(R.sessions)} sessions in ${R.groups.length} recorded groups</span>`)}
      ${regionTable("Cohorts over the 24 hours", `<table><thead><tr><th scope="col">Cohort</th><th scope="col" class="num">Sessions</th><th scope="col" class="num">Signed in</th>${SPEND_CLASSES.map((k) => `<th scope="col" class="num">${k}</th>`).join("")}<th scope="col" class="num">Units spent</th></tr></thead><tbody>${rows}</tbody><tfoot>${foot}</tfoot></table>`, " wide")}
      <p class="card-foot">The sessions ${caseLink(c.id)} counted, by the cohort each was in: a group's sessions times the units one of them spent on each path class. Static files cost 0 and are left out.</p>
    </figure>`;
}

// Policy, the simulation card: the drafted change of the newest case, as its replay simulated it.
function simulationRecorded() {
  const R = RECORDED, ch = R.change, s = ch.simulation;
  const from = Date.parse(s.window.from), to = Date.parse(s.window.to);
  const row = (k, v) => `<tr><th scope="row">${k}</th><td class="num">${v}</td></tr>`;
  return `<h3 id="sim-h" class="card-h">Simulation · ${esc(ch.id)}</h3>
        <p class="sim-sub">The change ${caseLink(ch.case_id)} drafted against v${POLICY_VERSION}, replayed on ${day(from)} ${hhmm(from)} to ${day(to)} ${hhmm(to)} UTC. Sample data.</p>
        <p class="sim-what">${esc(ch.summary)}</p>
        ${regionTable("Simulation of the drafted change", `<table><thead><tr><th scope="col">Sessions</th><th scope="col" class="num">Draft on v${POLICY_VERSION}</th></tr></thead><tbody>${row("Evaluated", fmt(s.sessions_evaluated))}${row("Would meet a challenge or throttle they did not meet", fmt(s.sessions_affected))}${row("Share of sessions", pct(s.affected_share))}${row("Signed-in among them", fmt(s.signed_in_affected))}</tbody></table>`)}
        <p class="sim-warn"><b>${fmt(s.signed_in_affected)}</b> signed-in sessions would newly be challenged. The draft is ${esc(ch.state.replace(/_/g, " "))}: nothing is published.</p>`;
}

// Decisions, under the list: why the newest case's sessions are not in it.
function unlistedNote(u) {
  return `
      <p class="card-foot dec-note" data-unlisted>The ${fmt(u.sessions)} sessions ${caseLink(u.case_id)} is about are not in this list. Version ${POLICY_VERSION} allowed their ${esc(u.path_class)} requests: risk ${u.risk}, ${fmt(u.credits_left)} credits left, ${u.cost} units a request, so the first rule to match was <span class="mono">${esc(u.rule_id)}</span>. Rule <span class="mono">ai-escalation</span> reads the decision model's answer once two windows agree: from the sync after ${hhmm(u.from)} UTC, where these 24 hours end.</p>`;
}

// Decisions, in the detail: the rules of the file in force in order, down to the first that matches,
// with the fields each one read. It is computed here from the row, not stored with it.
function ruleTrace(d) {
  const rules = RECORDED.policy.rules, at = rules.findIndex((r) => holds(r.when, d.facts));
  const show = (v) => (v === null ? "unset" : String(v));
  const rows = rules.slice(0, at + 1).map((r, k) => `<li${k === at ? ' class="on"' : ""}><p class="rt-h"><span class="mono">${esc(r.id)}</span>${r.mode ? `<span class="rt-mode mono">mode: ${esc(r.mode)}</span>` : ""}<span class="rt-r">${k === at ? "match" : "no"}</span></p><p class="rt-fs mono">${fieldsOf(r.when).map((f) => `<span class="rt-f">${esc(f)} <b>${esc(show(factOf(d.facts, f)))}</b></span>`).join(" ")}</p></li>`).join("");
  return `<p class="q-label" id="rt-${d.ref}">Rules read, in file order</p>
      <ol class="rule-trace" aria-labelledby="rt-${d.ref}">${rows}</ol>`;
}

/* ---------- The recorded facts ---------- */
// recorded:begin
// Written by scripts/console.mjs from site/assets/cases/case-0217.json (and its replay) and the spec's
// AgentRunning example. Do not edit: change the recording, then run node scripts/console.mjs.
function recordedFacts() {
  return {
    "source": "site/assets/cases/case-0217.json",
    "site": "site_123",
    "case": { "id": "CASE-0217", "title": "credential stuffing on /login · residential proxies", "state": "awaiting_approval", "opened_at": "2026-11-19T03:10:00Z", "cohort": "new-sessions/consumer-broadband", "path_class": "login", "session_age": "under_10m", "network_class": "consumer_broadband", "detected": "Login spend from new sessions on consumer broadband networks is 16 times its baseline for a second window. The decision model answers: automated, credential stuffing.", "waiting": "Outside the envelope: login always needs a person. Waiting for MK or ops-oncall; nothing is applied." },
    "window": { "from": "2026-11-18T03:10:00Z", "to": "2026-11-19T03:10:00Z" },
    "last_window": "2026-11-19T03:15:00Z",
    "sessions": 22400,
    "groups": [
      { "cohort": "new-sessions/consumer-broadband", "signed_in": false, "tier": 1, "sessions": 230, "spend": {"login": 120}, "credits_left": 180, "risk": 2, "risk_lines": ["signals.no_input_after_30_requests"] },
      { "cohort": "new-sessions/consumer-broadband", "signed_in": true, "tier": 1, "sessions": 2950, "spend": {"login": 10, "general": 24, "search": 15}, "credits_left": 251, "risk": 0, "risk_lines": [] },
      { "cohort": "new-sessions/consumer-broadband", "signed_in": true, "tier": 1, "sessions": 410, "spend": {"login": 30, "general": 18}, "credits_left": 252, "risk": 0, "risk_lines": [] },
      { "cohort": "new-sessions/consumer-broadband", "signed_in": false, "tier": 1, "sessions": 6890, "spend": {"search": 25, "general": 31}, "credits_left": 244, "risk": 0, "risk_lines": [] },
      { "cohort": "new-sessions/mobile", "signed_in": false, "tier": 1, "sessions": 6400, "spend": {"search": 20, "general": 27}, "credits_left": 253, "risk": 0, "risk_lines": [] },
      { "cohort": "new-sessions/hosting", "signed_in": false, "tier": 1, "sessions": 705, "spend": {"search": 40, "general": 22}, "credits_left": 238, "risk": 0, "risk_lines": [] },
      { "cohort": "established/consumer-broadband", "signed_in": true, "tier": 1, "sessions": 3290, "spend": {"search": 310, "general": 140, "checkout": 40}, "credits_left": 96, "risk": 0, "risk_lines": [] },
      { "cohort": "established/mobile", "signed_in": true, "tier": 1, "sessions": 1525, "spend": {"search": 165, "general": 88, "checkout": 20}, "credits_left": 141, "risk": 0, "risk_lines": [] },
    ],
    "cohorts": { "new-sessions/consumer-broadband": "new sessions on consumer broadband networks", "new-sessions/mobile": "new sessions on mobile networks", "new-sessions/hosting": "new sessions on hosting networks", "established/consumer-broadband": "established sessions on consumer broadband networks", "established/mobile": "established sessions on mobile networks" },
    "rule_matches": { "ai-escalation": {"sessions": 230, "signed_in": 0} },
    "detect_windows": [
      { "from": "2026-11-19T03:00:00Z", "to": "2026-11-19T03:05:00Z", "cohort": {"cost_spent": 4860, "cost_baseline": 300} },
      { "from": "2026-11-19T03:05:00Z", "to": "2026-11-19T03:10:00Z", "cohort": {"cost_spent": 5010, "cost_baseline": 300} },
    ],
    "answers": [
      { "window_to": "2026-11-19T03:05:00Z", "answer_id": "a_01JDEQ", "cache": "miss", "attack": 0.97, "confidence": 0.97, "intent": "credential_stuffing", "action": "human_check" },
      { "window_to": "2026-11-19T03:10:00Z", "answer_id": "a_01JDEQ", "cache": "hit", "attack": 0.97, "confidence": 0.97, "intent": "credential_stuffing", "action": "human_check" },
    ],
    "baseline": { "human_check": {"issued": 1200, "passed": 1128} },
    "change": { "id": "chg_0217_1", "case_id": "CASE-0217", "type": "lower_cohort_budget", "params": {"cohort": "new-sessions/consumer-broadband", "path_class": "login", "budget_factor": 0.25}, "expires": "60m", "summary": "Lower the login budget for sessions under 10 minutes old on consumer broadband networks; expire in 60 minutes.", "state": "awaiting_approval", "simulation": {"window": {"from": "2026-11-18T03:10:00Z", "to": "2026-11-19T03:10:00Z"}, "sessions_evaluated": 22400, "sessions_affected": 230, "affected_share": 0.010267857142857143, "signed_in_affected": 0} },
    "policy": {
      "version": 16,
      "published_at": "2026-11-18T08:30:00Z",
      "path_classes": [
        { "name": "static", "cost": 0 },
        { "name": "general", "cost": 1 },
        { "name": "search", "cost": 5 },
        { "name": "login", "cost": 10 },
        { "name": "checkout", "cost": 20 },
      ],
      "provisional": 30,
      "grant_pow": 300,
      "risk_score": [
        { "when": "session.debt_ratio >= 1", "add": 2 },
        { "when": "signals.automation_flag", "add": 4 },
        { "when": "signals.no_input_after_30_requests", "add": 2 },
        { "when": "signals.pow_ms_implausible", "add": 1 },
        { "when": "net.mint_pressure", "add": 2 },
        { "when": "session.network_changes_1h >= 5", "add": 2 },
      ],
      "rules": [
        { "id": "verified-bots", "when": "net.verified_bot in ['search_engine', 'monitoring']", "then": "allow" },
        { "id": "not-a-browser", "when": "!ua.is_browser || ua.browser_age_years > 3", "then": "block" },
        { "id": "risk-5", "when": "risk.score >= 5 && !signals.any_input", "then": "challenge(human)" },
        { "id": "ai-escalation", "when": "ai.attack >= 0.9 && ai.confidence >= 0.7 && request.path_class in ['search', 'login']", "then": "challenge(human)", "mode": "log" },
        { "id": "over-budget", "when": "session.credits < request.cost", "then": "challenge(next_tier) || throttle" },
        { "id": "default", "when": "true", "then": "allow" },
      ],
    },
  };
}
// recorded:end
