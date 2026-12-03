// BotRampart case loop: the reference implementation of the deterministic half of the loop the
// Warden runs (Detect, Investigate, Draft, Apply, Verify, Roll back). Like economics.mjs it has no
// dependencies and runs in Node and in a browser. spec/openapi.yaml names the same objects (Case,
// Finding, Change, ChangeTest, ChangeVerdict, Envelope); test/caseloop.test.mjs holds it to them.
//
// The model plans. Code executes. You approve.
//
//   1. A model speaks in three places: the decision model answers typed questions about a window
//      (Detect), and the Warden picks read tools, writes a finding and drafts a typed change
//      (Investigate, Draft). A recorded case stores those answers under `model`, as data.
//   2. Nothing here runs a model's words. The one thing taken from a model's answer and acted on is
//      a typed change, and only after compileChange has rebuilt it from its type and its checked
//      parameters. A type outside the list, a stray parameter or a value out of range is refused.
//   3. applyChange takes an approval. Two functions make one: personApproval (a named approver
//      said yes) and envelopeApproval (the draft fits limits a person wrote). No function turns a
//      model's answer into an approval, and applyChange refuses an approval it did not issue.
//   4. Verify and Roll back are arithmetic over recorded windows. No model is asked whether a
//      change worked.
//
// Replaying a recorded case (site/assets/cases/*.json) needs no key and no account:
//   npm run replay                      CASE-0214, six stages
//   npm run replay -- case-0217         a login change the envelope hands to a person
//   npm run replay -- case-0031         a harmful change that reverts itself
//   npm run replay -- --change          the change's receipt in place of the timeline
// Numbers in the recordings are sample data, not measurements.

// ---------------------------------------------------------------------------------------------
// Vocabulary
// ---------------------------------------------------------------------------------------------

/** The loop, always these six stages in this order, and who acts in each. */
export const STAGES = Object.freeze([
  { id: "detect", label: "Detect", who: "code + the decision model", actors: ["code", "model"] },
  { id: "investigate", label: "Investigate", who: "the Warden, read-only", actors: ["model"] },
  { id: "draft", label: "Draft", who: "the Warden drafts, code compiles and simulates", actors: ["model", "code"] },
  { id: "apply", label: "Apply", who: "you, or your envelope", actors: ["person", "envelope"] },
  { id: "verify", label: "Verify", who: "code", actors: ["code"] },
  { id: "roll_back", label: "Roll back", who: "code, automatic", actors: ["code"] },
]);

export const CASE_TYPES = Object.freeze(["attack", "false_positive", "drift", "question"]);
export const CLASSIFICATIONS = Object.freeze(["attack", "organic_spike", "false_positive", "inconclusive"]);
export const VERDICTS = Object.freeze(["worked", "partly", "no_effect", "harmful"]);
/** The autonomy ladder: L0 Explain, L1 Approve (the default), L2 Envelope (off until you turn it on). */
export const AUTONOMY_LEVELS = Object.freeze(["explain", "approve", "envelope"]);

/** The Warden's nine tools. Seven read; two write onto the case. No tool publishes. */
export const AGENT_TOOLS = Object.freeze({
  explain_decision: { writes: "nothing", does: "Explains one decision by its reference, from the decision log." },
  session_timeline: { writes: "nothing", does: "Lists what one session did, by its hash." },
  replay: { writes: "nothing", does: "Replays a policy against recorded traffic." },
  metric: { writes: "nothing", does: "Runs a named query over the decision log." },
  sql: { writes: "nothing", does: "Runs read-only SQL over the decision log." },
  suggest_policy_change: { writes: "a draft on the case", does: "Drafts a free diff. Always needs a person." },
  prior_cases: { writes: "nothing", does: "Looks up earlier cases by indicator." },
  write_finding: { writes: "a finding on the case", does: "Files a finding with its query, rows and window." },
  draft_change: { writes: "a draft on the case", does: "Drafts a typed change. Code compiles and simulates it." },
});

/**
 * The typed change list: every change the Warden can draft. `unattended` says whether Core may
 * apply it at L2 without waiting for a person, and `condition` on what terms.
 */
export const CHANGE_TYPES = Object.freeze({
  add_rule: { params: ["rule"], unattended: true, condition: "in log mode", needs_expiry: false, does: "Adds a rule in log mode. It acts on nothing and gathers evidence." },
  set_path_cost: { params: ["path_class", "cost"], unattended: true, condition: "raise only, with expiry", needs_expiry: true, does: "Changes what a request to a path class costs." },
  lower_cohort_budget: { params: ["cohort", "path_class", "budget_factor"], unattended: true, condition: "with expiry", needs_expiry: true, does: "Lowers a cohort's budget on a path class." },
  raise_tier: { params: ["cohort", "path_class", "to"], unattended: true, condition: "to proof-of-work only", needs_expiry: true, does: "Raises the challenge tier a cohort needs on a path class." },
  promote_rule: { params: ["rule_id"], unattended: false, condition: null, needs_expiry: false, does: "Moves a rule from log to enforce." },
  set_risk_weight: { params: ["when", "add"], unattended: false, condition: null, needs_expiry: false, does: "Changes what one line of the risk scorecard adds." },
  set_mint_limit: { params: ["key", "limit"], unattended: false, condition: null, needs_expiry: false, does: "Changes how many new sessions a network key may mint." },
});

/** Outside the Warden's vocabulary: compileChange refuses these by name, at every level. */
export const NEVER_DRAFTED = Object.freeze(["block_client", "allow_client", "delete_rule", "rotate_keys", "set_privacy_mode", "set_envelope"]);

export const WINDOW_SECONDS = 300; // the five-minute window everything is counted in
const TIERS = { pow: 1, human: 2, step_up: 3 };
const TIER_LABEL = { pow: "a proof-of-work", human: "a human check", step_up: "a step-up" };
const FIELD_ROOTS = ["request", "session", "ua", "net", "signals", "risk", "ai"];
const ACTION = /^(allow|log|throttle|block|degrade|challenge\((pow|human|step_up|next_tier)\)|pow\(\d+(\.\d+)?\)|add_risk\(\d+\))( \|\| (allow|log|throttle|block))?$/;

// ---------------------------------------------------------------------------------------------
// Small helpers: time, numbers, words
// ---------------------------------------------------------------------------------------------

const ms = (iso) => {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) throw new Error(`not a time: ${iso}`);
  return t;
};
const iso = (t) => new Date(t).toISOString().replace(".000Z", "Z");
const addSeconds = (at, s) => iso(ms(at) + s * 1000);
/** "10:05" from an ISO time, in UTC. */
export const clock = (at) => iso(ms(at)).slice(11, 16);
const minutesBetween = (a, b) => Math.round((ms(b) - ms(a)) / 60000);
const clone = (v) => JSON.parse(JSON.stringify(v));
const thousands = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const numberWord = (n) => NUMBER_WORDS[n] ?? String(n);
const ORDINALS = ["", "first", "second", "third", "fourth", "fifth", "sixth"];
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const oneDecimal = (n) => (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, "");

/** Seconds in a duration such as "60m", "24h" or "90s". */
export function seconds(duration) {
  const m = /^(\d+)(s|m|h)$/.exec(String(duration));
  if (!m) throw new Error(`not a duration (use 90s, 60m or 24h): ${duration}`);
  return Number(m[1]) * { s: 1, m: 60, h: 3600 }[m[2]];
}
const durationWords = (duration) => {
  const m = /^(\d+)(s|m|h)$/.exec(duration);
  return `${m[1]} ${{ s: "seconds", m: "minutes", h: "hours" }[m[2]]}`;
};
/** A share from "5%" or 0.05. */
const share = (v) => (typeof v === "string" && v.endsWith("%") ? Number(v.slice(0, -1)) / 100 : Number(v));

// ---------------------------------------------------------------------------------------------
// Cohorts and bands
// ---------------------------------------------------------------------------------------------

const SESSION_AGES = {
  "new-sessions": { session_age: "under_10m", short: "new sessions", long: "sessions under 10 minutes old" },
  established: { session_age: "over_10m", short: "established sessions", long: "sessions over 10 minutes old" },
};
const NETWORK_CLASSES = {
  hosting: { network_class: "hosting", label: "hosting networks" },
  "consumer-broadband": { network_class: "consumer_broadband", label: "consumer broadband networks" },
  mobile: { network_class: "mobile", label: "mobile networks" },
  other: { network_class: "other", label: "other networks" },
};

