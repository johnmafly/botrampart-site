// Signal Paper (design system v4, 2026-12-04; the owner's pick): one light ground, black ink and one
// cobalt accent on the intro pages, the docs and the console. The rules of the theme are held in the
// source, and what a reader gets is measured in a browser: readable text on every page at desktop
// and phone widths (and in the docs' dark choice), a visible focus ring on every tab stop, and a hero
// chart that is whole without JavaScript, still under reduced motion, and follows the case when it
// plays. Needs Playwright with Chromium, found as in header-width.test.mjs.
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
const src = (f) => readFileSync(join(root, f), "utf8");
const SHEETS = ["site.css", "home.css", "agent.css", "app.css", "docs.css", "picker.css", "build.css"];
const bare = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "");

test("tokens: a light ground, black ink and one cobalt accent, declared once in site.css", () => {
  const css = src("site/assets/site.css");
  const rootRule = css.match(/:root \{[\s\S]*?\n\}/)[0];
  for (const [name, value] of [["ink-0", "#f5f5f2"], ["ink-1", "#ffffff"], ["bone", "#0e0f12"], ["acc", "#1b3bf5"], ["acc-ink", "#ffffff"]]) assert.match(rootRule, new RegExp(`--${name}: ${value};`), `--${name}`);
  assert.match(rootRule, /color-scheme: light;/);
  assert.match(rootRule, /--ink-rgb: 14 15 18;[\s\S]*--acc-rgb: 27 59 245;/, "tints are written from colour triplets");
  // The old accents now name the one accent or ink, so every older rule follows without a rewrite.
  assert.match(rootRule, /--ember: var\(--acc\);[\s\S]*--amber: var\(--acc\);[\s\S]*--frost: var\(--bone\);/);
  const head = src("site/_partials/head.html");
  assert.match(head, /<meta name="color-scheme" content="light">/);
  assert.match(head, /<meta name="theme-color" content="#f5f5f2">/);
  for (const f of SHEETS.filter((f) => f !== "site.css")) assert.doesNotMatch(bare(src(`site/assets/${f}`)), /--acc: #1b3bf5|--ink-0: #f5f5f2/, `${f} does not redeclare the light tokens`);
});

test("one accent: no stylesheet carries the old palette, a glow or a text gradient", () => {
  for (const f of SHEETS) {
    // The docs' dark choice is the one place that names light-on-dark values.
    const css = bare(src(`site/assets/${f}`)).replace(/html\.docs\[data-theme="dark"\] \{[^}]*\}/, "");
    assert.doesNotMatch(css, /#(?:020202|0a0a0a|46f488|fa7b6a|fdac53|d06bee|e2a6f5)\b/i, `${f}: an old palette colour`);
    assert.doesNotMatch(css, /rgb\((?:255 255 255|250 123 106|253 172 83|70 244 136|208 107 238) \//, `${f}: a tint of the old palette`);
    assert.doesNotMatch(css, /text-shadow:\s*(?!none)[^;}]*\d/, `${f}: a text glow`);
    assert.doesNotMatch(css, /background-clip:\s*text/, `${f}: gradient text`);
  }
});

test("square corners: nothing is rounder than 2px, except a dot", () => {
  for (const f of SHEETS) {
    for (const [decl, value] of bare(src(`site/assets/${f}`)).matchAll(/border(?:-(?:top|bottom)-(?:left|right))?-radius:\s*([^;}]+)/g)) {
      for (const part of value.trim().split(/\s+/)) {
        if (part === "50%" || part === "inherit" || part === "var(--r)") continue;
        const px = part.endsWith("rem") ? parseFloat(part) * 16 : parseFloat(part);
        assert.ok(px <= 2, `${f}: ${decl}`);
      }
    }
  }
  assert.match(src("site/assets/site.css"), /--r: 0px;/);
});

test("focus: one 2px cobalt ring, and no rule takes a control's ring away without giving one back", () => {
  const css = bare(src("site/assets/site.css"));
  assert.match(css, /:focus-visible \{ outline: 2px solid var\(--acc\); outline-offset: 2px;/);
  // The only places an outline is removed: headings focused by script after a view change, a linked
  // cell (the ring is drawn on the cell), and the search field (the ring is the rule under its head).
  const removed = SHEETS.flatMap((f) => [...bare(src(`site/assets/${f}`)).matchAll(/([^{}]+)\{[^}]*outline:\s*(?:none|0)\b[^}]*\}/g)].map((m) => m[1].trim()));
  assert.deepEqual(removed.sort(), [".auth-done h2:focus", ".cell-link:focus-visible", ".ci-head h3:focus", ".sd-input", ".step h2:focus", ".view-h h2:focus"].sort());
  assert.match(src("site/assets/agent.css"), /\.cell:has\(\.cell-link:focus-visible\) \{ outline: 2px solid var\(--acc\);/);
  assert.match(src("site/assets/docs.css"), /\.sd-head:focus-within \{ box-shadow: inset 0 -2px var\(--acc\); \}/);
});

test("the docs: light unless the reader switches, and the dark choice is the same system on graphite", () => {
  const css = src("site/assets/docs.css");
  const dark = css.match(/html\.docs\[data-theme="dark"\] \{([^}]*)\}/)?.[1];
  assert.ok(dark, "one dark block");
  for (const t of ["--ink-rgb", "--acc-rgb", "--bg-rgb", "--ink-0", "--ink-1", "--ink-2", "--line", "--line-2", "--bone", "--body", "--bone-2", "--bone-3", "--acc", "--acc-ink", "--acc-soft", "--warden", "--code"]) assert.ok(dark.includes(`${t}:`), `the dark choice sets ${t}`);
  assert.match(dark, /color-scheme: dark;/);
  assert.doesNotMatch(css, /prefers-color-scheme/, "the system setting does not pick the theme");
});

