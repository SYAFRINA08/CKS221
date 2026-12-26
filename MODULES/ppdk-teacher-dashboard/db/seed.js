const { randomUUID, scryptSync } = require('node:crypto');
const hash = p => scryptSync(p, 'ppdk-demo-salt', 32).toString('hex'); // demo salt only
const ACTIVITIES = ['Literacy', 'Numeracy', 'Cognitive', 'Communication'];
const data = {
  teachers: [{ id: 1, username: 'teacher', password_hash: hash('demo123') }],
  children: ['Aiman', 'Mei Ling', 'Kavitha'].map((name, i) => ({ id: i + 1, name })),
  attempts: [], lesson_plans: []
};
for (const c of data.children)
  for (let d = 0; d < 12; d++) {
    const mistakes = (c.id + d) % 4 + (d < 6 ? 0 : 1); // older sessions (d >= 6) have more mistakes
    data.attempts.push({ id: randomUUID(), child_id: c.id, activity: ACTIVITIES[d % 4],
      correct: 10 - mistakes, mistakes, seconds: 90 + d * 5, points: (10 - mistakes) * 10,
      done_at: new Date(Date.now() - d * 864e5).toISOString() });
  }
module.exports = { data, hash };

if (require.main === module) (async () => {
  const { Client } = require('pg');
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  await db.query(require('node:fs').readFileSync(__dirname + '/schema.sql', 'utf8'));
  for (const table of ['teachers', 'children', 'attempts'])
    for (const row of data[table]) {
      const cols = Object.keys(row).filter(k => !(k === 'id' && table !== 'attempts'));
      await db.query(`INSERT INTO ${table} (${cols}) VALUES (${cols.map((_, i) => '$' + (i + 1))})`, cols.map(k => row[k]));
    }
  await db.end();
  console.log('Database seeded');
})().catch(e => { console.error(e.message); process.exit(1); });
