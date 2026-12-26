// Business layer: pure functions, no HTTP or SQL.
const sum = (list, key) => list.reduce((n, a) => n + a[key], 0);
const accuracy = list => {
  const total = sum(list, 'correct') + sum(list, 'mistakes');
  return total ? Math.round(100 * sum(list, 'correct') / total) : 0;
};
function report(children, attempts) {
  return children.map(c => {
    const own = attempts.filter(a => a.child_id === c.id).sort((a, b) => new Date(a.done_at) - new Date(b.done_at));
    const activities = [...new Set(own.map(a => a.activity))].sort().map(name => {
      const list = own.filter(a => a.activity === name);
      return { name, accuracy: accuracy(list), mistakes: sum(list, 'mistakes') };
    });
    return { id: c.id, name: c.name, sessions: own.length, accuracy: accuracy(own), mistakes: sum(own, 'mistakes'),
      points: sum(own, 'points'), minutes: Math.round(sum(own, 'seconds') / 60), activities };
  });
}
function toCsv(rows) {
  const cell = v => '"' + String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""') + '"'; // blocks spreadsheet formulas
  const keys = ['name', 'sessions', 'accuracy', 'mistakes', 'points', 'minutes'];
  return [keys, ...rows.map(r => keys.map(k => r[k]))].map(r => r.map(cell).join(',')).join('\r\n');
}
module.exports = { report, toCsv };
