// Run with: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULTS, normalize, encodeState, decodeState, compute, makeFx, getPlace, placeIds, originIds,
  minPassCost, savingsTips, explore, distKm, CITY,
} from '../assets/js/model.js';
import { FALLBACK_RATES } from '../assets/js/data/rates.js';

const fx = makeFx(FALLBACK_RATES);
const ils = (usd) => fx.fromUSD(usd, 'ILS');
const EUR_ILS = fx.cross('EUR', 'ILS');
const line = (r, key) => r.lines.find((l) => l.key === key);
const near = (a, b, tol = 0.5) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('every place resolves and every destination computes to a finite, positive total', () => {
  for (const from of ['tlv', 'US', 'lon', 'BR']) {
    for (const id of placeIds()) {
      const r = compute(normalize({ from, to: id }), fx);
      assert.ok(r, `no result for ${from} → ${id}`);
      assert.ok(Number.isFinite(r.total) && r.total > 0, `bad total for ${from} → ${id}: ${r.total}`);
      for (const l of r.lines) assert.ok(Number.isFinite(l.usd) && l.usd >= 0, `bad line ${l.key} for ${id}`);
    }
  }
  for (const id of originIds()) assert.ok(getPlace(id), id);
});

test('Athens, 2 adults, 4 nights, Arkia, matches the original calculator (lodging aside)', () => {
  const s = normalize({ ...DEFAULTS, sy: 'own' });
  const r = compute(s, fx);
  near(ils(line(r, 'flight').usd), 1550 * 2);
  near(ils(line(r, 'carryon').usd), 85 * 2 * 2);
  near(ils(line(r, 'home').usd), 61 * 2);
  near(ils(line(r, 'airport').usd), 20 * 2 * EUR_ILS); // 3-day ticket covers the airport both ways
  near(ils(line(r, 'local').usd), 4.1 * 1 * 2 * EUR_ILS); // 4 days, 3 covered by the ticket
  near(ils(line(r, 'food').usd), 47 * 4 * 2 * EUR_ILS);
  near(ils(line(r, 'attractions').usd), (30 + 20) * 2 * EUR_ILS); // Acropolis + museum
  near(ils(line(r, 'insurance').usd), 8.75 * 5 * 2);
  near(ils(line(r, 'sim').usd), (25 + 2.5 * 5) * 2);
  assert.equal(line(r, 'lodging').usd, 0);
  assert.equal(line(r, 'citytax'), undefined);
  const total = ils(r.total);
  assert.ok(total > 5400 && total < 5800, `total ${total}`);
});

test('Air Haifa removes the trip to Ben Gurion; El Al Classic includes bags', () => {
  const r = compute(normalize({ fa: 'airhaifa', hm: 'taxi' }), fx);
  assert.equal(line(r, 'home'), undefined);
  assert.ok(r.haifa);
  const c = compute(normalize({ fa: 'elalc', ck: 2 }), fx);
  assert.equal(line(c, 'checked'), undefined);
  assert.equal(line(c, 'carryon'), undefined);
});

test('month factor follows the season; weekend and last-minute cost more', () => {
  const base = compute(normalize({}), fx);
  const nov = compute(normalize({ m: 11 }), fx);
  const wk = compute(normalize({ wk: 1 }), fx);
  const late = compute(normalize({ fl: 2 }), fx);
  assert.ok(line(nov, 'flight').usd < line(base, 'flight').usd);
  near(line(wk, 'flight').usd, line(base, 'flight').usd * 1.12, 0.01);
  near(ils(line(late, 'flight').usd), 2100 * 2);
});

test('kids, infants, seniors', () => {
  const r = compute(normalize({ ad: 2, kd: 2, in: 1, sn: 0 }), fx);
  const per = line(r, 'flight').unit;
  near(line(r, 'flight').usd, per * 4 + per * 0.1);
  const a = compute(normalize({ ad: 2 }), fx);
  near(line(r, 'food').usd, line(a, 'food').usd * (2 + 2 * 0.7) / 2, 0.01);
  const sr = compute(normalize({ ad: 0, sn: 2 }), fx);
  near(line(sr, 'insurance').usd, line(a, 'insurance').usd * 2.2, 0.01);
});

