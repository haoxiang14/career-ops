---
name: score-jobs
title: Career Ops — Score Jobs
description: Score unscored job listings against the candidate profile using LLM
triggers:
  - /career score
  - score jobs
  - career score
  - score new jobs
  - rescore jobs
  - rescore all jobs
  - rescore database
  - reset job scores
---

# Score Jobs

Score all unscored job listings in the career-ops database using LLM evaluation against the candidate profile.

**⚠️ Runtime Warning:** This can take 5–10+ minutes depending on the number of unscored jobs.

## Instructions

Check unscored count first:

```bash
cd "${CAREER_OPS_DIR:-$HOME/career-ops}" && node --no-warnings -e "
const { initSchema } = require('./db');
const db = initSchema();
const r = db.prepare('SELECT COUNT(*) as c FROM jobs j LEFT JOIN job_scores s ON s.job_id=j.id WHERE s.job_id IS NULL').get();
console.log('Unscored:', r.c);
" 2>&1
```

Run scoring:

```bash
cd "${CAREER_OPS_DIR:-$HOME/career-ops}" && node --no-warnings run.js score 2>&1
```

**Schema Note:** A job is unscored when no row exists in `job_scores`. Pre-filtered jobs (no keyword match) get auto-scored 0 without an LLM call.

## Expected Output

```
Scored N jobs (M pre-filtered). X above threshold (>=7.0).
```

## Rescoring Existing Jobs

**Step 1:** Clear existing scores
```bash
cd "${CAREER_OPS_DIR:-$HOME/career-ops}" && node --no-warnings -e "
const { initSchema } = require('./db');
const db = initSchema();
db.prepare('DELETE FROM job_scores').run();
console.log('Cleared all scores');
"
```

**Step 2:** Run scoring
```bash
cd "${CAREER_OPS_DIR:-$HOME/career-ops}" && node --no-warnings run.js score 2>&1
```

**Step 3:** Monitor progress
```bash
cd "${CAREER_OPS_DIR:-$HOME/career-ops}" && node --no-warnings -e "
const { initSchema } = require('./db');
const db = initSchema();
const scored = db.prepare('SELECT COUNT(*) as c FROM job_scores').get();
const total = db.prepare('SELECT COUNT(*) as c FROM jobs').get();
const high = db.prepare('SELECT COUNT(*) as c FROM job_scores WHERE score >= 7').get();
console.log('Scored:', scored.c, '/', total.c, '(' + Math.round(scored.c/total.c*100) + '%)');
console.log('High scores (>=7):', high.c);
"
```

## Pitfalls

- **Appears hung:** LLM calls take time. 50+ jobs = 5–10 minutes.
- **Rescoring requires clearing first:** Without clearing `job_scores`, the command exits immediately.
- **Large databases:** 1,000+ jobs may require 30–60 minutes across multiple runs due to rate limits.
