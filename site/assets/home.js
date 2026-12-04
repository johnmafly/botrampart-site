// Home page motion. Everything here only adds to a page that is complete without it: the hero case
// shows all six stages closed, and the loop section shows every stage lit. With reduced motion, or
// while a piece is off screen, nothing runs.
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- 1. The hero case plays through its six stages: the one hero loop. ---------- */
// The HTML is the end state: CASE-0214 closed, every stage written out. While the case is on screen
// it replays from Detect to Roll back: the stage being worked is lit, the ones still to come step
// back in colour (never in opacity), the clock, the state pill and the chart's playhead follow, then
// the closed case holds.
const caseEl = document.querySelector("[data-case]");
if (caseEl && !reduce && "IntersectionObserver" in window) {
  const stages = [...caseEl.querySelectorAll(".cf-stage")];
  const clock = caseEl.querySelector("[data-case-clock]");
  const state = caseEl.querySelector("[data-case-state]");
  const ends = [...caseEl.querySelectorAll("[data-case-end]")];
  const closed = { clock: clock.textContent, state: state.textContent };
  const DWELL = 2600;
  const HOLD = 5200;
  let at = -1;
  let timer = 0;
  let onScreen = false;
  // i is the stage being worked; stages.length is the closed case, as the HTML has it.
  const show = (i) => {
    at = i;
    const done = i >= stages.length;
    caseEl.toggleAttribute("data-play", !done);
    // The chart's playhead stands at the stage being worked (home.css reads data-at).
    if (done) caseEl.removeAttribute("data-at"); else caseEl.setAttribute("data-at", String(i));
    stages.forEach((s, n) => {
      s.classList.toggle("is-now", n === i);
      s.classList.toggle("is-wait", !done && n > i);
    });
    clock.textContent = done ? closed.clock : stages[i].dataset.t;
    state.textContent = done ? closed.state : stages[i].dataset.s;
    for (const e of ends) e.hidden = !done && i < 4; // "contained in 22 min" is known at Verify
  };
  const tick = () => {
    timer = 0;
    if (!onScreen || document.hidden) return;
    show(at >= stages.length ? 0 : at + 1);
    timer = setTimeout(tick, at >= stages.length ? HOLD : DWELL);
  };
  const wake = () => { if (onScreen && !document.hidden && !timer) timer = setTimeout(tick, at < 0 ? 1600 : DWELL); };
  // "On screen" is any part of the case inside the middle of the viewport: on a phone the six stages
  // stack taller than the screen, so a share of the element's own height would never be reached.
  new IntersectionObserver((entries) => { onScreen = entries.some((e) => e.isIntersecting); wake(); }, { rootMargin: "-25% 0px -25% 0px" }).observe(caseEl);
  document.addEventListener("visibilitychange", wake);
}

/* ---------- 2. The loop section steps: the stage being read stays lit on the pinned loop map. ---------- */
// CSS pins the map (position: sticky); this only marks which of the six stages crosses the reading
// line, from the stages' own positions (an IntersectionObserver, no scroll listener).
const loop = document.querySelector("[data-loop]");
if (loop && !reduce && "IntersectionObserver" in window) {
  const steps = [...loop.querySelectorAll(".ls")];
  const marks = [...loop.querySelectorAll(".lm")];
  const set = (i) => {
    loop.dataset.step = String(i + 1);
    steps.forEach((s, n) => s.classList.toggle("is-now", n === i));
    marks.forEach((m, n) => {
      m.classList.toggle("is-now", n === i);
      const a = m.querySelector("a");
      if (n === i) a.setAttribute("aria-current", "step"); else a.removeAttribute("aria-current");
    });
  };
  // The reading line sits a little above the middle of the screen. Whenever a stage crosses it the
  // observer fires, and the stage being read is the last one whose top is above the line.
  const LINE = 0.46;
  const io = new IntersectionObserver(() => {
    const line = innerHeight * LINE;
    set(Math.max(0, steps.findLastIndex((s) => s.getBoundingClientRect().top <= line)));
  }, { rootMargin: `-${LINE * 100}% 0px -${(1 - LINE) * 100 - 1}% 0px` });
  for (const s of steps) io.observe(s);
}

/* ---------- 3. Arriving at the Autoinstall section from a link elsewhere. ---------- */
// "Copy agent prompt" copies on every page (site.js). Where it cannot, it is a plain link to
// /#autoinstall: on arrival, focus lands on the section's own Copy prompt button, scrolled into view
// where the picker pushes it down, so copying is one click away.
const autoinstall = document.getElementById("autoinstall");
const cue = () => {
  const btn = autoinstall?.querySelector("[data-ai-copy]:not([hidden])");
  if (!btn) return;
  btn.focus({ preventScroll: true });
  const r = btn.getBoundingClientRect();
  if (r.top < 0 || r.bottom > innerHeight) btn.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
  btn.classList.add("is-cued");
  setTimeout(() => btn.classList.remove("is-cued"), 4000);
};
if (location.hash === "#autoinstall") addEventListener("load", () => setTimeout(cue, 0), { once: true });