test('overrides in any currency', () => {
  const r = compute(normalize({ fo: { v: 300, c: 'EUR' } }), fx);
  near(line(r, 'flight').usd, fx.toUSD(300, 'EUR') * 2, 0.01);
  assert.ok(line(r, 'flight').overridden);
  const sy = compute(normalize({ sy: 'budget', syo: { v: 100, c: 'USD' } }), fx);
  near(line(sy, 'lodging').usd, 100 * 1 * 4);
});

test('exchange-rate overrides', () => {
  const custom = makeFx(FALLBACK_RATES, { EUR: ['ILS', 4] });
  near(custom.cross('EUR', 'ILS'), 4, 1e-9);
  near(custom.toUSD(100, 'EUR'), 400 / FALLBACK_RATES.ILS, 1e-9);
});

test('cheapest mix of transport passes', () => {
  assert.equal(minPassCost(4.1, [[5, 8.2]], 4), 8.2);
  near(minPassCost(4.1, [[5, 8.2]], 7), 8.2 + 8.2, 1e-9);
  near(minPassCost(10, [[1, 25], [3, 45], [7, 65]], 2), 20, 1e-9);
  assert.equal(minPassCost(3, [], 0), 0);
});

test('no flight for a trip inside the same city or a short hop', () => {
  const r = compute(normalize({ from: 'tlv', to: 'jrs' }), fx);
  assert.ok(r.flight.none);
  assert.equal(line(r, 'flight'), undefined);
  assert.equal(line(r, 'home'), undefined);
  assert.ok(line(r, 'ground'));
  assert.ok(distKm(CITY.tlv.ll, CITY.jrs.ll) < 250);
});

test('custom attractions and expenses', () => {
  const s = normalize({
    ca: { ath: [{ n: 'Cooking class', a: 50, k: 25, c: 'EUR' }] },
    cx: [{ n: 'Gifts', v: 100, c: 'USD', u: 'g' }, { n: 'Coffee', v: 3, c: 'USD', u: 'pd' }],
    at: { ath: [] }, bf: 10,
  });
  const r = compute(s, fx);
  near(line(r, 'attractions').usd, fx.toUSD(50, 'EUR') * 2, 0.01);
  const custom = r.lines.filter((l) => l.key === 'custom');
  assert.equal(custom.length, 2);
  near(custom[1].usd, 3 * 2 * 4, 0.01);
  near(line(r, 'buffer').usd, r.subtotal * 0.1, 0.01);
});

test('settings survive a share link and bad input is cleaned', () => {
  const s = normalize({ to: 'tyo', ad: 3, kd: 1, at: { tyo: ['a', 'b'] }, fo: { v: 999, c: 'JPY' } });
  assert.deepEqual(decodeState(encodeState(s)), s);
  const bad = normalize({ to: 'XX', ad: -4, n: 'x', cur: 'XXX', fo: { v: 'abc', c: 'EUR' }, cx: 'no' });
  assert.equal(bad.to, DEFAULTS.to);
  assert.equal(bad.ad, 1);
  assert.equal(bad.n, DEFAULTS.n);
  assert.equal(bad.cur, DEFAULTS.cur);
  assert.equal(bad.fo, null);
  assert.deepEqual(bad.cx, []);
  assert.equal(decodeState('%%%'), null);
});

test('ways to save are real savings, largest first', () => {
  const s = normalize({ sy: 'upscale', hm: 'taxi', fl: 2, wk: 1, lt: 'taxi' });
  const base = compute(s, fx);
  const tips = savingsTips(s, fx, base);
  assert.ok(tips.length > 0 && tips.length <= 4);
  for (const t of tips) {
    const r = compute({ ...s, ...t.patch }, fx);
    near(base.total - r.total, t.save, 0.01);
    assert.ok(t.save > 0);
  }
  for (let i = 1; i < tips.length; i++) assert.ok(tips[i - 1].save >= tips[i].save);
});

test('explore ranks every destination with a style', () => {
  const s = normalize({});
  const all = placeIds().length;
  for (const style of ['budget', 'standard', 'comfort']) {
    const rows = explore(s, style, fx);
    assert.equal(rows.length, all - 1); // everything but the origin
    for (const r of rows) assert.ok(Number.isFinite(r.total) && r.total > 0 && r.fly >= 0 && r.ground > 0, r.id);
  }
  const b = explore(s, 'budget', fx, ['ath'])[0];
  const c = explore(s, 'comfort', fx, ['ath'])[0];
  assert.ok(b.total < c.total);
});
