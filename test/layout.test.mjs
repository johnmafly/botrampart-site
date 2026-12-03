// Measured in a browser (audit B2: #13, #15, #17, #19; agent-first pages since 2026-12). At 1440px
// the headings of cards in one row line up. The first screen of / and /agent/ shows the title, the
// sub-line, the main action and the start of the content at 1440x900 and on phones. On phones (390
// and 360) the hero case, the before-and-with table, the envelope, the Warden benchmark and the Cloud plans table fit the
// screen, and every link or control that stands on its own is at least
// 44px each way (links inside running text keep the line; footnote numbers carry a 44px area).
// No page logs a console error from the site's own code. Needs Playwright with Chromium, found as in
// header-width.test.mjs; without it the test is skipped.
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

// A static server for dist/ with Cloudflare Pages' directory rule (/a/ -> /a/index.html).
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webp": "image/webp", ".png": "image/png", ".ico": "image/x-icon" };
const server = createServer((req, res) => {
  let p = join(dist, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (existsSync(p) && statSync(p).isDirectory()) p = join(p, "index.html");
  if (!existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" });
  res.end(readFileSync(p));
});
const base = await new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(`http://127.0.0.1:${server.address().port}`)));

const PAGES = ["/", "/agent/", "/own/", "/meter/", "/field/", "/autoinstall/", "/try/", "/access/", "/signin/", "/signup/", "/dashboard/", "/solutions/", "/solutions/commerce/", "/solutions/saas/", "/solutions/publishers/", "/solutions/accounts/", "/404.html"];

test("1440px: card headings in one row sit at the same height", { skip }, async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  for (const [path, sel] of [["/", ".prod-grid"], ["/", ".plans"], ["/own/", ".editions"], ["/solutions/", ".cards"]]) {
    await page.goto(base + path);
    const rows = await page.evaluate((sel) => [...document.querySelectorAll(sel)].map((grid) => {
      const byRow = new Map();
      for (const card of grid.querySelectorAll(":scope > li > a, :scope > a, :scope > div")) {
        const h = card.querySelector("h3, b");
        if (!h) continue;
        const top = Math.round(card.getBoundingClientRect().top);
        (byRow.get(top) ?? byRow.set(top, []).get(top)).push(Math.round(h.getBoundingClientRect().top) - top);
      }
      return [...byRow.values()];
    }), sel);
    assert.ok(rows.length, `${path} ${sel} found`);
    for (const row of rows.flat()) assert.equal(new Set(row).size, 1, `${path} ${sel}: heading offsets ${row.join(", ")}`);
  }
  await page.close();
});

test("1440px: headings of cells in one row sit at the same height, on / and /agent/", { skip }, async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  for (const path of ["/", "/agent/"]) {
    await page.goto(base + path);
    const grids = await page.evaluate(() => [...document.querySelectorAll(".cells.c3, .cells.c4")].map((grid) => {
      const byRow = new Map();
      for (const cell of grid.querySelectorAll(":scope > .cell")) {
        const h = cell.querySelector("h3");
        if (!h) continue;
        const top = Math.round(cell.getBoundingClientRect().top);
        (byRow.get(top) ?? byRow.set(top, []).get(top)).push(Math.round(h.getBoundingClientRect().top) - top);
      }
      return { cls: grid.className, rows: [...byRow.values()] };
    }));
    assert.ok(grids.length >= 3, `${path}: cell grids found`);
    for (const g of grids) for (const row of g.rows) assert.equal(new Set(row).size, 1, `${path} .${g.cls}: heading offsets ${row.join(", ")}`);
  }
  await page.close();
});

