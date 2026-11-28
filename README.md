# token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/33ai-wq/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/33ai-wq/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Radar ranks the 758 protocols in the sealed DefiLlama snapshot, and shows the 226 that record no
token yet — 40 on the house watchlist plus 186 below its floor — by what a launch would be worth, with a farm
plan for each and the band its own size's live protocols scattered over. It prices them with a power law
fitted inside the snapshot itself (`mcap ≈ 10^a × tvl^b`), once per quartile of TVL, and shows the
leave-one-out backtest against four other estimators that decided which one to use.

## Run it

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts --input /path/to/snapshot.json
```

Grader runs: `main.ts` at the repository root reads `/input/snapshot.json`, writes `/output/board.json`,
`/output/data.js`, `/output/dashboard/`, `/output/screenshots/` and `/output/dossier.json`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=cw2fjcse&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
