// Home page motion (agent-first, 2026-12): the hero case is the one hero loop, and the loop section
// is pinned and stepped on scroll. Each is complete in the HTML; motion only adds. The source rules
// are held here, and the behaviour is measured in a browser: with JavaScript off, with reduced
// motion, and with motion on. Needs Playwright with Chromium, found as in header-width.test.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { extname, join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const dist = join(root, "dist");
if (!existsSync(join(dist, "index.html"))) {
  const { execFileSync } = await import("node:child_process");
  execFileSync(process.execPath, [join(root, "scripts", "build.mjs")], { stdio: "inherit" });
}
const page = readFileSync(join(dist, "index.html"), "utf8");
const src = (f) => readFileSync(join(root, f), "utf8");
const STAGES = ["Detect", "Investigate", "Draft", "Apply", "Verify", "Roll back"];

test("one hero loop: the case, written out closed in the HTML, with nothing hidden and no live region", () => {
  assert.equal((page.match(/<h1[\s>]/g) ?? []).length, 1, "one h1");
  assert.match(page, /<h1 id="hero-h">The bot defense that runs itself\.<\/h1>/, "a plain headline: no rolling words");
  assert.equal((page.match(/\bdata-case\b(?!-)/g) ?? []).length, 1, "one hero loop");
  const fig = page.match(/<figure class="ui casefile hero-case" data-case data-mock[^>]*>([\s\S]*?)<\/figure>/)?.[1];
  assert.ok(fig, "the hero case");
  assert.deepEqual([...fig.matchAll(/<p class="cf-sh"><time>[^<]+<\/time><b>([^<]+)<\/b>/g)].map((m) => m[1]), STAGES);
  assert.doesNotMatch(fig, /\shidden\b|data-play|is-wait|is-now|aria-live|aria-hidden="true">\s*<li/, "the HTML is the end state, all of it shown");
  assert.match(fig, /<span class="pill" data-case-state>closed<\/span><span class="pill good" data-case-end>contained<\/span><span class="pill" data-case-end>22 min<\/span>/);
  assert.doesNotMatch(page, /data-roll|data-gate|data-chat|news-pill/, "the rolling headline, the gate and the pill are gone");
});

