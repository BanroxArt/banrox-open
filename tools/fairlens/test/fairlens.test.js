import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCSV, analyze, smd, normalCdf, twoProportionZ } from '../src/index.js';

const near = (a, b, tol = 1e-4) => assert.ok(Math.abs(a - b) < tol, `${a} != ${b}`);

function rows(group, approved, denied) {
  return [
    ...Array.from({ length: approved }, () => ({ group, approved: 'approved' })),
    ...Array.from({ length: denied }, () => ({ group, approved: 'denied' })),
  ];
}

test('CSV parser handles quotes, commas and CRLF', () => {
  const r = parseCSV('group,approved,note\r\n"A, west",1,"said ""ok"""\r\nB,0,\r\n');
  assert.deepEqual(r, [{ group: 'A, west', approved: '1', note: 'said "ok"' }, { group: 'B', approved: '0', note: '' }]);
});

test('normal CDF matches table values', () => {
  near(normalCdf(1.96), 0.9750021, 1e-6);
  near(normalCdf(0), 0.5, 1e-9);
  near(normalCdf(-1), 0.1586553, 1e-6);
});

test('approval rates, AIR, denial gap and z-test (hand-checked)', () => {
  // A: 40/50 = 0.80, B: 24/40 = 0.60. AIR = 0.75. Denial gap = 40% - 20% = 20 pts.
  // Pooled p = 64/90; se = sqrt(p(1-p)(1/40+1/50)) = 0.0961479; z = -0.2/se = -2.0801; p ~= 0.0375.
  const res = analyze([...rows('A', 40, 10), ...rows('B', 24, 16)]);
  assert.equal(res.reference, 'A');
  const b = res.groups.find((g) => g.group === 'B');
  near(b.approvalRate, 0.6);
  near(b.air, 0.75);
  assert.equal(b.belowThreshold, true);
  near(b.denialGapPts, 20);
  near(b.z, -2.0801, 1e-3);
  near(b.p, 0.0375, 1e-3);
  assert.ok(res.warnings.some((w) => /B: adverse impact ratio below 0.8/.test(w)));
});

test('AIR exactly 0.8 is not flagged; explicit reference group is used', () => {
  const res = analyze([...rows('X', 8, 2), ...rows('Y', 32, 8), ...rows('Z', 20, 20)], { reference: 'Y', minN: 10 });
  const x = res.groups.find((g) => g.group === 'X');
  near(x.air, 1);
  const z = res.groups.find((g) => g.group === 'Z');
  near(z.air, 0.5 / 0.8);
  assert.equal(z.belowThreshold, true);
  const ok = analyze([...rows('P', 50, 50), ...rows('Q', 40, 60)], { minN: 10 });
  near(ok.groups.find((g) => g.group === 'Q').air, 0.8);
  assert.equal(ok.groups.find((g) => g.group === 'Q').belowThreshold, false);
});

test('small samples are warned about', () => {
  const res = analyze([...rows('A', 12, 3), ...rows('B', 2, 6)]);
  assert.ok(res.warnings.some((w) => /A: small sample/.test(w)));
  assert.ok(res.warnings.some((w) => /B: fewer than 5/.test(w)));
});

test('standardized mean difference uses pooled sample SD', () => {
  // means 3 and 4; variances 2.5 and 4; pooled = sqrt((4*2.5 + 2*4)/6) = sqrt(3)
  near(smd([1, 2, 3, 4, 5], [2, 4, 6]), -1 / Math.sqrt(3), 1e-12);
  const data = [1, 2, 3, 4, 5].map((s) => ({ g: 'L', y: '1', s: String(s) }))
    .concat([2, 4, 6].map((s) => ({ g: 'M', y: '1', s: String(s) })), [{ g: 'M', y: '0', s: '' }]);
  const res = analyze(data, { group: 'g', outcome: 'y', score: 's', minN: 1 });
  near(res.groups.find((g) => g.group === 'M').smd, 1 / Math.sqrt(3), 1e-12);
});

test('rejects bad outcome values and single-group input', () => {
  assert.throws(() => analyze([{ group: 'A', approved: 'maybe' }, { group: 'B', approved: '1' }]), /row 2/);
  assert.throws(() => analyze(rows('A', 3, 3)), /two groups/);
  assert.equal(twoProportionZ(5, 5, 5, 5).p, 1);
});
