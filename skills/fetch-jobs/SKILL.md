---
name: fetch-jobs
title: Career Ops — Fetch Jobs
description: Fetch new job listings from all configured sources and store in the career-ops database
triggers:
  - /career fetch
  - fetch jobs
  - career fetch
  - fetch new jobs
  - check for new jobs
---

# Fetch Jobs

Fetch new job listings from all configured job sources and store them in the career-ops SQLite database.

## Instructions

Run the fetch command. `CAREER_OPS_DIR` should be set to the career-ops install path (default: `~/career-ops`):

```bash
cd "${CAREER_OPS_DIR:-$HOME/career-ops}" && timeout 300 node --no-warnings run.js fetch 2>/tmp/fetch_errors.log
```

Report the output to the user, including how many new jobs were found.

If any fetcher fails, mention which one failed and continue with the rest.

### Verification (if output is unclear)

```bash
cd "${CAREER_OPS_DIR:-$HOME/career-ops}" && node -e "
const { getDb } = require('./db.js');
const db = getDb();
const recent = db.prepare(\"SELECT source, COUNT(*) as count FROM jobs WHERE created_at > datetime('now', '-1 hour') GROUP BY source\").all();
console.log('New jobs by source:');
recent.forEach(r => console.log('  ' + r.source + ': ' + r.count));
console.log('Total new:', recent.reduce((a,b) => a + b.count, 0));
"
```

## Troubleshooting

### Check cron output or recent db activity

```bash
# Jobs added in last day
sqlite3 "${CAREER_OPS_DIR:-$HOME/career-ops}/career-ops.db" \
  "SELECT COUNT(*) FROM jobs WHERE created_at > datetime('now', '-1 day');"

# Cron output logs
ls -la ~/.hermes/cron/output/career_fetch_daily/
cat ~/.hermes/cron/output/career_fetch_daily/*.md
```

### Playwright/Chromium failures on ARM64

Browser-based fetchers (`cryptojobslist`, `web3career`) may fail with:
```
Invalid ozone platform: headless
```

This is a known ARM64 compatibility issue. The other API-based fetchers will continue normally.

### Browser error spam obscures output

```bash
cd "${CAREER_OPS_DIR:-$HOME/career-ops}" && timeout 300 node --no-warnings run.js fetch 2>/tmp/fetch_errors.log
cat /tmp/fetch_errors.log | grep -E '(failed|Fetched)'
```
