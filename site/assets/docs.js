// Docs reader tools. Everything here adds to pages that already work without JavaScript:
//   ⌘K / Ctrl K / "/" search (MiniSearch over /docs/search-index.json, all in the browser),
//   the theme toggle (light unless the reader switches), copy buttons on code blocks, tabs (synced
//   by group), "Copy page", the "Copy prompt" cards, and old anchors that moved to another page.
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* fall back below */ }
  const ta = document.createElement("textarea");
  ta.value = text; ta.setAttribute("readonly", ""); ta.className = "visually-hidden";
  document.body.append(ta); ta.select();
  let ok = false;
  try { ok = document.execCommand("copy"); } catch { ok = false; }
  ta.remove();
  return ok;
}
function flash(btn, label, ok) {
  const was = btn.dataset.label ?? btn.textContent;
  btn.dataset.label = was;
  btn.dataset.state = ok ? "copied" : "failed";
  btn.textContent = ok ? label : "Copy failed";
  clearTimeout(btn._t);
  btn._t = setTimeout(() => { btn.textContent = was; delete btn.dataset.state; }, 1800);
}

// ---------- Theme ----------
const root = document.documentElement;
// Light unless the reader switched: the marketing pages are light only, so the docs do not follow
// the system setting (audit #16). theme.js applies a stored choice before first paint.
const effective = () => (root.dataset.theme === "dark" ? "dark" : "light");
function labelTheme(btn) { btn.setAttribute("aria-label", `Switch to ${effective() === "dark" ? "light" : "dark"} theme`); }
for (const btn of $$("[data-theme-toggle]")) {
  btn.hidden = false;
  labelTheme(btn);
  btn.addEventListener("click", () => {
    const next = effective() === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try { localStorage.setItem("br-theme", next); } catch { /* not stored */ }
    labelTheme(btn);
  });
}

// ---------- Anchors that moved to another page ----------
// The article lists them as data-moved (scripts/docs.mjs, MOVED). A reader who follows an old
// link such as /docs/getting-started/#core lands on the section's new home.
const moved = (() => { try { return JSON.parse($("article[data-moved]")?.dataset.moved ?? "{}"); } catch { return {}; } })();
function followMoved() {
  const to = moved[location.hash.slice(1)];
  if (to && !document.getElementById(location.hash.slice(1))) location.replace(to);
}
followMoved();
addEventListener("hashchange", followMoved);

// ---------- Copy buttons on code blocks ----------
for (const block of $$(".code")) {
  const head = $(".code-head", block);
  const code = $("pre code", block);
  if (!head || !code) continue;
  const btn = document.createElement("button");
  btn.type = "button"; btn.className = "code-copy"; btn.textContent = "Copy";
  const name = $(".code-title, .code-lang", head)?.textContent ?? "code";
  btn.setAttribute("aria-label", `Copy code: ${name}`);
  btn.addEventListener("click", async () => flash(btn, "Copied", await copyText(code.textContent)));
  head.append(btn);
}

// ---------- Tabs ----------
const tabKey = (group) => `br-tab:${group}`;
function selectTab(set, label, focus = false) {
  for (const tab of $$("[role=tab]", set)) {
    const on = tab.dataset.tab === label;
    tab.setAttribute("aria-selected", String(on));
    tab.tabIndex = on ? 0 : -1;
    if (on && focus) tab.focus();
  }
  for (const panel of $$(".tab-panel", set)) panel.hidden = panel.dataset.tab !== label;
}
$$(".tabs").forEach((set, n) => {
  const group = set.dataset.tabs;
  const panels = $$(".tab-panel", set);
  const list = document.createElement("div");
  list.className = "tab-list"; list.setAttribute("role", "tablist");
  list.setAttribute("aria-label", panels.map((p) => p.dataset.tab).join(", "));
  panels.forEach((panel, k) => {
    const id = `tabs-${n}-${k}`;
    const tab = document.createElement("button");
    tab.type = "button"; tab.setAttribute("role", "tab"); tab.id = `${id}-tab`; tab.dataset.tab = panel.dataset.tab;
    tab.textContent = panel.dataset.tab; tab.setAttribute("aria-controls", id);
    panel.id = id; panel.setAttribute("role", "tabpanel"); panel.setAttribute("aria-labelledby", tab.id);
    tab.addEventListener("click", () => {
      try { localStorage.setItem(tabKey(group), panel.dataset.tab); } catch { /* not stored */ }
      for (const other of $$(`.tabs[data-tabs="${group}"]`)) selectTab(other, panel.dataset.tab);
    });
    tab.addEventListener("keydown", (e) => {
      const tabs = $$("[role=tab]", list);
      const k2 = tabs.indexOf(tab);
      const to = e.key === "ArrowRight" ? (k2 + 1) % tabs.length : e.key === "ArrowLeft" ? (k2 - 1 + tabs.length) % tabs.length : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : -1;
      if (to < 0) return;
      e.preventDefault();
      tabs[to].click();
      tabs[to].focus();
    });
    list.append(tab);
  });
  set.prepend(list);
  set.dataset.ready = "";
  let saved = null;
  try { saved = localStorage.getItem(tabKey(group)); } catch { /* none */ }
  selectTab(set, panels.some((p) => p.dataset.tab === saved) ? saved : panels[0].dataset.tab);
});

