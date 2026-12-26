const test = require('node:test'), assert = require('node:assert');
const createApp = require('../server/server'), repo = require('../server/repository');
const { report, toCsv } = require('../server/teacher_dashboard_service');

test('report totals and accuracy', () => {
  const [r] = report([{ id: 1, name: 'A' }], [{ child_id: 1, activity: 'Numeracy', correct: 8, mistakes: 2, points: 80, seconds: 60 }]);
  assert.deepStrictEqual([r.accuracy, r.points, r.minutes], [80, 80, 1]);
});
test('CSV blocks formula injection', () => assert.match(toCsv([{ name: '=1+1' }]), /"'=1\+1"/));
test('security, sync without duplicates, speed', async () => {
  const app = createApp(repo()).listen(0);
  try {
    const url = `http://localhost:${app.address().port}/api/`;
    const post = (p, body, headers) => fetch(url + p, { method: 'POST', headers, body: JSON.stringify(body) });
    assert.strictEqual((await fetch(url + 'dashboard')).status, 401);
    const { token } = await (await post('login', { username: 'teacher', password: 'demo123' })).json();
    const get = async () => (await fetch(url + 'dashboard', { headers: { Authorization: 'Bearer ' + token } })).json();
    const before = (await get()).students[0].sessions;
    const a = { id: '11111111-1111-1111-1111-111111111111', child_id: 1, activity: 'Literacy', correct: 9, mistakes: 1, seconds: 60, points: 90, done_at: new Date().toISOString() };
    for (let i = 0; i < 2; i++) assert.strictEqual((await post('attempts', a, { 'x-device-key': 'demo-tablet' })).status, 201);
    const start = performance.now();
    assert.strictEqual((await get()).students[0].sessions, before + 1);
    const ms = performance.now() - start;
    console.log(`dashboard response: ${ms.toFixed(1)} ms`);
    assert.ok(ms < 100);
  } finally { app.close(); }
});
