// The lead (design/fair-unit-time.md): the bound of the next unit is the even share of what is left of the run budget.
const { fairUnitSeconds, FAIR_FLOOR, CPU_PER_WALL } = await import('../pr.mjs');
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`fair-unit-time: FAIL ${m}`); process.exit(1); } checks++; };
ok(fairUnitSeconds({ left: 2400, unitsLeft: 5, bound: 120, cpu: true }) === 120, 'a budget that holds every unit at the full bound: the full bound');
ok(fairUnitSeconds({ left: 2400, unitsLeft: 40, bound: 120, cpu: true }) === 2400 / (40 * CPU_PER_WALL), 'more units than the budget holds: the even share (20 s of wall for 40 units on 2,400 CPU s)');
ok(fairUnitSeconds({ left: 2400, unitsLeft: 400, bound: 120, cpu: true }) === FAIR_FLOOR, 'never under the floor');
ok(fairUnitSeconds({ left: 1200, unitsLeft: 30, bound: 120, cpu: false, jobs: 3 }) === 120, 'the wall clock with 3 units at once: 1,200 s hold 30 units at 120 s');
ok(fairUnitSeconds({ left: 600, unitsLeft: 30, bound: 120, cpu: false, jobs: 3 }) === 60, 'the wall clock, half the budget: half the bound');
ok(fairUnitSeconds({ left: 2000, unitsLeft: 2, bound: 120, cpu: true }) === 120, 'units that ended early leave their time: the last ones take the full bound');
ok(fairUnitSeconds({ left: -5, unitsLeft: 3, bound: 10, cpu: true }) === 10, 'a bound under the floor stays the bound');
console.log(`fair-unit-time: ${checks} checks pass`);
