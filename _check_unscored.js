
const { initSchema } = require('./db');
const db = initSchema();
const r = db.prepare('SELECT COUNT(*) as c FROM jobs j LEFT JOIN job_scores s ON s.job_id=j.id WHERE s.job_id IS NULL').get();
console.log('Unscored:', r.c);

