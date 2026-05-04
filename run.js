const fs = require('fs');
const path = require('path');

// Load .env files before config so process.env is populated
(function loadEnvFiles() {
  const envFiles = [
    path.join(__dirname, '.env'),
    path.join(require('os').homedir(), '.hermes', '.env'),
  ];
  for (const file of envFiles) {
    try {
      const lines = fs.readFileSync(file, 'utf8').split('\n');
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eq = trimmed.indexOf('=');
        if (eq < 1) continue;
        const key = trimmed.slice(0, eq).trim();
        const val = trimmed.slice(eq + 1).trim();
        if (!(key in process.env)) {
          process.env[key] = val;
        }
      }
    } catch (_) { /* file missing is fine */ }
  }
}());

const config = require('./config');
const { initSchema, upsertJob, getUnscoredJobs, insertScore, getTopUnseen, markSeen } = require('./db');
const { fetchGreenhouse } = require('./fetchers/greenhouse');
const { fetchLever } = require('./fetchers/lever');
const { fetchRemotive } = require('./fetchers/remotive');
const { fetchRemoteOk } = require('./fetchers/remoteok');
const { fetchDegenCryptoJobs } = require('./fetchers/degencryptojobs');
const { fetchJobStash } = require('./fetchers/jobstash');
const { fetchDeJob } = require('./fetchers/dejob');
const { fetchCryptoJobsList } = require('./fetchers/playwright/cryptojobslist');
const { fetchWeb3Career } = require('./fetchers/playwright/web3career');
const { fetchCryptoJobsCo } = require('./fetchers/cryptocurrencyjobs');
const { fetchTalentWeb3 } = require('./fetchers/talentweb3');
const { fetchRemote3 } = require('./fetchers/remote3');
const { fetchAshby } = require('./fetchers/ashby');
const { fetchTether } = require('./fetchers/tether');
const { scoreBatch, passesKeywordFilter } = require('./scorer');
const { sendMessage } = require('./lib/telegram');


async function readStdin() {
  return new Promise(function (resolve, reject) {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', function (chunk) {
      data += chunk;
    });
    process.stdin.on('end', function () {
      resolve(data.trim());
    });
    process.stdin.on('error', reject);
  });
}

async function runFetch() {
  const db = initSchema();
  const fetchers = [
    ['greenhouse', fetchGreenhouse],
    ['lever', fetchLever],
    ['remotive', fetchRemotive],
    ['remoteok', fetchRemoteOk],
    ['degencryptojobs', fetchDegenCryptoJobs],
    ['jobstash', fetchJobStash],
    ['dejob', fetchDeJob],
    ['cryptojobslist', fetchCryptoJobsList],
    ['web3career', fetchWeb3Career],
    ['cryptocurrencyjobs', fetchCryptoJobsCo],
    ['talentweb3', fetchTalentWeb3],
    ['remote3', fetchRemote3],
    ['chainalysis', function () { return fetchAshby('chainalysis-careers', 'Chainalysis'); }],
    ['trmlabs', function () { return fetchAshby('trm-labs', 'TRM Labs'); }],
    ['tether', fetchTether],
  ];

  const results = await Promise.all(fetchers.map(async function (entry) {
    const name = entry[0];
    const fetcher = entry[1];
    try {
      const jobs = await fetcher();
      return { name: name, jobs: Array.isArray(jobs) ? jobs : [] };
    } catch (error) {
      console.error(`${name} failed: ${error.message}`);
      return { name: name, jobs: [] };
    }
  }));

  let inserted = 0;
  for (const result of results) {
    for (const job of result.jobs) {
      const info = upsertJob(db, job);
      inserted += info.changes || 0;
    }
  }

  console.log(`Fetched: ${inserted} new jobs from ${results.length} sources`);
}

const BATCH_SIZE = 5;       // jobs per LLM call
const CONCURRENT_BATCHES = 2; // parallel LLM calls (keep low for free tier rate limits)

