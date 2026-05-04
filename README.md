# career-ops

Automated job discovery pipeline. Fetches listings from 15 sources every night, scores them with an LLM against your profile and criteria, and delivers top matches to Telegram.

```
fetch → score → digest
  ↓        ↓       ↓
 15 job  LLM    Telegram
 boards  0–10   message
```

## How it works

| Command | What it does |
|---------|-------------|
| `node run.js fetch` | Pulls fresh listings from all sources, deduplicates, stores in SQLite |
| `node run.js score` | Pre-filters by keyword, LLM-scores remaining jobs 0–10 against your profile |
| `node run.js digest` | Sends top unseen jobs above your score threshold to Telegram |
| `node run.js eval [url]` | Score a single job posting — paste a JD or pass a URL |
| `node run.js top [n]` | Re-send all-time top-scored jobs to Telegram |

## Quick start

**Requirements:** Node.js 22+ (uses built-in `node:sqlite`)

```bash
git clone https://github.com/haoxiang14/career-ops
cd career-ops
npm install

cp .env.example .env
# edit .env — add your LLM API key and Telegram bot token

cp profile.example.md profile.md
# edit profile.md — describe your background, skills, and what you're looking for

cp criteria.example.json criteria.json
# edit criteria.json — set your keywords, scoring weights, location rules, and target companies

node run.js fetch    # pull current listings (~3–5 min)
node run.js score    # score them (~5–15 min)
node run.js digest   # send top matches to Telegram
```

## Configuration

### `.env`

| Variable | Default | Description |
|----------|---------|-------------|
| `CAREER_LLM_API_KEY` | — | API key for your LLM provider |
| `CAREER_LLM_BASE_URL` | OpenAI | Override for OpenCode, Ollama, or any OpenAI-compatible endpoint |
| `CAREER_LLM_MODEL` | `gpt-4o-mini` | Model name |
| `CAREER_TELEGRAM_TOKEN` | — | Telegram bot token |
| `CAREER_TELEGRAM_CHAT_ID` | — | Your Telegram chat/user ID |
| `CAREER_TELEGRAM_THREAD_ID` | — | Topic thread ID (supergroups only) |
| `CAREER_SCORE_THRESHOLD` | `7.0` | Minimum score to appear in digest |
| `CAREER_OPS_DIR` | `~/career-ops` | Install path, used by Hermes/OpenClaw skill files |

### `criteria.json`

All job-search preferences live here. Copy from `criteria.example.json`:

```json
{
  "role": "your target role description",
  "location": "your location preference",
  "keywords": ["blockchain", "forensic", "compliance", "..."],
  "scoringCriteria": ["Role fit (25%): ...", "..."],
  "locationScoring": ["\"Remote\" = 10/10", "..."],
  "seniorityScoring": ["\"Mid-level\" = 10/10", "..."],
  "ashbyCompanies": [
    { "slug": "company-careers", "name": "Company Name" }
  ],
  "playwrightTargets": {
    "cryptojobslist": ["https://cryptojobslist.com/your-category"],
    "web3career": ["https://web3.career/your-category-jobs"]
  }
}
```

**What each field controls:**
- `keywords` — pre-filter: jobs with none of these keywords are auto-scored 0 (no LLM call)
- `scoringCriteria` — the scoring rubric fed to the LLM
- `locationScoring` / `seniorityScoring` — explicit rules appended to the LLM prompt
- `ashbyCompanies` — direct company career pages (Ashby ATS) to scrape
- `playwrightTargets` — category URLs for browser-based scrapers

### `profile.md`

Your candidate profile — background, skills, experience level. The LLM reads the first 20 lines when scoring each batch. Keep the top of the file dense and relevant.

### Using a non-OpenAI LLM

Any OpenAI-compatible endpoint works:

```env
CAREER_LLM_BASE_URL=https://opencode.ai/zen/go/v1
CAREER_LLM_API_KEY=your-key
CAREER_LLM_MODEL=minimax-m2.5
```

---

## Job sources (15 total)

| Source | Type |
|--------|------|
| Greenhouse | API |
| Lever | API |
| Remotive | API |
| RemoteOK | API |
| DegenCryptoJobs | API |
| JobStash | API |
| DeJob | API |
| CryptoJobsList | Playwright (browser) |
| Web3Career | Playwright (browser) |
| CryptocurrencyJobs | API |
| TalentWeb3 | API |
| Remote3 | API |
| Tether | Direct API |
| Ashby companies | Configurable via `criteria.json` |

> **ARM64 note:** Playwright-based fetchers may fail with `Invalid ozone platform: headless`. The 13 API-based fetchers continue normally. Set `PLAYWRIGHT_CHROMIUM_PATH` to override the browser binary.

---

## Hermes / OpenClaw integration

### Install skills

```bash
cp -r skills/* ~/.hermes/skills/career-ops/
# or for OpenClaw:
cp -r skills/* ~/.config/opencode/skills/career-ops/
```

Set your install path once (add to `~/.bashrc` or `~/.hermes/.env`):

```bash
export CAREER_OPS_DIR=/path/to/career-ops
```

Skills auto-load in Hermes/OpenClaw. Trigger via natural language or slash commands:

| Trigger | Action |
|---------|--------|
| `/career fetch` | Fetch new listings |
| `/career score` | Score unscored jobs |
| `/career digest` | Send today's top matches |
| `eval job` / paste JD | Score a single posting |
| `/career top` | Send all-time best matches |

### Set up daily cron in Hermes

Tell Hermes once via Telegram:

```
schedule career fetch at midnight daily, deliver to this thread
schedule career score at 00:15 daily
schedule career digest at 00:30 daily, deliver to this thread
```

The three jobs run in sequence: fetch → score → digest.

---

## Standalone Telegram setup (no Hermes)

Run the pipeline as a plain cron job without any AI agent.

**1. Create a Telegram bot**
- Message [@BotFather](https://t.me/BotFather) → create bot → copy token
- Get your chat ID: `curl https://api.telegram.org/bot<TOKEN>/getUpdates`

**2. Configure `.env`**
```env
CAREER_TELEGRAM_TOKEN=123456:ABC-your-token
CAREER_TELEGRAM_CHAT_ID=123456789
```

**3. Add system cron**
```bash
crontab -e
```
```cron
0  0 * * *  cd /path/to/career-ops && node run.js fetch  >> /tmp/career-fetch.log 2>&1
15 0 * * *  cd /path/to/career-ops && node run.js score  >> /tmp/career-score.log 2>&1
30 0 * * *  cd /path/to/career-ops && node run.js digest >> /tmp/career-digest.log 2>&1
```

---

## Database

SQLite at `career-ops.db` (auto-created on first run):

| Table | Description |
|-------|-------------|
| `jobs` | All fetched listings, deduplicated by ID |
| `job_scores` | LLM score, breakdown, and reasoning per job |
| `job_pipeline` | Seen/unseen tracking and CV status |

Useful queries:

```bash
# Jobs added today, by source
sqlite3 career-ops.db "SELECT source, COUNT(*) FROM jobs WHERE created_at > date('now') GROUP BY source;"

# Top matches
sqlite3 career-ops.db "SELECT score, title, company FROM jobs j JOIN job_scores s ON s.job_id=j.id WHERE s.score >= 7 ORDER BY score DESC LIMIT 20;"

# Unseen above threshold
sqlite3 career-ops.db "SELECT COUNT(*) FROM jobs j JOIN job_scores s ON s.job_id=j.id LEFT JOIN job_pipeline p ON p.job_id=j.id WHERE s.score >= 7 AND p.seen_at IS NULL;"
```
