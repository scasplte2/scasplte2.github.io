/* James Aman: theme toggle, email links, active nav, and the hero's toy chain */
(function () {
  "use strict";

  var root = document.documentElement;

  /* ---- theme toggle (initial theme is set inline in <head>) ---- */
  var toggle = document.getElementById("themeToggle");
  if (toggle) {
    toggle.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("theme", next); } catch (e) {}
    });
  }

  /* ---- de-obfuscate email links (kept out of raw HTML to deter scrapers) ---- */
  try {
    var emails = document.querySelectorAll(".js-email");
    for (var i = 0; i < emails.length; i++) {
      var el = emails[i];
      var addr = atob(el.getAttribute("data-e"));
      el.setAttribute("href", "mailto:" + addr);
      el.removeAttribute("data-e");
      var label = el.querySelector(".js-email-text");
      // display the clean address (strip the +tag); the mailto keeps it for tracking
      if (label) label.textContent = addr.replace(/\+[^@]+(?=@)/, "");
    }
  } catch (e) {}

  /* ---- current year in footer ---- */
  var yr = document.getElementById("year");
  if (yr) yr.textContent = new Date().getFullYear();

  /* ---- nav: border on scroll ---- */
  var nav = document.getElementById("nav");
  function onScroll() {
    if (nav) nav.classList.toggle("scrolled", window.scrollY > 8);
  }
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* ---- active nav link based on section in view ---- */
  var links = Array.prototype.slice.call(document.querySelectorAll(".nav-links a[href^='#']"));
  var map = {};
  links.forEach(function (a) {
    var id = a.getAttribute("href").slice(1);
    var sec = document.getElementById(id);
    if (sec) map[id] = a;
  });
  var sections = Object.keys(map).map(function (id) { return document.getElementById(id); });
  if ("IntersectionObserver" in window && sections.length) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          links.forEach(function (a) { a.classList.remove("active"); });
          var active = map[e.target.id];
          if (active) active.classList.add("active");
        }
      });
    }, { rootMargin: "-45% 0px -50% 0px", threshold: 0 });
    sections.forEach(function (s) { spy.observe(s); });
  }

  /* ---- hero: a toy longest-chain simulation ----
     Each slot may elect a leader who extends the best tip. Now and then two win at
     once and the chain forks. Both branches grow by chance until one is two blocks
     ahead; it is kept (blue) and the other is dropped (red). */
  var canvas = document.getElementById("chain");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var DX = 46, SIZE = 17, SLOT_MS = 620, LANE = 44;
  var OPEN = [226, 234, 255], WON = [47, 99, 255], LOST = [255, 61, 61];
  var W = 0, H = 0, slot = 0, frac = 0, blocks = [], main = null, fork = null, side = 1, wantFork = false;

  function add(parent, lane, state) {
    var b = { slot: slot, lane: lane, parent: parent, state: state, born: slot, col: OPEN.slice() };
    blocks.push(b);
    return b;
  }
  function settle(winner, loser) {
    winner.forEach(function (b) { b.state = "won"; });
    loser.forEach(function (b) { b.state = "lost"; });
    main = winner[winner.length - 1];
    fork = null;
  }
  function step() {
    slot++;
    if (fork) {
      // keep contests short: a tie past six slots goes to one side
      var late = slot - fork.at > 6, first = Math.random() < 0.5 ? 0 : 1;
      for (var i = 0; i < 2; i++) {
        if (late ? i === first : Math.random() < 0.55) {
          var br = fork.branches[i];
          br.push(add(br[br.length - 1], br[0].lane, "open"));
        }
      }
      var d = fork.branches[0].length - fork.branches[1].length;
      if (Math.abs(d) >= 2) settle(fork.branches[d > 0 ? 0 : 1], fork.branches[d > 0 ? 1 : 0]);
    } else if (wantFork || Math.random() < 0.09) {
      wantFork = false;
      side = -side;
      // the branch that leaves the current lane heads back toward the middle
      var other = main.lane === 0 ? side : 0;
      fork = { at: slot, branches: [[add(main, main.lane, "open")], [add(main, other, "open")]] };
    } else if (Math.random() < 0.72) {
      main = add(main, main.lane, "won");
    }
    var min = slot - W / DX - 8;
    blocks = blocks.filter(function (b) { return b.slot > min; });
  }
  function draw() {
    ctx.clearRect(0, 0, W, H);
    var head = W * 0.86, now = slot + frac;
    function x(b) { return head - (now - b.slot) * DX; }
    function y(b) { return H / 2 + b.lane * LANE; }
    blocks.forEach(function (b) {
      var goal = b.state === "won" ? WON : b.state === "lost" ? LOST : OPEN;
      for (var i = 0; i < 3; i++) b.col[i] += (goal[i] - b.col[i]) * (still ? 1 : 0.07);
      b.css = "rgb(" + b.col.map(Math.round).join(",") + ")";
    });
    ctx.lineWidth = 2;
    blocks.forEach(function (b) {
      if (!b.parent) return;
      var x0 = x(b.parent), y0 = y(b.parent), x1 = x(b), y1 = y(b), m = Math.min(x0 + DX, x1);
      ctx.globalAlpha = b.state === "lost" ? 0.55 : 0.8;
      ctx.strokeStyle = b.css;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.bezierCurveTo((x0 + m) / 2, y0, (x0 + m) / 2, y1, m, y1);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    });
    blocks.forEach(function (b) {
      var grow = still ? 1 : Math.min(1, (now - b.born) * 3), s = SIZE * grow;
      ctx.globalAlpha = 1;
      ctx.shadowColor = b.css;
      ctx.shadowBlur = b.state === "lost" ? 6 : 18;
      ctx.fillStyle = b.css;
      ctx.fillRect(x(b) - s / 2, y(b) - s / 2, s, s);
    });
    ctx.shadowBlur = 0;
  }
  function resize() {
    var r = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * r); canvas.height = Math.round(H * r);
    ctx.setTransform(r, 0, 0, r, 0, 0);
    draw();
  }

  W = canvas.clientWidth;
  main = add(null, 0, "won");
  var warm = Math.ceil(W / DX) + 10;
  for (var k = 0; k < warm; k++) {
    if (k === warm - 14) wantFork = true;   // open with a fork in view
    step();
  }
  blocks.forEach(function (b) { b.col = (b.state === "won" ? WON : b.state === "lost" ? LOST : OPEN).slice(); });
  resize();
  window.addEventListener("resize", resize);

  var forkBtn = document.getElementById("forkBtn"), pauseBtn = document.getElementById("pauseBtn");
  var paused = still, visible = true, raf = 0, last = 0;
  function frame(t) {
    raf = 0;
    if (paused || !visible) return;
    frac += Math.min(t - (last || t), 100) / SLOT_MS;
    last = t;
    while (frac >= 1) { frac -= 1; step(); }
    draw();
    raf = requestAnimationFrame(frame);
  }
  function play() { if (!raf && !paused && visible) { last = 0; raf = requestAnimationFrame(frame); } }
  function setPaused(p) { paused = p; pauseBtn.textContent = p ? "Play" : "Pause"; play(); }
  pauseBtn.addEventListener("click", function () { setPaused(!paused); });
  forkBtn.addEventListener("click", function () { wantFork = true; setPaused(false); });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) { visible = es[es.length - 1].isIntersecting; play(); }).observe(canvas);
  }
  setPaused(paused);
})();
