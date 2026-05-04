---
name: career-digest
title: Career Ops — Send Digest
description: Send a Telegram digest of top-scored unseen job listings
triggers:
  - /career digest
  - career digest
  - send job digest
  - job digest
---

# Career Digest

Send a Telegram digest of the top-scored unseen jobs (score >= threshold, up to 10).

## Instructions

```bash
cd "${CAREER_OPS_DIR:-$HOME/career-ops}" && node run.js digest 2>&1
```

Report how many jobs were included in the digest.
