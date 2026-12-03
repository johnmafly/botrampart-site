// Builds the static site into dist/ and writes /.well-known/greenhouse.json
// (Greenhouse package contract v1). No dependencies.
//
// Pages in site/ are full HTML documents that may contain three markers, replaced here so every
// page shares one head, header and footer:
//   <!-- @head | Page title | Meta description -->
//   <!-- @header -->   <!-- @footer -->
// A page whose <html> has class="docs" (the docs, scripts/docs.mjs) also gets docs.css, theme.js
// (the stored light or dark choice, before first paint) and docs.js, and the header's search and
// theme buttons in place of <!-- @docs-tools -->; other pages drop that marker.
// The partials live in site/_partials/ and are not copied to dist/.
//
// Factual claims are cited as {{c:claim-id}}: the build looks the id up in claims.yaml, writes a
// numbered link to its source, and fails on an unknown id. <!-- @sources --> lists the page's
// sources with the verbatim quote and the date each was checked.
import { readClaims } from "./claims.mjs";
import { OPTIONS as AI_OPTIONS, DEFAULTS as AI_DEFAULTS, buildPrompt, summarize } from "../site/assets/ai-install.js";
import { buildDocsHtml, buildDocsText } from "./docs.mjs";
import { appendFileSync, cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { join, relative, sep } from "node:path";

const SLUG = "botrampart";
const root = new URL("..", import.meta.url).pathname;
const src = join(root, "site");
const out = join(root, "dist");
const partials = join(src, "_partials");

function commitSha() {
  const fromEnv = process.env.GITHUB_SHA || process.env.CF_PAGES_COMMIT_SHA;
  if (fromEnv) return fromEnv;
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
  } catch {
    throw new Error("No commit SHA: set GITHUB_SHA or CF_PAGES_COMMIT_SHA, or build inside a git checkout");
  }
}

const sha = commitSha();
if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error(`Not a full commit SHA: ${sha}`);

const claims = new Map(readClaims(join(root, "claims.yaml")).map((c) => [c.id, c]));

function cite(html, route) {
  const order = [];
  html = html.replace(/\{\{c:([a-z0-9-]+)\}\}/g, (_, id) => {
    const c = claims.get(id);
    if (!c) throw new Error(`${route}: unknown claim ${id}`);
    if (!order.includes(id)) order.push(id);
    const n = order.indexOf(id) + 1;
    return `<sup class="ref"><a href="#src-${n}" data-claim="${id}" aria-label="Source ${n}">${n}</a></sup>`;
  });
  const list = order.length
    ? `<section class="sources-block" aria-labelledby="sources-h"><h2 id="sources-h" class="sources-h">Sources</h2>` +
      `<p class="fine">Every figure from someone else on this page, with the words it rests on. Checked on the date shown; the full ledger is <a href="https://github.com/johnmafly/botrampart-site/blob/main/claims.yaml">claims.yaml</a>.</p><ol class="sources">` +
      order.map((id, i) => {
        const c = claims.get(id);
        // A quote that is code or data (a JSON line from experiments/) is shown as code: wrapped
        // in <q> it read with doubled quote marks (audit #21).
        const quote = /^["{[]/.test(c.quote.trim()) ? `<code>${esc(c.quote)}</code>` : `<q>${esc(c.quote)}</q>`;
        return `<li id="src-${i + 1}"><a href="${esc(c.source_url)}" rel="noopener">${esc(c.source_title || new URL(c.source_url).hostname)}</a>. ${quote} <span class="muted">Checked ${esc(c.checked)}.</span></li>`;
      }).join("") + `</ol></section>`
    : "";
  // Outside the docs the list sits after the closing call to action, in the footer's
  // <!-- @sources-slot -->, so a reader meets the closing band before two screens of citations
  // (audit #9). A page that places <!-- @sources --> itself (the docs) keeps it there.
  const own = html.includes("<!-- @sources -->");
  if (order.length && !own && !html.includes("<!-- @sources-slot -->")) throw new Error(`${route}: cites claims but has no sources marker`);
  const slot = list && !own ? `<section class="sources-after" aria-labelledby="sources-h"><div class="wrap">${list.replace(/^<section class="sources-block" aria-labelledby="sources-h">|<\/section>$/g, "")}</div></section>` : "";
  return html.replace("<!-- @sources -->", list).replace("<!-- @sources-slot -->", slot);
}

const partial = (name) => readFileSync(join(partials, `${name}.html`), "utf8").trimEnd();
const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

// Route of a built file: dist/docs/index.html -> /docs/
const routeOf = (file) => {
  const rel = relative(out, file).split(sep).join("/");
  return rel === "index.html" ? "/" : rel.endsWith("/index.html") ? `/${rel.slice(0, -10)}` : `/${rel}`;
};

// Mark the current page (exact match) and the current section (prefix match, for Docs).
function markCurrent(html, route) {
  return html.replace(/<a href="(\/[^"]*)"(?: data-section)?/g, (m, href) => {
    const section = m.includes("data-section");
    const plain = `<a href="${href}"`;
    if (href === route) return `${plain} aria-current="page"`;
    if (section && href !== "/" && route.startsWith(href)) return `${plain} aria-current="true"`;
    return plain;
  });
}

