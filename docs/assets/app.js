(function () {
  "use strict";
  var D = window.CBI, M = D.meta, NS = "http://www.w3.org/2000/svg";
  var $ = function (id) { return document.getElementById(id); };
  var TYPES = ["pressure", "dismissal", "legal_curb", "independence_granted"], INTER = TYPES.slice(0, 3), GRANT = TYPES[3];
  var LABEL = { pressure: "Verbal pressure", dismissal: "Dismissal", legal_curb: "Legal curb", independence_granted: "Independence granted" };
  var COLOR = { pressure: "#E69F00", dismissal: "#0072B2", legal_curb: "#009E73", independence_granted: "#CC79A7" };
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var ix = function (ym) { return +ym.slice(0, 4) * 12 + +ym.slice(5, 7) - 1; };          // month number
  var ymOf = function (i) { return Math.floor(i / 12) + "-" + ("0" + (i % 12 + 1)).slice(-2); };
  var nice = function (ym) { return MON[+ym.slice(5, 7) - 1] + " " + ym.slice(0, 4); };
  var span = function (e) { return e.start === e.end ? nice(e.start) : nice(e.start) + " to " + nice(e.end); };
  var fmt = function (x, d) { return x.toLocaleString("en-US", { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); };
  var pl = function (n, w) { return fmt(n) + " " + w + (n === 1 ? "" : "s"); };
  var C = {}; D.countries.forEach(function (c) { C[c.iso3] = c; });
  D.events.forEach(function (e) { e.name = C[e.iso3].name; e.s = ix(e.start); e.f = ix(e.end); e.y = +e.start.slice(0, 4); });
  var Y0 = +M.first_month.slice(0, 4), Y1 = +(M.partial_month || M.last_complete_month).slice(0, 4);

  /* ---------- state, kept in the address so a view can be bookmarked ---------- */
  var DEF = { types: TYPES.join(","), from: Y0, to: Y1, region: "", min: 0, c: C.TUR ? "TUR" : D.countries[0].iso3 };
  var st = Object.assign({}, DEF), sort = { key: "start", dir: -1 }, shown = 25;
  function readHash() {
    var h = {};
    location.hash.slice(1).split("&").forEach(function (p) { var k = p.split("="); if (k[1] !== undefined) try { h[k[0]] = decodeURIComponent(k[1]); } catch (e) { /* ignore a broken link */ } });
    var yr = function (v, d) { v = +v; return v >= Y0 && v <= Y1 ? v : d; };
    if (h.types !== undefined) st.types = TYPES.filter(function (t) { return h.types.split(",").indexOf(t) >= 0; }).join(",");
    st.from = yr(h.from, Y0); st.to = yr(h.to, Y1); if (st.from > st.to) { st.from = Y0; st.to = Y1; }
    if (h.region && D.countries.some(function (c) { return c.region === h.region; })) st.region = h.region;
    if ([1, 2, 5, 10].indexOf(+h.min) >= 0) st.min = +h.min;
    if (C[h.c]) st.c = h.c;
  }
  function writeHash() {
    var p = []; Object.keys(DEF).forEach(function (k) { if (String(st[k]) !== String(DEF[k])) p.push(k + "=" + encodeURIComponent(st[k])); });
    try { history.replaceState(null, "", p.length ? "#" + p.join("&") : location.pathname + location.search); } catch (e) { /* not available for local files in some browsers */ }
  }
  var has = function (t) { return st.types.split(",").indexOf(t) >= 0; };
  function base() { return D.events.filter(function (e) { return e.y >= st.from && e.y <= st.to && (!st.region || e.region === st.region) && e.expected_articles >= st.min; }); }
  function view() { return base().filter(function (e) { return has(e.dominant_type); }); }

  /* ---------- small helpers ---------- */
  function svg(tag, at, parent, text) {
    var e = document.createElementNS(NS, tag); for (var k in at) e.setAttribute(k, at[k]);
    if (text !== undefined) e.textContent = text; if (parent) parent.appendChild(e); return e;
  }
  function h(tag, cls, parent, text) {
    var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text;
    if (parent) parent.appendChild(e); return e;
  }
  function swatch(t, parent) {
    var s = h("i", "sw" + (t === GRANT ? " hollow" : ""), parent);
    if (t === GRANT) s.style.borderColor = COLOR[t]; else s.style.background = COLOR[t];
  }
  var tip = $("tip");
  function showTip(ev, head, rows) {
    tip.textContent = ""; h("div", "h", tip, head);
    rows.forEach(function (r) { var d = h("div", "r", tip); if (r[2]) h("i", "", d).style.background = r[2]; h("b", "", d, r[0]); h("span", "", d, r[1]); });
    tip.hidden = false;
    var w = tip.offsetWidth, ht = tip.offsetHeight, x = ev.clientX + 14, y = ev.clientY + 14;
    if (x + w > innerWidth - 8) x = ev.clientX - w - 14;
    if (y + ht > innerHeight - 8) y = ev.clientY - ht - 14;
    tip.style.left = Math.max(8, x) + "px"; tip.style.top = Math.max(8, y) + "px";
  }
  function hideTip() { tip.hidden = true; }
  addEventListener("scroll", hideTip, true);
  function step(max, n) { var r = max / n, p = Math.pow(10, Math.floor(Math.log10(r))), m = r / p; return Math.max(p * (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10), 0); }
  function fresh(id, height) {
    var box = $(id); box.textContent = ""; var w = Math.max(box.clientWidth, 280);
    return { w: w, s: svg("svg", { viewBox: "0 0 " + w + " " + height, width: w, height: height, role: "img" }, box) };
  }
  function yearTicks(w) { var n = st.to - st.from + 1, s = [1, 2, 5, 10].filter(function (k) { return n / k * 44 <= w; })[0] || 10, o = []; for (var y = Math.ceil(st.from / s) * s; y <= st.to; y += s) o.push(y); return o; }

  /* ---------- tiles ---------- */
  function tiles(b) {
    var box = $("tiles"), v = b.filter(function (e) { return has(e.dominant_type); }); box.textContent = "";
    var t = h("div", "tile", box); h("span", "v", t, fmt(v.length));
    h("span", "k", t, (v.length === 1 ? "episode in " : "episodes in ") + pl(new Set(v.map(function (e) { return e.iso3; })).size, "jurisdiction"));
    TYPES.forEach(function (k) {
      var x = h("button", "tile", box); x.type = "button"; x.setAttribute("aria-pressed", has(k)); x.title = has(k) ? "Hide" : "Show";
      h("span", "v", x, fmt(b.filter(function (e) { return e.dominant_type === k; }).length));
      var l = h("span", "k", x); swatch(k, l); h("span", "", l, LABEL[k]);
      x.onclick = function () { st.types = TYPES.filter(function (t) { return (t === k) !== has(t); }).join(","); render(); $("tiles").querySelectorAll("button")[TYPES.indexOf(k)].focus(); };
    });
  }

  /* ---------- episodes per year ---------- */
  function years(v) {
    var H = 250, g = fresh("chart-year", H), L = 34, R = 4, T = 8, B = 24, pw = g.w - L - R, n = st.to - st.from + 1, bw = pw / n;
    var cnt = {}; for (var y = st.from; y <= st.to; y++) cnt[y] = { pressure: 0, dismissal: 0, legal_curb: 0, independence_granted: 0 };
    v.forEach(function (e) { cnt[e.y][e.dominant_type]++; });
    var up = 1, dn = 0;
    for (y in cnt) { up = Math.max(up, cnt[y].pressure + cnt[y].dismissal + cnt[y].legal_curb); dn = Math.max(dn, cnt[y][GRANT]); }
    var s = Math.max(1, step(up + dn, 5)); up = Math.ceil(up / s) * s; dn = Math.ceil(dn / s) * s;
    var k = (H - T - B) / (up + dn), Y = function (x) { return T + (up - x) * k; };
    g.s.setAttribute("aria-label", "Number of episodes starting in each year by type; the same data are in the event table");
    for (var q = -dn; q <= up; q += s) { svg("line", { x1: L, x2: g.w - R, y1: Y(q), y2: Y(q), class: q ? "grid" : "base" }, g.s); svg("text", { x: L - 8, y: Y(q) + 4, "text-anchor": "end" }, g.s, fmt(Math.abs(q))); }
    yearTicks(pw).forEach(function (t) { svg("text", { x: L + (t - st.from + .5) * bw, y: H - 5, "text-anchor": "middle" }, g.s, t); });
    for (y = st.from; y <= st.to; y++) (function (y) {
      var x = L + (y - st.from) * bw, w = Math.min(24, Math.max(2, bw - Math.max(1.5, bw * .22))), x0 = x + (bw - w) / 2, acc = 0, c = cnt[y], gr = svg("g", {}, g.s);
      var bg = svg("rect", { x: x, y: T, width: bw, height: H - T - B, fill: "#17212c", "fill-opacity": 0 }, gr);
      INTER.forEach(function (t) { if (!c[t]) return; var hh = c[t] * k; svg("rect", { x: x0, y: Y(acc + c[t]), width: w, height: Math.max(1, hh - (acc ? 1.5 : 0)), fill: COLOR[t] }, gr); acc += c[t]; });
      if (c[GRANT]) svg("rect", { x: x0 + 1, y: Y(0) + 1.5, width: Math.max(1, w - 2), height: Math.max(1, c[GRANT] * k - 2.5), fill: "#fff", stroke: COLOR[GRANT], "stroke-width": 2 }, gr);
      gr.addEventListener("pointermove", function (ev) { bg.setAttribute("fill-opacity", .05); showTip(ev, String(y) + (y === Y1 ? " (through " + nice(M.last_complete_month) + ")" : ""), TYPES.filter(has).map(function (t) { return [fmt(c[t]), LABEL[t], COLOR[t]]; })); });
      gr.addEventListener("pointerleave", function () { bg.setAttribute("fill-opacity", 0); hideTip(); });
    })(y);
    var lg = $("legend-year"); lg.textContent = ""; TYPES.filter(has).forEach(function (t) { var x = h("span", "", lg); swatch(t, x); h("span", "", x, LABEL[t]); });
  }

  /* ---------- timeline of all episodes ---------- */
  function timeline(v) {
    var by = {}; v.forEach(function (e) { (by[e.iso3] = by[e.iso3] || []).push(e); });
    var keys = Object.keys(by), how = $("tl-sort").value, nm = function (a, b) { return C[a].name.localeCompare(C[b].name); };
    var last = function (k) { return Math.max.apply(null, by[k].map(function (e) { return e.s; })); };
    keys.sort(how === "n" ? function (a, b) { return by[b].length - by[a].length || nm(a, b); } : how === "last" ? function (a, b) { return last(b) - last(a) || nm(a, b); } : nm);
    var rh = 20, H = keys.length * rh + 8, L = innerWidth < 620 ? 112 : 168, R = 10, g = fresh("chart-tl", Math.max(H, 40)), pw = g.w - L - R, a = st.from * 12, z = (st.to + 1) * 12;
    var X = function (m) { return L + (m - a) / (z - a) * pw; };
    var ax = $("tl-axis"); ax.textContent = ""; var as = svg("svg", { viewBox: "0 0 " + g.w + " 24", width: g.w, height: 24, "aria-hidden": "true" }, ax);
    yearTicks(pw).forEach(function (t) { svg("text", { x: X(t * 12), y: 16, "text-anchor": t === st.from ? "start" : "middle" }, as, t); svg("line", { x1: X(t * 12), x2: X(t * 12), y1: 0, y2: H, class: "grid" }, g.s); });
    g.s.setAttribute("aria-label", "Timeline of episodes by jurisdiction; the same data are in the event table");
    if (!keys.length) { $("chart-tl").textContent = ""; h("p", "empty", $("chart-tl"), "No episodes match these filters."); return; }
    keys.forEach(function (c, i) {
      var y = i * rh + 4, t = svg("text", { x: L - 12, y: y + 14, "text-anchor": "end", class: "lab row" + (c === st.c ? " on" : ""), tabindex: 0, role: "button" }, g.s, C[c].name);
      var max = L - 16; if (t.getComputedTextLength() > max) { var full = C[c].name, str = full; while (str.length > 4 && t.getComputedTextLength() > max) { str = str.slice(0, -1); t.textContent = str.trim() + "…"; } svg("title", {}, t, full); }
      t.onclick = function () { pickCountry(c, true); }; t.onkeydown = function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pickCountry(c, true); } };
      svg("line", { x1: L, x2: g.w - R, y1: y + rh / 2, y2: y + rh / 2, class: "grid" }, g.s);
      by[c].slice().sort(function (p, q) { return (p.dominant_type === GRANT) - (q.dominant_type === GRANT); }).forEach(function (e) {
        var x0 = X(e.s), w = Math.max(5, X(Math.min(e.f + 1, z)) - x0), gr = e.dominant_type === GRANT;
        var r = svg("rect", gr ? { x: x0 + 1, y: y + 5, width: Math.max(4, w - 1), height: 10, fill: "#fff", "fill-opacity": .7, stroke: COLOR[GRANT], "stroke-width": 2, rx: 1.5 }
          : { x: x0, y: y + 4, width: w, height: 12, fill: COLOR[e.dominant_type], stroke: "#fff", "stroke-width": 1, rx: 2 }, g.s);
        var hit = svg("rect", { x: x0 - 3, y: y, width: w + 6, height: rh, fill: "transparent" }, g.s);
        hit.addEventListener("pointermove", function (ev) { r.setAttribute("stroke", "#17212c"); showTip(ev, e.name + ", " + span(e), [[LABEL[e.dominant_type], "", COLOR[e.dominant_type]], [fmt(e.expected_articles, 1), "expected articles"], [nice(e.peak), "peak month"]]); });
        hit.addEventListener("pointerleave", function () { r.setAttribute("stroke", gr ? COLOR[GRANT] : "#fff"); hideTip(); });
      });
    });
  }

  /* ---------- one jurisdiction ---------- */
  function country() {
    var c = C[st.c], S = D.series[st.c], s0 = ix(S.s), n = S.n.length, a = st.from * 12, z = (st.to + 1) * 12;
    var ev = D.events.filter(function (e) { return e.iso3 === st.c && e.f >= a && e.s < z; }), inter = ev.filter(function (e) { return e.dominant_type !== GRANT; });
    var strips = [["p", "Verbal pressure", "pressure", 92], ["d", "Dismissal", "dismissal", 92], ["l", "Legal curb", "legal_curb", 92], ["n", "All central bank articles (coverage)", null, 64]];
    var gap = 30, T = 22, B = 24, H = T + B + strips.reduce(function (x, q) { return x + q[3] + gap; }, 0) - gap, g = fresh("chart-c", H), L = 40, R = 6, pw = g.w - L - R;
    var X = function (m) { return L + (m - a) / (z - a) * pw; }, lo = Math.max(a, s0), hi = Math.min(z, s0 + n), mx = { p: .5, n: 1 };
    for (var m = lo; m < hi; m++) { ["p", "d", "l"].forEach(function (k) { mx.p = Math.max(mx.p, S[k][m - s0]); }); mx.n = Math.max(mx.n, S.n[m - s0]); }
    g.s.setAttribute("aria-label", "Monthly expected articles by type for " + c.name);
    var y = T, bw = Math.max(1, pw / (z - a) - .4), bottom = H - B;
    inter.forEach(function (e) { var x = X(Math.max(e.s, a)); svg("rect", { x: x, y: T - 4, width: Math.max(2.5, X(Math.min(e.f + 1, z)) - x), height: bottom - T + 4, fill: "#e4e9ef" }, g.s); });
    strips.forEach(function (q) {
      var k = q[0], hh = q[3], top = k === "n" ? mx.n : mx.p, u = step(top, 2), y1 = y + hh, d = "";
      if (top / u > 2.6) u *= 2;
      svg("text", { x: L, y: y - 8, class: "lab" }, g.s, q[1]);
      for (var t = 0; t <= top + 1e-9; t += u) { svg("line", { x1: L, x2: g.w - R, y1: y1 - t / top * hh, y2: y1 - t / top * hh, class: t ? "grid" : "base" }, g.s); svg("text", { x: L - 8, y: y1 - t / top * hh + 4, "text-anchor": "end" }, g.s, fmt(t, u < 1 ? 1 : 0)); }
      for (var m = lo; m < hi; m++) { var val = S[k][m - s0]; if (val > 0) { var b = val / top * hh, x = X(m).toFixed(1); d += "M" + x + " " + y1 + "v" + (-b).toFixed(1) + "h" + bw.toFixed(1) + "v" + b.toFixed(1) + "z"; } }
      svg("path", { d: d || "M0 0", fill: q[2] ? COLOR[q[2]] : "#8b98a5" }, g.s);
      y += hh + gap;
    });
    yearTicks(pw).forEach(function (t) { svg("text", { x: X(t * 12), y: H - 5, "text-anchor": t === st.from ? "start" : "middle" }, g.s, t); });
    var cross = svg("line", { y1: T - 4, y2: bottom, stroke: "#17212c", "stroke-width": 1, visibility: "hidden" }, g.s);
    var hit = svg("rect", { x: L, y: 0, width: pw, height: bottom, fill: "transparent" }, g.s);
    hit.addEventListener("pointermove", function (pe) {
      var box = g.s.getBoundingClientRect(), m = Math.floor(a + ((pe.clientX - box.left) * g.w / box.width - L) / pw * (z - a)); m = Math.max(a, Math.min(z - 1, m));
      var xx = X(m + .5); cross.setAttribute("x1", xx); cross.setAttribute("x2", xx); cross.setAttribute("visibility", "visible");
      var i = m - s0, e = inter.filter(function (e) { return m >= e.s && m <= e.f; })[0];
      if (i < 0 || i >= n) return showTip(pe, nice(ymOf(m)), [["No data", ""]]);
      var rows = strips.slice(0, 3).map(function (q) { return [fmt(S[q[0]][i], 2), q[1], COLOR[q[2]]]; }); rows.push([fmt(S.n[i]), "articles in all", "#8b98a5"]);
      if (e) rows.push(["Episode", LABEL[e.dominant_type].toLowerCase() + ", " + span(e)]);
      showTip(pe, nice(ymOf(m)), rows);
    });
    hit.addEventListener("pointerleave", function () { cross.setAttribute("visibility", "hidden"); hideTip(); });
    $("c-select").value = st.c;
    $("c-note").textContent = "Expected articles per month in " + c.name + ", " + nice(c.first_month) + " to " + nice(c.last_month) + ". Shaded bands mark the " + pl(inter.length, "interference episode") + " in this period" + (ev.length > inter.length ? "; there " + (ev.length - inter.length === 1 ? "is" : "are") + " also " + pl(ev.length - inter.length, "grant") + " of independence" : "") + ". The type filters and size filter do not apply here.";
  }
  function pickCountry(c, scroll) { st.c = c; writeHash(); country(); timeline(view()); if (scroll) $("country").scrollIntoView({ block: "start" }); }

  /* ---------- table ---------- */
  var COLS = [["name", "Jurisdiction"], ["dominant_type", "Type"], ["start", "Start"], ["end", "End"], ["peak", "Peak"], ["duration_months", "Months", 1], ["expected_articles", "Expected articles", 1], ["cb_articles_at_start", "Articles in start month", 1]];
  var fold = function (s) { return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); };
  function rowsNow() {
    var q = fold($("q").value.trim()), v = view();
    if (q) v = v.filter(function (e) { return fold(e.name + " " + e.country_name + " " + e.iso3).indexOf(q) >= 0; });
    var k = sort.key; return v.sort(function (a, b) { var x = a[k], y = b[k]; return (typeof x === "string" ? x.localeCompare(y) : x - y) * sort.dir || (a.start < b.start ? 1 : a.start > b.start ? -1 : 0); });
  }
  function table() {
    var v = rowsNow(), hd = $("table").tHead, tb = $("table").tBodies[0]; hd.textContent = ""; tb.textContent = "";
    var tr = h("tr", "", hd);
    COLS.forEach(function (c) {
      var th = h("th", c[2] ? "n" : "", tr), on = sort.key === c[0]; th.setAttribute("aria-sort", on ? (sort.dir > 0 ? "ascending" : "descending") : "none");
      h("button", "", th, c[1] + (on ? (sort.dir > 0 ? " ↑" : " ↓") : "")).onclick = function () { sort = { key: c[0], dir: on ? -sort.dir : (c[2] || c[0] === "start" ? -1 : 1) }; shown = 25; table(); };
    });
    v.slice(0, shown).forEach(function (e) {
      var r = h("tr", "", tb); h("button", "", h("td", "", r), e.name).onclick = function () { pickCountry(e.iso3, true); };
      var td = h("td", "", r); swatch(e.dominant_type, td); td.appendChild(document.createTextNode(LABEL[e.dominant_type]));
      [nice(e.start), nice(e.end), nice(e.peak)].forEach(function (x) { h("td", "", r, x); });
      [fmt(e.duration_months), fmt(e.expected_articles, 2), fmt(e.cb_articles_at_start)].forEach(function (x) { h("td", "n", r, x); });
    });
    if (!v.length) { var t = h("td", "empty", h("tr", "", tb), "No episodes match."); t.colSpan = COLS.length; }
    $("t-note").textContent = v.length ? "Showing " + fmt(Math.min(shown, v.length)) + " of " + pl(v.length, "episode") + ". The download contains all of them." : "";
    $("more").hidden = v.length <= shown; $("dl").disabled = !v.length;
  }
  function download() {
    var cols = ["event_id", "iso3", "country_name", "region", "dominant_type", "start", "end", "peak", "duration_months", "cb_articles_at_start", "expected_articles", "articles_pressure", "articles_dismissal", "articles_legal_curb"];
    var cell = function (x) { x = x === null || x === undefined ? "" : String(x); return /[",\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
    var txt = [cols.join(",")].concat(rowsNow().map(function (e) { return cols.map(function (c) { return cell(e[c]); }).join(","); })).join("\n") + "\n";
    var l = document.createElement("a"); l.href = URL.createObjectURL(new Blob([txt], { type: "text/csv;charset=utf-8" })); l.download = "cbi_interference_events_selection.csv"; document.body.appendChild(l); l.click(); l.remove(); setTimeout(function () { URL.revokeObjectURL(l.href); }, 2000);
  }

  /* ---------- wiring ---------- */
  function sync() { $("f-from").value = st.from; $("f-to").value = st.to; $("f-region").value = st.region; $("f-min").value = st.min; }
  function render() { hideTip(); sync(); writeHash(); var b = base(), v = view(); tiles(b); years(v); timeline(v); country(); table(); }
  function opt(sel, v, t) { var o = h("option", "", sel, t); o.value = v; }
  for (var y = Y0; y <= Y1; y++) { opt($("f-from"), y, y); opt($("f-to"), y, y); }
  Array.from(new Set(D.countries.map(function (c) { return c.region; }))).sort().forEach(function (r) { opt($("f-region"), r, r); });
  D.countries.slice().sort(function (a, b) { return a.name.localeCompare(b.name); }).forEach(function (c) { opt($("c-select"), c.iso3, c.name); });
  $("f-from").onchange = function () { st.from = +this.value; if (st.to < st.from) st.to = st.from; shown = 25; render(); };
  $("f-to").onchange = function () { st.to = +this.value; if (st.from > st.to) st.from = st.to; shown = 25; render(); };
  $("f-region").onchange = function () { st.region = this.value; shown = 25; render(); };
  $("f-min").onchange = function () { st.min = +this.value; shown = 25; render(); };
  $("reset").onclick = function () { var c = st.c; st = Object.assign({}, DEF, { c: c }); $("q").value = ""; shown = 25; render(); };
  $("tl-sort").onchange = function () { timeline(view()); };
  $("c-select").onchange = function () { pickCountry(this.value, false); };
  $("q").oninput = function () { shown = 25; table(); };
  $("more").onclick = function () { shown += 100; table(); };
  $("dl").onclick = download;
  var meta = { lastYear: M.last_complete_month.slice(0, 4), tag: M.version + (M.status === "public" ? "" : ", " + M.status), partial: M.partial_month ? "The corpus ends in " + nice(M.partial_month) + ", and that month is incomplete." : "" };
  meta.citation = M.citation || "";
  document.querySelectorAll("[data-meta-href=repo]").forEach(function (e) { e.href = "https://github.com/" + M.repo; });
  document.querySelectorAll("[data-meta]").forEach(function (e) { if (meta[e.dataset.meta] !== undefined) e.textContent = meta[e.dataset.meta]; });
  var rt, lastW = innerWidth; addEventListener("resize", function () { if (innerWidth === lastW) return; lastW = innerWidth; clearTimeout(rt); rt = setTimeout(render, 120); });
  addEventListener("hashchange", function () { st = Object.assign({}, DEF); readHash(); render(); });
  readHash(); render();
})();
