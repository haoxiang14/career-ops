// Uses Node 22 built-in SQLite (no native deps needed)
// Suppress the experimental warning
process.env.NODE_NO_WARNINGS = '1';

const { DatabaseSync } = require('node:sqlite');
const config = require('./config');

let dbInstance;

function getDb() {
  if (!dbInstance) {
    dbInstance = new DatabaseSync(config.dbPath);
    dbInstance.exec('PRAGMA journal_mode = WAL');
    dbInstance.exec('PRAGMA busy_timeout = 5000');
  }
  return dbInstance;
}

function initSchema() {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      company TEXT NOT NULL,
      location TEXT,
      url TEXT NOT NULL,
      salary_min INTEGER,
      salary_max INTEGER,
      currency TEXT,
      posted_at TEXT,
      description_raw TEXT,
      source TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS job_scores (
      job_id TEXT PRIMARY KEY REFERENCES jobs(id),
      score REAL,
      breakdown TEXT,
      reasoning TEXT,
      scored_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS job_pipeline (
      job_id TEXT PRIMARY KEY REFERENCES jobs(id),
      seen_at TEXT,
      status TEXT DEFAULT 'new',
      cv_path TEXT,
      notes TEXT,
      updated_at TEXT DEFAULT (datetime('now'))
    );
  `);
  return db;
}

function upsertJob(db, job) {
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO jobs (
      id, title, company, location, url, salary_min, salary_max, currency,
      posted_at, description_raw, source
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  return stmt.run(
    job.id, job.title, job.company, job.location || null,
    job.url, job.salary_min || null, job.salary_max || null,
    job.currency || null, job.posted_at || null,
    job.description_raw || null, job.source || null
  );
}

function getUnscoredJobs(db) {
  const stmt = db.prepare(`
    SELECT j.*
    FROM jobs j
    LEFT JOIN job_scores s ON s.job_id = j.id
    WHERE s.job_id IS NULL
    ORDER BY j.created_at DESC
  `);
  return stmt.all();
}

function insertScore(db, jobId, score, breakdown, reasoning) {
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO job_scores (job_id, score, breakdown, reasoning, scored_at)
    VALUES (?, ?, ?, ?, datetime('now'))
  `);
  return stmt.run(jobId, score, JSON.stringify(breakdown || {}), reasoning);
}

function getTopUnseen(db, threshold, limit) {
  const stmt = db.prepare(`
    SELECT j.*, s.score, s.breakdown, s.reasoning, p.status, p.seen_at, p.cv_path
    FROM jobs j
    JOIN job_scores s ON s.job_id = j.id
    LEFT JOIN job_pipeline p ON p.job_id = j.id
    WHERE s.score >= ?
      AND (p.seen_at IS NULL OR p.job_id IS NULL)
    ORDER BY s.score DESC, j.created_at DESC
    LIMIT ?
  `);
  return stmt.all(threshold, limit || 10);
}

function markSeen(db, jobId) {
  const existing = db.prepare(`SELECT notes, cv_path, status FROM job_pipeline WHERE job_id = ?`).get(jobId);
  if (existing) {
    db.prepare(`
      UPDATE job_pipeline SET seen_at = datetime('now'), updated_at = datetime('now') WHERE job_id = ?
    `).run(jobId);
  } else {
    db.prepare(`
      INSERT INTO job_pipeline (job_id, seen_at, status, cv_path, notes, updated_at)
      VALUES (?, datetime('now'), 'new', NULL, NULL, datetime('now'))
    `).run(jobId);
  }
}

function updatePipelineStatus(db, jobId, status, cvPath) {
  const existing = db.prepare(`SELECT seen_at FROM job_pipeline WHERE job_id = ?`).get(jobId);
  if (existing) {
    db.prepare(`
      UPDATE job_pipeline SET status = ?, cv_path = ?, updated_at = datetime('now') WHERE job_id = ?
    `).run(status, cvPath || null, jobId);
  } else {
    db.prepare(`
      INSERT INTO job_pipeline (job_id, seen_at, status, cv_path, notes, updated_at)
      VALUES (?, NULL, ?, ?, NULL, datetime('now'))
    `).run(jobId, status || 'new', cvPath || null);
  }
}

module.exports = {
  getDb,
  initSchema,
  upsertJob,
  getUnscoredJobs,
  insertScore,
  getTopUnseen,
  markSeen,
  updatePipelineStatus,
};
