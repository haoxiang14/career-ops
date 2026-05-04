const { initSchema } = require('./db');
const db = initSchema();
const high = db.prepare('SELECT COUNT(*) as c FROM job_scores WHERE score >= 6.2').get();
console.log('Scores >= 6.2:', high.c);
const high7 = db.prepare('SELECT COUNT(*) as c FROM job_scores WHERE score >= 7.0').get();
console.log('Scores >= 7.0:', high7.c);
const remaining = db.prepare('SELECT COUNT(*) as c FROM jobs j LEFT JOIN job_scores s ON s.job_id=j.id WHERE s.job_id IS NULL').get();
console.log('Remaining unscored:', remaining.c);
// Show top recent scores
const top = db.prepare('SELECT j.title, j.company, s.score FROM job_scores s JOIN jobs j ON s.job_id=j.id ORDER BY s.score DESC LIMIT 10').all();
console.log('\nTop 10 scores:');
top.forEach(r => console.log(`  ${r.score.toFixed(1)} - ${r.title} @ ${r.company}`));