// Code blocks and wide tables scroll sideways on small screens. Make each a labelled, focusable
// region so keyboard users can scroll it (axe: scrollable-region-focusable). The label is the
// nearest heading above it.
function scrollRegions(html, route) {
  let heading = "";
  const used = new Map();
  return html.replace(/<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>|<pre(?![^>]*tabindex)|<div class="tablewrap[^"]*"(?![^>]*tabindex)/g, (m, text) => {
    if (text !== undefined) {
      heading = text.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
      return m;
    }
    if (!heading) throw new Error(`${route}: scrollable region without a heading above it`);
    // Labels must be unique per page (axe: landmark-unique), so a second block under the same
    // heading gets "(2)", and so on.
    const base = `${m.startsWith("<pre") ? "Code" : "Table"}: ${heading}`;
    const n = (used.get(base) ?? 0) + 1;
    used.set(base, n);
    const label = n === 1 ? base : `${base} (${n})`;
    return `${m} tabindex="0" role="region" aria-label="${esc(label)}"`;
  });
}

// <!-- @toc --> becomes an "On this page" nav built from the page's h2 elements that have an id.
function toc(html, route) {
  if (!html.includes("<!-- @toc -->")) return html;
  const items = [...html.matchAll(/<h2 id="([^"]+)"[^>]*>(.*?)<\/h2>/g)].map(([, id, text]) => `<li><a href="#${id}">${text.replace(/<[^>]+>/g, "")}</a></li>`);
  if (!items.length) throw new Error(`${route}: @toc but no h2 with an id`);
  return html.replace("<!-- @toc -->", `<nav class="docnav" aria-label="On this page"><p class="docnav-title">On this page</p><ol>${items.join("")}</ol><p class="docnav-spec">Build it: <a href="/docs/choose/">start in observe mode</a></p></nav>`);
}

// Cloudflare's email obfuscation rewrites any address in page text (the spec's
// ops@example.com examples on /docs/api/) into a /cdn-cgi/l/email-protection link
// plus an injected, unfingerprinted decode script. Its documented opt-out is the
// email_off comment pair, so wrap every address in text (never inside a tag).
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
function emailOff(html) {
  return html.replace(/(^|>)([^<]+)/g, (m, gt, text) =>
    gt + text.replace(EMAIL, (addr) => `<!--email_off-->${addr}<!--/email_off-->`));
}


