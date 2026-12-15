# Political interference with central banks: data, dashboard and API

Christopher Rauh. Monthly measures of political interference with central banks for 156 jurisdictions from
January 1989, and a catalogue of dated episodes of verbal pressure, dismissals, legal curbs and grants of
independence, built from news text.

- **Dashboard:** https://crauh8.github.io/cbi-interference/
- **API and codebook:** https://crauh8.github.io/cbi-interference/api.html
- **Downloads:** [event catalogue](docs/api/v1/events.csv), [monthly panel](docs/api/v1/monthly.csv)

The dashboard also works offline: download the repository and open `docs/index.html`.

## API

Read-only JSON and CSV files, no key needed. Base address: `https://crauh8.github.io/cbi-interference/api/v1/`

| File | Content |
|---|---|
| `events.json`, `events.csv` | all episodes |
| `countries.json` | jurisdictions, span of their data, number of episodes |
| `countries/{iso3}.json` | one jurisdiction: episodes and monthly series |
| `monthly.csv` | full monthly panel |
| `codebook.json` | variable definitions |
| `index.json` | version, dates, counts |

```python
import pandas as pd
events = pd.read_csv("https://crauh8.github.io/cbi-interference/api/v1/events.csv")
```

The addresses always serve the latest version. Each version of the data is a git tag; an earlier one can be read
from, e.g., `https://raw.githubusercontent.com/crauh8/cbi-interference/v1.0/docs/api/v1/events.csv`.

## Use with care

- Coverage differs across jurisdictions and decades; the United States and Japan are covered most heavily.
  Measures based on few articles are noisy.
- Events are dated by the month of the first report, which may lag the decision itself.
- Events are defined relative to each jurisdiction's own months: compare over time, not across places.
- The classifier is more reliable about whether interference occurs than about its direction. Treat the
  distinctions between pressure to ease and to tighten, between curbs and grants of independence, and between
  resisting and giving in with caution.

The data contain no article text (the news corpus is licensed) and no third-party data.

## Cite

Rauh, Christopher (2026). "Measuring Political Pressure on Central Banks with News Text and Rules." Working paper.

## License

Data: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Code (`build.py`, `docs/assets/*.js`): MIT.
See `LICENSE.md`.

## Update the data (maintainer)

```bash
cd ~/Dropbox/cb_pressure && python3 src/release.py --version vX.Y
cd <this repository> && python3 build.py
git add . && git commit -m "Data vX.Y" && git tag vX.Y && git push && git push --tags
```

`build.py` publishes a fixed list of columns and stops if one is missing, so nothing else can slip in.