test("the hero case's motion: started by view, paused off screen and in a hidden tab, never under reduced motion", () => {
  const js = src("site/assets/home.js");
  assert.match(js, /const reduce = matchMedia\("\(prefers-reduced-motion: reduce\)"\)\.matches;/);
  assert.match(js, /if \(caseEl && !reduce && "IntersectionObserver" in window\)/);
  assert.match(js, /if \(!onScreen \|\| document\.hidden\) return;/);
  assert.doesNotMatch(js, /scrollY|scrollTop|addEventListener\("scroll"|setInterval\(/, "no scroll listener and no free-running interval");
  assert.doesNotMatch(js, /style\.|innerHTML/, "it toggles classes and attributes, and writes no markup or style");
  // A stage that has not happened yet steps back in colour, never in opacity, so every word stays readable.
  const css = src("site/assets/agent.css");
  const motion = css.slice(css.lastIndexOf("@media (prefers-reduced-motion: no-preference) {"));
  assert.match(motion, /\.casefile\[data-play\] \.cf-stage\.is-wait \.cf-st, [^{]*\{ color: var\(--bone-3\); \}/);
  assert.doesNotMatch(motion.replace(/\/\*[\s\S]*?\*\//g, ""), /opacity/, "no opacity in the hero loop, keyframes included");
  assert.ok(css.indexOf(".casefile[data-play]") > css.lastIndexOf("@media (prefers-reduced-motion: no-preference) {"), "every data-play rule sits in the motion block");
});

test("the loop: pinned by CSS, stepped by view; every stage lit without JavaScript", () => {
  const loop = page.slice(page.indexOf('id="loop"'), page.indexOf('id="trust"'));
  assert.match(loop, /<div class="wrap loop" data-loop>/);
  assert.doesNotMatch(loop, /data-step|is-now|aria-current/, "nothing is dimmed in the HTML");
  const home = src("site/assets/home.css");
  assert.match(home, /@media \(min-width: 861px\) and \(min-height: 700px\) \{ \.loop-pin \{ position: sticky; top: 5\.6rem; \} \}/, "the heading and the loop map stay pinned beside the stages");
  assert.match(home, /\.loop-map \{ position: sticky; top: 3\.6rem;/, "on a phone the loop map stays under the header");
  const js = src("site/assets/home.js");
  assert.match(js, /if \(loop && !reduce && "IntersectionObserver" in window\)/);
  const block = js.slice(js.indexOf("2. The loop section steps"), js.indexOf("3. Arriving at the Autoinstall"));
  assert.match(block, /new IntersectionObserver\(/);
  assert.doesNotMatch(block, /addEventListener|setTimeout|setInterval|requestAnimationFrame/, "stepping follows the stages' own positions");
  const css = src("site/assets/agent.css");
  assert.match(css, /\[data-loop\]\[data-step\] \.lm:not\(\.is-now\) b \{ color: var\(--bone-2\); \}/, "a stage that is not being read steps back in colour only");
  assert.doesNotMatch(css.match(/\[data-loop\]\[data-step\][^{]*\{[^}]*\}/g).join(""), /opacity|display|visibility/);
});

// The package's motion gate (package.test.mjs) reads site.css; the home page's own stylesheets get
// the same rule here: outside prefers-reduced-motion: no-preference nothing animates, no transition
// moves transform or opacity, nothing is scroll-linked, and in agent.css nothing starts hidden.
for (const file of ["home.css", "agent.css"]) {
  test(`${file}: motion only inside prefers-reduced-motion: no-preference`, () => {
    let css = src(`site/assets/${file}`).replace(/\/\*[\s\S]*?\*\//g, "");
    for (;;) {
      const start = css.search(/@media \(prefers-reduced-motion: no-preference\) \{/);
      if (start < 0) break;
      let i = css.indexOf("{", start) + 1;
      for (let depth = 1; depth; i++) depth += css[i] === "{" ? 1 : css[i] === "}" ? -1 : 0;
      css = css.slice(0, start) + css.slice(i);
    }
    const still = css.replace(/@keyframes [\w-]+ \{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "");
    for (const [decl] of still.matchAll(/(?:^|[;{\s])animation(?:-name)?:\s*[^;}]+/g)) assert.match(decl, /:\s*none/, `animation outside the motion block: ${decl.trim()}`);
    for (const [decl] of still.matchAll(/transition:\s*[^;}]+/g)) assert.doesNotMatch(decl, /\b(transform|opacity|all)\b/, `transform or opacity transition outside the motion block: ${decl}`);
    assert.doesNotMatch(still, /animation-timeline/, "scroll-linked animation outside the motion block");
    if (file === "agent.css") assert.doesNotMatch(src(`site/assets/${file}`), /opacity:\s*0[;\s}]|visibility:\s*hidden/, "nothing starts hidden");
  });
}

/* ---------- In a browser ---------- */
async function loadPlaywright() {
  const tries = [
    () => import("playwright"),
    () => process.env.PLAYWRIGHT_MODULE && createRequire(process.env.PLAYWRIGHT_MODULE)("playwright"),
    () => createRequire(join(homedir(), "workspace/botrampart/greenhouse/package.json"))("playwright"),
  ];
  for (const t of tries) {
    try {
      const m = await t();
      if (m?.chromium) return m;
      if (m?.default?.chromium) return m.default;
    } catch { /* next */ }
  }
  return null;
}
const pw = await loadPlaywright();
let browser = null;
if (pw) {
  try { browser = await pw.chromium.launch(); } catch { browser = null; }
}
const skip = browser ? false : "Playwright with Chromium is not installed";
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webp": "image/webp", ".png": "image/png", ".ico": "image/x-icon" };
const server = createServer((req, res) => {
  let p = join(dist, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (existsSync(p) && statSync(p).isDirectory()) p = join(p, "index.html");
  if (!existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" });
  res.end(readFileSync(p));
});
const base = await new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(`http://127.0.0.1:${server.address().port}`)));

// What a reader can see of the hero case and the loop: every text element's effective opacity,
// visibility and contrast against the page, and which stage is marked.
const readCase = () => {
  const el = document.querySelector("[data-case]");
  const lum = (c) => { const [r, g, b] = c.match(/[\d.]+/g).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  let minContrast = 99;
  let hidden = 0;
  for (const p of el.querySelectorAll(".cf-st, .cf-ev, .cf-sh b, .cf-sh time, .cf-title, .cf-id")) {
    const s = getComputedStyle(p);
    let opacity = 1;
    for (let a = p; a; a = a.parentElement) opacity *= Number(getComputedStyle(a).opacity);
    if (opacity < 0.99 || s.visibility === "hidden" || !p.getClientRects().length) hidden++;
    // Signal Paper: ink on a white panel. The ground with the least contrast is the lit stage's
    // cobalt wash (8% over white), so every text colour is held against that.
    const c = (lum("rgb(237, 239, 254)") + 0.05) / (lum(s.color) + 0.05);
    minContrast = Math.min(minContrast, c);
  }
  const stages = [...el.querySelectorAll(".cf-stage")];
  return { play: el.hasAttribute("data-play"), now: stages.findIndex((s) => s.classList.contains("is-now")), waiting: stages.filter((s) => s.classList.contains("is-wait")).length, stages: stages.map((s) => s.querySelector(".cf-sh b").textContent), clock: el.querySelector("[data-case-clock]").textContent, state: el.querySelector("[data-case-state]").textContent, ends: [...el.querySelectorAll("[data-case-end]")].filter((e) => !e.hidden).map((e) => e.textContent), hidden, minContrast };
};

test("JavaScript off: the hero case shows all six stages and the loop shows every stage lit, at 1440, 390 and 360", { skip }, async () => {
  for (const [width, height] of [[1440, 900], [390, 844], [360, 800]]) {
    const ctx = await browser.newContext({ viewport: { width, height }, javaScriptEnabled: false });
    const p = await ctx.newPage();
    await p.goto(base + "/");
    const c = await p.evaluate(readCase);
    assert.deepEqual(c.stages, STAGES, `${width}px: six stages in order`);
    assert.deepEqual([c.play, c.now, c.waiting, c.hidden], [false, -1, 0, 0], `${width}px: the closed case, nothing dimmed or hidden`);
    assert.deepEqual([c.clock, c.state, c.ends], ["10:05 to 11:12", "closed", ["contained", "22 min"]], `${width}px`);
    const loop = await p.evaluate(() => ({ step: document.querySelector("[data-loop]").dataset.step ?? null, stages: [...document.querySelectorAll("[data-loop] .ls")].filter((s) => s.getClientRects().length && s.textContent.trim().length > 200).length, marks: [...document.querySelectorAll("[data-loop] .lm b")].map((b) => getComputedStyle(b).color) }));
    assert.equal(loop.step, null, `${width}px: no step is marked`);
    assert.equal(loop.stages, 6, `${width}px: six stages written out`);
    assert.equal(new Set(loop.marks).size, 1, `${width}px: every stage on the loop map is lit the same`);
    await ctx.close();
  }
});

test("reduced motion: the hero case never plays and the loop never steps", { skip }, async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const p = await ctx.newPage();
  await p.goto(base + "/");
  await p.waitForTimeout(2600); // the first stage would light after 1.6 s
  const c = await p.evaluate(readCase);
  assert.deepEqual([c.play, c.now, c.waiting, c.hidden], [false, -1, 0, 0]);
  await p.evaluate(() => document.querySelector("#stage-apply").scrollIntoView({ block: "center", behavior: "instant" }));
  await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => document.querySelector("[data-loop]").dataset.step ?? null), null);
  assert.deepEqual(await p.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").map((a) => a.animationName ?? a.transitionProperty)), [], "nothing is running");
  await ctx.close();
});

test("motion on: the case steps Detect to Roll back with its clock and state, every word readable, then holds closed", { skip }, async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });
  const p = await ctx.newPage();
  await p.goto(base + "/");
  const want = [["10:05", "open", []], ["10:06", "investigating", []], ["10:07", "awaiting approval", []], ["10:12", "applied · policy v13", []], ["10:27", "verified", ["contained", "22 min"]], ["11:12", "closed", ["contained", "22 min"]]];
  for (let i = 0; i < 6; i++) {
    await p.waitForFunction((n) => document.querySelectorAll("[data-case] .cf-stage")[n].classList.contains("is-now"), i, { timeout: 8000 });
    await p.waitForTimeout(700); // past the colour transition
    const c = await p.evaluate(readCase);
    assert.deepEqual([c.play, c.now, c.waiting], [true, i, 5 - i], `stage ${i + 1}: ${STAGES[i]} is being worked`);
    assert.deepEqual([c.clock, c.state, c.ends], want[i], `stage ${i + 1}: clock, state and outcome`);
    assert.equal(c.hidden, 0, `stage ${i + 1}: no stage text is hidden or faded`);
    assert.ok(c.minContrast >= 4.5, `stage ${i + 1}: the dimmest stage text has contrast ${c.minContrast.toFixed(2)}:1`);
  }
  await p.waitForFunction(() => !document.querySelector("[data-case]").hasAttribute("data-play"), null, { timeout: 8000 });
  const end = await p.evaluate(readCase);
  assert.deepEqual([end.now, end.waiting, end.clock, end.state], [-1, 0, "10:05 to 11:12", "closed"], "it holds on the closed case, as the HTML has it");
  // Off screen it stops: no stage is lit while the reader is further down the page.
  await p.evaluate(() => document.querySelector("#pricing").scrollIntoView({ behavior: "instant" }));
  await p.waitForTimeout(6500);
  assert.equal((await p.evaluate(readCase)).play, false, "paused while off screen");
  await ctx.close();
});

test("motion on, on a phone: the stacked case starts playing from the first screen, with every stage still readable", { skip }, async () => {
  for (const [width, height] of [[390, 844], [360, 800]]) {
    const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: "no-preference", isMobile: true, hasTouch: true });
    const p = await ctx.newPage();
    await p.goto(base + "/");
    await p.waitForFunction(() => document.querySelector("[data-case] .cf-stage").classList.contains("is-now"), null, { timeout: 6000 });
    await p.waitForTimeout(700);
    const c = await p.evaluate(readCase);
    assert.deepEqual([c.play, c.now, c.clock, c.state], [true, 0, "10:05", "open"], `${width}px: Detect is being worked`);
    assert.equal(c.hidden, 0, `${width}px: nothing hidden`);
    assert.ok(c.minContrast >= 4.5, `${width}px: contrast ${c.minContrast.toFixed(2)}:1`);
    // The header of the case (its state and clock) is what a phone's first screen shows of the loop: it must not move the page.
    const h1 = await p.evaluate(() => document.querySelector("[data-case]").getBoundingClientRect().height);
    await p.waitForFunction(() => document.querySelectorAll("[data-case] .cf-stage")[1].classList.contains("is-now"), null, { timeout: 6000 });
    const h2 = await p.evaluate(() => document.querySelector("[data-case]").getBoundingClientRect().height);
    assert.equal(h2, h1, `${width}px: the case keeps its height while it plays`);
    await ctx.close();
  }
});

test("motion on: scrolling steps the loop one stage at a time while the loop map stays pinned (1440) or under the header (390)", { skip }, async () => {
  for (const [width, height, mobile] of [[1440, 900, false], [390, 844, true]]) {
    const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: "no-preference", isMobile: mobile, hasTouch: mobile });
    const p = await ctx.newPage();
    await p.goto(base + "/");
    const tops = await p.evaluate(() => [...document.querySelectorAll("[data-loop] .ls")].map((s) => s.getBoundingClientRect().top + scrollY));
    const seen = [];
    for (let i = 0; i < tops.length; i++) {
      await p.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), Math.round(tops[i] - height * 0.36));
      await p.waitForFunction((n) => document.querySelector("[data-loop]").dataset.step === String(n), i + 1, { timeout: 4000 });
      seen.push(await p.evaluate(() => { const l = document.querySelector("[data-loop]"); const now = [...l.querySelectorAll(".lm.is-now")]; return { now: now.map((m) => m.querySelector("b").textContent), current: l.querySelectorAll('.lm a[aria-current="step"]').length, mapTop: Math.round(l.querySelector(".loop-map").getBoundingClientRect().top), mapBottom: Math.round(l.querySelector(".loop-map").getBoundingClientRect().bottom) }; }));
    }
    assert.deepEqual(seen.map((s) => s.now), STAGES.map((s) => [s]), `${width}px: one stage lit at a time, in order`);
    for (const s of seen) assert.equal(s.current, 1, `${width}px: the lit stage is marked for assistive technology`);
    const pinned = seen.slice(1).map((s) => s.mapTop);
    assert.equal(new Set(pinned).size, 1, `${width}px: the loop map does not move from stage 2 to stage 6 (${pinned.join(", ")})`);
    assert.ok(pinned[0] >= 0 && seen[1].mapBottom <= height, `${width}px: and it is on screen`);
    await ctx.close();
  }
});

test.after(async () => {
  await browser?.close();
  server.close();
});