// Autoinstall (one prompt for your coding agent): <!-- @ai-picker:full --> or <!-- @ai-picker:home -->
// becomes the stack picker built from ai-install.js's OPTIONS, <!-- @ai-summary --> the line naming
// the preselected stack and <!-- @ai-prompt --> its prompt, so the page reads complete without
// JavaScript and never drifts from the module.
const AI_LEGEND = { framework: "Framework", runtime: "Where your app runs", edge: "CDN or edge", infra: "Cloud for Core and the log", iac: "Write the plan as", model: "Decision model", agent: "Your coding agent" };
const AI_SUB = {
  framework: (o) => o.lang,
  runtime: () => "",
  edge: (o) => ({ none: "SDK in the app", cloudflare: "Worker in your account", cloudfront: "Lambda@Edge", nginx: "nginx module" })[o.value],
  infra: (o) => `${o.core} · ${o.bucket}`,
  iac: (o) => ({ terraform: "one module", pulumi: "one program", cli: "one reviewed script" })[o.value],
  model: (o) => ({ off: "Turn on any time", gemini: "Hosted", local: "Nothing leaves your network" })[o.value],
  agent: () => "",
};
const AI_HOME = ["framework", "runtime", "edge", "infra"];
function aiPicker(html) {
  html = html.replace(/<!-- @ai-picker:(full|home) -->/g, (_, variant) => {
    const keys = variant === "home" ? AI_HOME : Object.keys(AI_OPTIONS);
    return keys.map((k, i) => {
      const choices = AI_OPTIONS[k].map((o) => {
        const sub = AI_SUB[k](o);
        return `<label class="choice"><input type="radio" name="${k}" value="${o.value}"${AI_DEFAULTS[k] === o.value ? " checked" : ""}><span>${esc(o.label)}${sub ? `<small>${esc(sub)}</small>` : ""}</span></label>`;
      }).join("");
      return `<fieldset class="field"><legend><span class="ai-n">${i + 1}</span> ${AI_LEGEND[k]}</legend><div class="choices">${choices}</div></fieldset>`;
    }).join("\n");
  });
  html = html.replace(/<!-- @ai-summary -->/g, () => esc(summarize()));
  return html.replace(/<!-- @ai-prompt -->/g, () => esc(buildPrompt()).replace(/>/g, "&gt;"));
}

// Search (⌘K) and the theme toggle, in the header of docs pages. Both need JavaScript, so they
// start hidden and docs.js shows them.
const DOCS_TOOLS = `<div class="docs-tools">` +
  `<button type="button" class="search-btn" data-search-open hidden aria-label="Search docs ⌘K" aria-keyshortcuts="Meta+K Control+K /"><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m20 20-3.5-3.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><span class="sb-text">Search docs</span><kbd>⌘K</kbd></button>` +
  `<button type="button" class="theme-btn" data-theme-toggle hidden aria-label="Switch theme"><svg class="i-moon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/></svg><svg class="i-sun" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg></button>` +
  `</div>`;

// The compact header's menu, on every page: below 1180px the main menu folds into one "Menu" button
// (a <details>, so it opens without JavaScript). It lists the same links as the main menu, in the
// same groups (Agent, Foundations, Run it, Solutions), built from the header partial so the two
// never drift apart, plus Sign in.
function phoneMenu(header) {
  const nav = header.match(/<nav class="nav" aria-label="Main">([\s\S]*?)<\/nav>/)?.[1];
  if (!nav) throw new Error("header: main menu not found for the phone menu");
  const links = (html) => (html.match(/<a\b[\s\S]*?<\/a>/g) ?? []).map((a) => a.replace(/ data-section/g, "")).join("");
  const group = (title, html) => `<div class="pm-group"><p class="pm-h">${title}</p><div class="pm-list">${links(html)}</div></div>`;
  let body = "";
  // In the order of the header: each menu becomes its groups (a panel without groups is one group
  // named after its button), and each plain link stays a plain link.
  for (const m of nav.matchAll(/<details class="menu"[^>]*>\s*<summary>([^<]+)<\/summary>\s*<div class="menu-panel[^"]*">([\s\S]*?)<\/div>\s*<\/details>|<a\b[\s\S]*?<\/a>/g)) {
    if (m[1] === undefined) { body += links(m[0]); continue; }
    const groups = [...m[2].matchAll(/<div class="menu-group">\s*<p class="menu-h">([^<]+)<\/p>([\s\S]*?)<\/div>/g)];
    if (!groups.length) body += group(m[1], m[2]);
    for (const [, title, html] of groups) body += group(title, html);
  }
  const want = (nav.match(/<a\b/g) ?? []).length;
  const got = (body.match(/<a\b/g) ?? []).length;
  if (want !== got) throw new Error(`header: the phone menu carries ${got} of the main menu's ${want} links`);
  return `<details class="m-menu" data-phone-menu><summary><svg class="pm-i" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M3 5.5h14M3 10h14M3 14.5h14"/></svg><span class="pm-t">Menu</span></summary>` +
    `<nav class="pm-panel" aria-label="Menu">${body}<div class="pm-more"><a href="/signin/">Sign in</a></div></nav></details>`;
}