// The owner's first-screen rule (2026-11-19): the title, the sub-line, the main action and the start
// of the content show before scrolling, at 1440x900 and on a phone.
test("first screen of / and /agent/: title, sub-line, main action and the start of the content, before scrolling", { skip }, async () => {
  for (const [width, height] of [[1440, 900], [390, 844], [360, 800]]) {
    const ctx = await browser.newContext({ viewport: { width, height }, isMobile: width < 600, hasTouch: width < 600 });
    const page = await ctx.newPage();
    for (const [path, title, sub, action, content] of [["/", "#hero-h", ".fs-sub", ".fs-actions .btn-primary", ".hero-case .cf-head"], ["/agent/", ".page-head h1", ".page-head .lede", ".page-head .btn-primary", "#jobs .label"]]) {
      await page.goto(base + path);
      const box = async (sel) => page.locator(sel).first().boundingBox();
      for (const sel of [title, sub, action]) {
        const b = await box(sel);
        assert.ok(b && b.y >= 0 && b.y + b.height <= height, `${width}px ${path}: ${sel} ends at ${b && Math.round(b.y + b.height)}px of ${height}`);
        assert.ok(b.x >= 0 && b.x + b.width <= width, `${width}px ${path}: ${sel} is inside the screen`);
      }
      const start = await box(content);
      assert.ok(start && start.y + start.height <= height, `${width}px ${path}: the content starts on the first screen (${content} ends at ${start && Math.round(start.y + start.height)}px)`);
    }
    // On the home page at 1440x900 the hero case shows down to its stages, not just its title bar.
    if (width === 1440) {
      await page.goto(base + "/");
      const stage = await page.locator(".hero-case .cf-stage .cf-st").first().boundingBox();
      assert.ok(stage.y + 40 <= height, `the first stage's text starts at ${Math.round(stage.y)}px`);
    }
    await ctx.close();
  }
});

test("phones: the hero case, the before-and-with table, the envelope, the Warden benchmark and the Cloud plans fit and read (#13)", { skip }, async () => {
  for (const [width, height] of [[390, 844], [360, 800]]) {
    const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    const inside = (boxes, what) => { for (const [l, r] of boxes) assert.ok(l >= -0.5 && r <= width + 0.5, `${width}px: ${what} at ${Math.round(l)}–${Math.round(r)}`); };
    const boxes = (sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)].filter((e) => e.getClientRects().length).map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.right]; }), sel);
    await page.goto(base + "/");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= width, `${width}px /: no sideways scroll`);
    const stages = await boxes(".hero-case .cf-stage");
    assert.equal(stages.length, 6, "six stages, stacked");
    inside(stages, "a hero case stage");
    inside(await boxes(".hero-case .cf-st, .hero-case .cf-ev, .hero-case .cf-title"), "hero case text");
    const cells = await boxes(".bw tbody th, .bw td");
    assert.equal(cells.length, 18, "six rows of three");
    inside(cells, "a before-and-with cell");
    assert.equal(await page.locator(".bw td").first().evaluate((e) => getComputedStyle(e, "::before").content), '"Today"', "each stacked cell is labelled");
    inside(await boxes(".loop .art, .loop-map a, .work .art, .inbox li, pre.term"), "a loop or interface artifact");
    const map = await page.locator(".loop-map").evaluate((e) => getComputedStyle(e).position);
    assert.equal(map, "sticky", "the loop map stays under the header");
    await page.goto(base + "/agent/");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= width, `${width}px /agent/: no sideways scroll`);
    const pre = await page.locator(".env pre").evaluate((e) => [e.scrollWidth, e.clientWidth]);
    assert.ok(pre[0] <= pre[1] + 1, `${width}px: the envelope ${pre[0]}px in ${pre[1]}px`);
    inside(await boxes(".cf-full .cf-row, .cf-full .cf-panel, .stg td, .chg td, .call td, .cases-t td, .tools li"), "a case file, stage, change, call or inbox cell");
    // The Warden benchmark stacks: each scenario is a card with a good run and the three runs, each
    // labelled, so no result waits behind a sideways scroll. It stays a labelled, focusable region.
    const ab = await page.locator(".tablewrap.ab").evaluate((e) => ({ role: e.getAttribute("role"), label: e.getAttribute("aria-label"), tab: e.getAttribute("tabindex"), sw: e.scrollWidth, cw: e.clientWidth }));
    assert.deepEqual([ab.role, ab.tab], ["region", "0"]);
    assert.match(ab.label, /^Table: /);
    assert.ok(ab.sw <= ab.cw + 1, `${width}px: the benchmark fits (${ab.sw}px in ${ab.cw}px)`);
    const runs = await boxes(".ab tbody td");
    assert.equal(runs.length, 8 * 4, "eight scenarios: a good run and three runs each");
    inside(runs, "a benchmark cell");
    assert.deepEqual(await page.locator(".ab tbody tr").first().locator("td").evaluateAll((tds) => tds.map((td) => getComputedStyle(td, "::before").content)), ['"A good run"', '"Default policy alone"', `"With the loop's directives"`, '"With the Warden"'], "each run is labelled");
    await page.goto(base + "/own/");
    const table = await page.locator(".plan-table").evaluate((e) => ({ sw: e.scrollWidth, cw: e.clientWidth, cells: [...e.querySelectorAll("td")].map((td) => { const r = td.getBoundingClientRect(); return [r.left, r.right]; }) }));
    assert.ok(table.sw <= table.cw + 1, `${width}px: Cloud plans ${table.sw}px in ${table.cw}px`);
    assert.equal(table.cells.length, 16);
    for (const [l, r] of table.cells) assert.ok(l >= 0 && r <= width, `${width}px: a Cloud plans cell at ${Math.round(l)}–${Math.round(r)}`);
    assert.equal(await page.locator(".plan-table td").first().evaluate((e) => getComputedStyle(e, "::before").content), '"Monthly fee"', "each figure is labelled");
    await ctx.close();
  }
});