/** A cohort name is "<session age>/<network class>", for example "new-sessions/hosting". */
export function parseCohort(name) {
  const [age, net, ...rest] = String(name).split("/");
  if (rest.length || !SESSION_AGES[age] || !NETWORK_CLASSES[net]) return null;
  return {
    name,
    session_age: SESSION_AGES[age].session_age,
    network_class: NETWORK_CLASSES[net].network_class,
    short: `${SESSION_AGES[age].short} on ${NETWORK_CLASSES[net].label}`,
    long: `${SESSION_AGES[age].long} on ${NETWORK_CLASSES[net].label}`,
  };
}

/** The band a ratio to baseline falls in. Bands, not numbers, are what the decision model reads. */
export function bandOf(ratio) {
  if (ratio >= 6) return "x6_plus";
  if (ratio >= 3) return "x3_to_x6";
  if (ratio >= 1.5) return "x1_5_to_x3";
  return "at_baseline";
}

// ---------------------------------------------------------------------------------------------
// The policy file as text, and a line diff between two versions
// ---------------------------------------------------------------------------------------------

const scalar = (v) => {
  if (typeof v !== "string") return String(v);
  return /^[A-Za-z0-9_][A-Za-z0-9_./%-]*$/.test(v) && !/^(true|false|null|\d+(\.\d+)?)$/.test(v) ? v : JSON.stringify(v);
};
const flowValue = (v) => (Array.isArray(v) ? `[${v.map(flowValue).join(", ")}]` : v && typeof v === "object" ? `{ ${Object.entries(v).map(([k, x]) => `${k}: ${flowValue(x)}`).join(", ")} }` : scalar(v));
const isScalarList = (v) => Array.isArray(v) && v.every((x) => x === null || typeof x !== "object");

/** The policy file as YAML lines, one key to a line, in a fixed order so two versions diff cleanly. */
export function policyLines(policy, indent = 0) {
  const pad = " ".repeat(indent);
  const out = [];
  for (const [key, value] of Object.entries(policy)) {
    if (value === undefined) continue;
    if (Array.isArray(value) && !isScalarList(value)) {
      out.push(`${pad}${key}:`);
      for (const item of value) {
        const lines = policyLines(item, indent + 4);
        out.push(`${pad}  - ${lines[0].trimStart()}`, ...lines.slice(1));
      }
    } else if (value && typeof value === "object" && !Array.isArray(value)) {
      out.push(`${pad}${key}:`, ...policyLines(value, indent + 2));
    } else out.push(`${pad}${key}: ${flowValue(value)}`);
  }
  return out;
}

/** Lines added and removed between two policies, as a reviewer would read them in a pull request. */
export function diffPolicies(before, after) {
  const a = policyLines(before);
  const b = policyLines(after);
  // Longest common subsequence over lines; the files are a few hundred lines at most.
  const lcs = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
  const lines = [];
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { i++; j++; } else if (i < a.length && (j === b.length || lcs[i + 1][j] >= lcs[i][j + 1])) lines.push(`- ${a[i++]}`);
    else lines.push(`+ ${b[j++]}`);
  }
  return { added: lines.filter((l) => l.startsWith("+")).length, removed: lines.filter((l) => l.startsWith("-")).length, lines };
}

// ---------------------------------------------------------------------------------------------
// Draft: compile a typed change against a policy
// ---------------------------------------------------------------------------------------------

const pathClass = (policy, name) => policy.path_classes.find((p) => p.name === name);

/**
 * Compile a typed change against the policy it was drafted for.
 * Returns { ok: false, errors } or { ok: true, change, policy, diff, undo, summary }:
 *   change   the change as code rebuilt it (type, params, expires), with nothing else carried over
 *   policy   the policy file with the change in it; a temporary change is an entry under `overrides`
 *   diff     lines added and removed against the current policy
 *   undo     what rollBack needs to take exactly this change out again
 *   summary  the sentence a person approves, written from the typed change, not by the model
 * It publishes nothing.
 */
