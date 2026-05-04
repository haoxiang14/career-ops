
const { initSchema } = require('./db');
const db = initSchema();
const total = db.prepare('SELECT COUNT(*) as c FROM job_scores').get();
const high6 = db.prepare('SELECT COUNT(*) as c FROM job_scores WHERE score >= 6.2').get();
const high7 = db.prepare('SELECT COUNT(*) as c FROM job_scores WHERE score >= 7.0').get();
const top = db.prepare('SELECT j.title, j.company, s.score FROM job_scores s JOIN jobs j ON s.job_id = j.id ORDER BY s.score DESC LIMIT 5').all();
console.log('Total scored:', total.c);
console.log('Scored >= 6.2:', high6.c);
console.log('Scored >= 7.0:', high7.c);
console.log('---');
top.forEach(r => console.log(r.score.toFixed(1), '|', r.title, '@', r.company));
