// Data layer: the only file that knows where data is stored.
function memory() {
  const { data } = require('../db/seed');
  const d = structuredClone(data);
  return {
    teacher: async u => d.teachers.find(t => t.username === u),
    children: async () => d.children,
    attempts: async () => d.attempts,
    plans: async () => d.lesson_plans,
    addPlan: async p => d.lesson_plans.push(p),
    addAttempt: async a => { if (!d.attempts.some(x => x.id === a.id)) d.attempts.push(a); }
  };
}
function postgres(url) {
  const { Pool } = require('pg');
  const db = new Pool({ connectionString: url });
  const q = async (sql, args) => (await db.query(sql, args)).rows;
  return {
    teacher: async u => (await q('SELECT * FROM teachers WHERE username=$1', [u]))[0],
    children: () => q('SELECT * FROM children ORDER BY id'),
    attempts: () => q('SELECT * FROM attempts'),
    plans: () => q("SELECT child_id, activity, to_char(lesson_date,'YYYY-MM-DD') AS lesson_date FROM lesson_plans ORDER BY lesson_date"),
    addPlan: p => q('INSERT INTO lesson_plans (child_id,activity,lesson_date) VALUES ($1,$2,$3)', [p.child_id, p.activity, p.lesson_date]),
    addAttempt: a => q('INSERT INTO attempts VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (id) DO NOTHING',
      [a.id, a.child_id, a.activity, a.correct, a.mistakes, a.seconds, a.points, a.done_at])
  };
}
module.exports = url => url ? postgres(url) : memory();
