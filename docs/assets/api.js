(function () {
  "use strict";
  var M = CBI.meta, repo = M.repo, $ = function (id) { return document.getElementById(id); };
  document.querySelectorAll("[data-meta=tag]").forEach(function (e) { e.textContent = M.version + ", " + M.status; });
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

  var base = "https://api.github.com/repos/" + repo + "/contents/docs/api/v1/", raw = "application/vnd.github.raw+json";
  var S = {
    Python: 'import io, os, requests\nimport pandas as pd\n\nBASE = "' + base + '"\nHEADERS = {"Authorization": f"Bearer {os.environ[\'GITHUB_TOKEN\']}",\n           "Accept": "' + raw + '"}\n\ndef get(path):\n    r = requests.get(BASE + path, headers=HEADERS)\n    r.raise_for_status()\n    return r\n\nevents = pd.DataFrame(get("events.json").json()["data"])\nturkey = pd.DataFrame(get("countries/TUR.json").json()["monthly"])\npanel  = pd.read_csv(io.BytesIO(get("monthly.csv").content))\n',
    R: 'library(httr2)\nlibrary(jsonlite)\n\nbase <- "' + base + '"\nget <- function(path) {\n  request(paste0(base, path)) |>\n    req_headers(Authorization = paste("Bearer", Sys.getenv("GITHUB_TOKEN")),\n                Accept = "' + raw + '") |>\n    req_perform() |>\n    resp_body_string(encoding = "UTF-8")\n}\n\nevents <- fromJSON(get("events.json"))$data\nturkey <- as.data.frame(fromJSON(get("countries/TUR.json"))$monthly)\npanel  <- read.csv(text = get("monthly.csv"))\n',
    Stata: 'local token : environment GITHUB_TOKEN\nlocal base "' + base + '"\n\n!curl -sfL -H "Authorization: Bearer `token\'" -H "Accept: ' + raw + '" -o monthly.csv "`base\'monthly.csv"\n\nimport delimited monthly.csv, clear varnames(1) encoding("UTF-8")\n',
    Terminal: '# Uses your GitHub login instead of a token (run "gh auth login" once)\ngh api -H "Accept: ' + raw + '" \\\n  repos/' + repo + '/contents/docs/api/v1/events.csv > events.csv\n'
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