async function runScore() {
  const db = initSchema();
  const profileMd = fs.readFileSync(config.profilePath, 'utf8');
  const allJobs = getUnscoredJobs(db);

  // Pre-filter without LLM
  const jobs = allJobs.filter(passesKeywordFilter);
  const filtered = allJobs.length - jobs.length;

  // Insert zero scores for filtered jobs immediately
  for (const job of allJobs) {
    if (!passesKeywordFilter(job)) {
      insertScore(db, job.id, 0, {}, 'filtered: no crypto/forensics keywords');
    }
  }

  let scored = 0;
  let aboveThreshold = 0;

  for (let index = 0; index < jobs.length; index += BATCH_SIZE * CONCURRENT_BATCHES) {
    const chunk = jobs.slice(index, index + BATCH_SIZE * CONCURRENT_BATCHES);
    const batches = [];
    for (let b = 0; b < chunk.length; b += BATCH_SIZE) {
      batches.push(chunk.slice(b, b + BATCH_SIZE));
    }

    const batchResults = await Promise.all(batches.map(function (batch) {
      return scoreBatch(batch, profileMd).then(function (scores) {
        return batch.map(function (job, i) { return { job: job, result: scores[i] }; });
      });
    }));

    for (const entries of batchResults) {
      for (const { job, result } of entries) {
        insertScore(db, job.id, result.score, result.breakdown, result.reasoning);
        scored += 1;
        if (result.score >= config.scoreThreshold) aboveThreshold += 1;
      }
    }
  }

  console.log(`Scored ${scored} jobs (${filtered} pre-filtered). ${aboveThreshold} above threshold (>=${config.scoreThreshold.toFixed(1)}).`);
}

async function runDigest() {
  const db = initSchema();
  const jobs = getTopUnseen(db, config.scoreThreshold, 10);
  const date = new Date().toISOString().slice(0, 10);
  let message = `📊 Job Digest — ${date} · ${jobs.length} new matches\n\n`;

  for (const job of jobs) {
    message += `━━━━━━━━━━━━━━━\n${job.score}/10 — ${job.title}\n${job.company} · ${job.location || 'Unknown'}\n${job.reasoning || ''}\n${job.url}\n`;
  }

  await sendMessage(message);

  for (const job of jobs) {
    markSeen(db, job.id);
  }

  console.log(`Digest sent: ${jobs.length} jobs`);
}

async function runTop(limit) {
  const db = initSchema();
  const n = parseInt(limit, 10) || 20;
  const jobs = db.prepare(`
    SELECT j.*, s.score, s.reasoning
    FROM jobs j JOIN job_scores s ON s.job_id = j.id
    WHERE s.score >= ?
    ORDER BY s.score DESC LIMIT ?
  `).all(config.scoreThreshold, n);

  const date = new Date().toISOString().slice(0, 10);
  let message = `🏆 Top ${jobs.length} matches (all-time) — ${date}\n\n`;

  for (const job of jobs) {
    message += `━━━━━━━━━━━━━━━\n${job.score}/10 — ${job.title}\n${job.company} · ${job.location || 'Unknown'}\n${job.reasoning || ''}\n${job.url}\n`;
  }

  await sendMessage(message);
  console.log(`Top matches sent: ${jobs.length} jobs`);
}

async function runEval(jobUrl) {
  const profileMd = fs.readFileSync(config.profilePath, 'utf8');
  let description = '';

  if (jobUrl) {
    const response = await fetch(jobUrl);
    if (!response.ok) {
      throw new Error(`Failed to fetch URL: HTTP ${response.status}`);
    }
    description = await response.text();
  } else {
    description = await readStdin();
  }

  const result = await scoreJob({
    title: 'Ad-hoc evaluation',
    company: 'Unknown',
    location: '',
    description_raw: description,
  }, profileMd);

  console.log(JSON.stringify(result, null, 2));
}


async function main() {
  const command = process.argv[2];

  if (command === 'fetch') {
    await runFetch();
    return;
  }

  if (command === 'score') {
    await runScore();
    return;
  }

  if (command === 'digest') {
    await runDigest();
    return;
  }

  if (command === 'top') {
    await runTop(process.argv[3]);
    return;
  }

  if (command === 'eval') {
    await runEval(process.argv[3]);
    return;
  }

  console.error('Usage: node run.js <fetch|score|digest|eval> [arg]');
  process.exitCode = 1;
}

main().catch(function (error) {
  console.error(error.stack || error.message);
  process.exitCode = 1;
});