// Shared links: every page carries its canonical URL, Open Graph and Twitter card tags and one
// share image (/og.png, unversioned, so its absolute URL never goes stale). Descriptions outside the
// docs stay within 160 characters, the length search results and link previews show.
const ORIGIN = "https://botrampart.agenthatch.ai";
const DESC_MAX = 160;

// Pages that moved (site/_redirects keeps the old addresses working). Links to them anywhere in the
// build, the user guide's HTML and Markdown included, point straight at the new page, so no internal
// link goes through a redirect: Express became Autoinstall (2026-11-24, audit #8).
const MOVED = { "/express/": "/autoinstall/" };
const MOVED_RE = new RegExp(`(href="|\\]\\(|${ORIGIN.replace(/[.]/g, "\\.")})(${Object.keys(MOVED).map((k) => k.replace(/\//g, "\\/")).join("|")})`, "g");
const moved = (text) => text.replace(MOVED_RE, (_, lead, path) => lead + MOVED[path]);

function render(file) {
  const route = routeOf(file);
  let html = readFileSync(file, "utf8");
  html = html.replace(/<!-- @head \| ([^|]+) \| ([^>]+?) -->/, (_, title, desc) => {
    desc = desc.trim();
    if (!route.startsWith("/docs/") && desc.length > DESC_MAX) throw new Error(`${route}: description is ${desc.length} characters (at most ${DESC_MAX})`);
    let head = partial("head").replaceAll("{{title}}", esc(title.trim())).replaceAll("{{description}}", esc(desc)).replaceAll("{{url}}", ORIGIN + route);
    // The 404 page answers at every unknown address, so it names no canonical URL of its own.
    if (route === "/404.html") head = head.replace(/\n\s*<link rel="canonical"[^>]*>|\n\s*<meta property="og:url"[^>]*>/g, "");
    return head;
  });
  for (const name of ["header", "footer"]) {
    html = html.replace(`<!-- @${name} -->`, markCurrent(partial(name), route));
  }
  const isDocs = /<html lang="en" class="docs">/.test(html);
  html = html.replace("<!-- @docs-tools -->", isDocs ? DOCS_TOOLS : "");
  html = html.replace(/(\n\s*)<!-- @phone-menu -->/, (_, lead) => lead + markCurrent(phoneMenu(partial("header")), route));
  if (isDocs) html = html.replace(/(<link rel="stylesheet" href="\/assets\/site\.css">)/, `$1\n    <link rel="stylesheet" href="/assets/docs.css">\n    <script src="/assets/theme.js"></script>\n    <script type="module" src="/assets/docs.js"></script>`);
  html = aiPicker(html);
  html = toc(html, route);
  html = cite(html, route);
  html = scrollRegions(html, route);
  if (/<!-- @/.test(html)) throw new Error(`${route}: unreplaced marker`);
  html = moved(html);
  html = emailOff(html);
  writeFileSync(file, html);
}