test("phones: links and controls that stand alone are at least 44px each way (#17)", { skip }, async () => {
  for (const [width, height] of [[390, 844], [360, 800]]) {
    const ctx = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    for (const path of PAGES) {
      await page.goto(base + path);
      for (const open of [false, true]) {
        if (open) await page.evaluate(() => document.querySelector("[data-phone-menu]")?.setAttribute("open", ""));
        const small = await page.evaluate(() => {
          // A link inside a sentence keeps the line's height (WCAG 2.5.8's inline exception).
          const inSentence = (el) => {
            const blk = el.closest("p, li, td, dd, figcaption, q, blockquote");
            return !!blk && blk.textContent.replace(/\s+/g, " ").trim().length > el.textContent.trim().length + 12;
          };
          const out = [];
          for (const el of document.querySelectorAll("a[href], button, summary, input, select, label.choice")) {
            const r = el.getBoundingClientRect();
            if (!r.width || !r.height || getComputedStyle(el).visibility === "hidden") continue;
            if (el.closest("[hidden], details:not([open]) > :not(summary)")) continue;
            if (el.closest("sup.ref")) {
              const a = getComputedStyle(el, "::after");
              if (parseFloat(a.width) >= 44 && parseFloat(a.height) >= 44) continue;
            }
            if ((r.height < 43.5 || r.width < 43.5) && !inSentence(el)) out.push(`"${(el.textContent || el.getAttribute("aria-label") || el.name || "").trim().slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
          }
          return out;
        });
        assert.deepEqual(small, [], `${width}px ${path}${open ? " (Menu open)" : ""}: targets under 44px`);
      }
    }
    await ctx.close();
  }
});

test("no page logs a console error from the site's own code (#19)", { skip }, async () => {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport });
    const errors = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(`${page.url()}: ${m.text()}`); });
    page.on("pageerror", (e) => errors.push(`${page.url()}: ${e.message}`));
    for (const path of [...PAGES, "/docs/"]) await page.goto(base + path, { waitUntil: "load" });
    assert.deepEqual(errors, [], `${viewport.width}px`);
    await page.close();
  }
});

test.after(async () => {
  await browser?.close();
  server.close();
});
