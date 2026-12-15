(function () {
  "use strict";
  var M = CBI.meta, repo = M.repo, $ = function (id) { return document.getElementById(id); };
  var site = M.url || ("https://" + repo.split("/")[0].toLowerCase() + ".github.io/" + repo.split("/")[1] + "/"), api = site + "api/v1/";
  var tagged = "https://raw.githubusercontent.com/" + repo + "/" + M.version + "/docs/api/v1/events.csv";
  var fill = { tag: M.version + (M.status === "public" ? "" : ", " + M.status), base: api, tagged: tagged, citation: M.citation || "" };
  Object.keys(fill).forEach(function (k) { document.querySelectorAll("[data-meta=" + k + "]").forEach(function (e) { e.textContent = fill[k]; }); });
  document.querySelectorAll("[data-meta=repo]").forEach(function (e) { e.textContent = repo; });

  function row(tbody, a, b, href) {
    var tr = document.createElement("tr"), t1 = document.createElement("td"), t2 = document.createElement("td");
    if (href) { var l = document.createElement("a"); l.href = href; l.textContent = a; t1.appendChild(l); } else t1.textContent = a;
    t2.textContent = b; tr.appendChild(t1); tr.appendChild(t2); tbody.appendChild(tr);
  }
  var c = M.counts, n = function (x) { return x.toLocaleString("en-US"); };
  [["events.json", "All " + n(c.events) + " episodes"], ["events.csv", "The same episodes as a spreadsheet"],
   ["countries.json", "The " + c.jurisdictions + " jurisdictions, with the span of their data and number of episodes"],
   ["countries/TUR.json", "One jurisdiction: its episodes and full monthly series (use any iso3 code)"],
   ["monthly.csv", "Full monthly panel, " + n(c.jurisdiction_months) + " rows"],
   ["codebook.json", "Variable definitions"],
   ["index.json", "Version, dates and counts"]].forEach(function (r) { row($("endpoints"), r[0], r[1], "api/v1/" + r[0]); });
  CBI.codebook.events.forEach(function (r) { row($("cb-events"), r[0], r[1]); });
  CBI.codebook.monthly.forEach(function (r) { row($("cb-monthly"), r[0], r[1]); });

  var S = {
    Python: 'import json\nfrom urllib.request import urlopen\nimport pandas as pd\n\nAPI = "' + api + '"\n\nevents = pd.read_csv(API + "events.csv")\npanel  = pd.read_csv(API + "monthly.csv")\nturkey = pd.DataFrame(json.load(urlopen(API + "countries/TUR.json"))["monthly"])\n',
    R: 'library(jsonlite)\n\napi <- "' + api + '"\n\nevents <- read.csv(paste0(api, "events.csv"))\npanel  <- read.csv(paste0(api, "monthly.csv"))\nturkey <- as.data.frame(fromJSON(paste0(api, "countries/TUR.json"))$monthly)\n',
    Stata: 'import delimited "' + api + 'monthly.csv", clear varnames(1) encoding("UTF-8")\n',
    Terminal: 'curl -sfLO ' + api + 'events.csv\ncurl -sfLO ' + api + 'monthly.csv\n'
  };
  var names = Object.keys(S), cur;
  function show(k) {
    cur = k; $("snippet").textContent = S[k];
    Array.prototype.forEach.call($("tabs").children, function (b) { b.setAttribute("aria-selected", b.textContent === k); });
  }
  names.forEach(function (k) {
    var b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "tab"); b.textContent = k;
    b.onclick = function () { show(k); }; $("tabs").appendChild(b);
  });
  show("Python");
  $("copy").onclick = function () {
    var done = function (t) { $("copy").textContent = t; setTimeout(function () { $("copy").textContent = "Copy"; }, 1500); };
    var pick = function () { var r = document.createRange(); r.selectNodeContents($("snippet")); var s = getSelection(); s.removeAllRanges(); s.addRange(r); done("Selected"); };
    if (navigator.clipboard) navigator.clipboard.writeText(S[cur]).then(function () { done("Copied"); }, pick); else pick();
  };
})();
