const http = require('node:http'), fs = require('node:fs'), { randomUUID } = require('node:crypto');
const { hash } = require('../db/seed');
const { report, toCsv } = require('./teacher_dashboard_service');

function createApp(repo) {
  const sessions = new Map(); // token -> expiry time
  return http.createServer(async (req, res) => {
    const start = performance.now();
    const send = (code, body, type = 'application/json') => {
      res.writeHead(code, { 'Content-Type': type + '; charset=utf-8', 'Server-Timing': `app;dur=${(performance.now() - start).toFixed(1)}` });
      res.end(type === 'application/json' ? JSON.stringify(body) : body);
    };
    try {
      const route = req.method + ' ' + req.url;
      if (route === 'GET /') return send(200, fs.readFileSync(__dirname + '/../client/index.html'), 'text/html');
      let raw = '';
      for await (const chunk of req) { raw += chunk; if (raw.length > 1e4) return send(413, { error: 'Too large' }); }
      let body;
      try { body = JSON.parse(raw || '{}') || {}; } catch { return send(400, { error: 'Bad JSON' }); }

      if (route === 'POST /api/login') {
        const t = await repo.teacher(String(body.username));
        if (!t || t.password_hash !== hash(String(body.password))) return send(401, { error: 'Wrong username or password' });
        const token = randomUUID();
        sessions.set(token, Date.now() + 36e5);
        return send(200, { token });
      }
      // Integration point for Member 4's sync worker (device key stands in for child auth)
      if (route === 'POST /api/attempts') {
        if (req.headers['x-device-key'] !== (process.env.DEVICE_KEY || 'demo-tablet')) return send(401, { error: 'Unknown device' });
        const ok = /^[0-9a-f-]{36}$/i.test(body.id) && typeof body.activity === 'string' && !isNaN(Date.parse(body.done_at))
          && ['child_id', 'correct', 'mistakes', 'seconds', 'points'].every(k => Number.isInteger(body[k]) && body[k] >= 0)
          && (await repo.children()).some(c => c.id === body.child_id);
        if (!ok) return send(400, { error: 'Invalid attempt' });
        await repo.addAttempt(body);
        return send(201, { saved: body.id });
      }
      // Everything below is teacher-only
      const token = (req.headers.authorization || '').replace('Bearer ', '');
      if (!(sessions.get(token) > Date.now())) return send(401, { error: 'Please log in' });
      const children = await repo.children();
      if (route === 'GET /api/dashboard')
        return send(200, { students: report(children, await repo.attempts()), plans: await repo.plans() });
      if (route === 'GET /api/report.csv') return send(200, toCsv(report(children, await repo.attempts())), 'text/csv');
      if (route === 'POST /api/plans') {
        const { child_id, activity, lesson_date } = body;
        if (!children.some(c => c.id === child_id) || !activity || !/^\d{4}-\d\d-\d\d$/.test(lesson_date))
          return send(400, { error: 'Choose a student, activity and date' });
        await repo.addPlan({ child_id, activity: String(activity).slice(0, 60), lesson_date });
        return send(201, { ok: true });
      }
      send(404, { error: 'Not found' });
    } catch (e) { console.error(e); send(500, { error: 'Server error' }); }
  });
}
module.exports = createApp;
if (require.main === module)
  createApp(require('./repository')(process.env.DATABASE_URL))
    .listen(3000, () => console.log('http://localhost:3000 (' + (process.env.DATABASE_URL ? 'PostgreSQL' : 'in-memory demo') + ')'));
