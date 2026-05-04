---
name: eval-job
title: Career Ops — Evaluate Job
description: Evaluate a single job posting (paste JD or URL) against the candidate profile
triggers:
  - eval job
  - evaluate job
  - score this job
  - /eval
  - is this job a good fit
---

# Evaluate Job

Score a single job description against the candidate profile.

## Usage

- Paste a job description directly, or
- Provide a URL to a job listing

## Instructions

If the user pastes a JD directly, pipe it to the eval command:

```bash
cd "${CAREER_OPS_DIR:-$HOME/career-ops}" && echo "{JD_TEXT}" | node run.js eval 2>&1
```

If the user provides a URL:

```bash
cd "${CAREER_OPS_DIR:-$HOME/career-ops}" && node run.js eval "{URL}" 2>&1
```

Present the score, breakdown, and reasoning to the user.

Ask if they want a tailored CV generated for this job.
