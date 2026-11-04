// lane w9cl: a for-in over a parameter a JavaScript unit declares no type for (design/w9cl-untyped-js-parameter.md)

// the keys of scores are read as day numbers
function byDay(scores) {
  const days = [];
  for (const k in scores) {
    const d = parseInt(k, 10);
    if (Number.isNaN(d)) continue;
    days.push(d);
  }
  return days;
}

// a sheet's keys name a column and a kind; a column whose kind ends in `#list` holds a dictionary of amounts by key text
function totals(sheet) {
  const out = {};
  if (!sheet || typeof sheet !== 'object') return out;
  for (const key in sheet) {
    if (key === 'meta') continue;
    const m = /^(\w+):(.+)$/.exec(key);
    if (!m) continue;
    const cell = sheet[key];
    if (m[2].endsWith('#list') && typeof cell === 'object') {
      let n = 0;
      for (const amount in cell) n += parseFloat(amount) || 0;
      out[m[1]] = n;
    } else {
      out[m[1]] = cell.trim();
    }
  }
  return out;
}

module.exports = { byDay, totals };