const walk = (dir) => readdirSync(dir).flatMap((name) => {
  const p = join(dir, name);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

rmSync(out, { recursive: true, force: true });
cpSync(src, out, { recursive: true, filter: (p) => !p.startsWith(partials) });
// The user guide: site/docs/*.md become /docs/<page>/ HTML pages here (scripts/docs.mjs).
const docs = buildDocsHtml({ out, root });
for (const file of walk(out)) if (file.endsWith(".html")) render(file);

// Fingerprint every same-origin asset (CSS, JS, modules, fonts, SVG): /assets/site.css becomes
// /assets/site.<content hash>.css, and every reference to it in HTML, CSS url() and JS imports is
// rewritten. A browser that cached an older file under its old name can then never pair it with
// newer HTML (it happened: v2 HTML rendered with a phone's cached v1 site.css). Files are hashed
// after their own references are rewritten, so a font change also renames the CSS that loads it.
// The unversioned names are not published: nothing references them.
// Only root-relative URLs are site assets: a repository path inside a longer path or URL (the
// quickstart's `./site/assets/economics.mjs`, a GitHub link to site/assets/economics.mjs) names the
// file in the repository, so the lookbehind leaves it alone, and so does every <pre> code sample.
// Each one was renamed to economics.<hash>.mjs before, which broke the published snippet (audit #3).
const ASSET_REF = /(?<![\w.\/-])\/assets\/[\w/.-]+?\.(?:css|js|mjs|woff2|svg|webp)\b/g;
const FINGERPRINTED = /\.(?:css|js|mjs|woff2|svg|webp)$/;
const BINARY_ASSET = /\.(?:woff2|webp)$/;
const PRE_OR_REF = new RegExp(`<pre\\b[\\s\\S]*?<\\/pre>|${ASSET_REF.source}`, "g");

// CSS is published minified: comments and layout whitespace go, nothing else changes. No rule in
// site/assets/*.css has a brace, semicolon, comma or ">" inside a string, so none is touched.
const minifyCss = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ")
  .replace(/\s*([{};,>])\s*/g, "$1").replace(/;}/g, "}").trim();
const urlOf = (file) => "/" + relative(out, file).split(sep).join("/");

function fingerprint() {
  const pending = new Map(walk(join(out, "assets")).filter((f) => FINGERPRINTED.test(f)).map((f) => [urlOf(f), f]));
  const renamed = new Map();
  while (pending.size) {
    let progressed = false;
    for (const [url, file] of pending) {
      let body = readFileSync(file);
      if (!BINARY_ASSET.test(file)) {
        const text = body.toString("utf8");
        const refs = new Set(text.match(ASSET_REF) ?? []);
        for (const r of refs) if (!renamed.has(r) && !pending.has(r)) throw new Error(`${url}: references missing asset ${r}`);
        if ([...refs].some((r) => r !== url && pending.has(r))) continue; // its dependencies first
        const rewritten = text.replace(ASSET_REF, (r) => renamed.get(r) ?? r);
        body = Buffer.from(file.endsWith(".css") ? minifyCss(rewritten) : rewritten);
      }
      const hash = createHash("sha256").update(body).digest("hex").slice(0, 10);
      const hashed = file.replace(/(\.[a-z0-9]+)$/, `.${hash}$1`);
      writeFileSync(hashed, body);
      rmSync(file);
      renamed.set(url, urlOf(hashed));
      pending.delete(url);
      progressed = true;
    }
    if (!progressed) throw new Error(`asset reference cycle among ${[...pending.keys()].join(", ")}`);
  }
  for (const file of walk(out).filter((f) => f.endsWith(".html"))) {
    const html = readFileSync(file, "utf8").replace(PRE_OR_REF, (r) => {
      if (r.startsWith("<pre")) return r; // code samples show repository paths as written
      if (!renamed.has(r)) throw new Error(`${routeOf(file)}: references missing asset ${r}`);
      return renamed.get(r);
    });
    writeFileSync(file, html);
  }
  // Fingerprinted files never change under their name, so browsers may keep them for a year.
  // One rule per file: an /assets/* rule would also cover the unversioned font licences.
  appendFileSync(join(out, "_headers"), "\n# Fingerprinted assets (written by scripts/build.mjs): content-hashed names, cached for a year.\n" +
    [...renamed.values()].sort().map((u) => `${u}\n  Cache-Control: public, max-age=31536000, immutable\n`).join("\n"));
  return renamed;
}
const assets = fingerprint();

// The guide as Markdown (/docs/<page>.md), /llms.txt and /llms-full.txt, with fingerprinted asset URLs.
buildDocsText({ out, docs, claims, assets, sha });
for (const file of walk(out).filter((f) => /\.(?:md|txt)$/.test(f) && !f.includes(`${sep}assets${sep}`))) {
  const text = readFileSync(file, "utf8");
  if (MOVED_RE.test(text)) writeFileSync(file, moved(text));
  MOVED_RE.lastIndex = 0;
}

// Copy the build spec so docs can link to it.
mkdirSync(join(out, "spec"), { recursive: true });
cpSync(join(root, "spec", "openapi.yaml"), join(out, "spec", "openapi.yaml"));

mkdirSync(join(out, ".well-known"), { recursive: true });
const info = { slug: SLUG, sha, built_at: new Date().toISOString() };
writeFileSync(join(out, ".well-known", "greenhouse.json"), JSON.stringify(info, null, 2) + "\n");
console.log(`dist/ built for ${SLUG} at ${sha} (${assets.size} fingerprinted assets)`);