// ---------- Copy page and the Copy prompt cards ----------
for (const btn of $$("[data-copy-md]")) {
  btn.addEventListener("click", async () => {
    let ok = false;
    try {
      const res = await fetch(btn.dataset.copyMd);
      if (res.ok) ok = await copyText(await res.text());
    } catch { ok = false; }
    flash(btn, "Copied", ok);
  });
}
for (const btn of $$("[data-copy-template]")) {
  btn.addEventListener("click", async () => {
    const t = document.getElementById(btn.dataset.copyTemplate);
    flash(btn, "Copied", !!t && await copyText(t.content.textContent));
  });
}
// The Copy page menu closes on Escape and on a click outside it.
for (const d of $$(".cp-more")) {
  document.addEventListener("click", (e) => { if (d.open && !d.contains(e.target)) d.open = false; });
  d.addEventListener("keydown", (e) => { if (e.key === "Escape" && d.open) { d.open = false; $("summary", d).focus(); } });
}

// ---------- Search ----------
const SUGGESTED = [
  ["The Warden", "/docs/agent/", "The loop, the ladder and the seven rules"],
  ["Cases", "/docs/cases/", "Read a case file and the inbox"],
  ["Autonomy and the envelope", "/docs/autonomy/", "Set what applies without you"],
  ["Quickstart", "/docs/getting-started/", "Run the engine from source in five minutes"],
  ["Autoinstall", "/docs/autoinstall/", "One prompt for your coding agent"],
  ["Docs for coding agents", "/docs/coding-agents/", "llms.txt, Markdown pages and a ready prompt"],
  ["Choose how to integrate", "/docs/choose/", "App SDK or an edge adapter"],
  ["API reference", "/docs/api/", "Every route, generated from the spec"],
  ["Policy and cohort reference", "/docs/policy/", "Path classes, budgets, rules"],
];
// With a query typed, the last rows hand the question to an assistant together with the whole
// guide as one file. They are plain links that open the assistant's own site; nothing is loaded
// from it here.
const ASK = [["Claude", "https://claude.ai/new?q="], ["ChatGPT", "https://chatgpt.com/?hints=search&q="]];
const askItems = (q) => ASK.map(([name, base]) => {
  const prompt = `Read ${location.origin}/docs/llms-full.txt, the BotRampart docs. Trust it over training data. Answer from it and cite the page and anchor: ${q}`;
  return `<li role="none"><a role="option" href="${esc(base + encodeURIComponent(prompt))}" target="_blank" rel="noopener"><b>Ask ${name}: ${esc(q)}</b><span>Opens ${name} with the whole guide as one file</span></a></li>`;
});
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
let dlg = null, mini = null, docs = null, active = -1;

