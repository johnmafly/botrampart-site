// The recorded facts the console's counters run on.
//
//   node scripts/console-recorded.mjs           write the block into site/assets/dashboard-data.mjs
//
// The first sample site's counters describe the site and the day of the newest case's recording.
// The browser runs dashboard-data.mjs and loads no recording, so what the counters read is written
// into that module between `// recorded:begin` and `// recorded:end`, from three sources that are
// read and never typed: the recording (site/assets/cases/case-0217.json), its replay by
// replayCase(), and the spec's AgentRunning example. scripts/console.mjs does this before it writes
// the page, and its --check fails when the block is stale. This file imports nothing from
// dashboard-data.mjs, so it also runs when that module does not load (an emptied block).
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseYaml } from "./yaml.mjs";
import { parseCohort, replayCase } from "../site/assets/caseloop.mjs";

const root = new URL("..", import.meta.url).pathname;
const MODULE = `${root}site/assets/dashboard-data.mjs`;
// The newest case in the inbox, and its recording.
export const CURRENT_CASE = "CASE-0217";
const FILE = "case-0217";

// The three sources, in the shape scripts/console.mjs's sources() gives them.
export function recordedSources() {
  const recording = JSON.parse(readFileSync(`${root}site/assets/cases/${FILE}.json`, "utf8"));
  const spec = parseYaml(readFileSync(`${root}spec/openapi.yaml`, "utf8"));
  return {
    agent: spec.components.examples.AgentRunning.value,
    recordings: new Map([[CURRENT_CASE, recording]]),
    replays: new Map([[CURRENT_CASE, { ...replayCase(recording), file: FILE }]]),
  };
}

export function recordedFacts(S = recordedSources()) {
  const rec = S.recordings.get(CURRENT_CASE), r = S.replays.get(CURRENT_CASE);
  const t = rec.recorded.traffic_24h, p = rec.policy.policy;
  const stage = (id) => r.timeline.find((x) => x.stage === id);
  const cohort = parseCohort(r.case.cohort);
  return {
    source: `site/assets/cases/${r.file}.json`,
    site: r.case.site,
    case: { id: r.case.id, title: r.case.title, state: r.case.state, opened_at: r.case.opened_at, cohort: r.case.cohort, path_class: r.case.path_class,
      session_age: cohort.session_age, network_class: cohort.network_class, detected: stage("detect").text, waiting: r.timeline.at(-1).status === "waiting" ? r.timeline.at(-1).text : null },
    window: { from: t.from, to: t.to },
    last_window: S.agent.last_window,
    sessions: t.sessions,
    groups: t.groups,
    cohorts: Object.fromEntries([...new Set(t.groups.map((g) => g.cohort))].map((name) => [name, parseCohort(name).short])),
    rule_matches: t.rule_matches,
    detect_windows: rec.recorded.detect_windows,
    // The fields a rule reads as ai.attack and ai.confidence are the attack answer's.
    answers: rec.model.decision_model.map((a) => ({ window_to: a.window_to, answer_id: a.answer_id, cache: a.cache, attack: a.answers.attack.noul, confidence: a.answers.attack.confidence, intent: a.answers.intent.choice, action: a.answers.action.choice })),
    baseline: { human_check: rec.recorded.baseline.human_check },
    change: { id: r.change.id, case_id: r.change.case_id, type: r.change.type, params: r.change.params, expires: r.change.expires, summary: r.change.summary, state: r.change.state, simulation: r.change.simulation },
    policy: {
      version: rec.policy.version, published_at: rec.policy.published_at,
      path_classes: p.path_classes.map(({ name, cost }) => ({ name, cost })),
      provisional: p.budget.provisional, grant_pow: p.budget.grants.pow,
      risk_score: p.risk_score,
      rules: p.rules,
    },
  };
}

// The facts as the source of a function. One fact to a line; lists of records one record to a line.
const record = (v) => JSON.stringify(v).replace(/^\{"/, '{ "').replace(/\}$/, " }").replace(/":/g, '": ').replace(/,"/g, ', "');
function factLines(v, pad) {
  if (Array.isArray(v) && v.length > 1 && v.every((x) => x && typeof x === "object")) return `[\n${v.map((x) => `${pad}  ${record(x)},`).join("\n")}\n${pad}]`;
  if (v && typeof v === "object" && !Array.isArray(v) && Object.values(v).some((x) => Array.isArray(x) && x.length > 1 && typeof x[0] === "object")) {
    return `{\n${Object.entries(v).map(([k, x]) => `${pad}  ${JSON.stringify(k)}: ${factLines(x, `${pad}  `)},`).join("\n")}\n${pad}}`;
  }
  return v && typeof v === "object" ? record(v) : JSON.stringify(v);
}
const BLOCK = /(\/\/ recorded:begin\n)[\s\S]*?(\/\/ recorded:end)/;
export function fillRecorded(source, facts) {
  if (!BLOCK.test(source)) throw new Error("console: dashboard-data.mjs has no recorded block");
  const body = `// Written by scripts/console.mjs from ${facts.source} (and its replay) and the spec's\n// AgentRunning example. Do not edit: change the recording, then run node scripts/console.mjs.\nfunction recordedFacts() {\n  return ${factLines(facts, "  ")};\n}\n`;
  return source.replace(BLOCK, (all, open, close) => `${open}${body}${close}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const source = readFileSync(MODULE, "utf8");
  const next = fillRecorded(source, recordedFacts());
  if (next !== source) writeFileSync(MODULE, next);
  console.log(next === source ? "site/assets/dashboard-data.mjs: recorded block unchanged" : "site/assets/dashboard-data.mjs: recorded block written");
}
