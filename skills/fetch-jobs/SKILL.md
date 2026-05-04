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

Run the fetch command in the career-ops project. This operation can take 3-5 minutes due to multiple API calls:

```bash
cd /home/radxa/career-ops && timeout 300 node --no-warnings run.js fetch 2>/tmp/fetch_errors.log
```

Report the output to the user, including how many new jobs were found from each source.

If any fetcher fails, mention which one failed and continue with the rest.

### Verification (if output is unclear)

If the command output is obscured by browser errors, verify results directly via the database:

```bash
cd /home/radxa/career-ops && node -e "
const { getDb } = require('./db.js');
const db = getDb();
const recent = db.prepare(\"SELECT source, COUNT(*) as count FROM jobs WHERE created_at > datetime('now', '-1 hour') GROUP BY source\").all();
console.log('New jobs by source:');
recent.forEach(r => console.log('  ' + r.source + ': ' + r.count));
console.log('Total new:', recent.reduce((a,b) => a + b.count, 0));
"
```

## Troubleshooting

### Cron shows `last_run_at: null` but jobs appear in database

The cron tracking may not update `last_run_at` properly, but jobs can still be running. Verify actual activity:

```bash
# Check if jobs were added recently
sqlite3 /home/radxa/career-ops/career-ops.db "SELECT COUNT(*) FROM jobs WHERE created_at > datetime('now', '-1 day');"

# Check cron output logs for recent runs
ls -la ~/.hermes/cron/output/career_fetch_daily/
cat ~/.hermes/cron/output/career_fetch_daily/*.md
```

### Playwright/Chromium failures on ARM64

Browser-based fetchers (`cryptojobslist`, `web3career`) may fail with:
```
Invalid ozone platform: headless
```

This is a known ARM64 compatibility issue. The other 13 API-based fetchers (greenhouse, lever, ashby, etc.) will continue working normally.

### Browser error spam obscures output

The failing browser fetchers produce voluminous error output. Redirect stderr to see the clean result:

```bash
cd /home/radxa/career-ops && timeout 300 node --no-warnings run.js fetch 2>/tmp/fetch_errors.log
cat /tmp/fetch_errors.log | grep -E '(failed|Fetched)'
```

### Verify via database (when command output is unclear)

```bash
cd /home/radxa/career-ops && node -e "
const { getDb } = require('./db.js');
const db = getDb();
const jobs = db.prepare(\"SELECT * FROM jobs WHERE created_at > datetime('now', '-1 hour')\").all();
const bySource = {};
jobs.forEach(j => { bySource[j.source] = (bySource[j.source] || 0) + 1; });
console.log('Jobs added in last hour:', jobs.length);
Object.entries(bySource).forEach(([s,c]) => console.log('  ' + s + ': ' + c));
"
```
