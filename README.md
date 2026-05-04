# career-ops

Automated job discovery pipeline for crypto/blockchain roles. Fetches listings from 15 sources every night, scores them with an LLM against your profile, and delivers top matches to Telegram.

```
fetch → score → digest
  ↓        ↓       ↓
 15 job  LLM    Telegram
 boards  0–10   message
```

## How it works

| Step | Command | What it does |
|------|---------|--------------|
| **Fetch** | `node run.js fetch` | Pulls fresh listings from all sources, deduplicates, stores in SQLite |
| **Score** | `node run.js score` | Pre-filters by keyword, then LLM-scores remaining jobs 0–10 against your profile |
| **Digest** | `node run.js digest` | Sends top unseen jobs (score ≥ threshold) to Telegram |
| **Eval** | `node run.js eval [url]` | Score a single job posting (paste JD or URL) |
| **Top** | `node run.js top [n]` | Re-send all-time top-scored jobs to Telegram |

## Quick start

**Requirements:** Node.js 22+ (uses built-in `node:sqlite`)

```bash
git clone https://github.com/haoxiang14/career-ops
cd career-ops
npm install

cp .env.example .env
# edit .env with your LLM API key + Telegram bot token

cp profile.example.md profile.md
# edit profile.md to describe your background, skills, and location preferences

cp cv.example.md cv.md
# edit cv.md with your actual CV (used for tailored CV generation via eval)

node run.js fetch   # first run: pulls all current listings
node run.js score   # score them (takes 5–15 min depending on volume)
node run.js digest  # deliver top matches to Telegram
```

## Configuration

All settings via `.env` (see `.env.example`):

| Variable | Default | Description |
|----------|---------|-------------|
| `CAREER_LLM_API_KEY` | — | API key for your LLM provider |
| `CAREER_LLM_BASE_URL` | OpenAI | Override for OpenCode, Ollama, etc. |
| `CAREER_LLM_MODEL` | `gpt-4o-mini` | Model to use for scoring |
| `CAREER_TELEGRAM_TOKEN` | — | Telegram bot token |
| `CAREER_TELEGRAM_CHAT_ID` | — | Your Telegram chat/user ID |
| `CAREER_TELEGRAM_THREAD_ID` | — | Topic thread ID (supergroups only) |
| `CAREER_SCORE_THRESHOLD` | `7.0` | Minimum score to appear in digest |
| `CAREER_SCORING_CONCURRENCY` | `5` | Parallel LLM calls during scoring |

### Using with OpenCode / other OpenAI-compatible providers

```env
CAREER_LLM_BASE_URL=https://opencode.ai/zen/go/v1
CAREER_LLM_API_KEY=your-opencode-key
CAREER_LLM_MODEL=minimax-m2.5
```

## Job sources (15 total)

| Source | Type | Notes |
|--------|------|-------|
| Greenhouse | API | Major tech/crypto companies |
| Lever | API | Startups and crypto-native firms |
| Remotive | API | Remote-first roles |
| RemoteOK | API | Remote-only roles |
| DegenCryptoJobs | API | Crypto/Web3 focused |
| JobStash | API | Crypto ecosystem |
| DeJob | API | Web3 jobs |
| CryptoJobsList | Playwright | Curated crypto listings |
| Web3Career | Playwright | Web3-native roles |
| CryptocurrencyJobs | API | Crypto-specific board |
| TalentWeb3 | API | Web3 talent marketplace |
| Remote3 | API | Remote crypto/Web3 |
| Chainalysis | Ashby | Direct from Chainalysis careers |
| TRM Labs | Ashby | Direct from TRM Labs careers |
| Tether | Direct | Tether job listings |

> **Note (ARM64):** Playwright-based fetchers (CryptoJobsList, Web3Career) may fail on ARM64 devices with `Invalid ozone platform: headless`. The other 13 API-based fetchers continue normally.

## Scoring criteria

LLM scores each job 0–10 based on your `profile.md`:

