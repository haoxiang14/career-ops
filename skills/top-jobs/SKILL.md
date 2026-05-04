---
name: career-top-jobs
title: Career Ops — Top Scored Jobs (All Time)
description: Send the highest-scored jobs from the career-ops database to Telegram
triggers:
  - /career top
  - top jobs
  - best jobs
  - show top jobs
  - highest scored jobs
  - career top jobs
  - send top jobs
---

# Career Top Jobs

Send the all-time highest-scored jobs from the career-ops database to Telegram.

## Instructions

```bash
cd "${CAREER_OPS_DIR:-$HOME/career-ops}" && node --no-warnings run.js top 2>&1
```

If the user specifies a number (e.g. "top 10 jobs"):

```bash
cd "${CAREER_OPS_DIR:-$HOME/career-ops}" && node --no-warnings run.js top 10 2>&1
```

Report how many jobs were sent.