export function compileChange(draft, policy, { id = "chg_draft" } = {}) {
  const errors = [];
  const fail = (...e) => ({ ok: false, errors: e });
  if (!draft || typeof draft !== "object") return fail("a draft is an object with a type and params");
  if (NEVER_DRAFTED.includes(draft.type)) return fail(`${draft.type} is outside the Warden's vocabulary: it is never drafted`);
  const type = CHANGE_TYPES[draft.type];
  if (!type) return fail(`${draft.type} is not in the typed change list`);
  const params = draft.params ?? {};
  for (const k of Object.keys(params)) if (!type.params.includes(k)) errors.push(`${draft.type} takes no parameter ${k}`);
  for (const k of type.params) if (params[k] === undefined) errors.push(`${draft.type} needs ${k}`);
  let expires = null;
  if (draft.expires !== undefined && draft.expires !== null) {
    try { seconds(draft.expires); expires = draft.expires; } catch (e) { errors.push(e.message); }
  }
  if (errors.length) return { ok: false, errors };

  const next = clone(policy);
  const p = {};
  let undo, summary;
  const until = expires ? `; expire in ${durationWords(expires)}.` : ".";
  const override = (entry) => {
    next.overrides = [...(next.overrides ?? []), { change: id, ...entry, ...(expires ? { expires } : {}) }];
    undo = { kind: "override", change: id };
  };
  const needClass = (name) => pathClass(next, name) ?? (errors.push(`${name} is not a path class in this policy`), null);
  const needCohort = (name) => parseCohort(name) ?? (errors.push(`${name} is not a cohort (use <session age>/<network class>, such as new-sessions/hosting)`), null);

  switch (draft.type) {
    case "add_rule": {
      const r = params.rule ?? {};
      if (r.mode !== "log") errors.push("add_rule adds a rule in log mode only; promote_rule moves it to enforce, and a person approves that");
      if (!/^[a-z0-9][a-z0-9-]*$/.test(r.id ?? "")) errors.push("rule.id is lower-case letters, digits and hyphens");
      else if (next.rules.some((x) => x.id === r.id)) errors.push(`rule ${r.id} already exists`);
      if (typeof r.when !== "string" || !r.when.trim()) errors.push("rule.when is a condition");
      else for (const [, root] of r.when.replace(/'[^']*'|"[^"]*"/g, "").matchAll(/\b([a-z_]+)\.[a-z_]/g)) if (!FIELD_ROOTS.includes(root)) errors.push(`rule.when reads ${root}.*, which is not a policy field`);
      if (!ACTION.test(r.then ?? "")) errors.push(`rule.then is not a policy action: ${r.then}`);
      if (errors.length) break;
      p.rule = { id: r.id, when: r.when, then: r.then, mode: "log" };
      const at = next.rules.findIndex((x) => x.id === "default");
      next.rules.splice(at < 0 ? next.rules.length : at, 0, p.rule);
      undo = { kind: "rule_added", id: r.id };
      summary = `Add rule ${r.id} in log mode: it records what it would do and acts on nothing.`;
      break;
    }
    case "set_path_cost": {
      const pc = needClass(params.path_class);
      if (!Number.isInteger(params.cost) || params.cost < 0) errors.push("cost is a whole number of units, 0 or more");
      if (errors.length) break;
      const old = pc.cost;
      if (params.cost === old) { errors.push(`${pc.name} already costs ${old}`); break; }
      p.path_class = pc.name; p.cost = params.cost;
      if (expires) override({ path_class: pc.name, cost: params.cost });
      else { undo = { kind: "path_cost", path_class: pc.name, cost: old }; pc.cost = params.cost; }
      summary = `${params.cost > old ? "Raise" : "Lower"} the cost of a ${pc.name} request from ${old} to ${params.cost} units${until}`;
      break;
    }
    case "lower_cohort_budget": {
      const pc = needClass(params.path_class);
      const cohort = needCohort(params.cohort);
      if (!(typeof params.budget_factor === "number" && params.budget_factor > 0 && params.budget_factor < 1)) errors.push("budget_factor is a number above 0 and below 1: this change only lowers a budget");
      if (errors.length) break;
      p.cohort = cohort.name; p.path_class = pc.name; p.budget_factor = params.budget_factor;
      override({ cohort: cohort.name, path_class: pc.name, budget_factor: params.budget_factor });
      summary = `Lower the ${pc.name} budget for ${cohort.long}${until}`;
      break;
    }
    case "raise_tier": {
      const pc = needClass(params.path_class);
      const cohort = needCohort(params.cohort);
      if (!TIERS[params.to]) errors.push("to is pow, human or step_up");
      if (errors.length) break;
      if (TIERS[params.to] <= pc.min_tier) { errors.push(`${pc.name} already needs tier ${pc.min_tier}; ${params.to} does not raise it`); break; }
      p.cohort = cohort.name; p.path_class = pc.name; p.to = params.to;
      override({ cohort: cohort.name, path_class: pc.name, min_tier: TIERS[params.to] });
      summary = `Ask ${cohort.long} for ${TIER_LABEL[params.to]} before ${pc.name}${until}`;
      break;
    }
    case "promote_rule": {
      const r = next.rules.find((x) => x.id === params.rule_id);
      if (!r) errors.push(`rule ${params.rule_id} is not in this policy`);
      else if (r.mode !== "log") errors.push(`rule ${r.id} already enforces`);
      if (errors.length) break;
      if (expires) { errors.push("promote_rule is permanent: it takes no expiry"); break; }
      p.rule_id = r.id;
      delete r.mode;
      undo = { kind: "rule_mode", id: r.id, mode: "log" };
      summary = `Move rule ${r.id} from log to enforce.`;
      break;
    }
    case "set_risk_weight": {
      const line = (next.risk_score ?? []).find((x) => x.when === params.when);
      if (!line) errors.push(`no risk scorecard line reads: ${params.when}`);
      if (!Number.isInteger(params.add) || params.add < 0 || params.add > 10) errors.push("add is a whole number from 0 to 10");
      if (errors.length) break;
      if (expires) { errors.push("set_risk_weight is permanent: it takes no expiry"); break; }
      if (line.add === params.add) { errors.push(`that line already adds ${line.add}`); break; }
      p.when = params.when; p.add = params.add;
      undo = { kind: "risk_weight", when: line.when, add: line.add };
      summary = `Change what "${line.when}" adds to the risk score from ${line.add} to ${params.add}.`;
      line.add = params.add;
      break;
    }
    case "set_mint_limit": {
      if (!["ip", "prefix", "asn", "ja4"].includes(params.key)) errors.push("key is ip, prefix, asn or ja4");
      if (!(Number.isInteger(params.limit) && params.limit > 0) && !/^baseline_x\d+(\.\d+)?$/.test(String(params.limit))) errors.push("limit is a whole number of new sessions, or baseline_xN");
      if (errors.length) break;
      if (expires) { errors.push("set_mint_limit is permanent: it takes no expiry"); break; }
      if (next.mint[params.key] === params.limit) { errors.push(`the ${params.key} limit is already ${params.limit}`); break; }
      p.key = params.key; p.limit = params.limit;
      undo = { kind: "mint_limit", key: params.key, limit: next.mint[params.key] };
      summary = `Change the new sessions one ${params.key} may mint in 10 minutes from ${undo.limit} to ${params.limit}.`;
      next.mint[params.key] = params.limit;
      break;
    }
  }
  if (errors.length) return { ok: false, errors };
  // The compiled change carries the type, the checked parameters and the expiry. The model's reason
  // stays on the case as text; it is not part of what gets applied.
  const change = { id, type: draft.type, params: p, expires };
  return { ok: true, change, base_version: policy.version ?? null, policy: next, diff: diffPolicies(policy, next), undo, summary };
}

// ---------------------------------------------------------------------------------------------
// Draft: simulate the compiled change on a recorded 24-hour window
// ---------------------------------------------------------------------------------------------

const mintLimit = (limit, bucket) => (typeof limit === "number" ? limit : Number(String(limit).replace("baseline_x", "")) * bucket.baseline_10m);

/**
 * Count the sessions a compiled change would have touched in a recorded window: sessions that
 * would meet a challenge or a throttle they did not meet under the current policy.
 *
 * `traffic.groups` are disjoint groups of sessions that behaved alike: their cohort, tier, whether
 * a login ID was attached, the units each spent per path class while in that cohort, the lowest
 * balance each reached, and the risk scorecard lines each matched. `traffic.mint` buckets network
 * keys by how many sessions they minted in 10 minutes. `traffic.rule_matches` is a replay count,
 * not a log of decisions: per rule in log mode, the sessions of the window that the rule's
 * condition holds for under the answer the two detect windows agreed on. It is what the
 * promote_rule simulation reads. This is the same arithmetic over the same
 * rollups that simulatePolicy runs in Core; the reference keeps it to what the typed changes need.
 */
export function simulateChange(compiled, policy, traffic) {
  const { change } = compiled;
  const p = change.params;
  const grant = policy.budget.grants.pow;
  let affected = [];
  const groups = traffic.groups ?? [];
  switch (change.type) {
    case "add_rule": // log mode: it acts on nothing
      break;
    case "lower_cohort_budget": {
      // The cohort may spend budget_factor times the proof-of-work grant on the path class.
      const cap = p.budget_factor * grant;
      affected = groups.filter((g) => g.cohort === p.cohort && (g.spend[p.path_class] ?? 0) > cap);
      break;
    }
    case "raise_tier":
      affected = groups.filter((g) => g.cohort === p.cohort && (g.spend[p.path_class] ?? 0) > 0 && g.tier < TIERS[p.to]);
      break;
    case "set_path_cost": {
      const old = pathClass(policy, p.path_class).cost;
      // Extra units a session would have needed; it is touched when that is more than it had left.
      affected = groups.filter((g) => old > 0 && ((g.spend[p.path_class] ?? 0) / old) * (p.cost - old) > g.credits_left);
      break;
    }
    case "promote_rule": {
      const m = traffic.rule_matches?.[p.rule_id];
      if (!m) throw new Error(`the recorded window has no log-mode matches for rule ${p.rule_id}`);
      affected = [{ sessions: m.sessions - m.signed_in, signed_in: false }, { sessions: m.signed_in, signed_in: true }];
      break;
    }
    case "set_risk_weight": {
      // Sessions whose score crosses a rule's risk.score threshold in either direction.
      const old = policy.risk_score.find((l) => l.when === p.when).add;
      const thresholds = policy.rules.filter((r) => r.mode !== "log").map((r) => /^risk\.score >= (\d+)$/.exec(r.when)?.[1]).filter(Boolean).map(Number);
      affected = groups.filter((g) => (g.risk_lines ?? []).includes(p.when) && thresholds.some((t) => (g.risk >= t) !== (g.risk - old + p.add >= t)));
      break;
    }
    case "set_mint_limit": {
      const old = policy.mint[p.key];
      affected = (traffic.mint ?? []).filter((b) => b.key === p.key && b.count_10m > mintLimit(p.limit, b) && b.count_10m <= mintLimit(old, b))
        .flatMap((b) => [{ sessions: b.sessions - b.signed_in, signed_in: false }, { sessions: b.signed_in, signed_in: true }]);
      break;
    }
  }
  const sessions = affected.reduce((n, g) => n + g.sessions, 0);
  return {
    window: { from: traffic.from, to: traffic.to },
    sessions_evaluated: traffic.sessions,
    sessions_affected: sessions,
    affected_share: traffic.sessions ? sessions / traffic.sessions : 0,
    signed_in_affected: affected.filter((g) => g.signed_in).reduce((n, g) => n + g.sessions, 0),
  };
}

/** The ceiling on any draft when the policy sets none. A setting, not a measurement. */
export const DEFAULT_DRAFT_CEILING = "20%";

/**
 * Draft, last gate. A draft whose simulation touches more sessions than the site's ceiling
 * (autonomy.limits.max_sessions_affected) is refused like one that does not compile: it reaches
 * nobody, and the case records why so the next draft is narrower. This is not the envelope's
 * per-rule max_sessions_affected: that is the tighter bound for applying without a person, and a
 * draft past it still reaches one.
 */
export function checkCeiling(simulation, policy) {
  const limit = policy.autonomy?.limits?.max_sessions_affected ?? DEFAULT_DRAFT_CEILING;
  if (simulation.affected_share <= share(limit)) return { ok: true, limit, errors: [] };
  return { ok: false, limit, code: "over_site_ceiling", errors: [`the simulation touches ${percent(simulation.affected_share)} of sessions; the site's ceiling for any draft is ${limit}`] };
}

// ---------------------------------------------------------------------------------------------
// Apply, part 1: check the draft against the envelope
// ---------------------------------------------------------------------------------------------

/**
 * Check a compiled, simulated change against the policy's autonomy block.
 * Returns { outcome, level, fits_envelope, rule, reasons }:
 *   outcome        "fits" (Core applies it without waiting) or "needs_person"
 *   fits_envelope  whether the limits in autonomy.envelope allow it, whatever the level is
 *   rule           the allow rule it matched, as its place in the file ("allow[0]"), or null
 *   reasons        why a person is needed, each with a code and a sentence; empty when it fits
 * `state` carries what the envelope cannot know from one draft: cohorts where unattended changes
 * are paused after a harmful verdict, and the cases already opened today.
 */
export function checkEnvelope(compiled, simulation, policy, state = {}) {
  const { change } = compiled;
  const p = change.params;
  const autonomy = policy.autonomy ?? { level: "approve" };
  const env = autonomy.envelope ?? {};
  const type = CHANGE_TYPES[change.type];
  const reasons = [];
  const no = (code, text) => reasons.push({ code, text });
  let rule = null;

  if (!type.unattended) no("type_needs_person", `${change.type} always needs a person`);
  else {
    if (p.path_class && (env.never ?? []).includes(p.path_class)) no("path_class_never", `${p.path_class} is in envelope.never: this path class always needs a person`);
    if (change.type === "add_rule" && p.rule.mode !== "log") no("rule_not_log", "only a rule in log mode may be added unattended");
    if (change.type === "set_path_cost" && p.cost < pathClass(policy, p.path_class).cost) no("cost_lowered", "lowering a cost needs a person; unattended, a cost can only go up");
    if (change.type === "raise_tier" && p.to !== "pow") no("tier_needs_person", "a visible human check always needs a person; unattended, a tier rises to proof-of-work only");
    if (type.needs_expiry && !change.expires) no("expiry_missing", "an unattended change must carry an expiry");
    const candidates = (env.allow ?? []).map((r, i) => ({ r, i })).filter(({ r }) => r.change === change.type);
    if (!candidates.length) no("no_allow_rule", `the envelope has no allow rule for ${change.type}`);
    else {
      // The first allow rule whose own limits the draft meets; otherwise report against the first.
      const misses = ({ r }) => {
        const out = [];
        if (r.path_classes && p.path_class && !r.path_classes.includes(p.path_class) && !(env.never ?? []).includes(p.path_class)) out.push(["path_class_not_allowed", `the allow rule covers ${r.path_classes.join(", ")}, not ${p.path_class}`]);
        if (r.to && p.to && r.to !== p.to) out.push(["tier_not_allowed", `the allow rule raises a tier to ${r.to}, not ${p.to}`]);
        if (r.max_sessions_affected !== undefined && simulation.affected_share > share(r.max_sessions_affected)) out.push(["too_many_sessions", `the simulation touches ${percent(simulation.affected_share)} of sessions; the envelope allows ${r.max_sessions_affected}`]);
        if (r.max_signed_in_affected !== undefined && simulation.signed_in_affected > r.max_signed_in_affected) out.push(["signed_in_affected", `the simulation touches ${thousands(simulation.signed_in_affected)} signed-in sessions; the envelope allows ${r.max_signed_in_affected}`]);
        if (r.expires && change.expires && seconds(change.expires) > seconds(r.expires)) out.push(["expiry_too_long", `the change expires in ${change.expires}; the envelope allows ${r.expires}`]);
        if (r.expires && !change.expires) out.push(["expiry_missing", `the allow rule needs an expiry of ${r.expires} or less`]);
        return out;
      };
      const hit = candidates.find((c) => misses(c).length === 0);
      if (hit) rule = `allow[${hit.i}]`;
      else for (const [code, text] of misses(candidates[0])) if (!reasons.some((x) => x.code === code)) no(code, text);
    }
    if (p.cohort && (state.paused_cohorts ?? []).includes(p.cohort)) no("cohort_paused", `unattended changes for ${p.cohort} are paused until a person looks at its last harmful verdict`);
    if (env.limits?.cases_per_day !== undefined && (state.cases_today ?? 0) > env.limits.cases_per_day) no("daily_limit", `more than ${env.limits.cases_per_day} cases today: the rest wait for a person`);
  }
  const fits = reasons.length === 0 && rule !== null;
  if (!fits) rule = null;
  const level = autonomy.level ?? "approve";
  if (level !== "envelope") reasons.unshift({ code: `level_${level}`, text: level === "explain" ? "autonomy.level is explain: the Warden changes nothing" : "autonomy.level is approve: a named person approves every change" });
  return { outcome: fits && level === "envelope" ? "fits" : "needs_person", level, fits_envelope: fits, rule, reasons };
}

const percent = (x) => `${(Math.round(x * 1000) / 10).toFixed(1)}%`;

// ---------------------------------------------------------------------------------------------
// Apply, part 2: an approval, then a new policy version with an expiry
// ---------------------------------------------------------------------------------------------

// Approvals this module issued. applyChange refuses any other object, so there is no way to hand
// it something a model wrote and have it count as a yes.
const issued = new WeakSet();

/** A named approver said yes. `decision` is the person's recorded answer, not the model's. */
export function personApproval(decision, policy) {
  if (decision?.decision !== "approve") throw new Error("no approval: the recorded decision is not an approve");
  const approvers = policy.autonomy?.approvers ?? [];
  if (!approvers.includes(decision.by)) throw new Error(`${decision.by} is not in autonomy.approvers (${approvers.join(", ") || "none"})`);
  const approval = Object.freeze({ kind: "person", id: decision.by, via: decision.via ?? "console", at: decision.at });
  issued.add(approval);
  return approval;
}

/** The draft fits limits a person wrote. Only a check whose outcome is "fits" makes an approval. */
export function envelopeApproval(check, compiled, at) {
  if (check?.outcome !== "fits" || !check.rule) throw new Error("no approval: the draft does not fit the envelope and needs a person");
  const approval = Object.freeze({ kind: "envelope_rule", id: check.rule, change: compiled.change.type, at });
  issued.add(approval);
  return approval;
}

/**
 * Publish a compiled change as the next policy version. Core's workflow does this with its own
 * credential; the Warden's key cannot. A temporary change gets its expiry stamped as a time, on
 * the version and on its `overrides` entry, so an SDK stops applying it even if Core is down.
 * Core publishes in steps (log, a share of the cohort, then enforce); this reference models only the last.
 */
export function applyChange({ compiled, base, approval, at, workflow = null, case_id = null }) {
  if (!issued.has(approval)) throw new Error("applyChange needs an approval from personApproval or envelopeApproval");
  if (!compiled?.ok) throw new Error("applyChange needs a change that compiled");
  if (base.version !== compiled.base_version) throw new Error(`the draft was compiled against v${compiled.base_version}; v${base.version} is current: compile it again`);
  if (approval.kind === "envelope_rule" && !compiled.change.expires && CHANGE_TYPES[compiled.change.type].needs_expiry) throw new Error("an unattended change must carry an expiry");
  const expires_at = compiled.change.expires ? addSeconds(at, seconds(compiled.change.expires)) : null;
  const policy = clone(compiled.policy);
  policy.version = base.version + 1;
  for (const o of policy.overrides ?? []) if (o.change === compiled.change.id && o.expires) { o.expires_at = expires_at; delete o.expires; }
  return {
    site: base.site,
    version: base.version + 1,
    parent_version: base.version,
    published_at: at,
    published_by: "core-workflow",
    approver: { ...approval },
    change_id: compiled.change.id,
    case_id,
    workflow,
    expires_at,
    comment: compiled.summary,
    policy,
  };
}

// ---------------------------------------------------------------------------------------------
// Verify: the success test and the harm tests the change declared, over recorded windows
// ---------------------------------------------------------------------------------------------

/** What a test can read from a five-minute window. Each is plain arithmetic over counters. */
export const METRICS = Object.freeze({
  // The cohort's spend on the path class, over its baseline for that hour of the week.
  "cohort.spend_vs_baseline": (w) => w.cohort.cost_spent / w.cohort.cost_baseline,
  // Human checks passed out of those shown, among sessions that send input events: people.
  "human_check.pass_rate": (w) => w.human_check.passed / w.human_check.issued,
  // Signed-in sessions shown any challenge, out of all signed-in sessions.
  "signed_in.challenged_share": (w) => w.signed_in.challenged / w.signed_in.sessions,
  // Decision references quoted back to support or in Slack.
  "complaints.by_reference": (w) => w.complaints.by_reference,
  // Requests to priced paths that got the app's own answer, out of those made, among sessions
  // that send input events: did people still finish what they came to do.
  "priced_paths.completion_rate": (w) => w.priced_paths.completed / w.priced_paths.started,
});

/**
 * Parse a test such as "cohort.spend_vs_baseline < 2", "signed_in.challenged_share > 0.5%" or
 * "human_check.pass_rate < baseline - 2pt" into { metric, op, value | baseline_offset }.
 */
export function parseTest(expr) {
  const m = /^([a-z_]+\.[a-z_]+)\s*(<=|>=|<|>)\s*(.+)$/.exec(String(expr).trim());
  if (!m || !METRICS[m[1]]) throw new Error(`not a test this code can evaluate: ${expr}`);
  const [, metric, op, rhs] = m;
  const rel = /^baseline(?:\s*([+-])\s*(\d+(?:\.\d+)?)pt)?$/.exec(rhs.trim());
  if (rel) return { expr, metric, op, baseline_offset: rel[1] ? (rel[1] === "-" ? -1 : 1) * Number(rel[2]) / 100 : 0 };
  const abs = /^x?(\d+(?:\.\d+)?)(%?)$/.exec(rhs.trim());
  if (!abs) throw new Error(`not a test this code can evaluate: ${expr}`);
  return { expr, metric, op, value: Number(abs[1]) / (abs[2] ? 100 : 1) };
}

const compare = (a, op, b) => (op === "<" ? a < b : op === "<=" ? a <= b : op === ">" ? a > b : a >= b);

/** Evaluate one test on one window. `holds` is true when the expression is true there. */
export function evaluateTest(expr, window, baseline) {
  const t = parseTest(expr);
  const observed = METRICS[t.metric](window);
  const base = t.baseline_offset !== undefined ? METRICS[t.metric](baseline) : null;
  const threshold = base === null ? t.value : base + t.baseline_offset;
  // Rounded so 0.94 - 0.02 compares as 0.92, not 0.9199999999999999.
  const r = (x) => Math.round(x * 1e9) / 1e9;
  return { expr, metric: t.metric, observed: r(observed), threshold: r(threshold), baseline: base === null ? null : r(base), holds: compare(r(observed), t.op, r(threshold)) };
}

/**
 * Judge an applied change from the windows since it went live. Windows are five minutes each,
 * counted from the moment the version was published.
 *   tests         [{ kind: "success" | "harm", expr }] as the change declared them before it applied
 *   after_windows how many windows the success test waits for
 * A harm test is checked on every window and trips on the first one where it holds: nobody waits
 * out the clock while people are being challenged. The success test reads the last window.
 * Verdicts: harmful (a harm test tripped), worked (success met), partly (moved at least halfway
 * from where it stood at detection), no_effect.
 */
export function verifyChange({ tests, windows, baseline, after_windows = 3, at_detect = null }) {
  const success = tests.filter((t) => t.kind === "success");
  const harm = tests.filter((t) => t.kind === "harm");
  for (let i = 0; i < windows.length && i < after_windows; i++) {
    const h = harm.map((t) => ({ kind: "harm", ...evaluateTest(t.expr, windows[i], baseline) })).map((r) => ({ ...r, result: r.holds ? "tripped" : "clear" }));
    if (h.some((r) => r.holds)) {
      const s = success.map((t) => ({ kind: "success", ...evaluateTest(t.expr, windows[i], baseline), result: "not_evaluated" }));
      return { ready: true, verdict: "harmful", windows: i + 1, at: windows[i].to, harm: h, success: s };
    }
  }
  if (windows.length < after_windows) return { ready: false, verdict: null, windows: windows.length, at: null, harm: [], success: [] };
  const last = windows[after_windows - 1];
  const s = success.map((t) => ({ kind: "success", ...evaluateTest(t.expr, last, baseline) })).map((r) => ({ ...r, result: r.holds ? "met" : "not_met" }));
  const h = harm.map((t) => ({ kind: "harm", ...evaluateTest(t.expr, last, baseline), result: "clear" }));
  let verdict = "worked";
  if (!s.every((r) => r.holds)) {
    const halfway = at_detect !== null && s.every((r) => r.holds || Math.abs(r.observed - r.threshold) <= Math.abs(at_detect - r.threshold) / 2);
    verdict = halfway ? "partly" : "no_effect";
  }
  return { ready: true, verdict, windows: after_windows, at: last.to, harm: h, success: s };
}

// ---------------------------------------------------------------------------------------------
// Roll back: on a failed harm test, on expiry, or when a person says so
// ---------------------------------------------------------------------------------------------

/** Why an applied version must be rolled back at `now`, or null. Harm comes before the clock. */
export function dueRollback({ version, verification, now }) {
  if (verification?.verdict === "harmful") return "harm_test";
  if (version.expires_at && ms(now) >= ms(version.expires_at)) return "expiry";
  return null;
}

/**
 * Take one change out again and publish the result as the next version. It removes exactly what
 * compileChange put in, so versions published in between keep their own edits.
 */
export function rollBack({ current, compiled, reason, at, workflow = null }) {
  if (!["harm_test", "expiry", "person"].includes(reason)) throw new Error(`not a reason to roll back: ${reason}`);
  const policy = clone(current.policy);
  const u = compiled.undo;
  if (u.kind === "override") {
    const before = (policy.overrides ?? []).length;
    policy.overrides = (policy.overrides ?? []).filter((o) => o.change !== u.change);
    if (policy.overrides.length === before) throw new Error(`v${current.version} does not carry change ${u.change}`);
    if (!policy.overrides.length) delete policy.overrides;
  } else if (u.kind === "rule_added") policy.rules = policy.rules.filter((r) => r.id !== u.id);
  else if (u.kind === "rule_mode") policy.rules.find((r) => r.id === u.id).mode = u.mode;
  else if (u.kind === "path_cost") pathClass(policy, u.path_class).cost = u.cost;
  else if (u.kind === "risk_weight") policy.risk_score.find((l) => l.when === u.when).add = u.add;
  else if (u.kind === "mint_limit") policy.mint[u.key] = u.limit;
  policy.version = current.version + 1;
  return {
    site: current.site,
    version: current.version + 1,
    parent_version: current.version,
    published_at: at,
    published_by: "core-workflow",
    reverts: { version: current.version, change_id: compiled.change.id, reason },
    workflow,
    expires_at: null,
    comment: `Revert ${compiled.change.id} (${reason.replace("_", " ")}).`,
    policy,
  };
}

// ---------------------------------------------------------------------------------------------
// Detect: two windows that agree open a case
// ---------------------------------------------------------------------------------------------

/**
 * Open a case when the decision model calls the last `windows_needed` windows automated abuse
 * with the same intent. The model's answer sets no action here: it is one input to this rule.
 */
export function detect(windows, answers, { attack_threshold = 0.9, windows_needed = 2 } = {}) {
  const rows = windows.map((w) => {
    const answer = answers.find((a) => a.window_to === w.to);
    const ratio = w.cohort.cost_spent / w.cohort.cost_baseline;
    return { to: w.to, ratio, band: bandOf(ratio), answer, automated: Boolean(answer) && answer.answers.attack.noul >= attack_threshold };
  });
  let agreeing = 0;
  for (let i = rows.length - 1; i >= 0 && rows[i].automated && rows[i].answer.answers.intent.choice === rows[rows.length - 1].answer.answers.intent.choice; i--) agreeing++;
  const last = rows[rows.length - 1];
  return { opened: agreeing >= windows_needed, at: last.to, windows: rows.slice(rows.length - Math.max(agreeing, 1)), agreeing, ratio: last.ratio, band: last.band, answer: last.answer ?? null };
}

// ---------------------------------------------------------------------------------------------
// Replay: a recorded case through the six stages
// ---------------------------------------------------------------------------------------------

const TEST_WORDS = {
  "cohort.spend_vs_baseline": (t) => `cohort spend back under x${t.value}`,
  "human_check.pass_rate": (t) => (t.baseline_offset !== undefined ? `human-check pass rate ${t.baseline_offset < 0 ? "−" : "+"}${Math.abs(t.baseline_offset * 100)} pt` : `human-check pass rate ${t.op} ${t.value * 100}%`),
  "signed_in.challenged_share": (t) => `signed-in sessions challenged ${t.op} ${t.value * 100}%`,
  "complaints.by_reference": (t) => `complaints by reference ${t.op} ${t.value}`,
  "priced_paths.completion_rate": (t) => (t.baseline_offset !== undefined ? `completions on priced paths ${t.baseline_offset < 0 ? "−" : "+"}${Math.abs(t.baseline_offset * 100)} pt` : `completions on priced paths ${t.op} ${t.value * 100}%`),
};
/** A test in a few plain words, for the line under a draft. */
export const describeTest = (expr) => { const t = parseTest(expr); return TEST_WORDS[t.metric](t); };

const windowsWord = (n) => `${capital(numberWord(n))} window${n === 1 ? "" : "s"}`;
const timesWord = (ratio) => { const n = Math.floor(ratio); return n === 2 ? "twice" : `${numberWord(n)} times`; };
const personName = (id) => (id.length <= 3 ? id.toUpperCase() : id);
// Where a person answered, as the words a timeline and a receipt use.
const VIA_WORDS = { slack: "in Slack", console: "in the console", pull_request: "in a pull request", cli: "from the CLI", api: "over the API" };
// Who filled in the typed change. A coding agent over MCP sits where the Warden sits: it drafts,
// and the same code compiles, simulates and waits for the same approval.
const DRAFTERS = { warden: "the Warden", mcp: "your coding agent over MCP", person: "you" };

/**
 * Replay a recorded case. Reads the model's typed answers from `recording.model` and the traffic
 * and people's answers from `recording.recorded`, runs every deterministic step above on them and
 * returns { case, timeline, change, versions, verification, indicators, agent }.
 * Each timeline entry is { stage, label, at, time, who, actors, status, text, evidence }.
 *
 * Options replay the same recording another way, for a page or a terminal session:
 *   drafted_by  "warden" (the default), "mcp" (your own coding agent sent the same typed change
 *               over the MCP server) or "person"
 *   decision    a person's answer in place of the recorded one, or null for "nobody has answered"
 *   until       a stage id from "detect" to "verify": stop once that stage is done
 * None of them lets a model approve: an approval is still made only by personApproval from a
 * person's answer, or by envelopeApproval from limits a person wrote.
 */
export function replayCase(recording, { drafted_by = "warden", decision, until = null } = {}) {
  if (recording?.schema !== "br.case.recording.v1") throw new Error("not a recorded case (schema br.case.recording.v1)");
  if (!DRAFTERS[drafted_by]) throw new Error(`drafted_by is warden, mcp or person, not ${drafted_by}`);
  if (until !== null && !["detect", "investigate", "draft", "apply", "verify"].includes(until)) throw new Error(`until is a stage from detect to verify, not ${until}`);
  const { model, recorded } = recording;
  const answer = decision === undefined ? recorded.decision : decision;
  const base = recording.policy;
  const policy = base.policy;
  const cohort = parseCohort(recording.case.cohort);
  const timeline = [];
  const entry = (stage, at, fields) => { const s = STAGES.find((x) => x.id === stage); timeline.push({ stage, label: s.label, at, time: clock(at), who: fields.who ?? s.who, actors: fields.actors ?? s.actors, status: fields.status ?? "done", text: fields.text, evidence: fields.evidence ?? null }); };

  // The Warden may only have used its nine tools, and only two of them write, onto the case.
  for (const call of model.warden.tool_calls) if (!AGENT_TOOLS[call.tool]) throw new Error(`${call.tool} is not one of the Warden's tools`);

  // 1. Detect. Code bands each window and applies the two-window rule to the model's answers.
  const d = detect(recorded.detect_windows, model.decision_model);
  if (!d.opened) throw new Error("the recorded windows do not open a case: the decision model's answers do not agree across two windows");
  const intent = d.answer.answers.intent.choice;
  entry("detect", d.at, {
    text: `${capital(recording.case.path_class)} spend from ${cohort.short} is ${timesWord(d.ratio)} its baseline for a ${ORDINALS[d.agreeing]} window. The decision model answers: automated, ${intent.replace(/_/g, " ")}.`,
    evidence: `state_5m ${d.windows.map((w) => clock(w.to)).join(", ")} · answer ${d.answer.answer_id} · bands cost_vs_baseline ${d.band}`,
  });
  const versions = [{ ...base }];
  const result = { recording: recording.schema, sample_data: recording.sample_data === true, case: { ...recording.case, classification: null, state: "open", verdict: null, opened_at: d.at, closed_at: null, minutes_to_verified: null }, timeline, change: null, versions, verification: null, indicators: [], agent: { paused_cohorts: [...(recorded.agent_state?.paused_cohorts ?? [])] } };
  const finish = () => { result.case.header = header(result); return result; };
  if (until === "detect") return finish();

  // 2. Investigate. The sentence is the Warden's, stored. The receipt under it is counted here
  //    from what its read tools returned.
  const finding = model.warden.finding;
  const named = model.warden.tool_calls.filter((c) => c.tool === "metric");
  const rows = named.reduce((n, c) => n + recorded.tool_results.find((r) => r.call === c.call).rows, 0);
  const span = named[0].args.window;
  entry("investigate", finding.at, {
    text: finding.summary,
    evidence: `${named.length} named queries · ${thousands(rows)} rows · window ${clock(span.from)} to ${clock(span.to)}`,
  });
  result.case.classification = finding.classification;
  if (until === "investigate") return finish();

  // 3. Draft. The Warden filled in a typed change; code compiles it, simulates it and writes the
  //    sentence a person reads.
  const draft = model.warden.draft_change;
  const id = `chg_${recording.case.id.slice(5)}_1`;
  const compiled = compileChange({ type: draft.type, params: draft.params, expires: draft.expires }, policy, { id });
  if (!compiled.ok) throw new Error(`the recorded draft does not compile: ${compiled.errors.join("; ")}`);
  const simulation = simulateChange(compiled, policy, recorded.traffic_24h);
  const ceiling = checkCeiling(simulation, policy);
  if (!ceiling.ok) {
    // Over the site's ceiling: no change exists, nobody is asked, and the case says why.
    entry("draft", draft.at, { who: drafted_by === "warden" ? undefined : `${DRAFTERS[drafted_by] === "you" ? "you draft" : "your coding agent drafts"}, code compiles and simulates`, status: "refused", text: `${compiled.summary} Refused: ${ceiling.errors[0]}. It reaches nobody; the case stays open for a narrower draft.`, evidence: `reason ${ceiling.code} · simulated on the last 24 hours · no change drafted` });
    return finish();
  }
  const check = checkEnvelope(compiled, simulation, policy, recorded.agent_state ?? {});
  const tests = [{ kind: "success", expr: draft.success, source: "change" }, { kind: "harm", expr: draft.harm, source: "change" }];
  // At L2 the envelope's own revert conditions are harm tests on every unattended change.
  if (check.outcome === "fits") for (const expr of policy.autonomy.envelope.verify?.revert_if ?? []) if (!tests.some((t) => t.expr === expr)) tests.push({ kind: "harm", expr, source: "envelope" });
  const after_windows = policy.autonomy?.envelope?.verify?.after_windows ?? 3;
  entry("draft", draft.at, {
    who: drafted_by === "warden" ? undefined : `${DRAFTERS[drafted_by] === "you" ? "you draft" : "your coding agent drafts"}, code compiles and simulates`,
    text: `${compiled.summary} Simulated on the last 24 hours: ${percent(simulation.affected_share)} of sessions affected, ${thousands(simulation.signed_in_affected)} signed-in.`,
    evidence: `diff +${compiled.diff.added} −${compiled.diff.removed} against policy v${base.version} · success: ${describeTest(draft.success)} · harm: ${describeTest(draft.harm)}`,
  });

  // The change as spec/openapi.yaml's Change schema describes it.
  const change = {
    id, case_id: recording.case.id, type: compiled.change.type, params: compiled.change.params, expires: compiled.change.expires,
    summary: compiled.summary, reason: draft.reason, state: "awaiting_approval", drafted_at: draft.at, drafted_by, base_version: base.version,
    diff: { added: compiled.diff.added, removed: compiled.diff.removed, text: compiled.diff.lines.map((l) => `${l}\n`).join("") },
    simulation, tests: tests.map((t) => ({ ...t, after_windows, result: "pending" })), envelope: check,
    approver: null, keep: null, workflow: null, applied_version: null, applied_at: null, expires_at: null, verdict: null, reverted_version: null, reverted_at: null, revert_reason: null,
  };
  result.change = change;
  result.case.state = "awaiting_approval";
  if (until === "draft") return finish();

  // 4. Apply. A person's recorded yes, or the envelope's limits. Otherwise nothing is applied.
  let approval = null;
  if (check.outcome === "fits") approval = envelopeApproval(check, compiled, draft.at);
  else if (answer?.decision === "approve") approval = personApproval(answer, policy);
  if (!approval) {
    const first = check.reasons.find((r) => !r.code.startsWith("level_")) ?? check.reasons[0];
    const approvers = policy.autonomy?.approvers ?? [];
    if (answer?.decision === "reject") {
      change.state = "rejected";
      result.case.state = "open";
      entry("apply", answer.at, { who: "you", actors: ["person"], status: "rejected", text: `Rejected by ${personName(answer.by)}. Nothing is applied; the standing rules carry on.`, evidence: `approver ${answer.by}@` });
      return finish();
    }
    entry("apply", draft.at, {
      status: "waiting",
      text: `${first.code === "path_class_never" ? `Outside the envelope: ${compiled.change.params.path_class} always needs a person.` : `Needs a person: ${first.text}.`} Waiting for ${approvers.map(personName).join(" or ")}; nothing is applied.`,
      evidence: `${check.reasons.map((r) => `reason ${r.code}`).join(" · ")} · approvers ${approvers.join(", ")} · no answer means no change`,
    });
    return finish();
  }
  const applied = applyChange({ compiled, base, approval, at: approval.at, workflow: recorded.workflow ?? null, case_id: recording.case.id });
  versions.push(applied);
  Object.assign(change, { state: "applied", approver: applied.approver, keep: answer?.keep ?? (change.expires ? "temporary" : "permanent"), workflow: applied.workflow, applied_version: applied.version, applied_at: applied.published_at, expires_at: applied.expires_at });
  result.case.state = "applied";
  const expiry = change.expires ? ` with a ${durationWords(change.expires).replace(" ", "-").replace(/s$/, "")} expiry` : "";
  entry("apply", applied.published_at, approval.kind === "person"
    ? { who: "you", actors: ["person"], text: `Approved by ${personName(approval.id)} ${VIA_WORDS[approval.via] ?? `by ${approval.via}`}. Published as policy v${applied.version}${expiry}.`, evidence: `approver ${approval.id}@ · workflow ${applied.workflow}` }
    : { who: "your envelope", actors: ["envelope"], text: `Inside the envelope: rule ${approval.id} allows it. Published as policy v${applied.version}${expiry}.`, evidence: `approver envelope rule ${approval.id} · workflow ${applied.workflow}` });

  if (until === "apply") return finish();

  // 5. Verify. Arithmetic over the windows since the version went live.
  const v = verifyChange({ tests, windows: recorded.windows_after_apply, baseline: recorded.baseline, after_windows, at_detect: d.ratio });
  result.verification = v;
  if (!v.ready) return finish();
  const settled = [...v.success, ...v.harm];
  change.tests = change.tests.map((t) => { const r = settled.find((x) => x.kind === t.kind && x.expr === t.expr); return { ...t, result: r.result, observed: r.observed, threshold: r.threshold, baseline: r.baseline }; });
  result.case.verdict = v.verdict;
  result.case.minutes_to_verified = minutesBetween(d.at, v.at);
  const at = recorded.windows_after_apply[v.windows - 1];
  const passDelta = Math.round((METRICS["human_check.pass_rate"](at) - METRICS["human_check.pass_rate"](recorded.baseline)) * 100);
  const complaints = recorded.windows_after_apply.slice(0, v.windows).reduce((n, w) => n + w.complaints.by_reference, 0);
  const tripped = v.harm.filter((h) => h.result === "tripped");
  const verifyText = `${windowsWord(v.windows)} later: cohort spend at ${oneDecimal(METRICS["cohort.spend_vs_baseline"](at))} times baseline. Human-check pass rate ${passDelta === 0 ? "unchanged" : `${passDelta < 0 ? "down" : "up"} ${Math.abs(passDelta)} pt`}. ${complaints ? `${capital(numberWord(complaints))} new complaint${complaints === 1 ? "" : "s"}` : "No new complaints"} by reference.`;
  change.verdict = { verdict: v.verdict, at: v.at, windows: v.windows, action: v.verdict === "harmful" ? "reverted" : "none", note: verifyText };
  entry("verify", v.at, {
    text: verifyText,
    evidence: tripped.length ? `harm test tripped: ${tripped.map((h) => h.expr).join(" · ")}` : `success ${v.success.every((s) => s.holds) ? "met" : "not met"} · harm test clear`,
  });

  if (until === "verify") return finish();

  // 6. Roll back. On a failed harm test at once; otherwise when the expiry is reached.
  const now = v.verdict === "harmful" ? v.at : applied.expires_at;
  const reason = now ? dueRollback({ version: applied, verification: v, now }) : null;
  if (!reason) { result.case.state = v.verdict === "worked" ? "closed" : "open"; result.case.closed_at = v.verdict === "worked" ? v.at : null; return finish(); }
  const reverted = rollBack({ current: applied, compiled, reason, at: now, workflow: recorded.workflow ?? null });
  versions.push(reverted);
  Object.assign(change, { state: "reverted", reverted_version: reverted.version, reverted_at: now, revert_reason: reason });
  const later = recorded.windows_after_revert ?? [];
  let text;
  if (reason === "harm_test") {
    result.agent.paused_cohorts.push(recording.case.cohort);
    const clear = later.findIndex((w) => tests.filter((t) => t.kind === "harm").every((t) => !evaluateTest(t.expr, w, recorded.baseline).holds));
    text = `Harm test failed; v${applied.version}'s change reverted as v${reverted.version}, ${minutesBetween(applied.published_at, now)} minutes after it went live.${clear >= 0 ? ` The harm tests are clear again ${numberWord(clear + 1)} window${clear ? "s" : ""} later.` : ""} Unattended changes for ${cohort.short} are paused until a person looks. Case closed as harmful.`;
    result.case.state = "closed";
  } else {
    const calm = later.length >= after_windows && later.slice(0, after_windows).every((w) => bandOf(METRICS["cohort.spend_vs_baseline"](w)) === "at_baseline");
    result.indicators = calm ? finding.indicators.map((i) => ({ ...i, case_id: recording.case.id, first_seen: d.at })) : [];
    const kinds = new Set(result.indicators.map((i) => i.kind));
    text = `Expiry reached; v${applied.version}'s change reverted as v${reverted.version}. ${calm ? `Spend stayed at baseline for ${numberWord(after_windows)} more windows. Case closed; ${kinds.has("asn") || kinds.has("network_prefix") ? "networks" : "its signals"} saved as indicators.` : "Spend rose again after the revert; the case stays open for another draft."}`;
    result.case.state = calm ? "closed" : "open";
  }
  result.case.closed_at = result.case.state === "closed" ? (later[after_windows - 1]?.to ?? now) : null;
  entry("roll_back", now, { text });
  return finish();
}

function header(r) {
  const c = r.case;
  let tail;
  if (c.state === "awaiting_approval") tail = "awaiting approval";
  else if (c.verdict === "worked" && c.state === "closed") tail = `closed · contained · ${c.minutes_to_verified} min`;
  else if (c.verdict === "harmful") tail = `closed · harmful · reverted in ${minutesBetween(r.change.applied_at, r.versions[r.versions.length - 1].published_at)} min`;
  else tail = c.state.replace(/_/g, " ");
  return `${c.id} · ${c.title} · ${tail}`;
}

/**
 * The replay as a terminal timeline: one block per stage, wrapped at `width` columns. With no
 * width it wraps at 96 and keeps the header on one line, as `npm run replay` prints it; a caller
 * that passes a width gets every line inside it, the header included.
 */
export function formatTimeline(replay, { width: asked } = {}) {
  const width = asked ?? 96;
  const wrap = (text, indent = "       ") => {
    const lines = [];
    let line = "";
    for (const word of text.split(" ")) {
      if (line && indent.length + line.length + 1 + word.length > width) { lines.push(line); line = word; } else line = line ? `${line} ${word}` : word;
    }
    if (line) lines.push(line);
    return lines.map((l) => indent + l);
  };
  const out = [...(asked === undefined ? [replay.case.header] : wrap(replay.case.header, "")), ...wrap(`${replay.sample_data ? "Sample data. " : ""}The model's answers are read from the recording; code does the rest.`, ""), ""];
  for (const e of replay.timeline) {
    out.push(`${e.time}  ${e.label.padEnd(13)}${e.who}${e.status === "done" ? "" : ` · ${e.status}`}`, ...wrap(e.text));
    if (e.evidence) out.push(...wrap(e.evidence));
    out.push("");
  }
  const c = replay.change;
  const foot = [`policy ${replay.versions.map((v) => `v${v.version}`).join(" → ")}`, ...(c ? [`change ${c.type}`, c.state.replace(/_/g, " ")] : ["no change drafted"])];
  if (replay.case.verdict) foot.push(`verdict ${replay.case.verdict.replace(/_/g, " ")}`);
  if (replay.case.verdict === "worked") foot.push(`${replay.case.minutes_to_verified} min from detect to verified`);
  out.push(...wrap(foot.join(" · "), ""));
  return out.join("\n");
}

// ---------------------------------------------------------------------------------------------
// What the br CLI prints. Each function takes the object the API returns (spec/openapi.yaml: Case,
// Change, AgentStatus) and returns text, so a terminal, a docs page and a test show the same lines.
//   br cases list            formatCases(cases)        listCases
//   br cases show CASE-0214  formatTimeline(replay, { width: 72 })   getCase
//   br changes show          formatChanges(changes)    listChanges
//   br changes show <id>     formatChange(change)      getChange; approve, reject and revert print it too
//   br agent status          formatAgent(status)       getAgent; pause and resume print it too
// ---------------------------------------------------------------------------------------------

// The CLI's lists, receipts and status wrap at 72 columns: an 80-column terminal and a docs code
// card both hold them. formatTimeline keeps its own default; `br cases show` passes this width.
const PRINT_WIDTH = 72;
const words = (v) => String(v).replace(/_/g, " ");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayClock = (at) => { const d = new Date(ms(at)); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${clock(at)}`; };
const columns = (head, rows) => {
  const all = [head, ...rows];
  const widths = head.map((_, i) => Math.max(...all.map((r) => r[i].length)));
  return all.map((r) => r.map((cell, i) => (i === r.length - 1 ? cell : cell.padEnd(widths[i]))).join("  ")).join("\n");
};
const wrapText = (text, width, indent = "") => {
  const lines = [];
  let line = "";
  for (const word of text.split(" ")) {
    if (line && indent.length + line.length + 1 + word.length > width) { lines.push(line); line = word; } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines.map((l, i) => (i ? indent : "") + l);
};
const LEVEL_LABEL = { explain: "L0 Explain", approve: "L1 Approve", envelope: "L2 Envelope" };

/** The case inbox, newest first: a line of facts and a line for the title, for each case. */
export function formatCases(cases, { width = PRINT_WIDTH } = {}) {
  const verdict = (c) => (c.verdict ? words(c.verdict) : c.state === "closed" ? "no change" : "none yet");
  const facts = columns(["CASE", "OPENED", "TYPE", "STATE", "VERDICT"], cases.map((c) => [c.id, dayClock(c.opened_at), words(c.type), words(c.state), verdict(c)])).split("\n");
  const indent = " ".repeat(11);
  // The classification is printed when the Warden's finding disagrees with what opened the case.
  const title = (c) => `${c.title}${c.classification && c.classification !== c.type ? ` · classified ${words(c.classification)}` : ""}`;
  return [facts[0], ...cases.flatMap((c, i) => [facts[i + 1], ...wrapText(title(c), width - indent.length).map((l) => indent + l)])].join("\n");
}

/** A list of changes, newest first: a line of facts and the sentence a person reads, for each. */
export function formatChanges(changes, { width = PRINT_WIDTH } = {}) {
  const versions = (c) => [c.base_version, c.applied_version, c.reverted_version].filter((v) => v != null).map((v) => `v${v}`).join(" → ");
  const facts = columns(["CHANGE", "CASE", "TYPE", "STATE", "POLICY"], changes.map((c) => [c.id, c.case_id, c.type, words(c.state), versions(c)])).split("\n");
  const indent = " ".repeat(12);
  return [facts[0], ...changes.flatMap((c, i) => [facts[i + 1], ...wrapText(c.summary ?? "", width - indent.length).map((l) => indent + l)])].join("\n");
}

/**
 * One change as its receipt: who drafted it, what the simulation found, the two tests it declared,
 * what the envelope said, who approved it, the versions it published, its verdict and its diff.
 * A line is printed only once its fact exists, so a draft is short and a closed change is whole.
 */
export function formatChange(change, { width = PRINT_WIDTH } = {}) {
  const c = change;
  const rows = [];
  const row = (label, text) => rows.push(...wrapText(text, width, " ".repeat(11)).map((l, i) => (i ? l : label.padEnd(11) + l)));
  if (c.drafted_at) row("drafted", `${clock(c.drafted_at)}${c.drafted_by ? ` by ${DRAFTERS[c.drafted_by] ?? c.drafted_by}` : ""}${c.base_version != null ? `, against policy v${c.base_version}` : ""}`);
  row("change", [...Object.entries(c.params ?? {}).map(([k, v]) => `${k} ${typeof v === "object" ? JSON.stringify(v) : v}`), ...(c.expires ? [`expires ${c.expires}`] : [])].join(" · "));
  if (c.simulation) row("simulated", `last 24 hours · ${thousands(c.simulation.sessions_affected)} of ${thousands(c.simulation.sessions_evaluated)} sessions affected (${percent(c.simulation.affected_share)}) · ${thousands(c.simulation.signed_in_affected)} signed-in`);
  const shown = (t, x) => (/(share|rate)$/.test(t.metric ?? parseTest(t.expr).metric) ? percent(x) : String(x));
  for (const t of c.tests ?? []) {
    const settled = t.observed === undefined || t.observed === null || t.result === "not_evaluated" ? "" : ` at ${shown(t, t.observed)}${t.kind === "harm" ? `, limit ${shown(t, t.threshold)}` : ""}`;
    row(t.kind, `${t.expr} · ${words(t.result ?? "pending")}${settled}${t.source === "envelope" ? " · from the envelope" : ""}`);
  }
  if (c.envelope) row("envelope", c.envelope.outcome === "fits" ? `fits rule ${c.envelope.rule}: applied without waiting` : `needs a person: ${c.envelope.reasons.map((r) => r.text).join("; ")}`);
  if (c.approver) row("approved", c.approver.kind === "person" ? `${clock(c.approver.at)} by ${c.approver.id} ${VIA_WORDS[c.approver.via] ?? ""}${c.keep ? ` · ${c.keep}` : ""}${c.workflow ? ` · workflow ${c.workflow}` : ""}`.replace("  ", " ") : `${clock(c.approver.at)} by envelope rule ${c.approver.id}${c.workflow ? ` · workflow ${c.workflow}` : ""}`);
  if (c.applied_version != null) row("applied", `${clock(c.applied_at)} as policy v${c.applied_version}${c.expires_at ? ` · expires ${clock(c.expires_at)}` : ""}`);
  if (c.verdict) row("verdict", `${clock(c.verdict.at)} ${words(c.verdict.verdict)}, after ${c.verdict.windows} window${c.verdict.windows === 1 ? "" : "s"}`);
  if (c.reverted_version != null) row("reverted", `${clock(c.reverted_at)} as policy v${c.reverted_version} · ${{ expiry: "expiry reached", harm_test: "harm test failed", person: "a person asked" }[c.revert_reason] ?? c.revert_reason}`);
  if (c.state === "rejected") row("rejected", "nothing is applied; the standing rules carry on");
  const out = [...wrapText(`${c.id} · ${c.case_id} · ${c.type} · ${words(c.state)}`, width), ...wrapText(c.summary ?? "", width), "", ...rows];
  if (c.diff?.text) out.push("", `diff +${c.diff.added} −${c.diff.removed}${c.base_version != null ? ` against policy v${c.base_version}` : ""}`, ...c.diff.text.trimEnd().split("\n"));
  return out.join("\n");
}

/** The Warden's status: running or paused, its level, its model, its key and what waits. */
export function formatAgent(status, { width = PRINT_WIDTH } = {}) {
  const s = status;
  const rows = [];
  const row = (label, text) => rows.push(...wrapText(text, width, " ".repeat(11)).map((l, i) => (i ? l : label.padEnd(11) + l)));
  if (s.state === "paused") row("paused", [`${dayClock(s.paused_at)} by ${s.paused_by?.id ?? "a person"}${s.paused_by?.via ? ` ${VIA_WORDS[s.paused_by.via]}` : ""}`, ...(s.pause_reason ? [s.pause_reason.replace(/\.$/, "")] : []), `${s.cancelled_investigations ?? 0} investigations cancelled`].join(" · "));
  if (s.model) row("model", `${s.model.name} · ${s.model.source === "local" ? "a local model" : "your own key"} · ${s.model.reachable ? "answering" : "not answering: cases queue"}`);
  row("key", `${s.credential ?? "agentKey"}, read-only · ${s.tools.length} tools, none publishes`);
  row("cases", `${s.open_cases} open · ${s.awaiting_approval} awaiting approval · ${s.queued_cases} queued · ${s.cases_today} opened today`);
  row("cohorts", s.paused_cohorts?.length ? `unattended changes paused for ${s.paused_cohorts.join(", ")}` : "no cohort paused");
  if (s.last_window) row("last look", `${dayClock(s.last_window)}, the last five-minute window`);
  const tail = s.state === "paused" ? ["", ...wrapText("Budgets, the challenge ladder and the policy file keep deciding every request.", width)] : [];
  return [`${s.name} · ${s.state} · ${LEVEL_LABEL[s.level] ?? s.level}`, ...rows, ...tail].join("\n");
}

// ---------------------------------------------------------------------------------------------
// From a terminal: node site/assets/caseloop.mjs [case-0214 | case-0217 | case-0031] [--change | --json]
// --change prints the change's receipt, as `br changes show <id>` does, in place of the timeline.
// A browser never enters this block: it has no process, and nothing above it touches Node.
// ---------------------------------------------------------------------------------------------
if (typeof process !== "undefined" && process.argv?.[1]) {
  const { pathToFileURL } = await import("node:url");
  const { readFileSync, existsSync, realpathSync } = await import("node:fs");
  if (existsSync(process.argv[1]) && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
    const args = process.argv.slice(2);
    const name = args.find((a) => !a.startsWith("--")) ?? "case-0214";
    const file = existsSync(name) ? pathToFileURL(name) : new URL(`cases/${name.replace(/\.json$/, "")}.json`, import.meta.url);
    let recording;
    try { recording = JSON.parse(readFileSync(file, "utf8")); } catch (e) {
      console.error(`No recorded case at ${name}: ${e.message}`);
      process.exit(1);
    }
    const replay = replayCase(recording);
    console.log(args.includes("--json") ? JSON.stringify(replay, null, 2) : args.includes("--change") ? formatChange(replay.change) : formatTimeline(replay));
  }
}
