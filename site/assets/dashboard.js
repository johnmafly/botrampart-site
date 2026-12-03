// Console preview. The page is complete without this script: every view is written into the
// HTML (the first sample site), stacked, with the sidebar as anchor links. This script only adds:
// one view at a time (from the URL hash), one case at a time in the case inbox (#case-0214 opens
// that case) with its type and state filters, the site switcher, decision search and selection,
// chart readouts and the Warden's sample questions. It stores nothing and sends nothing; the
// selected view and case live in the URL hash only. The Cases view is never rendered here, nor the
// policy file and its version history: scripts/console.mjs writes them into the page from the spec
// and the recorded cases. Of the Policy view only the simulation card is rendered again. The first
// sample site's counters are read from the recorded block of dashboard-data.mjs, not from a file.
import { SITES, siteData, viewOverview, viewDecisions, decisionDetail, policySimulation, viewAgent, viewSettings } from "/assets/dashboard-data.mjs";
import { cleanDomain } from "/assets/auth.js";

const app = document.querySelector("[data-app]");
if (app) {
  const NAMES = ["cases", "overview", "decisions", "policy", "agent", "benchmark", "settings"];
  const views = Object.fromEntries(NAMES.map((n) => [n, app.querySelector(`#${n}`)]));
  const links = [...app.querySelectorAll("[data-nav] a")];
  let site = SITES[0].id;
  let selected = null;
  let extra = 0;

  // From sign-up (audit #1): /dashboard/#site=shop.acme.com shows the domain the visitor entered in
  // place of the first sample site, opens on the case inbox like every other visit, and the banner
  // says plainly that its cases and numbers are sample data.
  // The domain lives in the #fragment only, which the browser never sends, and is not stored.
  const fromSignup = location.hash.match(/^#site=([^&#]+)$/);
  const custom = fromSignup ? cleanDomain(decodeURIComponent(fromSignup[1])) : "";
  if (fromSignup) history.replaceState(null, "", location.pathname + location.search + "#cases");
  const dataFor = (id) => {
    const D = siteData(id);
    return custom && id === SITES[0].id ? { ...D, site: { ...D.site, domain: custom } } : D;
  };

  app.classList.add("js");
  for (const el of app.querySelectorAll("[data-js-only]")) el.hidden = false;

  /* ---------- One view at a time ---------- */
  const show = (name, focus) => {
    if (!views[name]) name = "cases";
    app.dataset.view = name;
    for (const n of NAMES) views[n].classList.toggle("on", n === name);
    for (const a of links) {
      if (a.hash === `#${name}`) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    }
    const title = app.querySelector("[data-view-title]");
    if (title) title.textContent = views[name].querySelector("h2").textContent;
    if (focus) {
      const h = views[name].querySelector("h2");
      h.setAttribute("tabindex", "-1");
      h.focus({ preventScroll: true });
      const top = app.getBoundingClientRect().top + scrollY - 80;
      if (scrollY > top) scrollTo({ top, behavior: "instant" });
    }
  };
  /* ---------- Cases: one case file at a time, opened by its #case-NNNN link ---------- */
  const files = [...views.cases.querySelectorAll("[data-case-file]")];
  const rows = [...views.cases.querySelectorAll(".ci-list li")];
  const narrow = matchMedia("(max-width: 1100px)");
  const fileOf = (hash) => /^case-\d{4}$/.test(hash) ? files.find((f) => f.id === hash) : null;
  const openCase = (file, focus) => {
    for (const f of files) f.classList.toggle("on", f === file);
    for (const li of rows) {
      const a = li.querySelector("a");
      if (a.hash === `#${file.id}`) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    }
    if (!focus) return;
    file.querySelector("h3").focus({ preventScroll: true });
    if (narrow.matches) file.scrollIntoView({ block: "start", behavior: "instant" });
  };
  // A row that is already open: the hash does not change, so bring its file into view here.
  views.cases.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#case-"]');
    if (a && a.hash === location.hash) openCase(fileOf(a.hash.slice(1)), true);
  });
  function filterCases() {
    const type = views.cases.querySelector("[data-case-type]")?.value || "";
    const state = views.cases.querySelector("[data-case-state]")?.value || "";
    let n = 0;
    for (const li of rows) {
      const hit = (!type || li.dataset.type === type) && (!state || li.dataset.state === state);
      li.hidden = !hit;
      if (hit) n++;
    }
    const count = views.cases.querySelector("[data-case-count]");
    if (count) count.textContent = `${n} of ${rows.length} cases · newest first · sample data`;
  }
  views.cases.addEventListener("change", (e) => { if (e.target.matches("[data-case-type], [data-case-state]")) filterCases(); });

  const route = (focus) => {
    const hash = location.hash.slice(1);
    const file = fileOf(hash);
    if (!file) return show(hash, focus);
    show("cases", false);
    openCase(file, focus);
  };
  addEventListener("hashchange", () => route(true));
  route(false);
  // Views are shown one at a time, so the browser's jump to the #view anchor would only hide the top bar.
  // A #case link on a narrow screen is the exception: there the case file sits below the inbox.
  if (location.hash) {
    const settle = () => {
      const file = narrow.matches && fileOf(location.hash.slice(1));
      if (file) file.scrollIntoView({ block: "start", behavior: "instant" });
      else scrollTo({ top: 0, behavior: "instant" });
    };
    settle();
    addEventListener("load", settle, { once: true });
  }

  /* ---------- Rendering for the selected site ---------- */
  const fill = (name, html) => { views[name].querySelector("[data-body]").innerHTML = html; };
  const render = () => {
    const D = dataFor(site);
    fill("overview", viewOverview(D));
    fill("decisions", viewDecisions(D, selected));
    views.policy.querySelector("[data-policy-sim]").innerHTML = policySimulation(D);
    fill("agent", viewAgent(D, extra));
    fill("settings", viewSettings(D));
    // The sample cases are the first site's, and so is the version history they wrote; the other
    // sample sites have neither.
    const none = site !== SITES[0].id;
    views.cases.querySelector("[data-cases]").hidden = none;
    views.cases.querySelector("[data-case-none]").hidden = !none;
    views.policy.querySelector("[data-policy-history]").hidden = none;
    views.policy.querySelector("[data-policy-history-none]").hidden = !none;
    for (const el of app.querySelectorAll("[data-none-site]")) el.textContent = D.site.domain;
    for (const el of app.querySelectorAll("[data-js-only]")) el.hidden = false;
    for (const el of app.querySelectorAll("[data-site-name]")) el.textContent = D.site.domain;
    bindChart();
    filter();
  };

  const switcher = app.querySelector("[data-site]");
  if (switcher) {
    switcher.addEventListener("change", () => {
      site = switcher.value;
      selected = null;
      extra = 0;
      render();
    });
  }

  /* ---------- Chart readout ---------- */
  function bindChart() {
    const chart = views.overview.querySelector(".dchart");
    const out = views.overview.querySelector("[data-readout]");
    if (!chart || !out) return;
    const initial = out.textContent;
    const set = (g) => {
      for (const b of chart.querySelectorAll(".bar.lit")) b.classList.remove("lit");
      if (g) { g.classList.add("lit"); out.textContent = g.dataset.label; } else out.textContent = initial;
    };
    chart.addEventListener("pointerover", (e) => set(e.target.closest(".bar")));
    chart.addEventListener("pointerleave", () => set(null));
  }

  /* ---------- Decisions: search, filter, select ---------- */
  function filter() {
    const q = (app.querySelector("[data-search]")?.value || "").trim().toLowerCase();
    const action = app.querySelector("[data-filter]")?.value || "";
    const rows = [...views.decisions.querySelectorAll("tr[data-row]")];
    let n = 0;
    for (const tr of rows) {
      const hit = (!q || tr.dataset.text.includes(q)) && (!action || tr.dataset.text.split(" ").includes(action));
      tr.hidden = !hit;
      if (hit) n++;
    }
    const count = views.decisions.querySelector("[data-count]");
    if (count) count.textContent = `${n} of ${rows.length} records · sample data · allow decisions are not listed`;
  }
  views.decisions.addEventListener("input", (e) => { if (e.target.matches("[data-search], [data-filter]")) filter(); });
  views.decisions.addEventListener("change", (e) => { if (e.target.matches("[data-filter]")) filter(); });
  views.decisions.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-ref]");
    if (!b) return;
    selected = b.dataset.ref;
    const d = dataFor(site).decisions.find((x) => x.ref === selected);
    for (const tr of views.decisions.querySelectorAll("tr[data-row]")) {
      const on = tr.dataset.row === selected;
      tr.classList.toggle("on", on);
      tr.querySelector("button").setAttribute("aria-pressed", String(on));
    }
    const detail = views.decisions.querySelector("[data-detail]");
    detail.innerHTML = decisionDetail(d);
    if (matchMedia("(max-width: 1100px)").matches) detail.scrollIntoView({ block: "start", behavior: "instant" });
  });

  /* ---------- Agent: more sample questions ---------- */
  views.agent.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-more]");
    if (!b) return;
    extra = Number(b.dataset.more) + 1;
    fill("agent", viewAgent(dataFor(site), extra));
    for (const el of views.agent.querySelectorAll("[data-js-only]")) el.hidden = false;
    const msgs = views.agent.querySelectorAll(".msg.a");
    const last = msgs[msgs.length - 1];
    last.setAttribute("tabindex", "-1");
    last.focus({ preventScroll: false });
    const next = views.agent.querySelector("button[data-more]");
    if (!next) views.agent.querySelector(".chips")?.focus?.();
  });

  if (custom) {
    const first = switcher?.querySelector(`option[value="${SITES[0].id}"]`);
    if (first) first.textContent = custom;
    const avatar = app.querySelector(".site-av");
    if (avatar) avatar.textContent = custom[0].toUpperCase();
    const banner = app.querySelector(".app-banner span:last-child");
    if (banner) banner.textContent = `You signed up with ${custom}. The cases are sample cases replayed from recordings. Every number here is sample data generated in your browser: none of ${custom}'s traffic reaches this preview, and nothing is stored.`;
    render();
  } else {
    bindChart();
    filter();
  }
}