- **Role fit (25%)** — direct investigation/trace work vs tangential
- **Tools/tech match (20%)** — Chainalysis, TRM, AMLBot, on-chain analysis
- **Location (25%)** — Remote > Malaysia/SG > APAC > Global > US/EU-only
- **Seniority (15%)** — Mid-level ideal; junior with investigation focus scores well
- **Company type (10%)** — established forensics firms, exchanges, funded protocols
- **Salary/comp (5%)** — mentioned and competitive

Jobs without crypto/forensics keywords are pre-filtered (auto-scored 0) without an LLM call.

---

## Hermes / OpenClaw integration

### Install skills

Copy the `skills/` directory into your Hermes skills folder:

```bash
cp -r skills/* ~/.hermes/skills/career-ops/
```

Hermes will pick up the skills automatically. You can then trigger them via natural language or slash commands in Telegram:

| Trigger | What it does |
|---------|--------------|
| `/career fetch` | Fetch new job listings |
| `/career score` | Score unscored jobs |
| `/career digest` | Send today's top matches |
| `eval job` / paste a JD | Score a single posting |
| `/career top` | Send all-time best matches |

### Set up daily cron in Hermes

Run these once in your Hermes Telegram channel to wire up the nightly pipeline:

```
schedule a cron to run "career fetch" at midnight daily, deliver to this thread
schedule a cron to run "career score" at 00:15 daily
schedule a cron to run "career digest" at 00:30 daily, deliver to this thread
```

Or use the Hermes CLI directly:

```bash
hermes cron create \
  --name career-fetch \
  --prompt "Run the career-ops job fetcher: cd /path/to/career-ops && node run.js fetch" \
  --schedule "0 0 * * *"

hermes cron create \
  --name career-score \
  --prompt "Score unscored jobs: cd /path/to/career-ops && node run.js score" \
  --schedule "15 0 * * *"

hermes cron create \
  --name career-digest \
  --prompt "Send job digest: cd /path/to/career-ops && node run.js digest" \
  --schedule "30 0 * * *"
```

---

## Standalone Telegram setup (no Hermes)

Run the pipeline directly without any AI orchestration:

**1. Create a Telegram bot**
- Message [@BotFather](https://t.me/BotFather), create a bot, copy the token
- Start a chat with the bot and send a message
- Get your chat ID: `curl https://api.telegram.org/bot<TOKEN>/getUpdates`

**2. Set up `.env`**
```env
CAREER_TELEGRAM_TOKEN=123456:ABC-your-token
CAREER_TELEGRAM_CHAT_ID=123456789
```

**3. Set up a system cron** (runs without any AI agent)
```bash
crontab -e
```
```cron
0  0 * * * cd /path/to/career-ops && node run.js fetch  >> /tmp/career-fetch.log 2>&1
15 0 * * * cd /path/to/career-ops && node run.js score  >> /tmp/career-score.log 2>&1
30 0 * * * cd /path/to/career-ops && node run.js digest >> /tmp/career-digest.log 2>&1
```

---

## Database

SQLite database at `career-ops.db` (auto-created on first run):

| Table | Description |
|-------|-------------|
| `jobs` | All fetched listings (deduplicated by ID) |
| `job_scores` | LLM scores, breakdown, and reasoning per job |
| `job_pipeline` | Seen/unseen tracking and CV generation status |

Useful queries:

```bash
# Jobs added today
sqlite3 career-ops.db "SELECT source, COUNT(*) FROM jobs WHERE created_at > date('now') GROUP BY source;"

# Top matches
sqlite3 career-ops.db "SELECT score, title, company FROM jobs j JOIN job_scores s ON s.job_id=j.id WHERE s.score >= 7 ORDER BY score DESC LIMIT 20;"

# Unseen count
sqlite3 career-ops.db "SELECT COUNT(*) FROM jobs j JOIN job_scores s ON s.job_id=j.id LEFT JOIN job_pipeline p ON p.job_id=j.id WHERE s.score >= 7 AND p.seen_at IS NULL;"
```