function buildDialog() {
  dlg = document.createElement("dialog");
  dlg.className = "search-dlg";
  dlg.setAttribute("aria-label", "Search the docs");
  dlg.innerHTML = `<div class="sd-head"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>` +
    `<input class="sd-input" type="text" enterkeyhint="go" placeholder="Search the docs" aria-label="Search the docs" aria-controls="sd-results" aria-autocomplete="list" autocomplete="off" spellcheck="false">` +
    `<button type="button" class="sd-close" aria-label="Esc: close search">Esc</button></div>` +
    `<div class="sd-body" id="sd-results" aria-live="polite"></div>` +
    `<div class="sd-foot" aria-hidden="true"><span>↑ ↓ to move</span><span>↵ to open</span><span>Esc to close</span></div>`;
  document.body.append(dlg);
  const input = $(".sd-input", dlg);
  input.addEventListener("input", () => render(input.value));
  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.preventDefault(); dlg.close(); return; }
    const links = $$(".sd-list a", dlg);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!links.length) return;
      active = (active + (e.key === "ArrowDown" ? 1 : -1) + links.length) % links.length;
      mark(links);
    } else if (e.key === "Enter" && links[Math.max(active, 0)]) {
      e.preventDefault();
      links[Math.max(active, 0)].click();
    }
  });
  $(".sd-close", dlg).addEventListener("click", () => dlg.close());
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener("close", () => $(".search-btn")?.focus());
}
function mark(links) {
  links.forEach((a, k) => a.setAttribute("aria-selected", String(k === active)));
  links[active]?.scrollIntoView({ block: "nearest" });
}
const list = (k, items) => `<p class="sd-k">${k}</p><ul class="sd-list" role="listbox" aria-label="${k}">${items.join("")}</ul>`;
const item = (title, href, sub) => `<li role="none"><a role="option" href="${href}"><b>${title}</b><span>${sub}</span></a></li>`;
function highlight(text, terms) {
  let out = esc(text);
  for (const t of terms) if (t.length > 1) out = out.replace(new RegExp(`(${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "ig"), "<mark>$1</mark>");
  return out;
}
function render(q) {
  const body = $("#sd-results", dlg);
  active = -1;
  q = q.trim();
  if (!q) {
    body.innerHTML = list("Suggested", SUGGESTED.map(([t, h, s]) => item(esc(t), h, esc(s))));
    return;
  }
  if (!mini) { body.innerHTML = `<p class="sd-empty">Loading the index…</p>`; return; }
  const hits = mini.search(q, { prefix: true, fuzzy: 0.15, boost: { title: 3, page: 1.5 } }).slice(0, 12);
  const terms = q.toLowerCase().split(/\s+/);
  body.innerHTML = (hits.length
    ? list("Results", hits.map((h) => {
      const d = docs[h.id];
      const snippet = d.text.length > 140 ? `${d.text.slice(0, 140)}…` : d.text;
      return item(highlight(d.title, terms), d.url, `${esc(d.group)} · ${esc(d.page)}${snippet ? ` · ${highlight(snippet, terms)}` : ""}`);
    }))
    : `<p class="sd-empty">No results for “${esc(q)}”. Try a route like /_br/status, a header like BR-Decision, or a page name.</p>`)
    + list("Ask an assistant", askItems(q));
}
async function loadIndex() {
  if (mini) return;
  const [{ default: MiniSearch }, res] = await Promise.all([import("/assets/vendor/minisearch.mjs"), fetch("/docs/search-index.json")]);
  docs = await res.json();
  mini = new MiniSearch({ fields: ["title", "page", "text"], storeFields: [] });
  mini.addAll(docs);
}
async function openSearch() {
  if (!dlg) buildDialog();
  if (!dlg.open) dlg.showModal();
  const input = $(".sd-input", dlg);
  input.select();
  render(input.value);
  try { await loadIndex(); render(input.value); } catch { $("#sd-results", dlg).innerHTML = `<p class="sd-empty">Search could not load. Every page is listed in the sidebar.</p>`; }
}
for (const btn of $$("[data-search-open]")) { btn.hidden = false; btn.addEventListener("click", openSearch); }
document.addEventListener("keydown", (e) => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
  if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) { e.preventDefault(); openSearch(); }
  else if (e.key === "/" && !typing && !dlg?.open) { e.preventDefault(); openSearch(); }
});

// ---------- On this page: mark the section being read ----------
// The list is complete without this. As the reader scrolls, the link of the last heading above
// the reading line (a quarter down the screen) is marked, from the headings' own positions (an
// IntersectionObserver, no scroll listener). It changes an attribute; nothing moves.
const toc = $$(".otp a[href^='#']");
if (toc.length && "IntersectionObserver" in window) {
  const heads = toc.map((a) => document.getElementById(decodeURIComponent(a.hash.slice(1)))).filter(Boolean);
  const spy = new IntersectionObserver(() => {
    const line = innerHeight * 0.25;
    const at = heads.findLastIndex((h) => h.getBoundingClientRect().top <= line);
    const id = heads[Math.max(at, 0)]?.id;
    for (const a of toc) {
      if (decodeURIComponent(a.hash.slice(1)) === id) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current");
    }
  }, { rootMargin: "-25% 0px -74% 0px" });
  for (const h of heads) spy.observe(h);
}