test("the hero chart: written whole into the page, described in words, and listed as sample data", () => {
  const page = readFileSync(join(dist, "index.html"), "utf8");
  const fig = page.match(/<figure class="ui casefile hero-case" data-case data-mock[^>]*>([\s\S]*?)<\/figure>/)[1];
  const chart = fig.match(/<div class="cc">([\s\S]*?)<\/div>\s*<\/div>\s*<ol class="cf-stages">/)?.[1];
  assert.ok(chart, "the chart sits in the case's own figure, above the stages");
  assert.match(chart, /<div class="cc-plot" role="img" aria-labelledby="cc-k" aria-describedby="cc-d">/);
  assert.match(chart, /<p class="visually-hidden" id="cc-d">Five-minute windows from 09:40 to 11:20\./, "a description for a reader who cannot see it");
  assert.doesNotMatch(chart, /\shidden\b|style="/, "nothing hidden and no inline style (CSP)");
  // The marked times are the case's own stage times, in order.
  const stages = [...fig.matchAll(/<li class="cf-stage [^"]*" data-t="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual([...chart.matchAll(/<b class="cc-pt cc-pt\d">([^<]+)<\/b>/g)].map((m) => m[1]), stages, "one playhead label per stage");
  assert.deepEqual([...chart.matchAll(/<span class="cc-ev cc-ev\d cc-[lr]">([^<]+)<\/span>/g)].map((m) => m[1]), ["case opened", "v13 applied", "verified", "v14 · reverted"]);
  const desc = chart.match(/id="cc-d">([^<]+)</)[1];
  for (const s of ["six times the baseline in the windows that end at 10:00 and 10:05", "v13 is applied at 10:12", "1.2 times the baseline when the change is verified at 10:27", "the revert to v14 at 11:12"]) assert.ok(desc.includes(s), s);
  assert.match(src("MOCK_FIGURES.md"), /\n## The hero case's chart \(2026-12-04, Signal Paper\)\n/);
  // home.js only sets which stage is being worked; the chart's positions are CSS.
  assert.match(src("site/assets/home.js"), /if \(done\) caseEl\.removeAttribute\("data-at"\); else caseEl\.setAttribute\("data-at", String\(i\)\);/);
  const css = src("site/assets/home.css");
  assert.deepEqual([...css.matchAll(/\.hero-case\[data-at="(\d)"\] \{ --cc-x: ([\d.]+)%; \}/g)].map((m) => [m[1], m[2]]), [["0", "25"], ["1", "26"], ["2", "27"], ["3", "32"], ["4", "47"], ["5", "92"]], "the stage times on a 100-minute axis from 09:40");
});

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
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webp": "image/webp", ".png": "image/png", ".ico": "image/x-icon", ".json": "application/json" };
const server = createServer((req, res) => {
  let p = join(dist, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (existsSync(p) && statSync(p).isDirectory()) p = join(p, "index.html");
  if (!existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" });
  res.end(readFileSync(p));
});
const base = await new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(`http://127.0.0.1:${server.address().port}`)));

const MARKETING = ["/", "/agent/", "/meter/", "/field/", "/own/", "/autoinstall/", "/solutions/", "/solutions/commerce/", "/try/", "/access/", "/signin/", "/signup/"];
const CONSOLE = ["/dashboard/", "/dashboard/#overview", "/dashboard/#decisions", "/dashboard/#policy", "/dashboard/#agent", "/dashboard/#benchmark", "/dashboard/#settings"];
const DOCS = ["/docs/", "/docs/agent/", "/docs/cases/", "/docs/operate/", "/docs/policy/", "/docs/api/", "/docs/architecture/", "/docs/getting-started/"];

// Every visible text node against the ground it sits on: 4.5:1, or 3:1 for large text (WCAG 1.4.3).
const lowContrast = () => {
  const c2 = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const rgba = (css) => { c2.clearRect(0, 0, 1, 1); c2.fillStyle = "#000"; c2.fillStyle = css; c2.fillRect(0, 0, 1, 1); const d = c2.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (t, u) => [0, 1, 2].map((k) => t[k] * t[3] + u[k] * (1 - t[3])).concat(1);
  const lum = (c) => { const [r, g, b] = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ground = (el) => {
    const stack = [];
    for (let n = el; n; n = n.parentElement) { const c = rgba(getComputedStyle(n).backgroundColor); if (c[3] > 0) stack.push(c); if (c[3] === 1) break; }
    let out = rgba(getComputedStyle(document.documentElement).backgroundColor);
    if (out[3] === 0) out = [255, 255, 255, 1];
    for (const c of stack.reverse()) out = over(c, out);
    return out;
  };
  const low = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walker.nextNode());) {
    if (!n.nodeValue.trim()) continue;
    const el = n.parentElement;
    if (!el || el.closest("svg, script, style, [hidden], .visually-hidden, option")) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || !el.getClientRects().length) continue;
    const bg = ground(el);
    const fg = over(rgba(cs.color), bg);
    const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
    const ratio = (a + 0.05) / (b + 0.05);
    const px = parseFloat(cs.fontSize);
    const large = px >= 24 || (px >= 18.66 && Number(cs.fontWeight) >= 700);
    if (ratio < (large ? 3 : 4.5)) low.add(`${el.tagName.toLowerCase()}.${String(el.className).trim().replace(/\s+/g, ".")} ${ratio.toFixed(2)}`);
  }
  return [...low];
};

test("in a browser: every page's text reads on its ground, at 1440 and 390, and the docs in their dark choice too", { skip }, async () => {
  for (const [theme, routes] of [["light", [...MARKETING, ...CONSOLE, ...DOCS]], ["dark", DOCS]]) {
    for (const [width, height] of [[1440, 900], [390, 844]]) {
      const ctx = await browser.newContext({ viewport: { width, height }, isMobile: width < 600, hasTouch: width < 600, reducedMotion: "reduce" });
      await ctx.addInitScript((t) => { try { localStorage.setItem("br-theme", t); } catch { /* storage off */ } }, theme);
      const p = await ctx.newPage();
      for (const route of routes) {
        await p.goto(base + route, { waitUntil: "load" });
        assert.equal(await p.evaluate(() => getComputedStyle(document.documentElement).colorScheme), theme, `${route}: the page's colour scheme`);
        assert.deepEqual(await p.evaluate(lowContrast), [], `${theme} ${width}px ${route}: text under 4.5:1 (3:1 when large)`);
      }
      await ctx.close();
    }
  }
});

test("in a browser: the ground is the paper canvas on every page, and the main action is the one filled cobalt button", { skip }, async () => {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  for (const route of [...MARKETING, "/dashboard/", "/docs/"]) {
    await p.goto(base + route, { waitUntil: "load" });
    const m = await p.evaluate(() => ({ bg: getComputedStyle(document.body).backgroundColor, cta: getComputedStyle(document.querySelector(".top .cta-pill")).backgroundColor, grain: getComputedStyle(document.body, "::before").backgroundImage }));
    assert.equal(m.bg, "rgb(245, 245, 242)", `${route}: canvas`);
    assert.equal(m.cta, "rgb(27, 59, 245)", `${route}: Get a demo`);
    assert.equal(m.grain, "none", `${route}: no grain over the page`);
  }
  await p.close();
});

test("in a browser: every tab stop shows a 2px ring, on desktop and phone pages", { skip }, async () => {
  for (const [width, height, routes] of [[1440, 900, ["/", "/agent/", "/own/", "/autoinstall/", "/signin/", "/try/", "/dashboard/", "/dashboard/#decisions", "/docs/agent/", "/docs/getting-started/"]], [390, 844, ["/", "/dashboard/", "/docs/agent/"]]]) {
    const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" });
    const p = await ctx.newPage();
    for (const route of routes) {
      await p.goto(base + route, { waitUntil: "load" });
      const seen = new Set();
      const bad = [];
      for (let i = 0; i < 400; i++) {
        await p.keyboard.press("Tab");
        const f = await p.evaluate(() => {
          const el = document.activeElement;
          if (!el || el === document.body) return null;
          if (!window.__n) window.__n = 0;
          if (!el.dataset.tabSeen) el.dataset.tabSeen = String(++window.__n);
          const ring = (n) => { const s = getComputedStyle(n); return s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2 ? s.outlineColor : null; };
          // A linked cell draws its ring on the cell; the search field draws a rule under its head.
          const cell = el.closest(".cell");
          const head = el.closest(".sd-head");
          const colour = ring(el) ?? (cell && el.matches(".cell-link") ? ring(cell) : null) ?? (head && getComputedStyle(head).boxShadow !== "none" ? "rule" : null);
          return { id: el.dataset.tabSeen, what: `${el.tagName.toLowerCase()}.${String(el.className).trim().replace(/\s+/g, ".")} "${(el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 24)}"`, colour };
        });
        if (!f) continue;
        if (seen.has(f.id)) break; // back at the first stop
        seen.add(f.id);
        if (!f.colour) bad.push(f.what);
        else if (f.colour !== "rule") assert.equal(f.colour, "rgb(27, 59, 245)", `${width}px ${route}: ${f.what} has a ring in another colour`);
      }
      assert.ok(seen.size >= 8, `${width}px ${route}: ${seen.size} tab stops walked`);
      assert.deepEqual(bad, [], `${width}px ${route}: tab stops with no visible focus`);
    }
    await ctx.close();
  }
});

// What the chart shows: whether the playhead is drawn, where it stands, its label, and how much of
// the plot the lit layer covers.
const readChart = () => {
  const fig = document.querySelector("[data-case]");
  const plot = fig.querySelector(".cc-plot").getBoundingClientRect();
  const ph = fig.querySelector(".cc-ph");
  const label = [...fig.querySelectorAll(".cc-pt")].filter((b) => getComputedStyle(b).display !== "none").map((b) => b.textContent);
  const rev = fig.querySelector(".cc-rev").getBoundingClientRect();
  return { at: fig.dataset.at ?? null, playhead: getComputedStyle(ph).display !== "none", x: Math.round(((ph.getBoundingClientRect().left - plot.left) / plot.width) * 100), label, lit: Math.round((rev.width / plot.width) * 100), plotW: Math.round(plot.width), inside: plot.left >= 0 && plot.right <= innerWidth, clock: fig.querySelector("[data-case-clock]").textContent };
};

test("the hero chart without JavaScript and under reduced motion: the whole curve lit, no playhead, inside the screen", { skip }, async () => {
  for (const [width, height] of [[1440, 900], [390, 844], [360, 800]]) {
    for (const opts of [{ javaScriptEnabled: false }, { reducedMotion: "reduce" }]) {
      const ctx = await browser.newContext({ viewport: { width, height }, isMobile: width < 600, hasTouch: width < 600, ...opts });
      const p = await ctx.newPage();
      await p.goto(base + "/");
      if (opts.reducedMotion) await p.waitForTimeout(2200); // the first stage would light after 1.6 s
      const c = await p.evaluate(readChart);
      const at = `${width}px ${JSON.stringify(opts)}`;
      assert.deepEqual([c.at, c.playhead, c.label, c.lit], [null, false, [], 100], `${at}: the closed case`);
      assert.ok(c.inside && c.plotW >= 240, `${at}: the plot is ${c.plotW}px wide and on screen`);
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${at}: no sideways scroll`);
      await ctx.close();
    }
  }
});

test("the hero chart with motion on: the playhead stands at the stage being worked, with that stage's time", { skip }, async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });
  const p = await ctx.newPage();
  await p.goto(base + "/");
  const want = [[25, "10:05"], [26, "10:06"], [27, "10:07"], [32, "10:12"], [47, "10:27"], [92, "11:12"]];
  for (let i = 0; i < 6; i++) {
    await p.waitForFunction((n) => document.querySelector("[data-case]").dataset.at === String(n), i, { timeout: 8000 });
    await p.waitForTimeout(1100); // past the playhead's slide
    const c = await p.evaluate(readChart);
    assert.deepEqual([c.playhead, c.x, c.label, c.clock], [true, want[i][0], [want[i][1]], want[i][1]], `stage ${i + 1}`);
    assert.equal(c.lit, want[i][0], `stage ${i + 1}: the curve is lit up to the playhead`);
  }
  await p.waitForFunction(() => !document.querySelector("[data-case]").hasAttribute("data-play"), null, { timeout: 8000 });
  const end = await p.evaluate(readChart);
  assert.deepEqual([end.at, end.playhead, end.lit], [null, false, 100], "then the closed case holds: the whole curve, no playhead");
  await ctx.close();
});

test.after(async () => {
  await browser?.close();
  server.close();
});
