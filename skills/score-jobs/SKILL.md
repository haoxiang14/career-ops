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

**⚠️ Runtime Warning:** This operation can take 5–10+ minutes depending on the number of unscored jobs. The script processes jobs in batches of 5 with 2 concurrent LLM calls, and each batch requires an API call with exponential backoff for rate limiting.

## Instructions

Check how many jobs need scoring first:

```bash
cd /home/radxa/career-ops && node -e "const { initSchema } = require('./db'); const db = initSchema(); const r = db.prepare('SELECT COUNT(*) as c FROM jobs j LEFT JOIN job_scores s ON s.job_id=j.id WHERE s.job_id IS NULL').get(); console.log('Unscored:', r.c);" --no-warnings 2>&1
```

Run the scoring (use generous timeout):

```bash
cd /home/radxa/career-ops && node --no-warnings run.js score 2>&1
```

**Schema Note:** Jobs and scores are in separate tables (`jobs` and `job_scores`). A job is considered unscored when no corresponding row exists in `job_scores`.

## Expected Output

```
Scored N jobs (M pre-filtered). X above threshold (>=7.0).
```

- `pre-filtered`: Jobs lacking crypto/forensics keywords (auto-scored 0)
- `above threshold`: Jobs scoring ≥7.0 that match the candidate profile

## Rescoring Existing Jobs (Fresh Evaluation)

The `score` command only processes jobs WITHOUT existing scores. To rescore all jobs with fresh evaluation:

**Step 1:** Clear existing scores
```bash
cd /home/radxa/career-ops && node -e "const { initSchema } = require('./db'); const db = initSchema(); db.prepare('DELETE FROM job_scores').run(); console.log('Cleared all scores');" --no-warnings
```

**Step 2:** Check total jobs to score
```bash
cd /home/radxa/career-ops && node -e "const { initSchema } = require('./db'); const db = initSchema(); const r = db.prepare('SELECT COUNT(*) as c FROM jobs').get(); console.log('Total jobs:', r.c);" --no-warnings
```

**Step 3:** Run scoring (expect multiple runs for large databases)
```bash
cd /home/radxa/career-ops && node --no-warnings run.js score 2>&1
```

**Step 4:** Monitor progress (run this after each batch)
```bash
cd /home/radxa/career-ops && node -e "const { initSchema } = require('./db'); const db = initSchema(); const scored = db.prepare('SELECT COUNT(*) as c FROM job_scores').get(); const total = db.prepare('SELECT COUNT(*) as c FROM jobs').get(); const high = db.prepare('SELECT COUNT(*) as c FROM job_scores WHERE score >= 7').get(); console.log('Scored:', scored.c, '/', total.c, '(' + Math.round(scored.c/total.c*100) + '%)'); console.log('High scores (≥7):', high.c);" --no-warnings
```

## Large Rescoring Operations (Background)

For databases with 1000+ jobs, use a cron job to score in background:

```bash
hermes cron create --name "career-ops-rescore" --prompt "cd /home/radxa/career-ops && node --no-warnings run.js score" --schedule "every 10m" --repeat 20
```

This runs scoring every 10 minutes until complete. Monitor via `hermes cron list`.

## Pitfalls

- **Command appears hung:** The LLM calls take time. With 50+ jobs, expect 5–10 minutes.
- **Timeouts:** Use a 300s+ timeout. The script has built-in retry logic with exponential backoff.
- **Progress checks:** Query unscored count mid-run to verify progress (it should decrease).
- **Rescoring requires clearing first:** Without clearing `job_scores`, the command will exit immediately if all jobs are already scored.
- **Large databases:** 1,000+ jobs may require 30–60 minutes total across multiple runs due to LLM API rate limits.
