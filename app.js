(() => {
  "use strict";

  // ======================================================================
  // Session guard
  // ======================================================================
  const SESSION_KEY = "twc_session";
  const rawSession = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
  if (!rawSession) {
    location.replace("login.html?next=" + encodeURIComponent(location.hash || "#/dashboard"));
    return;
  }
  const session = JSON.parse(rawSession);

  // ======================================================================
  // Helpers
  // ======================================================================
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
  const usd0 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
  const money = (v) => usd.format(v);
  const compact = (v) => new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(v);
  const pct = (v, d = 2) => (v >= 0 ? "+" : "") + (v * 100).toFixed(d) + "%";
  const sign = (v) => (v >= 0 ? "pos" : "neg");
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const uid = () => Math.random().toString(36).slice(2, 10);
  const initials = (n) => n.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const fmtDate = (t, opts = { month: "short", day: "numeric", year: "numeric" }) => new Date(t).toLocaleDateString("en-US", opts);
  const fmtDateTime = (t) =>
    new Date(t).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

  const DAY = 864e5;
  const TODAY = new Date().setHours(0, 0, 0, 0);

  // Seeded RNG so generated data is stable across reloads
  function rng(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const hash = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);
  const gauss = (r) => (r() + r() + r() - 1.5) * 2; // ~N(0,1)

  function walk(seed, n, drift, vol, start = 100) {
    const r = rng(seed);
    const out = [];
    let v = start;
    for (let i = 0; i < n; i++) {
      out.push({ t: TODAY - (n - 1 - i) * DAY, v });
      v *= 1 + drift + vol * gauss(r);
    }
    return out;
  }

  const ICONS = {
    star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    down: '<path d="M12 5v14M5 12l7 7 7-7"/>',
    up: '<path d="M12 19V5M5 12l7-7 7 7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    pause: '<path d="M10 4H6v16h4zM18 4h-4v16h4z"/>',
    play: '<path d="m6 3 14 9-14 9z"/>',
    stop: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    back: '<path d="m15 18-6-6 6-6"/>',
    trend: '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
    verified: '<path d="M12 2 15 5h4v4l3 3-3 3v4h-4l-3 3-3-3H5v-4l-3-3 3-3V5h4z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  };
  const icon = (name, cls = "ico") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

  // ======================================================================
  // Trader data (fictional, generated)
  // ======================================================================
  const ASSETS = {
    Forex: ["EUR/USD", "GBP/USD", "USD/JPY", "AUD/USD"],
    Metals: ["Gold", "Silver"],
    Stocks: ["Tesla", "Apple", "Google", "Netflix", "IBM", "Nvidia", "Amazon"],
    Indices: ["S&P 500", "NASDAQ 100", "DAX 40", "FTSE 100"],
    Crypto: ["Bitcoin", "Ethereum", "Solana"],
    Commodities: ["Oil (WTI)", "Natural Gas", "Copper"],
    ETF: ["SPY", "QQQ", "VTI"],
  };
  const MARKETS = Object.keys(ASSETS);

  const TRADER_DEFS = [
    { id: "amara-okafor", name: "Amara Okafor", handle: "amarafx", country: "Nigeria", style: "Swing", markets: ["Forex", "Metals"], risk: 4, drift: 0.0011, vol: 0.008, copiers: 4821, color: "#4a9df8", since: 2019,
      bio: "Price-action swing trader focused on major FX pairs and gold. Tight risk control, rarely more than 2% per position." },
    { id: "kenji-watanabe", name: "Kenji Watanabe", handle: "kenjiswing", country: "Japan", style: "Position", markets: ["Stocks", "Indices"], risk: 5, drift: 0.0009, vol: 0.011, copiers: 3290, color: "#a77bff", since: 2018,
      bio: "Medium-term positions in large-cap tech and global indices, sized by volatility and trimmed on strength." },
    { id: "sofia-marquez", name: "Sofia Marquez", handle: "sofiaquant", country: "Spain", style: "Quant", markets: ["Crypto", "Stocks"], risk: 8, drift: 0.0018, vol: 0.021, copiers: 6104, color: "#ff6b8b", since: 2020,
      bio: "Systematic momentum strategies across crypto and growth stocks. High returns with matching swings, so size accordingly." },
    { id: "liam-carter", name: "Liam Carter", handle: "liamcarter", country: "United Kingdom", style: "Long-term", markets: ["Indices", "ETF"], risk: 3, drift: 0.0006, vol: 0.005, copiers: 2875, color: "#2ed18b", since: 2016,
      bio: "Steady index and ETF allocation with tactical hedges. Built for investors who prefer smooth growth." },
    { id: "zainab-bello", name: "Zainab Bello", handle: "zainabtrades", country: "Nigeria", style: "Day trading", markets: ["Forex"], risk: 6, drift: 0.0013, vol: 0.013, copiers: 1984, color: "#ffb547", since: 2021,
      bio: "Intraday FX around London and New York sessions. No overnight positions on most days." },
    { id: "mateo-rossi", name: "Mateo Rossi", handle: "mateo.macro", country: "Italy", style: "Macro", markets: ["Commodities", "Metals"], risk: 5, drift: 0.0008, vol: 0.01, copiers: 1420, color: "#36c5d6", since: 2017,
      bio: "Macro-driven commodity trades based on supply data, central bank cycles and the dollar." },
    { id: "priya-nair", name: "Priya Nair", handle: "priyagrowth", country: "India", style: "Growth", markets: ["Stocks"], risk: 4, drift: 0.001, vol: 0.009, copiers: 3755, color: "#5ab0ff", since: 2019,
      bio: "Concentrated portfolio of quality growth companies, bought after earnings confirm the trend." },
    { id: "noah-fischer", name: "Noah Fischer", handle: "noahbtc", country: "Germany", style: "Momentum", markets: ["Crypto"], risk: 9, drift: 0.002, vol: 0.028, copiers: 5230, color: "#f78c3b", since: 2020,
      bio: "Crypto-only momentum trading. Large drawdowns are part of the strategy; allocate only what you can leave alone." },
    { id: "chloe-dubois", name: "Chloe Dubois", handle: "chloedividends", country: "France", style: "Income", markets: ["Stocks", "ETF"], risk: 2, drift: 0.0004, vol: 0.004, copiers: 2210, color: "#7fd1ae", since: 2015,
      bio: "Dividend stocks and income ETFs. Low turnover, low volatility, reinvests every payout." },
    { id: "daniel-mensah", name: "Daniel Mensah", handle: "dmensah", country: "Ghana", style: "Swing", markets: ["Forex", "Indices"], risk: 6, drift: 0.0012, vol: 0.014, copiers: 1675, color: "#c78bff", since: 2020,
      bio: "Breakout swing setups on FX majors and US indices, with partial profits taken at fixed targets." },
  ];

  function maxDrawdown(series) {
    let peak = -Infinity, dd = 0;
    for (const p of series) {
      peak = Math.max(peak, p.v);
      dd = Math.min(dd, p.v / peak - 1);
    }
    return dd;
  }

  const TRADERS = TRADER_DEFS.map((d) => {
    const seed = hash(d.id);
    const r = rng(seed + 1);
    const series = walk(seed, 730, d.drift * 0.45, d.vol * 0.85);
    const last = series.at(-1).v;
    const at = (days) => series[Math.max(0, series.length - 1 - days)].v;
    const assets = d.markets.flatMap((m) => ASSETS[m]);
    const months = [];
    for (let m = 11; m >= 0; m--) {
      const end = series[series.length - 1 - m * 30].v;
      const start = series[series.length - 1 - (m + 1) * 30].v;
      months.push({ t: series[series.length - 1 - m * 30].t, r: end / start - 1 });
    }
    // Holdings: random weights over a subset of assets
    const picks = assets.slice().sort(() => r() - 0.5).slice(0, Math.min(5, assets.length));
    const raw = picks.map(() => 0.3 + r());
    const total = raw.reduce((a, b) => a + b, 0);
    const holdings = picks.map((a, i) => ({ asset: a, w: raw[i] / total })).sort((a, b) => b.w - a.w);
    const trades = Array.from({ length: 8 }, (_, i) => {
      const asset = assets[Math.floor(r() * assets.length)];
      const pnl = (r() - 0.36) * d.vol * 9;
      return { asset, side: r() > 0.35 ? "Buy" : "Sell", pnl, t: TODAY - Math.floor(i * 2.5 + r() * 2) * DAY - Math.floor(r() * DAY) };
    });
    return {
      ...d,
      series,
      ret1y: last / at(365) - 1,
      ret1m: last / at(30) - 1,
      ret3m: last / at(90) - 1,
      dd: maxDrawdown(series.slice(-365)),
      winRate: 0.52 + r() * 0.24,
      trades: Math.floor(180 + r() * 900),
      avgHold: d.style === "Day trading" ? "5 hours" : d.style === "Long-term" || d.style === "Income" ? `${Math.floor(30 + r() * 60)} days` : `${Math.floor(2 + r() * 12)} days`,
      aum: d.copiers * (800 + r() * 2400),
      months,
      holdings,
      recentTrades: trades,
    };
  });
  const traderById = (id) => TRADERS.find((t) => t.id === id);

  // ======================================================================
  // Account state (per user, in localStorage)
  // ======================================================================
  const STATE_KEY = "twc_state_" + session.email;

  function seedState() {
    const tx = (daysAgo, type, amount, desc, traderId) => ({
      id: uid(), t: TODAY - daysAgo * DAY + 9.5 * 3600e3 + Math.random() * 6 * 3600e3, type, amount, desc, traderId, status: "Completed",
    });
    return {
      cash: 10000,
      copies: [
        { id: uid(), traderId: "amara-okafor", amount: 2500, value: 2711.4, startedAt: TODAY - 62 * DAY, stopLoss: 20, copyOpen: true, status: "active" },
        { id: uid(), traderId: "kenji-watanabe", amount: 1500, value: 1456.9, startedAt: TODAY - 40 * DAY, stopLoss: 25, copyOpen: false, status: "active" },
      ],
      txs: [
        tx(70, "deposit", 12000, "Bank transfer deposit"),
        tx(62, "copy_open", 2500, "Started copying Amara Okafor", "amara-okafor"),
        tx(40, "copy_open", 1500, "Started copying Kenji Watanabe", "kenji-watanabe"),
        tx(20, "withdrawal", 500, "Withdrawal to bank account"),
        tx(10, "deposit", 2500, "Card deposit"),
      ],
      watchlist: ["sofia-marquez", "liam-carter"],
      profile: { name: session.name, email: session.email, phone: "", country: "Nigeria" },
      prefs: { defaultAmount: 1000, defaultStopLoss: 20, riskTolerance: "moderate" },
      notify: { email: true, push: true, trades: false, weekly: true, marketing: false },
      twofa: false,
    };
  }

  let S = JSON.parse(localStorage.getItem(STATE_KEY) || "null") || seedState();
  const save = () => localStorage.setItem(STATE_KEY, JSON.stringify(S));
  save();

  const openCopies = () => S.copies.filter((c) => c.status !== "closed");
  const invested = () => openCopies().reduce((a, c) => a + c.amount, 0);
  const copyValue = () => openCopies().reduce((a, c) => a + c.value, 0);
  const equity = () => S.cash + copyValue();
  const copyOf = (traderId) => openCopies().find((c) => c.traderId === traderId);

  function addTx(type, amount, desc, traderId) {
    S.txs.push({ id: uid(), t: Date.now(), type, amount, desc, traderId, status: "Completed" });
  }

  const TX_TYPES = {
    deposit: { label: "Deposit", dir: 1, icon: "down", cls: "in" },
    withdrawal: { label: "Withdrawal", dir: -1, icon: "up", cls: "out" },
    copy_open: { label: "Copy started", dir: -1, icon: "copy", cls: "" },
    copy_add: { label: "Funds added", dir: -1, icon: "plus", cls: "" },
    copy_close: { label: "Copy closed", dir: 1, icon: "stop", cls: "in" },
  };

  // Portfolio equity history: a stable random walk scaled to end at today's equity
  function equityHistory() {
    const base = walk(hash(session.email), 365, 0.0005, 0.006);
    const k = equity() / base.at(-1).v;
    return base.map((p) => ({ t: p.t, v: p.v * k }));
  }

  // ======================================================================
  // UI primitives: toast, modal, avatar, risk
  // ======================================================================
  function toast(msg, kind = "") {
    const el = document.createElement("div");
    el.className = "toast" + (kind ? " toast--" + kind : "");
    el.innerHTML = (kind === "pos" ? icon("check") : "") + `<span>${esc(msg)}</span>`;
    $("#toasts").appendChild(el);
    setTimeout(() => el.remove(), 3800);
  }

  function modal({ title, body, actions = [] }) {
    const wrap = document.createElement("div");
    wrap.className = "modal";
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.innerHTML = `
      <div class="modal__box">
        <div class="modal__head"><h3>${title}</h3><button class="icon-btn" data-close aria-label="Close">${icon("x")}</button></div>
        <div class="modal__body">${body}</div>
        ${actions.length ? `<div class="modal__actions">${actions.map((a, i) => `<button class="btn ${a.cls || "btn--ghost"}" data-i="${i}">${a.label}</button>`).join("")}</div>` : ""}
      </div>`;
    const prevFocus = document.activeElement;
    const close = () => {
      wrap.remove();
      document.removeEventListener("keydown", onKey);
      prevFocus && prevFocus.focus && prevFocus.focus();
    };
    const onKey = (e) => e.key === "Escape" && close();
    wrap.addEventListener("click", (e) => {
      if (e.target === wrap || e.target.closest("[data-close]")) return close();
      const b = e.target.closest("[data-i]");
      if (b) {
        const a = actions[b.dataset.i];
        if (!a.onClick || a.onClick(wrap) !== false) close();
      }
    });
    document.addEventListener("keydown", onKey);
    document.body.appendChild(wrap);
    (wrap.querySelector("input, select") || wrap.querySelector("[data-i]:last-child") || wrap.querySelector("[data-close]")).focus();
    return { el: wrap, close };
  }

  const avatar = (t, size = "") => `<span class="avatar ${size}" style="--c:${t.color}">${initials(t.name)}</span>`;
  const riskColor = (r) => (r <= 3 ? "var(--pos)" : r <= 6 ? "var(--warn)" : "var(--neg)");
  const riskBars = (r) =>
    `<span class="risk" style="--c:${riskColor(r)}" title="Risk score ${r}/10" aria-label="Risk score ${r} of 10">${Array.from({ length: 10 }, (_, i) => `<i class="${i < r ? "on" : ""}"></i>`).join("")}</span>`;
  const riskLabel = (r) => (r <= 3 ? "Low" : r <= 6 ? "Medium" : "High");

  function sparkline(series, color = "#4a9df8") {
    const pts = series.slice(-90);
    const min = Math.min(...pts.map((p) => p.v)), max = Math.max(...pts.map((p) => p.v));
    const W = 200, H = 48;
    const d = pts.map((p, i) => `${(i / (pts.length - 1)) * W},${H - 4 - ((p.v - min) / (max - min || 1)) * (H - 8)}`).join(" L");
    const id = "sp" + uid();
    const c = pts.at(-1).v >= pts[0].v ? color : "#ff5a6a";
    return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity=".35"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs>
      <path d="M${d} L${W},${H} L0,${H}Z" fill="url(#${id})"/><path d="M${d}" fill="none" stroke="${c}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
  }

  function donut(items, centerLabel, centerValue) {
    const total = items.reduce((a, b) => a + b.v, 0) || 1;
    const R = 60, C = 2 * Math.PI * R;
    let off = 0;
    const rings = items.map((it) => {
      const len = (it.v / total) * C;
      const s = `<circle cx="75" cy="75" r="${R}" fill="none" stroke="${it.color}" stroke-width="13" stroke-dasharray="${Math.max(len - 2, 0)} ${C}" stroke-dashoffset="${-off}"><title>${esc(it.label)}: ${money(it.v)}</title></circle>`;
      off += len;
      return s;
    }).join("");
    return `<div class="donut-wrap">
      <div class="donut"><svg viewBox="0 0 150 150">${rings}</svg><div class="donut__center"><small>${centerLabel}</small><strong>${centerValue}</strong></div></div>
      <ul class="legend">${items.map((it) => `<li><i style="background:${it.color}"></i><span>${esc(it.label)}</span><b>${((it.v / total) * 100).toFixed(1)}%</b></li>`).join("")}</ul>
    </div>`;
  }

  // ======================================================================
  // Interactive chart
  // ======================================================================
  const RANGE_DAYS = { "1W": 7, "1M": 30, "3M": 90, "6M": 180, "1Y": 365, ALL: Infinity };

  function chart(el, series, { label = "Value", initial = "3M", ranges = ["1W", "1M", "3M", "1Y", "ALL"], fmtV = money, color = "#4a9df8" } = {}) {
    const gid = "cg" + uid();
    el.classList.add("chart");
    el.innerHTML = `
      <div class="chart__head">
        <div>
          <div class="chart__label">${label}</div>
          <div class="chart__value"></div>
          <div class="chart__change"></div>
        </div>
        <div class="seg" role="group" aria-label="Time range">${ranges.map((r) => `<button type="button" data-r="${r}">${r}</button>`).join("")}</div>
      </div>
      <div class="chart__plot" tabindex="0" aria-label="${label} chart. Use left and right arrow keys to inspect values.">
        <svg></svg><div class="chart__tip"></div>
      </div>
      <div class="chart__hint">Hover, drag or use arrow keys to inspect · switch ranges above</div>`;

    const plot = $(".chart__plot", el), svg = $("svg", plot), tip = $(".chart__tip", el);
    const valEl = $(".chart__value", el), chgEl = $(".chart__change", el);
    let data = [], range = initial, geo = null, active = -1;

    function header(i) {
      const p = data[i], first = data[0];
      const diff = p.v - first.v, r = p.v / first.v - 1;
      valEl.textContent = fmtV(p.v);
      const when = i === data.length - 1 ? (range === "ALL" ? "all time" : "past " + range) : "since " + fmtDate(first.t);
      chgEl.className = "chart__change " + sign(diff);
      chgEl.innerHTML = `${diff >= 0 ? "▲" : "▼"} ${fmtV(Math.abs(diff))} (${pct(r)})<span class="muted">${when}</span>`;
    }

    function setRange(r) {
      range = r;
      const n = Math.min(series.length, RANGE_DAYS[r] + 1);
      data = series.slice(-n);
      $$("[data-r]", el).forEach((b) => b.classList.toggle("is-active", b.dataset.r === r));
      draw();
      header(data.length - 1);
    }

    function draw() {
      const W = plot.clientWidth, H = plot.clientHeight;
      if (!W || !H) return;
      const pad = { l: 4, r: 58, t: 14, b: 26 };
      const vals = data.map((p) => p.v);
      let min = Math.min(...vals), max = Math.max(...vals);
      const span = max - min || max * 0.05 || 1;
      min -= span * 0.1;
      max += span * 0.1;
      const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
      const x = (i) => pad.l + (data.length === 1 ? iw / 2 : (i / (data.length - 1)) * iw);
      const y = (v) => pad.t + (1 - (v - min) / (max - min)) * ih;
      geo = { x, y, pad, iw, W, H };

      const up = data.at(-1).v >= data[0].v;
      const c = up ? color : "#ff5a6a";
      const line = data.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join("");
      const area = `${line}L${x(data.length - 1)},${pad.t + ih}L${x(0)},${pad.t + ih}Z`;

      let grid = "";
      for (let g = 0; g <= 4; g++) {
        const v = min + ((max - min) * g) / 4;
        const yy = y(v);
        grid += `<line x1="${pad.l}" x2="${pad.l + iw}" y1="${yy}" y2="${yy}" stroke="rgba(255,255,255,.06)" stroke-dasharray="3 4"/>`;
        grid += `<text x="${W - pad.r + 8}" y="${yy + 4}">${fmtV === money ? compactMoney(v) : fmtV(v)}</text>`;
      }
      const ticks = W < 500 ? 3 : 5;
      const dateOpts = RANGE_DAYS[range] > 200 ? { month: "short", year: "2-digit" } : { month: "short", day: "numeric" };
      for (let k = 0; k < ticks; k++) {
        const i = Math.round((k / (ticks - 1)) * (data.length - 1));
        const anchor = k === 0 ? "start" : k === ticks - 1 ? "end" : "middle";
        grid += `<text x="${x(i)}" y="${H - 6}" text-anchor="${anchor}">${fmtDate(data[i].t, dateOpts)}</text>`;
      }

      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      svg.innerHTML = `
        <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${c}" stop-opacity=".4"/><stop offset="100%" stop-color="${c}" stop-opacity="0"/>
        </linearGradient></defs>
        ${grid}
        <path d="${area}" fill="url(#${gid})"/>
        <path d="${line}" fill="none" stroke="${c}" stroke-width="2.2" stroke-linejoin="round"/>
        <line class="xh" y1="${pad.t}" y2="${pad.t + ih}" stroke="rgba(255,255,255,.35)" stroke-dasharray="4 4" visibility="hidden"/>
        <line class="yh" x1="${pad.l}" x2="${pad.l + iw}" stroke="rgba(255,255,255,.15)" stroke-dasharray="4 4" visibility="hidden"/>
        <circle class="dot" r="5" fill="${c}" stroke="#0a0e17" stroke-width="3" visibility="hidden"/>`;
      if (active >= 0) focus(Math.min(active, data.length - 1));
    }

    function focus(i) {
      active = i;
      const p = data[i], cx = geo.x(i), cy = geo.y(p.v);
      const xh = $(".xh", svg), yh = $(".yh", svg), dot = $(".dot", svg);
      [xh, yh, dot].forEach((n) => n.setAttribute("visibility", "visible"));
      xh.setAttribute("x1", cx); xh.setAttribute("x2", cx);
      yh.setAttribute("y1", cy); yh.setAttribute("y2", cy);
      dot.setAttribute("cx", cx); dot.setAttribute("cy", cy);
      const r = i > 0 ? p.v / data[i - 1].v - 1 : 0;
      tip.innerHTML = `<span class="muted">${fmtDate(p.t, { weekday: "short", month: "short", day: "numeric", year: "numeric" })}</span><strong>${fmtV(p.v)}</strong><span class="${sign(r)}">${pct(r)} day</span>`;
      tip.classList.add("is-on");
      const tw = tip.offsetWidth;
      tip.style.left = clamp(cx + 14 + tw > geo.W ? cx - tw - 14 : cx + 14, 0, geo.W - tw) + "px";
      tip.style.top = clamp(cy - 60, 0, geo.H - tip.offsetHeight) + "px";
      header(i);
    }

    function blur() {
      active = -1;
      $$(".xh,.yh,.dot", svg).forEach((n) => n.setAttribute("visibility", "hidden"));
      tip.classList.remove("is-on");
      header(data.length - 1);
    }

    function fromPointer(e) {
      const rect = plot.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const i = Math.round(((px - geo.pad.l) / geo.iw) * (data.length - 1));
      focus(clamp(i, 0, data.length - 1));
    }

    plot.addEventListener("pointermove", fromPointer);
    plot.addEventListener("pointerdown", fromPointer);
    plot.addEventListener("pointerleave", blur);
    plot.addEventListener("blur", blur);
    plot.addEventListener("keydown", (e) => {
      const step = e.shiftKey ? 7 : 1;
      if (e.key === "ArrowLeft") focus(clamp((active < 0 ? data.length - 1 : active) - step, 0, data.length - 1));
      else if (e.key === "ArrowRight") focus(clamp((active < 0 ? 0 : active) + step, 0, data.length - 1));
      else if (e.key === "Home") focus(0);
      else if (e.key === "End") focus(data.length - 1);
      else if (e.key === "Escape") blur();
      else return;
      e.preventDefault();
    });
    $$("[data-r]", el).forEach((b) => b.addEventListener("click", () => setRange(b.dataset.r)));
    new ResizeObserver(draw).observe(plot);
    setRange(initial);
  }

  const compactMoney = (v) => "$" + compact(v);

  // ======================================================================
  // Shared pieces
  // ======================================================================
  function traderCard(t) {
    const watched = S.watchlist.includes(t.id);
    const copying = copyOf(t.id);
    return `
      <article class="card trader-card">
        <div class="trader-card__top">
          <a href="#/trader/${t.id}" class="person">
            ${avatar(t)}
            <div><div class="person__name">${esc(t.name)}</div><div class="person__sub">@${t.handle} · ${t.country}</div></div>
          </a>
          <button class="star-btn ${watched ? "is-on" : ""}" data-watch="${t.id}" aria-pressed="${watched}" aria-label="${watched ? "Remove from" : "Add to"} watchlist">${icon("star")}</button>
        </div>
        <div class="trader-card__tags">
          ${t.markets.map((m) => `<span class="chip">${m}</span>`).join("")}
          <span class="chip">${t.style}</span>
          ${copying ? `<span class="chip chip--blue">Copying</span>` : ""}
        </div>
        ${sparkline(t.series)}
        <div class="trader-card__stats">
          <div><small>1Y return</small><b class="${sign(t.ret1y)}">${pct(t.ret1y, 1)}</b></div>
          <div><small>Risk</small><b>${t.risk}<span class="muted" style="font-size:12px;font-weight:400">/10</span></b></div>
          <div><small>Copiers</small><b>${compact(t.copiers)}</b></div>
        </div>
        <div class="trader-card__actions">
          <a href="#/trader/${t.id}" class="btn btn--ghost btn--sm">View profile</a>
          ${copying
            ? `<a href="#/portfolio" class="btn btn--outline btn--sm">Manage</a>`
            : `<a href="#/copy/${t.id}" class="btn btn--primary btn--sm">${icon("copy")} Copy</a>`}
        </div>
      </article>`;
  }

  function txRow(tx) {
    const ty = TX_TYPES[tx.type];
    const amt = ty.dir * tx.amount;
    return `<tr>
      <td class="lead" data-label="">
        <div class="person">
          <span class="tx-icon ${ty.cls ? "tx-icon--" + ty.cls : ""}">${icon(ty.icon)}</span>
          <div><div class="person__name">${esc(tx.desc)}</div><div class="person__sub">${ty.label}</div></div>
        </div>
      </td>
      <td data-label="Date">${fmtDateTime(tx.t)}</td>
      <td data-label="Reference" class="muted">TX-${tx.id.toUpperCase()}</td>
      <td data-label="Status"><span class="chip chip--pos">${tx.status}</span></td>
      <td data-label="Amount" class="num ${amt >= 0 ? "pos" : ""}"><b>${amt >= 0 ? "+" : "−"}${money(Math.abs(amt))}</b></td>
    </tr>`;
  }

  function copyPnl(c) {
    return { abs: c.value - c.amount, rel: c.value / c.amount - 1 };
  }

  // ======================================================================
  // Views
  // ======================================================================
  const views = {};

  // ----- Dashboard -----
  views.dashboard = () => {
    const eq = equity(), inv = invested(), cv = copyValue();
    const pnl = cv - inv;
    const first = session.name.split(" ")[0];
    const copies = openCopies();
    const top = TRADERS.slice().sort((a, b) => b.ret1m - a.ret1m).slice(0, 4);
    const recent = S.txs.slice().sort((a, b) => b.t - a.t).slice(0, 5);
    const alloc = [
      ...copies.map((c) => ({ label: traderById(c.traderId).name, v: c.value, color: traderById(c.traderId).color })),
      { label: "Cash", v: S.cash, color: "#3a4253" },
    ];

    return {
      title: "Dashboard",
      html: `
      <div class="page-head">
        <div><h1>Welcome back, <span class="accent">${esc(first)}</span></h1><p>Here is how your copy portfolio is doing today.</p></div>
        <div class="page-head__actions">
          <button class="btn btn--ghost" data-action="withdraw">${icon("up")} Withdraw</button>
          <button class="btn btn--outline" data-action="deposit">${icon("down")} Deposit</button>
          <a href="#/traders" class="btn btn--primary">${icon("search")} Discover traders</a>
        </div>
      </div>

      <section class="grid grid--stats">
        <div class="card stat stat--hero"><small>Total equity</small><strong data-bind="equity">${money(eq)}</strong><span class="muted">Cash + copy value</span></div>
        <div class="card stat"><small>Available cash</small><strong data-bind="cash">${money(S.cash)}</strong><span class="muted">Ready to invest</span></div>
        <div class="card stat"><small>Invested in copies</small><strong data-bind="invested">${money(inv)}</strong><span class="muted">${copies.length} active cop${copies.length === 1 ? "y" : "ies"}</span></div>
        <div class="card stat"><small>Open P/L</small><strong data-bind="pnl" class="${sign(pnl)}">${(pnl >= 0 ? "+" : "−") + money(Math.abs(pnl))}</strong><span data-bind="pnlPct" class="${sign(pnl)}">${inv ? pct(pnl / inv) : "—"}</span></div>
      </section>

      <section class="grid grid--main">
        <div class="card" id="dashChart"></div>
        <div class="card">
          <div class="card__head"><h2>Allocation</h2><a href="#/portfolio">Details</a></div>
          ${donut(alloc, "Equity", usd0.format(eq))}
        </div>
      </section>

      <section class="grid grid--half">
        <div class="card">
          <div class="card__head"><h2>Active copies</h2><a href="#/portfolio">Manage</a></div>
          ${copies.length ? `<ul class="list">${copies.map((c) => {
            const t = traderById(c.traderId), p = copyPnl(c);
            return `<li>
              <a href="#/trader/${t.id}" class="person">${avatar(t, "avatar--sm")}<div><div class="person__name">${esc(t.name)}</div><div class="person__sub">${c.status === "paused" ? "Paused" : "Copying"} · since ${fmtDate(c.startedAt, { month: "short", day: "numeric" })}</div></div></a>
              <div class="list__end"><b data-bind="copy-value" data-id="${c.id}">${money(c.value)}</b><small data-bind="copy-pnl" data-id="${c.id}" class="${sign(p.abs)}">${pct(p.rel)}</small></div>
            </li>`;
          }).join("")}</ul>` : `<div class="empty"><strong>No active copies</strong>Pick a trader to start copying.<br /><a href="#/traders" class="btn btn--primary btn--sm">Discover traders</a></div>`}
        </div>
        <div class="card">
          <div class="card__head"><h2>Top performers this month</h2><a href="#/traders">See all</a></div>
          <ul class="list">${top.map((t) => `<li>
            <a href="#/trader/${t.id}" class="person">${avatar(t, "avatar--sm")}<div><div class="person__name">${esc(t.name)}</div><div class="person__sub">${t.markets.join(", ")} · ${riskLabel(t.risk)} risk</div></div></a>
            <div class="list__end"><b class="${sign(t.ret1m)}">${pct(t.ret1m)}</b><small>${compact(t.copiers)} copiers</small></div>
          </li>`).join("")}</ul>
        </div>
      </section>

      <section class="card">
        <div class="card__head"><h2>Recent activity</h2><a href="#/transactions">View all</a></div>
        <div class="table-wrap"><table class="table table--stack"><thead><tr><th>Transaction</th><th>Date</th><th>Reference</th><th>Status</th><th class="num">Amount</th></tr></thead>
        <tbody>${recent.map(txRow).join("")}</tbody></table></div>
      </section>`,
      mount() {
        chart($("#dashChart"), equityHistory(), { label: "Portfolio value", initial: "3M" });
      },
    };
  };

  // ----- Trader discovery -----
  const discover = { q: "", market: "All", risk: 10, sort: "ret1y", watch: false };

  views.traders = (params) => {
    if (params.get("q") !== null) discover.q = params.get("q");
    return {
      title: "Discover traders",
      html: `
      <div class="page-head">
        <div><h1>Discover <span class="accent">traders</span></h1><p>Compare verified track records and pick who to copy.</p></div>
      </div>
      <div class="card" style="display:flex;flex-direction:column;gap:16px">
        <div class="filters">
          <label class="topbar__search"><span class="sr-only">Search</span>${icon("search")}<input id="tq" type="search" placeholder="Name, handle, market or country" value="${esc(discover.q)}" /></label>
          <select class="select" id="tsort" aria-label="Sort by">
            <option value="ret1y">Highest 1Y return</option>
            <option value="ret1m">Best this month</option>
            <option value="copiers">Most copied</option>
            <option value="riskAsc">Lowest risk</option>
            <option value="dd">Smallest drawdown</option>
          </select>
          <label class="field" style="flex-direction:row;align-items:center;gap:10px;min-width:220px">
            <span class="muted" style="font-size:13px;white-space:nowrap">Max risk <b id="triskv" style="color:#fff">${discover.risk}</b></span>
            <input type="range" class="range" id="trisk" min="1" max="10" value="${discover.risk}" />
          </label>
          <button class="pill-btn ${discover.watch ? "is-active" : ""}" id="twatch" aria-pressed="${discover.watch}">${icon("star")} Watchlist</button>
        </div>
        <div class="pill-group" role="group" aria-label="Market">${["All", ...MARKETS].map((m) => `<button class="pill-btn ${discover.market === m ? "is-active" : ""}" data-market="${m}">${m}</button>`).join("")}</div>
      </div>
      <p class="muted" id="tcount" style="font-size:13px"></p>
      <div class="trader-grid" id="tgrid"></div>`,
      mount() {
        const grid = $("#tgrid");
        $("#tsort").value = discover.sort;

        const paint = () => {
          const q = discover.q.trim().toLowerCase();
          const list = TRADERS.filter((t) =>
            (discover.market === "All" || t.markets.includes(discover.market)) &&
            t.risk <= discover.risk &&
            (!discover.watch || S.watchlist.includes(t.id)) &&
            (!q || [t.name, t.handle, t.country, t.style, ...t.markets].join(" ").toLowerCase().includes(q))
          ).sort((a, b) => ({
            ret1y: b.ret1y - a.ret1y, ret1m: b.ret1m - a.ret1m, copiers: b.copiers - a.copiers, riskAsc: a.risk - b.risk, dd: b.dd - a.dd,
          })[discover.sort]);
          $("#tcount").textContent = `${list.length} trader${list.length === 1 ? "" : "s"} found`;
          grid.innerHTML = list.length
            ? list.map(traderCard).join("")
            : `<div class="card empty" style="grid-column:1/-1"><strong>No traders match these filters</strong>Try a different market or raise the max risk.<br /><button class="btn btn--ghost btn--sm" id="treset">Reset filters</button></div>`;
          const reset = $("#treset");
          if (reset) reset.onclick = () => {
            Object.assign(discover, { q: "", market: "All", risk: 10, watch: false });
            render();
          };
        };

        const range = $("#trisk");
        const setP = () => range.style.setProperty("--p", ((range.value - 1) / 9) * 100 + "%");
        setP();
        $("#tq").addEventListener("input", (e) => { discover.q = e.target.value; paint(); });
        $("#tsort").addEventListener("change", (e) => { discover.sort = e.target.value; paint(); });
        range.addEventListener("input", () => { discover.risk = +range.value; $("#triskv").textContent = range.value; setP(); paint(); });
        $("#twatch").addEventListener("click", (e) => {
          discover.watch = !discover.watch;
          e.currentTarget.classList.toggle("is-active", discover.watch);
          e.currentTarget.setAttribute("aria-pressed", discover.watch);
          paint();
        });
        $$("[data-market]").forEach((b) => b.addEventListener("click", () => {
          discover.market = b.dataset.market;
          $$("[data-market]").forEach((x) => x.classList.toggle("is-active", x === b));
          paint();
        }));
        grid.addEventListener("click", (e) => {
          if (e.target.closest("[data-watch]") && discover.watch) setTimeout(paint);
        });
        paint();
      },
    };
  };

  // ----- Trader profile -----
  views.trader = (params, id) => {
    const t = traderById(id);
    if (!t) return notFound();
    const copying = copyOf(t.id);
    const watched = S.watchlist.includes(t.id);
    const monthName = (ts) => fmtDate(ts, { month: "short" });
    const heat = (r) => {
      const a = clamp(Math.abs(r) * 6, 0.08, 0.55);
      return r >= 0 ? `background:rgba(46,209,139,${a});color:#c9f6e0` : `background:rgba(255,90,106,${a});color:#ffd3d8`;
    };
    return {
      title: t.name,
      html: `
      <a href="#/traders" class="muted" style="display:inline-flex;align-items:center;gap:4px;font-size:14px">${icon("back")} All traders</a>
      <section class="card profile-hero">
        ${avatar(t, "avatar--lg")}
        <div>
          <h1>${esc(t.name)} <span class="verified" title="Verified track record">${icon("verified")}</span> ${copying ? `<span class="chip chip--blue">You're copying</span>` : ""}</h1>
          <div class="muted" style="font-size:14px">@${t.handle} · ${t.country} · Trading since ${t.since}</div>
          <p>${esc(t.bio)}</p>
          <div class="trader-card__tags">${t.markets.map((m) => `<span class="chip">${m}</span>`).join("")}<span class="chip">${t.style}</span><span class="chip ${t.risk <= 3 ? "chip--pos" : t.risk <= 6 ? "chip--warn" : "chip--neg"}">${riskLabel(t.risk)} risk · ${t.risk}/10</span></div>
        </div>
        <div class="profile-hero__actions">
          <button class="icon-btn ${watched ? "is-on" : ""}" data-watch="${t.id}" aria-pressed="${watched}" aria-label="Toggle watchlist">${icon("star")}</button>
          ${copying
            ? `<a href="#/portfolio" class="btn btn--outline">Manage copy</a>`
            : `<a href="#/copy/${t.id}" class="btn btn--primary">${icon("copy")} Copy ${esc(t.name.split(" ")[0])}</a>`}
        </div>
      </section>

      <section class="grid grid--stats">
        <div class="card stat"><small>Return (1Y)</small><strong class="${sign(t.ret1y)}">${pct(t.ret1y)}</strong><span class="muted">3M ${pct(t.ret3m, 1)}</span></div>
        <div class="card stat"><small>Max drawdown (1Y)</small><strong class="neg">${pct(t.dd)}</strong><span class="muted">Worst peak-to-trough</span></div>
        <div class="card stat"><small>Copiers</small><strong>${t.copiers.toLocaleString()}</strong><span class="muted">${compactMoney(t.aum)} copied</span></div>
        <div class="card stat"><small>Win rate</small><strong>${(t.winRate * 100).toFixed(0)}%</strong><span class="muted">${t.trades} trades</span></div>
      </section>

      <section class="grid grid--main">
        <div class="card" id="traderChart"></div>
        <div class="card">
          <div class="card__head"><h2>Trading stats</h2></div>
          <div class="kv-grid">
            <div class="kv"><small>Risk score</small><b style="display:flex;gap:8px;align-items:center">${t.risk}/10 ${riskBars(t.risk)}</b></div>
            <div class="kv"><small>Avg. holding</small><b>${t.avgHold}</b></div>
            <div class="kv"><small>Return (1M)</small><b class="${sign(t.ret1m)}">${pct(t.ret1m)}</b></div>
            <div class="kv"><small>Trades / week</small><b>${(t.trades / 52).toFixed(1)}</b></div>
            <div class="kv"><small>Profitable months</small><b>${t.months.filter((m) => m.r > 0).length}/12</b></div>
            <div class="kv"><small>Best month</small><b class="pos">${pct(Math.max(...t.months.map((m) => m.r)), 1)}</b></div>
          </div>
          <div class="card__head" style="margin:22px 0 8px"><h2>Top holdings</h2></div>
          ${t.holdings.map((h) => `<div class="bar-row"><span>${esc(h.asset)}</span><span class="bar"><i style="width:${((h.w / t.holdings[0].w) * 100).toFixed(1)}%"></i></span><span>${(h.w * 100).toFixed(0)}%</span></div>`).join("")}
        </div>
      </section>

      <section class="grid grid--half">
        <div class="card">
          <div class="card__head"><h2>Monthly returns</h2><span class="muted" style="font-size:13px">Last 12 months</span></div>
          <div class="months">${t.months.map((m) => `<div class="month" style="${heat(m.r)}"><small>${monthName(m.t)}</small>${pct(m.r, 1)}</div>`).join("")}</div>
        </div>
        <div class="card">
          <div class="card__head"><h2>Recent closed trades</h2></div>
          <div class="table-wrap"><table class="table"><thead><tr><th>Asset</th><th>Side</th><th>Closed</th><th class="num">P/L</th></tr></thead><tbody>
            ${t.recentTrades.map((tr) => `<tr><td>${esc(tr.asset)}</td><td><span class="chip ${tr.side === "Buy" ? "chip--pos" : "chip--neg"}">${tr.side}</span></td><td class="muted">${fmtDate(tr.t, { month: "short", day: "numeric" })}</td><td class="num ${sign(tr.pnl)}">${pct(tr.pnl)}</td></tr>`).join("")}
          </tbody></table></div>
        </div>
      </section>`,
      mount() {
        chart($("#traderChart"), t.series, {
          label: "Performance (growth of $100)", initial: "1Y", ranges: ["1M", "3M", "6M", "1Y", "ALL"],
          fmtV: (v) => "$" + v.toFixed(2),
        });
      },
    };
  };

  // ----- Copy-trading setup -----
  views.copy = (params, id) => {
    const t = traderById(id);
    if (!t) return notFound();
    if (copyOf(t.id)) {
      setTimeout(() => toast(`You're already copying ${t.name}. Add funds from your portfolio.`));
      location.replace("#/portfolio");
      return null;
    }
    const maxAmt = Math.floor(S.cash);
    const start = clamp(S.prefs.defaultAmount, Math.min(100, maxAmt), maxAmt);
    return {
      title: "Copy " + t.name,
      html: `
      <a href="#/trader/${t.id}" class="muted" style="display:inline-flex;align-items:center;gap:4px;font-size:14px">${icon("back")} Back to profile</a>
      <div class="page-head"><div><h1>Copy <span class="accent">${esc(t.name)}</span></h1><p>Set how much to allocate and how much risk you'll accept. You can change or stop this at any time.</p></div></div>

      <div class="setup">
        <form class="card" id="copyForm" novalidate>
          <div class="setup__section">
            <h3><span class="step-num">1</span> Investment amount</h3>
            <div class="field">
              <div class="input-group"><span class="prefix">$</span><input class="input input--lg" id="amt" inputmode="decimal" value="${start}" aria-label="Amount in US dollars" /></div>
              <span class="error" id="amtErr"></span>
            </div>
            <input type="range" class="range" id="amtRange" min="0" max="${maxAmt}" step="50" value="${start}" aria-label="Amount slider" ${maxAmt < 100 ? "disabled" : ""} />
            <div class="pill-group">${[0.1, 0.25, 0.5, 1].map((f) => `<button type="button" class="pill-btn" data-frac="${f}">${f === 1 ? "Max" : f * 100 + "%"}</button>`).join("")}</div>
            <span class="hint muted" style="font-size:13px">Available cash: <b style="color:#fff">${money(S.cash)}</b> · Minimum $100</span>
          </div>

          <div class="setup__section">
            <h3><span class="step-num">2</span> Copy stop-loss</h3>
            <div class="range-head"><span>Stop copying if this copy loses</span><b id="slv">${S.prefs.defaultStopLoss}%</b></div>
            <input type="range" class="range" id="sl" min="5" max="50" step="1" value="${S.prefs.defaultStopLoss}" aria-label="Stop-loss percentage" />
            <div class="range-head"><span>5% (cautious)</span><span>50% (aggressive)</span></div>
            <p class="muted" style="font-size:13px">With ${riskLabel(t.risk).toLowerCase()} risk traders like ${esc(t.name.split(" ")[0])}, a 1-year drawdown of ${pct(t.dd, 1)} has happened. A stop-loss tighter than that may close your copy early.</p>
          </div>

          <div class="setup__section">
            <h3><span class="step-num">3</span> Options</h3>
            <label class="switch"><span><strong>Copy open trades</strong><small>Also mirror positions ${esc(t.name.split(" ")[0])} already has open, at current prices.</small></span><input type="checkbox" id="copyOpen" checked /><span class="switch__ui"></span></label>
            <label class="switch"><span><strong>Reinvest profits</strong><small>Keep closed-trade profits inside this copy instead of returning them to cash.</small></span><input type="checkbox" id="reinvest" checked /><span class="switch__ui"></span></label>
            <label class="switch"><span><strong>Notify me on every trade</strong><small>Get an alert whenever a trade is opened or closed for you.</small></span><input type="checkbox" id="notifyTrades" /><span class="switch__ui"></span></label>
          </div>
        </form>

        <aside class="card summary">
          <div class="card__head"><h2>Summary</h2><span class="chip chip--warn">Simulated</span></div>
          <div class="person" style="margin-bottom:16px">${avatar(t)}<div><div class="person__name">${esc(t.name)}</div><div class="person__sub">${pct(t.ret1y, 1)} past year · risk ${t.risk}/10</div></div></div>
          <div class="summary__row"><span>Amount to copy</span><b id="sAmt"></b></div>
          <div class="summary__row"><span>Stop-loss triggers at</span><b id="sSl"></b></div>
          <div class="summary__row"><span>Maximum loss</span><b id="sLoss" class="neg"></b></div>
          <div class="summary__row"><span>Copy open trades</span><b id="sOpen"></b></div>
          <div class="summary__row"><span>Cash left after</span><b id="sCash"></b></div>
          <div class="summary__row summary__row--total"><span>If last year repeats*</span><b id="sProj"></b></div>
          <button class="btn btn--primary btn--block" id="copyBtn" style="margin:18px 0 14px">${icon("copy")} Start copying</button>
          <div class="notice">${icon("shield")}<span>*Past performance does not guarantee future results. This is a demo; no real money is moved.</span></div>
        </aside>
      </div>`,
      mount() {
        const amt = $("#amt"), amtRange = $("#amtRange"), sl = $("#sl");
        const setP = (r) => r.style.setProperty("--p", ((r.value - r.min) / (r.max - r.min || 1)) * 100 + "%");
        const read = () => parseFloat(String(amt.value).replace(/[^0-9.]/g, "")) || 0;

        function update() {
          const a = read(), s = +sl.value;
          $("#slv").textContent = s + "%";
          $("#sAmt").textContent = money(a);
          $("#sSl").textContent = money(a * (1 - s / 100));
          $("#sLoss").textContent = "−" + money(a * (s / 100));
          $("#sOpen").textContent = $("#copyOpen").checked ? "Yes" : "No";
          $("#sCash").textContent = money(Math.max(S.cash - a, 0));
          const proj = a * (1 + t.ret1y);
          $("#sProj").innerHTML = `<span class="${sign(t.ret1y)}">${money(proj)}</span>`;
          const err = a < 100 ? "Minimum amount is $100" : a > S.cash ? `You only have ${money(S.cash)} available` : "";
          $("#amtErr").textContent = err;
          amt.classList.toggle("is-invalid", !!err);
          $("#copyBtn").disabled = !!err;
          setP(sl);
          setP(amtRange);
        }

        amt.addEventListener("input", () => { amtRange.value = read(); update(); });
        amt.addEventListener("blur", () => { amt.value = read() ? read().toFixed(2).replace(/\.00$/, "") : ""; });
        amtRange.addEventListener("input", () => { amt.value = amtRange.value; update(); });
        sl.addEventListener("input", update);
        $("#copyOpen").addEventListener("change", update);
        $$("[data-frac]").forEach((b) => b.addEventListener("click", () => {
          const v = Math.floor(S.cash * +b.dataset.frac);
          amt.value = v;
          amtRange.value = v;
          update();
        }));
        $("#copyForm").addEventListener("submit", (e) => e.preventDefault());

        $("#copyBtn").addEventListener("click", () => {
          const a = read(), s = +sl.value;
          modal({
            title: "Confirm copy",
            body: `<p>You're about to allocate <b style="color:#fff">${money(a)}</b> to copy <b style="color:#fff">${esc(t.name)}</b>. The copy stops automatically if its value falls to <b style="color:#fff">${money(a * (1 - s / 100))}</b>.</p>`,
            actions: [
              { label: "Cancel" },
              { label: "Confirm and copy", cls: "btn--primary", onClick: () => {
                S.cash -= a;
                S.copies.push({ id: uid(), traderId: t.id, amount: a, value: a, startedAt: Date.now(), stopLoss: s, copyOpen: $("#copyOpen").checked, reinvest: $("#reinvest").checked, status: "active" });
                addTx("copy_open", a, "Started copying " + t.name, t.id);
                save();
                updateLive();
                setTimeout(() => modal({
                  title: "You're now copying " + esc(t.name.split(" ")[0]),
                  body: `<div class="success-mark">${icon("check")}</div><p style="text-align:center">${money(a)} is allocated. New trades by ${esc(t.name)} will be mirrored in your portfolio proportionally.</p>`,
                  actions: [
                    { label: "Discover more", onClick: () => { location.hash = "#/traders"; } },
                    { label: "View portfolio", cls: "btn--primary", onClick: () => { location.hash = "#/portfolio"; } },
                  ],
                }));
              } },
            ],
          });
        });
        update();
      },
    };
  };

  // ----- Portfolio -----
  views.portfolio = () => {
    const copies = openCopies();
    const closed = S.copies.filter((c) => c.status === "closed").sort((a, b) => b.closedAt - a.closedAt);
    const inv = invested(), cv = copyValue(), pnl = cv - inv;
    const realized = closed.reduce((a, c) => a + (c.closedValue - c.amount), 0);
    const alloc = copies.map((c) => ({ label: traderById(c.traderId).name, v: c.value, color: traderById(c.traderId).color }));
    const byMarket = {};
    copies.forEach((c) => {
      const t = traderById(c.traderId);
      t.holdings.forEach((h) => {
        const m = MARKETS.find((mk) => ASSETS[mk].includes(h.asset));
        byMarket[m] = (byMarket[m] || 0) + c.value * h.w;
      });
    });
    const marketColors = ["#4a9df8", "#2ed18b", "#a77bff", "#ffb547", "#ff6b8b", "#36c5d6", "#c78bff"];
    const marketAlloc = Object.entries(byMarket).sort((a, b) => b[1] - a[1]).map(([label, v], i) => ({ label, v, color: marketColors[i % marketColors.length] }));

    return {
      title: "Portfolio",
      html: `
      <div class="page-head">
        <div><h1>Your <span class="accent">portfolio</span></h1><p>Every trader you copy, what you put in and what it's worth now.</p></div>
        <div class="page-head__actions"><a href="#/traders" class="btn btn--primary">${icon("plus")} Copy a trader</a></div>
      </div>

      <section class="grid grid--stats">
        <div class="card stat stat--hero"><small>Copy portfolio value</small><strong data-bind="copyValue">${money(cv)}</strong><span class="muted">${copies.length} open cop${copies.length === 1 ? "y" : "ies"}</span></div>
        <div class="card stat"><small>Total invested</small><strong data-bind="invested">${money(inv)}</strong><span class="muted">Across all copies</span></div>
        <div class="card stat"><small>Open P/L</small><strong data-bind="pnl" class="${sign(pnl)}">${(pnl >= 0 ? "+" : "−") + money(Math.abs(pnl))}</strong><span data-bind="pnlPct" class="${sign(pnl)}">${inv ? pct(pnl / inv) : "—"}</span></div>
        <div class="card stat"><small>Realized P/L</small><strong class="${sign(realized)}">${(realized >= 0 ? "+" : "−") + money(Math.abs(realized))}</strong><span class="muted">${closed.length} closed</span></div>
      </section>

      <section class="card">
        <div class="card__head"><h2>Open copies</h2></div>
        ${copies.length ? `<div class="table-wrap"><table class="table table--stack">
          <thead><tr><th>Trader</th><th class="num">Invested</th><th class="num">Value</th><th class="num">P/L</th><th>Stop-loss</th><th>Status</th><th class="num">Actions</th></tr></thead>
          <tbody>${copies.map((c) => {
            const t = traderById(c.traderId), p = copyPnl(c);
            return `<tr>
              <td class="lead" data-label=""><a href="#/trader/${t.id}" class="person">${avatar(t, "avatar--sm")}<div><div class="person__name">${esc(t.name)}</div><div class="person__sub">Since ${fmtDate(c.startedAt)}</div></div></a></td>
              <td data-label="Invested" class="num">${money(c.amount)}</td>
              <td data-label="Value" class="num"><b data-bind="copy-value" data-id="${c.id}">${money(c.value)}</b></td>
              <td data-label="P/L" class="num"><span data-bind="copy-pnl-full" data-id="${c.id}" class="${sign(p.abs)}">${(p.abs >= 0 ? "+" : "−") + money(Math.abs(p.abs))} (${pct(p.rel)})</span></td>
              <td data-label="Stop-loss"><span>−${c.stopLoss}% <span class="muted">(${money(c.amount * (1 - c.stopLoss / 100))})</span></span></td>
              <td data-label="Status">${c.status === "paused" ? `<span class="chip chip--warn">Paused</span>` : `<span class="chip chip--pos">Active</span>`}</td>
              <td data-label="" class="num"><div class="actions">
                <button class="btn btn--ghost btn--sm" data-copy-act="add" data-id="${c.id}" title="Add funds">${icon("plus")}<span>Add</span></button>
                <button class="btn btn--ghost btn--sm" data-copy-act="toggle" data-id="${c.id}" title="${c.status === "paused" ? "Resume" : "Pause"}">${icon(c.status === "paused" ? "play" : "pause")}<span>${c.status === "paused" ? "Resume" : "Pause"}</span></button>
                <button class="btn btn--danger btn--sm" data-copy-act="stop" data-id="${c.id}" title="Stop copying">${icon("stop")}<span>Stop</span></button>
              </div></td>
            </tr>`;
          }).join("")}</tbody></table></div>`
        : `<div class="empty"><strong>You're not copying anyone yet</strong>Browse traders and start with as little as $100.<br /><a href="#/traders" class="btn btn--primary btn--sm">Discover traders</a></div>`}
      </section>

      ${copies.length ? `<section class="grid grid--half">
        <div class="card"><div class="card__head"><h2>By trader</h2></div>${donut(alloc, "Copies", usd0.format(cv))}</div>
        <div class="card"><div class="card__head"><h2>Market exposure</h2></div>${donut(marketAlloc, "Markets", marketAlloc.length)}</div>
      </section>` : ""}

      ${closed.length ? `<section class="card">
        <div class="card__head"><h2>Closed copies</h2></div>
        <div class="table-wrap"><table class="table table--stack">
          <thead><tr><th>Trader</th><th>Period</th><th class="num">Invested</th><th class="num">Returned</th><th class="num">Result</th></tr></thead>
          <tbody>${closed.map((c) => {
            const t = traderById(c.traderId), r = c.closedValue - c.amount;
            return `<tr>
              <td class="lead" data-label=""><div class="person">${avatar(t, "avatar--sm")}<div><div class="person__name">${esc(t.name)}</div><div class="person__sub">${esc(c.closeReason || "Stopped manually")}</div></div></div></td>
              <td data-label="Period">${fmtDate(c.startedAt, { month: "short", day: "numeric" })} – ${fmtDate(c.closedAt, { month: "short", day: "numeric" })}</td>
              <td data-label="Invested" class="num">${money(c.amount)}</td>
              <td data-label="Returned" class="num">${money(c.closedValue)}</td>
              <td data-label="Result" class="num ${sign(r)}">${(r >= 0 ? "+" : "−") + money(Math.abs(r))} (${pct(c.closedValue / c.amount - 1)})</td>
            </tr>`;
          }).join("")}</tbody></table></div>
      </section>` : ""}`,
      mount() {
        $$("[data-copy-act]").forEach((b) => b.addEventListener("click", () => {
          const c = S.copies.find((x) => x.id === b.dataset.id);
          const t = traderById(c.traderId);
          const act = b.dataset.copyAct;

          if (act === "toggle") {
            c.status = c.status === "paused" ? "active" : "paused";
            save();
            toast(c.status === "paused" ? `Paused copying ${t.name}. Open positions are kept.` : `Resumed copying ${t.name}.`);
            render();
          }

          if (act === "add") {
            amountModal({
              title: "Add funds to " + esc(t.name),
              max: S.cash,
              hint: `Available cash: ${money(S.cash)}`,
              cta: "Add funds",
              onSubmit: (a) => {
                S.cash -= a;
                c.amount += a;
                c.value += a;
                addTx("copy_add", a, "Added funds to " + t.name, t.id);
                save();
                toast(`${money(a)} added to your ${t.name} copy.`, "pos");
                render();
              },
            });
          }

          if (act === "stop") {
            const p = copyPnl(c);
            modal({
              title: "Stop copying " + esc(t.name) + "?",
              body: `<p>All positions in this copy will be closed at current prices and <b style="color:#fff">${money(c.value)}</b> returned to your cash balance.</p>
                <div class="summary__row"><span>Invested</span><b>${money(c.amount)}</b></div>
                <div class="summary__row"><span>Result</span><b class="${sign(p.abs)}">${(p.abs >= 0 ? "+" : "−") + money(Math.abs(p.abs))} (${pct(p.rel)})</b></div>`,
              actions: [
                { label: "Keep copying" },
                { label: "Stop copying", cls: "btn--danger", onClick: () => { closeCopy(c, "Stopped manually"); render(); } },
              ],
            });
          }
        }));
      },
    };
  };

  function closeCopy(c, reason) {
    const t = traderById(c.traderId);
    c.status = "closed";
    c.closedAt = Date.now();
    c.closedValue = c.value;
    c.closeReason = reason;
    S.cash += c.value;
    addTx("copy_close", c.value, `Stopped copying ${t.name}`, t.id);
    save();
    toast(`${reason === "Stopped manually" ? "Stopped" : "Stop-loss hit:"} ${t.name}. ${money(c.value)} returned to cash.`, reason === "Stopped manually" ? "" : "neg");
  }

  // ----- Transactions -----
  const txFilter = { type: "all", q: "", period: "all", page: 1 };
  const PAGE = 8;

  views.transactions = () => ({
    title: "Transactions",
    html: `
    <div class="page-head">
      <div><h1>Transaction <span class="accent">history</span></h1><p>Deposits, withdrawals and every copy you've started or stopped.</p></div>
      <div class="page-head__actions">
        <button class="btn btn--ghost" id="exportCsv">${icon("download")} Export CSV</button>
        <button class="btn btn--outline" data-action="withdraw">${icon("up")} Withdraw</button>
        <button class="btn btn--primary" data-action="deposit">${icon("down")} Deposit</button>
      </div>
    </div>
    <section class="grid grid--stats" id="txStats"></section>
    <section class="card">
      <div class="filters" style="margin-bottom:18px">
        <label class="topbar__search"><span class="sr-only">Search</span>${icon("search")}<input id="txq" type="search" placeholder="Search description or reference" value="${esc(txFilter.q)}" /></label>
        <select class="select" id="txType" aria-label="Type">
          <option value="all">All types</option>
          ${Object.entries(TX_TYPES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("")}
        </select>
        <select class="select" id="txPeriod" aria-label="Period">
          <option value="all">All time</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option>
        </select>
      </div>
      <div class="table-wrap"><table class="table table--stack">
        <thead><tr><th>Transaction</th><th>Date</th><th>Reference</th><th>Status</th><th class="num">Amount</th></tr></thead>
        <tbody id="txBody"></tbody>
      </table></div>
      <div class="pager" id="txPager"></div>
    </section>`,
    mount() {
      $("#txType").value = txFilter.type;
      $("#txPeriod").value = txFilter.period;

      const filtered = () => {
        const q = txFilter.q.trim().toLowerCase();
        const since = txFilter.period === "all" ? 0 : Date.now() - +txFilter.period * DAY;
        return S.txs
          .filter((tx) => (txFilter.type === "all" || tx.type === txFilter.type) && tx.t >= since &&
            (!q || (tx.desc + " tx-" + tx.id).toLowerCase().includes(q)))
          .sort((a, b) => b.t - a.t);
      };

      const paint = () => {
        const list = filtered();
        const pages = Math.max(1, Math.ceil(list.length / PAGE));
        txFilter.page = clamp(txFilter.page, 1, pages);
        const slice = list.slice((txFilter.page - 1) * PAGE, txFilter.page * PAGE);
        $("#txBody").innerHTML = slice.length
          ? slice.map(txRow).join("")
          : `<tr><td colspan="5"><div class="empty"><strong>No transactions found</strong>Try another filter or search term.</div></td></tr>`;
        const sum = (type) => list.filter((x) => x.type === type).reduce((a, x) => a + x.amount, 0);
        $("#txStats").innerHTML = `
          <div class="card stat"><small>Deposits</small><strong class="pos">${money(sum("deposit"))}</strong><span class="muted">In selected period</span></div>
          <div class="card stat"><small>Withdrawals</small><strong>${money(sum("withdrawal"))}</strong><span class="muted">In selected period</span></div>
          <div class="card stat"><small>Allocated to copies</small><strong>${money(sum("copy_open") + sum("copy_add"))}</strong><span class="muted">Started + top-ups</span></div>
          <div class="card stat"><small>Returned from copies</small><strong>${money(sum("copy_close"))}</strong><span class="muted">Closed copies</span></div>`;
        $("#txPager").innerHTML = `
          <span>${list.length ? `Showing ${(txFilter.page - 1) * PAGE + 1}–${(txFilter.page - 1) * PAGE + slice.length} of ${list.length}` : "0 results"}</span>
          <div><button class="btn btn--ghost btn--sm" id="prev" ${txFilter.page <= 1 ? "disabled" : ""}>Previous</button>
          <button class="btn btn--ghost btn--sm" id="next" ${txFilter.page >= pages ? "disabled" : ""}>Next</button></div>`;
        $("#prev").onclick = () => { txFilter.page--; paint(); };
        $("#next").onclick = () => { txFilter.page++; paint(); };
      };

      $("#txq").addEventListener("input", (e) => { txFilter.q = e.target.value; txFilter.page = 1; paint(); });
      $("#txType").addEventListener("change", (e) => { txFilter.type = e.target.value; txFilter.page = 1; paint(); });
      $("#txPeriod").addEventListener("change", (e) => { txFilter.period = e.target.value; txFilter.page = 1; paint(); });
      $("#exportCsv").addEventListener("click", () => {
        const rows = [["Date", "Type", "Description", "Reference", "Status", "Amount (USD)"]].concat(
          filtered().map((tx) => [new Date(tx.t).toISOString(), TX_TYPES[tx.type].label, tx.desc, "TX-" + tx.id.toUpperCase(), tx.status, (TX_TYPES[tx.type].dir * tx.amount).toFixed(2)])
        );
        const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
        a.download = "transactions.csv";
        a.click();
        URL.revokeObjectURL(a.href);
        toast("Exported " + (rows.length - 1) + " transactions.", "pos");
      });
      paint();
    },
  });

  // ----- Settings -----
  let settingsTab = "profile";

  views.settings = () => {
    const p = S.profile;
    const sw = (id, title, desc, on) =>
      `<label class="switch"><span><strong>${title}</strong><small>${desc}</small></span><input type="checkbox" data-notify="${id}" ${on ? "checked" : ""} /><span class="switch__ui"></span></label>`;
    const countries = ["Nigeria", "Ghana", "Kenya", "South Africa", "United Kingdom", "United States", "Canada", "Germany", "France", "India", "Japan", "Other"];
    return {
      title: "Settings",
      html: `
      <div class="page-head"><div><h1>Account <span class="accent">settings</span></h1><p>Manage your profile, security and how we contact you.</p></div></div>
      <div class="settings">
        <nav class="settings__nav" role="tablist">
          ${[["profile", "Profile"], ["security", "Security"], ["notifications", "Notifications"], ["preferences", "Trading preferences"], ["account", "Account"]]
            .map(([k, l]) => `<button role="tab" data-stab="${k}" class="${settingsTab === k ? "is-active" : ""}">${l}</button>`).join("")}
        </nav>
        <div>
          <section class="settings__panel" data-spanel="profile">
            <form class="card" id="profileForm" novalidate>
              <div class="card__head"><h2>Personal details</h2></div>
              <div class="person" style="margin-bottom:22px"><span class="avatar avatar--lg" id="profAvatar">${esc(initials(p.name))}</span><div><div class="person__name" style="font-size:18px">${esc(p.name)}</div><div class="person__sub">Member since ${fmtDate(S.txs.reduce((m, x) => Math.min(m, x.t), Date.now()), { month: "long", year: "numeric" })}</div></div></div>
              <div class="form-grid">
                <div class="field"><label for="pName">Full name</label><input class="input" id="pName" name="name" value="${esc(p.name)}" /><span class="error"></span></div>
                <div class="field"><label for="pEmail">Email</label><input class="input" id="pEmail" name="email" type="email" value="${esc(p.email)}" disabled /><span class="hint">Email can't be changed in the demo.</span></div>
                <div class="field"><label for="pPhone">Phone</label><input class="input" id="pPhone" name="phone" type="tel" placeholder="+234 800 000 0000" value="${esc(p.phone)}" /><span class="error"></span></div>
                <div class="field"><label for="pCountry">Country of residence</label><select class="select" id="pCountry" name="country">${countries.map((c) => `<option ${c === p.country ? "selected" : ""}>${c}</option>`).join("")}</select></div>
              </div>
              <div class="form-actions"><button class="btn btn--primary" type="submit">Save changes</button></div>
            </form>
          </section>

          <section class="settings__panel" data-spanel="security">
            <form class="card" id="pwForm" novalidate>
              <div class="card__head"><h2>Change password</h2></div>
              <div class="form-grid">
                <div class="field full"><label for="pwCur">Current password</label><input class="input" id="pwCur" type="password" autocomplete="current-password" /><span class="error"></span></div>
                <div class="field"><label for="pwNew">New password</label><input class="input" id="pwNew" type="password" autocomplete="new-password" /><span class="error"></span></div>
                <div class="field"><label for="pwConf">Confirm new password</label><input class="input" id="pwConf" type="password" autocomplete="new-password" /><span class="error"></span></div>
              </div>
              <div class="form-actions"><button class="btn btn--primary" type="submit">Update password</button></div>
            </form>
            <div class="card">
              <div class="card__head"><h2>Two-factor authentication</h2>${S.twofa ? `<span class="chip chip--pos">Enabled</span>` : `<span class="chip chip--warn">Off</span>`}</div>
              <label class="switch"><span><strong>Authenticator app</strong><small>Require a 6-digit code from your authenticator app when you sign in.</small></span><input type="checkbox" id="twofa" ${S.twofa ? "checked" : ""} /><span class="switch__ui"></span></label>
            </div>
            <div class="card">
              <div class="card__head"><h2>Active sessions</h2></div>
              <ul class="list">
                <li><div><div class="person__name">This device</div><div class="person__sub">${esc(navigator.platform || "Browser")} · Active now</div></div><span class="chip chip--pos">Current</span></li>
              </ul>
            </div>
          </section>

          <section class="settings__panel" data-spanel="notifications">
            <div class="card">
              <div class="card__head"><h2>Notifications</h2></div>
              ${sw("email", "Email updates", "Account activity and important notices.", S.notify.email)}
              ${sw("push", "Push notifications", "Alerts in your browser while you're signed in.", S.notify.push)}
              ${sw("trades", "Every copied trade", "A notification each time a trade is opened or closed for you.", S.notify.trades)}
              ${sw("weekly", "Weekly performance report", "A summary of your portfolio every Monday.", S.notify.weekly)}
              ${sw("marketing", "Product news and offers", "Occasional updates about new features.", S.notify.marketing)}
            </div>
          </section>

          <section class="settings__panel" data-spanel="preferences">
            <form class="card" id="prefForm" novalidate>
              <div class="card__head"><h2>Copy defaults</h2></div>
              <div class="form-grid">
                <div class="field"><label for="prefAmt">Default copy amount</label><div class="input-group"><span class="prefix">$</span><input class="input" id="prefAmt" inputmode="decimal" value="${S.prefs.defaultAmount}" /></div><span class="error"></span></div>
                <div class="field"><label for="prefSl">Default stop-loss (%)</label><input class="input" id="prefSl" type="number" min="5" max="50" value="${S.prefs.defaultStopLoss}" /><span class="error"></span></div>
                <div class="field full"><label>Risk tolerance</label>
                  <div class="seg" id="riskSeg">${["conservative", "moderate", "aggressive"].map((r) => `<button type="button" data-risk="${r}" class="${S.prefs.riskTolerance === r ? "is-active" : ""}">${r[0].toUpperCase() + r.slice(1)}</button>`).join("")}</div>
                  <span class="hint">Used to highlight traders that suit you. It doesn't block any choice.</span>
                </div>
              </div>
              <div class="form-actions"><button class="btn btn--primary" type="submit">Save preferences</button></div>
            </form>
          </section>

          <section class="settings__panel" data-spanel="account">
            <div class="card">
              <div class="card__head"><h2>Demo data</h2></div>
              <p class="muted" style="line-height:1.5;margin-bottom:16px">Reset your balance, copies and transaction history back to the starting demo state.</p>
              <button class="btn btn--danger" id="resetData">Reset demo data</button>
            </div>
            <div class="card">
              <div class="card__head"><h2>Sign out</h2></div>
              <p class="muted" style="line-height:1.5;margin-bottom:16px">You'll need to sign in again to access your dashboard.</p>
              <button class="btn btn--outline" data-action="logout">Log out</button>
            </div>
          </section>
        </div>
      </div>`,
      mount() {
        const showTab = (k) => {
          settingsTab = k;
          $$("[data-stab]").forEach((b) => { b.classList.toggle("is-active", b.dataset.stab === k); b.setAttribute("aria-selected", b.dataset.stab === k); });
          $$("[data-spanel]").forEach((p) => p.classList.toggle("is-active", p.dataset.spanel === k));
        };
        $$("[data-stab]").forEach((b) => b.addEventListener("click", () => showTab(b.dataset.stab)));
        showTab(settingsTab);

        const setErr = (input, msg) => {
          const e = input.closest(".field").querySelector(".error");
          if (e) e.textContent = msg || "";
          input.classList.toggle("is-invalid", !!msg);
          return !msg;
        };

        $("#profileForm").addEventListener("submit", (e) => {
          e.preventDefault();
          const name = $("#pName"), phone = $("#pPhone");
          let ok = setErr(name, name.value.trim().length < 2 ? "Enter your full name" : "");
          ok = setErr(phone, phone.value && !/^\+?[\d\s()-]{7,20}$/.test(phone.value) ? "Enter a valid phone number" : "") && ok;
          if (!ok) return;
          Object.assign(S.profile, { name: name.value.trim(), phone: phone.value.trim(), country: $("#pCountry").value });
          session.name = S.profile.name;
          const store = localStorage.getItem(SESSION_KEY) ? localStorage : sessionStorage;
          store.setItem(SESSION_KEY, JSON.stringify(session));
          const users = JSON.parse(localStorage.getItem("twc_users") || "{}");
          if (users[session.email]) { users[session.email].name = session.name; localStorage.setItem("twc_users", JSON.stringify(users)); }
          save();
          paintUser();
          $("#profAvatar").textContent = initials(session.name);
          toast("Profile saved.", "pos");
        });

        $("#pwForm").addEventListener("submit", (e) => {
          e.preventDefault();
          const cur = $("#pwCur"), nw = $("#pwNew"), cf = $("#pwConf");
          const users = JSON.parse(localStorage.getItem("twc_users") || "{}");
          const u = users[session.email];
          let ok = setErr(cur, !u || u.password !== cur.value ? "Current password is incorrect" : "");
          ok = setErr(nw, nw.value.length < 8 ? "Use at least 8 characters" : nw.value === cur.value ? "Choose a different password" : "") && ok;
          ok = setErr(cf, cf.value !== nw.value ? "Passwords do not match" : "") && ok;
          if (!ok) return;
          u.password = nw.value;
          localStorage.setItem("twc_users", JSON.stringify(users));
          e.target.reset();
          toast("Password updated.", "pos");
        });

        $("#twofa").addEventListener("change", (e) => {
          S.twofa = e.target.checked;
          save();
          toast(S.twofa ? "Two-factor authentication enabled." : "Two-factor authentication turned off.", S.twofa ? "pos" : "");
          render();
        });

        $$("[data-notify]").forEach((i) => i.addEventListener("change", () => {
          S.notify[i.dataset.notify] = i.checked;
          save();
          toast("Notification preferences saved.", "pos");
        }));

        let risk = S.prefs.riskTolerance;
        $$("[data-risk]").forEach((b) => b.addEventListener("click", () => {
          risk = b.dataset.risk;
          $$("[data-risk]").forEach((x) => x.classList.toggle("is-active", x === b));
        }));
        $("#prefForm").addEventListener("submit", (e) => {
          e.preventDefault();
          const amt = $("#prefAmt"), sl = $("#prefSl");
          const a = parseFloat(amt.value), s = parseInt(sl.value, 10);
          let ok = setErr(amt, !(a >= 100) ? "Minimum is $100" : "");
          ok = setErr(sl, !(s >= 5 && s <= 50) ? "Choose between 5 and 50" : "") && ok;
          if (!ok) return;
          Object.assign(S.prefs, { defaultAmount: a, defaultStopLoss: s, riskTolerance: risk });
          save();
          toast("Preferences saved.", "pos");
        });

        $("#resetData").addEventListener("click", () => modal({
          title: "Reset demo data?",
          body: "<p>Your balance, copies and transactions will go back to the starting state. Your login stays the same.</p>",
          actions: [
            { label: "Cancel" },
            { label: "Reset", cls: "btn--danger", onClick: () => {
              const profile = S.profile;
              S = seedState();
              S.profile = profile;
              save();
              updateLive();
              toast("Demo data reset.", "pos");
              render();
            } },
          ],
        }));
      },
    };
  };

  function notFound() {
    return {
      title: "Not found",
      html: `<div class="card empty"><strong>Page not found</strong>That page doesn't exist or the trader was removed.<br /><a href="#/dashboard" class="btn btn--primary btn--sm">Back to dashboard</a></div>`,
    };
  }

  // ======================================================================
  // Cash modals (deposit / withdraw)
  // ======================================================================
  function amountModal({ title, max = Infinity, hint = "", cta, onSubmit, extra = "" }) {
    modal({
      title,
      body: `
        ${extra}
        <div class="field">
          <label for="mAmt">Amount</label>
          <div class="input-group"><span class="prefix">$</span><input class="input input--lg" id="mAmt" inputmode="decimal" placeholder="0.00" /></div>
          <span class="hint">${hint}</span>
          <span class="error" id="mErr"></span>
        </div>
        <div class="pill-group">${[100, 500, 1000, 5000].map((v) => `<button type="button" class="pill-btn" data-quick="${v}">${usd0.format(v)}</button>`).join("")}</div>`,
      actions: [
        { label: "Cancel" },
        { label: cta, cls: "btn--primary", onClick: (m) => {
          const a = parseFloat($("#mAmt", m).value.replace(/[^0-9.]/g, ""));
          const err = !(a > 0) ? "Enter an amount" : a < 10 ? "Minimum is $10" : a > max ? `Maximum is ${money(max)}` : "";
          $("#mErr", m).textContent = err;
          $("#mAmt", m).classList.toggle("is-invalid", !!err);
          if (err) return false;
          onSubmit(Math.round(a * 100) / 100, m);
        } },
      ],
    });
    $$("[data-quick]").forEach((b) => b.addEventListener("click", () => { $("#mAmt").value = b.dataset.quick; }));
    $("#mAmt").addEventListener("keydown", (e) => { if (e.key === "Enter") $(".modal [data-i='1']").click(); });
  }

  const ACTIONS = {
    deposit() {
      amountModal({
        title: "Deposit funds",
        hint: "Simulated deposit. Funds appear instantly.",
        cta: "Deposit",
        max: 1000000,
        extra: `<div class="field"><label for="mMethod">Method</label><select class="select" id="mMethod"><option>Bank transfer</option><option>Card</option><option>Crypto wallet</option></select></div>`,
        onSubmit: (a, m) => {
          const method = $("#mMethod", m).value;
          S.cash += a;
          addTx("deposit", a, method + " deposit");
          save();
          toast(`${money(a)} deposited.`, "pos");
          render();
        },
      });
    },
    withdraw() {
      amountModal({
        title: "Withdraw funds",
        max: S.cash,
        hint: `Available to withdraw: ${money(S.cash)}`,
        cta: "Withdraw",
        onSubmit: (a) => {
          S.cash -= a;
          addTx("withdrawal", a, "Withdrawal to bank account");
          save();
          toast(`${money(a)} withdrawal requested.`, "pos");
          render();
        },
      });
    },
    logout() {
      localStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(SESSION_KEY);
      location.href = "login.html";
    },
    notifications() {
      const items = [
        ...openCopies().map((c) => {
          const t = traderById(c.traderId), p = copyPnl(c);
          return `<li><div class="person">${avatar(t, "avatar--sm")}<div><div class="person__name">${esc(t.name)}</div><div class="person__sub">Your copy is ${p.abs >= 0 ? "up" : "down"} ${pct(Math.abs(p.rel)).replace("+", "")}</div></div></div></li>`;
        }),
        `<li><div class="person"><span class="tx-icon">${icon("trend")}</span><div><div class="person__name">Weekly report ready</div><div class="person__sub">See how your portfolio did this week</div></div></div></li>`,
      ];
      $(".badge-dot") && $(".badge-dot").remove();
      modal({ title: "Notifications", body: `<ul class="list">${items.join("")}</ul>`, actions: [{ label: "Close", cls: "btn--primary" }] });
    },
  };

  // Global click delegation for actions and watchlist toggles
  document.addEventListener("click", (e) => {
    const act = e.target.closest("[data-action]");
    if (act && ACTIONS[act.dataset.action]) {
      e.preventDefault();
      closeNav();
      ACTIONS[act.dataset.action]();
      return;
    }
    const w = e.target.closest("[data-watch]");
    if (w) {
      e.preventDefault();
      const id = w.dataset.watch;
      const on = !S.watchlist.includes(id);
      S.watchlist = on ? [...S.watchlist, id] : S.watchlist.filter((x) => x !== id);
      save();
      w.classList.toggle("is-on", on);
      w.setAttribute("aria-pressed", on);
      toast(on ? `${traderById(id).name} added to watchlist.` : `${traderById(id).name} removed from watchlist.`);
    }
  });

  // ======================================================================
  // Live simulation: copy values move while you watch
  // ======================================================================
  function tick() {
    if (document.hidden) return;
    let changed = false;
    S.copies.forEach((c) => {
      if (c.status !== "active") return;
      const t = traderById(c.traderId);
      c.value *= 1 + t.drift * 0.08 + t.vol * 0.12 * gauss(Math.random);
      changed = true;
      if (c.value <= c.amount * (1 - c.stopLoss / 100)) {
        closeCopy(c, `Stop-loss hit at −${c.stopLoss}%`);
        render();
      }
    });
    if (changed) {
      save();
      updateLive();
    }
  }

  function updateLive() {
    const inv = invested(), cv = copyValue(), pnl = cv - inv;
    const set = (key, text, cls) => $$(`[data-bind="${key}"]`).forEach((el) => {
      el.textContent = text;
      if (cls) el.classList.remove("pos", "neg"), el.classList.add(cls);
    });
    set("equity", money(equity()));
    set("cash", money(S.cash));
    set("invested", money(inv));
    set("copyValue", money(cv));
    set("pnl", (pnl >= 0 ? "+" : "−") + money(Math.abs(pnl)), sign(pnl));
    set("pnlPct", inv ? pct(pnl / inv) : "—", sign(pnl));
    openCopies().forEach((c) => {
      const p = copyPnl(c);
      $$(`[data-id="${c.id}"]`).forEach((el) => {
        const b = el.dataset.bind;
        if (b === "copy-value") el.textContent = money(c.value);
        if (b === "copy-pnl") { el.textContent = pct(p.rel); el.className = sign(p.abs); }
        if (b === "copy-pnl-full") { el.textContent = `${(p.abs >= 0 ? "+" : "−") + money(Math.abs(p.abs))} (${pct(p.rel)})`; el.className = sign(p.abs); }
      });
    });
  }

  setInterval(tick, 4000);

  // ======================================================================
  // Responsive navigation
  // ======================================================================
  const app = $("#app"), burger = $("#burger");
  function closeNav() {
    app.classList.remove("nav-open");
    burger.setAttribute("aria-expanded", "false");
  }
  burger.addEventListener("click", () => {
    const open = app.classList.toggle("nav-open");
    burger.setAttribute("aria-expanded", open);
    if (open) $("#sideNav a").focus();
  });
  $("#backdrop").addEventListener("click", closeNav);
  document.addEventListener("keydown", (e) => e.key === "Escape" && app.classList.contains("nav-open") && closeNav());
  matchMedia("(min-width: 961px)").addEventListener("change", closeNav);

  $("#globalSearch").addEventListener("submit", (e) => {
    e.preventDefault();
    const q = $("input", e.target).value.trim();
    location.hash = "#/traders?q=" + encodeURIComponent(q);
  });

  function paintUser() {
    $("#userName").textContent = session.name;
    $("#userAvatar").textContent = initials(session.name);
  }

  // ======================================================================
  // Router
  // ======================================================================
  const NAV_FOR = { dashboard: "dashboard", traders: "traders", trader: "traders", copy: "traders", portfolio: "portfolio", transactions: "transactions", settings: "settings" };
  let lastRoute = "";

  function render() {
    const raw = location.hash.replace(/^#\/?/, "") || "dashboard";
    const [path, query = ""] = raw.split("?");
    const [name, id] = path.split("/");
    const params = new URLSearchParams(query);
    const view = views[name] ? views[name](params, id) : notFound();
    if (!view) return;

    const el = $("#view");
    el.innerHTML = view.html;
    $("#pageTitle").textContent = view.title;
    document.title = view.title + " — tradewithcaleb";
    $$("[data-route]").forEach((a) => {
      const on = a.dataset.route === NAV_FOR[name];
      a.classList.toggle("is-active", on);
      on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
    });
    if (view.mount) view.mount();
    updateLive();
    closeNav();
    if (raw !== lastRoute) {
      window.scrollTo(0, 0);
      lastRoute = raw;
    }
  }

  window.addEventListener("hashchange", render);
  paintUser();
  render();
})();
