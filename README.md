# Political interference with central banks: dashboard and API

Private draft. Christopher Rauh.

- **Dashboard:** open `docs/index.html` in a browser. It needs no server and no internet.
- **API:** the JSON and CSV files in `docs/api/v1/`. `docs/api.html` lists them, with code for Python, R and Stata.

The repository holds the event catalogue and the monthly panel only. It contains no article text and no
third-party data.

## Publish it privately (once)

With GitHub Desktop: File, Add Local Repository, choose this folder, accept the offer to create a repository,
commit, then Publish repository with **Keep this code private** ticked.

Or in the terminal, with the [GitHub command line](https://cli.github.com):

```bash
cd ~/GitHub/cbi-interference
git init -b main && git add . && git commit -m "Dashboard and API"
gh repo create crauh8/cbi-interference --private --source . --push
```

To share it, invite people under Settings, Collaborators. They download the repository and open
`docs/index.html`.

**Do not switch on GitHub Pages yet.** On a personal account a Pages site is open to everyone, even when its
repository is private.

## Use the API while it is private

Each request needs a GitHub token with read access to this repository:

```python
import os, requests, pandas as pd

url = "https://api.github.com/repos/crauh8/cbi-interference/contents/docs/api/v1/events.json"
r = requests.get(url, headers={"Authorization": f"Bearer {os.environ['GITHUB_TOKEN']}",
                               "Accept": "application/vnd.github.raw+json"})
r.raise_for_status()
events = pd.DataFrame(r.json()["data"])
```

| File | Content |
|---|---|
| `events.json`, `events.csv` | all episodes |
| `countries.json` | jurisdictions, span of their data, number of episodes |
| `countries/{iso3}.json` | one jurisdiction: episodes and monthly series |
| `monthly.csv` | full monthly panel |
| `codebook.json` | variable definitions |
| `index.json` | version, dates, counts |

## Update the data

After `src/release.py` has rewritten the release files:

```bash
python3 build.py
git add . && git commit -m "Update data" && git push
```

`build.py` publishes a fixed list of columns and stops if one is missing, so nothing else can slip in. If the
repository gets another name, run `python3 build.py --repo owner/name` so that the code examples match.

## When it goes public

1. Make the repository public and add a license.
2. Settings, Pages: deploy from branch `main`, folder `/docs`. The dashboard and the API are then at
   `https://crauh8.github.io/cbi-interference/`, with no token needed.
3. In `build.py`, change the status from "private draft"; remove the `noindex` line from both pages; and
   shorten the addresses in `docs/assets/api.js`.
