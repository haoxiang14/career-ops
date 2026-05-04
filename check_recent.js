const { getDb } = require('./db.js');
const db = getDb();
const recent = db.prepare("SELECT source, COUNT(*) as count FROM jobs WHERE created_at > datetime('now', '-1 hour') GROUP BY source").all();
console.log('New jobs by source (last hour):');
recent.forEach(r => console.log('  ' + r.source + ': ' + r.count));
console.log('Total new:', recent.reduce((a, b) => a + b.count, 0));
