const { initSchema } = require('./db');
const db = initSchema();
const rows = db.prepare('SELECT j.title, j.company, j.location, s.score FROM job_scores s JOIN jobs j ON s.job_id=j.id WHERE s.score >= 6.2 ORDER BY s.score DESC LIMIT 5').all();
rows.forEach(r => console.log(r.score, '|', r.title, '|', r.company, '|', r.location));
const remaining = db.prepare('SELECT COUNT(*) as c FROM jobs j LEFT JOIN job_scores s ON s.job_id=j.id WHERE s.job_id IS NULL').get();
console.log('Remaining unscored:', remaining.c);
