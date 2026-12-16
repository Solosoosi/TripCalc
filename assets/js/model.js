// Trip cost engine. Pure functions, no DOM: the page and the tests both use it.
// Every amount it returns is in US dollars; the page converts for display.
import { COUNTRIES, LIMITED_FLIGHTS } from './data/countries.js';
import { CITIES } from './data/cities.js';
import { FALLBACK_RATES } from './data/rates.js';
import * as P from './data/presets.js';

export const CITY = Object.fromEntries(CITIES.map((c) => [c.id, c]));
const COUNTRIES_WITH_CITIES = new Set(CITIES.map((c) => c.cc));

export const GROUPS = ['fly', 'stay', 'food', 'move', 'see', 'ess', 'more'];
export const STAY_TYPES = ['own', 'hostel', 'budget', 'mid', 'upscale', 'apt'];
const STAY_TAX_FACTOR = { hostel: 0.5, budget: 0.7, mid: 1, upscale: 1.6, apt: 1 };
const KID_FOOD = 0.7;
const KID_FARE = 0.5; // public transport, airport trains

// ───────── places ─────────
export function placeIds() {
  return [...CITIES.map((c) => c.id), ...Object.keys(COUNTRIES).filter((cc) => !COUNTRIES_WITH_CITIES.has(cc))];
}
export function originIds() {
  return [...CITIES.map((c) => c.id), ...Object.keys(COUNTRIES)];
}

function seasonFor(reg, lat) {
  if (reg === 'eu') return lat < 45 ? 'med' : 'eu';
  if (Math.abs(lat) < 23.5) return lat >= 0 ? 'trop' : 'trop_s';
  if (lat <= -23.5) return 'south';
  if (reg === 'me' || reg === 'af') return lat >= 33.5 ? 'med' : 'desert';
  if (reg === 'as') return 'asia_n';
  return 'eu';
}

const placeCache = new Map();
export function getPlace(id) {
  if (placeCache.has(id)) return placeCache.get(id);
  let p = null;
  const c = CITY[id];
  if (c) {
    const k = COUNTRIES[c.cc];
    p = {
      id, kind: 'city', cc: c.cc, en: c.en, he: c.he, iata: c.iata, ll: c.ll, reg: k.reg, pl: c.pl ?? k.pl,
      pcur: c.cur || k.cur, lcur: k.cur, season: c.season || seasonFor(k.reg, c.ll[0]),
      food: c.food, stay: c.stay, tr: { passes: [], ...c.tr }, car: c.car ?? Math.max(25, 55 * k.pl / 100),
      tt: c.tt || 0, ttp: c.ttp || 0, stx: c.stx || 0, visa: c.visa || null,
      ap: c.ap.map(([kind, price, per, o = {}]) => ({ kind, p: price, per, cap: o.cap || 4, rt: !!o.rt, cov: o.cov || 0, en: o.en, he: o.he })),
      att: c.att.map(([aid, en, he, a, kk, cat, on, o]) => ({ id: aid, en, he, a, k: kk, cat, on: !!on, g: o?.g || 0 })),
      generic: false,
    };
  } else if (COUNTRIES[id]) {
    const k = COUNTRIES[id];
    const s = k.pl / 100;
    const ts = Math.max(0.45, s);
    p = {
      id, kind: 'country', cc: id, en: k.city, he: null, iata: k.iata, ll: k.ll, reg: k.reg, pl: k.pl,
      pcur: 'USD', lcur: k.cur, season: seasonFor(k.reg, k.ll[0]),
      food: [Math.max(10, 38 * s), Math.max(18, 75 * s), Math.max(35, 150 * s)],
      stay: [Math.max(8, 38 * s), Math.max(20, 95 * s), Math.max(40, 170 * s), Math.max(90, 330 * s), Math.max(35, 150 * s)],
      tr: { one: Math.max(0.4, 2.5 * s), day: Math.max(1.5, 8 * s), taxi: Math.max(12, 40 * s), passes: [] },
      car: Math.max(25, 55 * s), tt: 0, ttp: 0, stx: 0, visa: null,
      ap: [{ kind: 'bus', p: Math.max(1, 7 * s), per: 'p', cap: 4, rt: false, cov: 0 },
           { kind: 'taxi', p: Math.max(10, 50 * s), per: 'v', cap: 4, rt: false, cov: 0 }],
      att: P.GENERIC_ATT.map(([aid, en, he, a, kk, cat, on]) => ({ id: aid, en, he, a: round1(a * ts), k: round1(kk * ts), cat, on: !!on, g: 0 })),
      generic: true,
    };
  }
  if (p) {
    p.limited = LIMITED_FLIGHTS.has(p.cc);
    p.elsewhere = p.kind === 'country' && COUNTRIES_WITH_CITIES.has(p.cc);
    placeCache.set(id, p);
  }
  return p;
}
const round1 = (x) => Math.round(x * 10) / 10;

export function distKm([la1, lo1], [la2, lo2]) {
  const r = Math.PI / 180;
  const a = Math.sin(((la2 - la1) * r) / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(((lo2 - lo1) * r) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
}

// ───────── dates ─────────
export function addDays(iso, n) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const weekday = (iso) => new Date(iso + 'T00:00:00Z').getUTCDay();
const isWeekendDeparture = (iso) => [0, 4, 5, 6].includes(weekday(iso)); // Thursday to Sunday
export const validDate = (x) => typeof x === 'string' && /^20[2-4]\d-[01]\d-[0-3]\d$/.test(x) && !Number.isNaN(Date.parse(x + 'T00:00:00Z'));

// The settings that follow from a departure date: month and weekend flag.
export function withDate(dd) {
  if (!validDate(dd)) return { dd: null };
  return { dd, m: +dd.slice(5, 7), wk: isWeekendDeparture(dd) ? 1 : 0 };
}

// Hebrew calendar position as month * 100 + day, months counted from Tishri.
const HEB_MONTHS = { Tishri: 1, Heshvan: 2, Kislev: 3, Tevet: 4, Shevat: 5, 'Adar I': 6, Adar: 7, 'Adar II': 7, Nisan: 8, Iyar: 9, Sivan: 10, Tamuz: 11, Av: 12, Elul: 13 };
let hebFmt = null;
function hebrewKey(iso) {
  try {
    hebFmt ||= new Intl.DateTimeFormat('en-u-ca-hebrew', { day: 'numeric', month: 'long', timeZone: 'UTC' });
    const parts = hebFmt.formatToParts(new Date(iso + 'T00:00:00Z'));
    const m = HEB_MONTHS[parts.find((x) => x.type === 'month')?.value];
    const d = +parts.find((x) => x.type === 'day')?.value;
    return m && d ? m * 100 + d : null;
  } catch {
    return null;
  }
}
// The Israeli holiday period a date falls in, if any.
export function holidayAt(iso) {
  const x = hebrewKey(iso);
  if (x == null) return null;
  for (const h of P.IL_HOLIDAYS) {
    const a = HEB_MONTHS[h.from[0]] * 100 + h.from[1];
    const b = HEB_MONTHS[h.to[0]] * 100 + h.to[1];
    if (a <= b ? x >= a && x <= b : x >= a || x <= b) return h;
  }
  return null;
}
// Departure and return dates, weekday, holidays and days until departure.
export function tripDates(s, today = null) {
  if (!s.dd) return null;
  const ret = addDays(s.dd, s.n);
  const hols = [holidayAt(s.dd), holidayAt(ret)].filter(Boolean);
  const hol = hols.sort((a, b) => b.f - a.f)[0] || null;
  const lead = today ? Math.round((Date.parse(s.dd) - Date.parse(today)) / 864e5) : null;
  return { dep: s.dd, ret, dow: weekday(s.dd), retDow: weekday(ret), hol, lead };
}

// Destinations that are restricted or closed to travellers from a given origin country.
export function restricted(fromCc, toCc) {
  return fromCc !== toCc && !!P.RESTRICTED[fromCc]?.includes(toCc);
}

// ───────── currency ─────────
// rates: units per USD. overrides: { CUR: [quoteCur, value] } meaning 1 CUR = value quoteCur.
export function makeFx(rates = FALLBACK_RATES, overrides = {}) {
  const base = (c) => rates[c] ?? FALLBACK_RATES[c] ?? null;
  const rate = (c) => {
    const o = overrides[c];
    if (o && o[1] > 0 && base(o[0])) return base(o[0]) / o[1];
    return base(c) ?? 1;
  };
  return {
    rate,
    toUSD: (amount, cur) => (amount || 0) / rate(cur),
    fromUSD: (usd, cur) => usd * rate(cur),
    // value of one unit of `a` expressed in `b`
    cross: (a, b) => rate(b) / rate(a),
  };
}
const ov = (o, fx) => (o && o.v !== '' && o.v != null && isFinite(o.v) ? fx.toUSD(+o.v, o.c) : null);

// ───────── trip settings ─────────
// Short keys keep share links short. Money overrides are {v: amount, c: currency}.
export const DEFAULTS = {
  v: 1, from: 'tlv', to: 'ath', ad: 2, sn: 0, kd: 0, in: 0, n: 4, m: 7,
  fa: null, fl: 1, cb: 'eco', wk: 0, co: 1, ck: 0, st: 0, fo: null,
  hm: 'train', hc: 1, ho: null, ap: 0, apo: null, lt: 'pt', lto: null, cr: 0, cro: null,
  sy: 'mid', rm: null, syo: null, tx: 1, fd: 1, fdo: null, nl: 0, at: {}, ca: {},
  ins: 'basic', inso: null, sim: 'esim', ln: null, simo: null, vo: null, sh: null, cx: [], bf: 0,
  budget: null, cur: 'ILS',
  dd: null, cf: null, tp: 1, af: 1, pe: 0, peo: null, ls: 0, sk: 0,
};
export const HOME_MODES = ['train', 'park', 'valet', 'taxi', 'ride'];
export const LOCAL_MODES = ['pt', 'walk', 'taxi', 'none'];
export const CUSTOM_UNITS = ['g', 'p', 'd', 'pd'];
const MONEY_KEYS = ['fo', 'ho', 'apo', 'lto', 'cro', 'syo', 'fdo', 'inso', 'simo', 'vo', 'sh', 'budget', 'peo'];
const isCur = (c) => typeof c === 'string' && c in FALLBACK_RATES;
const num = (x) => (x === '' || x == null ? NaN : +x);
const str = (x, max = 60) => (typeof x === 'string' ? x.slice(0, max) : '');

// Any city or country can be a destination. A country that also has city data means
// "elsewhere in that country", estimated from its price level.
export function isDestination(id) {
  return !!CITY[id] || !!COUNTRIES[id];
}
export const hasCities = (cc) => COUNTRIES_WITH_CITIES.has(cc);

// Turn anything (saved data, a shared link) into a valid settings object.
export function normalize(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const d = DEFAULTS;
  const has = (k) => r[k] !== undefined && r[k] !== null;
  const int = (k, lo, hi, def = d[k]) => {
    const x = Math.round(num(r[k]));
    return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : def;
  };
  const pick = (k, list) => (list.includes(r[k]) ? r[k] : d[k]);
  const bool = (k) => (has(k) ? (r[k] ? 1 : 0) : d[k]);
  const money = (o) => {
    const v = num(o?.v);
    return o && typeof o === 'object' && Number.isFinite(v) && v >= 0 && isCur(o.c) ? { v, c: o.c } : null;
  };
  const s = {
    v: 1,
    from: typeof r.from === 'string' && getPlace(r.from) ? r.from : d.from,
    to: typeof r.to === 'string' && isDestination(r.to) ? r.to : d.to,
    ad: int('ad', 0, 30), sn: int('sn', 0, 30), kd: int('kd', 0, 30), in: int('in', 0, 10),
    n: int('n', 1, 90), m: int('m', 1, 12),
    fa: typeof r.fa === 'string' ? r.fa.slice(0, 20) : null,
    fl: int('fl', 0, 2), cb: pick('cb', ['eco', 'pre', 'bus']), wk: bool('wk'), co: bool('co'),
    ck: int('ck', 0, 60), st: bool('st'),
    hm: pick('hm', HOME_MODES), hc: int('hc', 1, 10), ap: int('ap', 0, 20),
    lt: pick('lt', LOCAL_MODES), cr: int('cr', 0, 90),
    sy: pick('sy', STAY_TYPES), rm: has('rm') ? int('rm', 1, 30, null) : null, tx: bool('tx'),
    fd: int('fd', 0, 2), nl: int('nl', 0, 2),
    ins: pick('ins', ['card', 'basic', 'full']), sim: pick('sim', ['esim', 'roam', 'none']),
    ln: has('ln') ? int('ln', 0, 40, null) : null, bf: int('bf', 0, 50),
    cur: isCur(r.cur) ? r.cur : d.cur,
    cf: has('cf') && Number.isFinite(num(r.cf)) ? Math.min(10, Math.max(0, num(r.cf))) : null,
    tp: bool('tp'), af: bool('af'), pe: int('pe', 0, 10), ls: int('ls', 0, 20), sk: bool('sk'),
    dd: null,
    at: {}, ca: {}, cx: [],
  };
  if (validDate(r.dd)) Object.assign(s, withDate(r.dd));
  for (const k of MONEY_KEYS) s[k] = money(r[k]);
  if (r.at && typeof r.at === 'object') {
    for (const [k, v] of Object.entries(r.at)) {
      if (getPlace(k) && Array.isArray(v)) s.at[k] = v.filter((x) => typeof x === 'string').slice(0, 200);
    }
  }
  if (r.ca && typeof r.ca === 'object') {
    for (const [k, v] of Object.entries(r.ca)) {
      if (!getPlace(k) || !Array.isArray(v)) continue;
      s.ca[k] = v.slice(0, 50).filter((c) => c && typeof c === 'object').map((c) => ({
        n: str(c.n), a: Math.max(0, num(c.a) || 0), k: Math.max(0, num(c.k) || 0), c: isCur(c.c) ? c.c : 'USD',
      }));
    }
  }
  if (Array.isArray(r.cx)) {
    s.cx = r.cx.slice(0, 50).filter((c) => c && typeof c === 'object').map((c) => ({
      n: str(c.n), v: Math.max(0, num(c.v) || 0), c: isCur(c.c) ? c.c : 'USD', u: CUSTOM_UNITS.includes(c.u) ? c.u : 'g',
    }));
  }
  if (s.ad + s.sn + s.kd === 0) s.ad = 1;
  return s;
}

// Share links carry only what differs from the defaults.
export function encodeState(s) {
  const diff = {};
  for (const [k, v] of Object.entries(s)) if (JSON.stringify(v) !== JSON.stringify(DEFAULTS[k])) diff[k] = v;
  const bytes = new TextEncoder().encode(JSON.stringify(diff));
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decodeState(text) {
  try {
    const bin = atob(String(text).replace(/-/g, '+').replace(/_/g, '/'));
    const json = new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
    return normalize(JSON.parse(json));
  } catch {
    return null;
  }
}

// ───────── travellers ─────────
export function people(s) {
  const adults = (s.ad || 0) + (s.sn || 0);
  const kids = s.kd || 0;
  const infants = s.in || 0;
  return { adults, kids, infants, seats: adults + kids, all: adults + kids + infants, payers: Math.max(1, adults + kids) };
}

// ───────── flights ─────────
export function flightQuote(s, from, to, fx) {
  const d = distKm(from.ll, to.ll);
  const cls = d < 2500 ? 's' : d < 4500 ? 'm' : 'l';
  const hours = d / 780 + 0.6;
  const none = from.id === to.id || d < 250 || (!!from.iata && from.iata === to.iata);
  if (none) return { none: true, d, cls, hours, list: [], sel: null, holiday: null };
  const orig = P.ORIGIN_SEASON[from.cc] || P.ORIGIN_SEASON.gen;
  const sf = (mm) => Math.pow(P.SEASONS[to.season][mm - 1], 0.6) * orig[mm - 1];
  // With exact dates from Israel, the holiday calendar replaces the month's average demand.
  const dates = from.cc === 'IL' && s.dd ? tripDates(s) : null;
  const holiday = dates?.hol || null;
  const now = dates ? Math.pow(P.SEASONS[to.season][s.m - 1], 0.6) * P.ORIGIN_BASE.IL[s.m - 1] * (holiday?.f || 1) : sf(s.m);
  const route = P.ROUTES[`${from.cc}-${to.iata}`];
  const cab = (P.CABIN[s.cb] || P.CABIN.eco)[cls];
  const wk = s.wk ? P.WEEKEND : 1;
  const fl = s.fl ?? 1;
  let list;
  if (route) {
    const k = now / sf(route.month);
    list = route.airlines.map((a) => ({
      id: a.id, en: a.en, he: a.he, kind: a.kind, note: a.note, haifa: !!a.haifa,
      usd: fx.toUSD(a.p[fl], route.cur) * k * cab * wk,
      co: fx.toUSD(a.co, route.cur), ck: fx.toUSD(a.ck, route.cur), seat: fx.toUSD(a.seat, route.cur),
    }));
  } else {
    const mk = (P.MARKET[from.cc] || {})[cls] || 1;
    const base = P.baseFare(d) * now * mk * cab * wk * P.FARE_LEVEL[fl];
    list = P.FARE_TYPES.map((t) => ({
      id: t.id, kind: t.id, usd: base * t.mult[cls], co: t.co, ck: cls === 'l' && t.ckL ? t.ckL : t.ck, seat: t.seat,
    }));
  }
  if (s.cb && s.cb !== 'eco') list.forEach((o) => { o.co = 0; o.ck = 0; o.seat = 0; });
  const def = route ? route.def : cls === 'l' ? 'fsc' : 'std';
  const sel = list.find((o) => o.id === s.fa) || list.find((o) => o.id === def) || list[0];
  return { none: false, d, cls, hours, list, sel, route: !!route, def, holiday };
}

// ───────── home to airport ─────────
export function homeQuote(s, from, fx) {
  const pre = P.HOME_PRESETS[from.cc];
  const g = P.HOME_GENERIC_USD;
  const k = Math.max(0.5, from.pl / 100);
  const unit = pre
    ? { train: fx.toUSD(pre.train, pre.cur), park: fx.toUSD(pre.park, pre.cur), valet: fx.toUSD(pre.valet, pre.cur),
        valetDay: fx.toUSD(pre.valetDay, pre.cur), taxi: fx.toUSD(pre.taxi, pre.cur), ride: 0 }
    : { train: g.train * k, park: g.park * k, valet: g.valet * k, valetDay: g.valetDay * k, taxi: g.taxi * k, ride: 0 };
  const { adults, kids } = people(s);
  const cal = s.n + 1;
  const cars = Math.max(1, s.hc || 1);
  const costOf = (mode, u = unit[mode]) => {
    switch (mode) {
      case 'train': return u * (adults + kids * KID_FARE);
      case 'park': return u * cal * cars;
      case 'valet': return (u + Math.max(0, cal - 5) * unit.valetDay) * cars;
      case 'taxi': return u * 2 * cars;
      default: return 0;
    }
  };
  const modes = ['train', 'park', 'valet', 'taxi', 'ride'];
  const cost = Object.fromEntries(modes.map((m) => [m, costOf(m)]));
  return { unit, cost, costOf, modes, cal, cars, israel: from.cc === 'IL' };
}

// ───────── airport at the destination ─────────
export function airportQuote(s, to, fx) {
  const { adults, kids, all } = people(s);
  return to.ap.map((o, i) => {
    const u = fx.toUSD(o.p, to.pcur);
    const ways = o.rt ? 1 : 2;
    const vehicles = Math.ceil(Math.max(1, all) / (o.cap || 4));
    const cost = o.per === 'v' ? u * vehicles * ways : u * (adults + kids * (o.rt ? 1 : KID_FARE)) * ways;
    return { ...o, i, u, ways, vehicles, cost };
  });
}

// ───────── local transport ─────────
export function minPassCost(day, passes, D) {
  const c = [0];
  for (let i = 1; i <= D; i++) {
    let best = c[i - 1] + day;
    for (const [k, p] of passes) best = Math.min(best, c[Math.max(0, i - k)] + p);
    c[i] = best;
  }
  return c[D] || 0;
}
export function localQuote(s, to, fx, coveredDays = 0) {
  const { adults, kids, all } = people(s);
  const d = Math.max(0, s.n - coveredDays);
  const day = fx.toUSD(to.tr.day, to.pcur);
  const one = fx.toUSD(to.tr.one, to.pcur);
  const passes = (to.tr.passes || []).map(([k, p]) => [k, fx.toUSD(p, to.pcur)]);
  const perPerson = minPassCost(day, passes, d);
  const riders = adults + kids * KID_FARE;
  const vehicles = Math.ceil(Math.max(1, all) / 4);
  const taxiDay = fx.toUSD(to.tr.taxi, to.pcur);
  return {
    d, covered: Math.min(coveredDays, s.n), riders, vehicles, day, one, taxiDay,
    cost: { pt: perPerson * riders, walk: one * d * riders, taxi: taxiDay * vehicles * s.n, none: 0 },
    perPerson,
  };
}

// ───────── stay ─────────
export function stayQuote(s, to, fx) {
  const { adults, kids } = people(s);
  const ppl = Math.max(1, adults + kids);
  const season = P.SEASONS[to.season][s.m - 1];
  const roomsAuto = Math.max(1, Math.ceil(ppl / (kids > 0 ? 3 : 2)));
  const rooms = s.rm || roomsAuto;
  const apts = Math.ceil(ppl / 6);
  const aptSize = ppl / apts <= 4 ? 1 : 1.35;
  const units = { own: 0, hostel: ppl, budget: rooms, mid: rooms, upscale: rooms, apt: apts };
  const unit = { own: 0 };
  ['hostel', 'budget', 'mid', 'upscale', 'apt'].forEach((t, i) => {
    unit[t] = fx.toUSD(to.stay[i], to.pcur) * season * (t === 'apt' ? aptSize : 1);
  });
  const cost = Object.fromEntries(STAY_TYPES.map((t) => [t, unit[t] * units[t] * s.n]));
  const tax = (t, lodging) => {
    if (t === 'own') return 0;
    const fixed = fx.toUSD(to.tt, to.pcur) * STAY_TAX_FACTOR[t] * adults * s.n;
    return fixed + lodging * (to.ttp / 100);
  };
  return { season, rooms, roomsAuto, units, unit, cost, tax };
}

// ───────── shared helpers ─────────
export function selectedAttractions(s, to) {
  const chosen = s.at && s.at[to.id];
  return chosen ? new Set(chosen) : new Set(to.att.filter((a) => a.on).map((a) => a.id));
}
export function attractionCost(a, s, cur, fx) {
  const { adults, kids, all } = people(s);
  const ad = fx.toUSD(a.a, cur);
  if (a.g) return ad * Math.ceil(Math.max(1, all) / a.g);
  return ad * adults + fx.toUSD(a.k, cur) * kids;
}
function insuranceDaily(level, from, to, fx) {
  const pre = P.INSURANCE[from.cc] || P.INSURANCE.gen;
  const idx = { card: 0, basic: 1, full: 2 }[level] ?? 1;
  return fx.toUSD(pre.day[idx], pre.cur) * (P.INSURANCE_DEST[to.cc] || 1);
}
function simPerLine(type, from, to, cal, fx) {
  if (type === 'none') return 0;
  const pre = P.SIM[from.cc] || P.SIM.gen;
  const [b, d] = pre[type] || pre.esim;
  return fx.toUSD(b + d * cal, pre.cur) * (type === 'esim' ? P.SIM_REGION[to.reg] || 1 : 1);
}
// Prices of the insurance and phone choices, for the option labels.
export function essQuote(s, from, to, fx) {
  const cal = s.n + 1;
  return {
    ins: Object.fromEntries(['card', 'basic', 'full'].map((l) => [l, insuranceDaily(l, from, to, fx) * cal])),
    sim: Object.fromEntries(['esim', 'roam', 'none'].map((ty) => [ty, simPerLine(ty, from, to, cal, fx)])),
  };
}
export function visaDefault(s, from, to) {
  if (!to.visa || from.cc === to.cc) return { amount: 0, cur: 'USD', hint: from.cc === to.cc ? null : 'generic' };
  const [amt, cur, hint, il] = to.visa;
  return { amount: from.cc === 'IL' && il != null ? il : amt, cur, hint };
}

export function tipFor(to) {
  return P.TIPS[to.cc] ?? P.TIPS.reg[to.reg] ?? 0;
}
// Card fee in % when paying in a currency other than the home one.
export function cardFeePct(s, from, to) {
  if (from.cc === to.cc || COUNTRIES[from.cc]?.cur === to.lcur) return 0;
  return s.cf ?? P.CARD_FEE[from.cc] ?? P.CARD_FEE.gen;
}

// ───────── the whole trip ─────────
export function compute(s, fx) {
  const from = getPlace(s.from);
  const to = getPlace(s.to);
  if (!from || !to) return null;
  const ppl = people(s);
  const { adults, kids, infants, seats, all, payers } = ppl;
  const nights = s.n;
  const cal = nights + 1;
  const lines = [];
  const add = (group, key, usd, extra = {}) => lines.push({ group, key, usd: Math.max(0, usd || 0), ...extra });

  // Flights, bags, seats
  const fq = flightQuote(s, from, to, fx);
  let haifa = false;
  if (!fq.none) {
    const sel = fq.sel;
    haifa = sel.haifa;
    const fo = ov(s.fo, fx);
    const per = fo ?? sel.usd;
    add('fly', 'flight', per * seats + per * P.INFANT_FARE * infants, { unit: per, qty: [[seats, 'traveler']], infants, overridden: fo != null });
    if (s.co && sel.co > 0) add('fly', 'carryon', sel.co * 2 * seats, { unit: sel.co, qty: [[seats, 'traveler'], [2, 'way']] });
    if (s.ck > 0 && sel.ck > 0) add('fly', 'checked', sel.ck * 2 * s.ck, { unit: sel.ck, qty: [[s.ck, 'bag'], [2, 'way']] });
    if (s.st && sel.seat > 0) add('fly', 'seats', sel.seat * 2 * seats, { unit: sel.seat, qty: [[seats, 'traveler'], [2, 'way']] });
  }

  // No flight (same city or a short hop): a train or bus there and back instead
  if (fq.none && fq.d >= 20) {
    const per = Math.max(4, 0.09 * fq.d * Math.max(0.5, to.pl / 100)) * 2;
    add('move', 'ground', per * (adults + kids * KID_FARE), { unit: per });
  }

  // Getting to the departure airport
  const hq = homeQuote(s, from, fx);
  if (!fq.none && !haifa) {
    const ho = ov(s.ho, fx);
    const usd = ho != null ? hq.costOf(s.hm, ho) : hq.cost[s.hm] || 0;
    add('move', 'home', usd, { mode: s.hm, unit: ho ?? hq.unit[s.hm] });
  }

  // Airport <-> city at the destination
  const aq = airportQuote(s, to, fx);
  const apSel = aq[s.ap] || aq[0];
  let covered = 0;
  if (!fq.none && apSel) {
    const apo = ov(s.apo, fx);
    let usd = apSel.cost;
    if (apo != null) usd = apSel.per === 'v' ? apo * apSel.vehicles * apSel.ways : apo * (adults + kids * (apSel.rt ? 1 : KID_FARE)) * apSel.ways;
    covered = apSel.cov;
    add('move', 'airport', usd, { opt: apSel, unit: apo ?? apSel.u, fx: true });
  }

  // Local transport
  const lq = localQuote(s, to, fx, covered);
  {
    const lto = ov(s.lto, fx);
    let usd = lq.cost[s.lt] ?? 0;
    if (lto != null) {
      if (s.lt === 'taxi') usd = lto * lq.vehicles * nights;
      else if (s.lt === 'pt' || s.lt === 'walk') usd = lto * lq.d * lq.riders;
    }
    add('move', 'local', usd, { mode: s.lt, local: true, fx: true, days: s.lt === 'taxi' ? nights : lq.d });
  }

  // Car rental
  if (s.cr > 0) {
    const daily = ov(s.cro, fx) ?? fx.toUSD(to.car, to.pcur);
    const fuel = 14 * Math.max(0.5, to.pl / 100);
    const cars = Math.ceil(Math.max(1, all) / 5);
    add('move', 'car', (daily + fuel) * s.cr * cars, { unit: daily, fuel, qty: [[s.cr, 'day']], cars, local: true, fx: true });
  }

  // Stay
  const sq = stayQuote(s, to, fx);
  {
    const syo = ov(s.syo, fx);
    const type = STAY_TYPES.includes(s.sy) ? s.sy : 'mid';
    const lodging = syo != null && type !== 'own' ? syo * sq.units[type] * nights : sq.cost[type];
    add('stay', 'lodging', lodging, { type, unit: syo ?? sq.unit[type], units: sq.units[type], nights, fx: true });
    if (s.tx !== 0) {
      const tax = sq.tax(type, lodging);
      if (tax > 0) {
        const pn = type === 'own' ? 0 : fx.toUSD(to.tt, to.pcur) * STAY_TAX_FACTOR[type];
        add('stay', 'citytax', tax, { local: true, fx: true, unit: pn, adults: people(s).adults, nights, pct: to.ttp });
      }
    }
  }

  // Food & drink
  {
    const lvl = Math.min(2, Math.max(0, s.fd ?? 1));
    const perDay = ov(s.fdo, fx) ?? fx.toUSD(to.food[lvl], to.pcur);
    const eaters = adults + kids * KID_FOOD;
    add('food', 'food', perDay * nights * eaters, { unit: perDay, level: lvl, qty: [[nights, 'day']], eaters, local: true, fx: true });
    if (s.nl > 0) {
      const per = [0, 15, 45][s.nl] * Math.max(0.5, to.pl / 100);
      add('food', 'nightlife', per * nights * adults, { unit: per, local: true, fx: true });
    }
  }

  // Attractions
  {
    const sel = selectedAttractions(s, to);
    let usd = 0;
    let count = 0;
    for (const a of to.att) if (sel.has(a.id)) { usd += attractionCost(a, s, to.pcur, fx); count++; }
    for (const c of (s.ca && s.ca[to.id]) || []) {
      usd += fx.toUSD(+c.a || 0, c.c) * adults + fx.toUSD(+c.k || 0, c.c) * kids;
      count++;
    }
    add('see', 'attractions', usd, { count, local: true, fx: true });
  }

  // Insurance, phone data, entry fees
  {
    const io = ov(s.inso, fx);
    const daily = insuranceDaily(s.ins, from, to, fx);
    const weight = (s.ad || 0) + kids + infants + (s.sn || 0) * P.SENIOR_INSURANCE;
    const ins = io != null ? io * all : daily * cal * weight;
    if (s.ins !== 'card' || io != null) add('ess', 'insurance', ins, { level: s.ins, unit: io ?? daily * cal });
    if (s.sk) {
      const sk = P.SKI_INS[from.cc] || P.SKI_INS.gen;
      const per = fx.toUSD(sk.p, sk.cur);
      add('ess', 'ski', per * cal * (adults + kids), { unit: per, qty: [[adults + kids, 'traveler'], [cal, 'day']] });
    }
    const lines_ = s.ln ?? adults;
    const so = ov(s.simo, fx);
    const perLine = so ?? simPerLine(s.sim, from, to, cal, fx);
    if (s.sim !== 'none' && lines_ > 0) add('ess', 'sim', perLine * lines_, { type: s.sim, unit: perLine, qty: [[lines_, 'line']] });
    const vd = visaDefault(s, from, to);
    const vo = ov(s.vo, fx);
    const visaPer = vo ?? fx.toUSD(vd.amount, vd.cur);
    if (visaPer > 0) add('ess', 'visa', visaPer * all, { unit: visaPer, qty: [[all, 'traveler']] });
  }

  // Extras
  {
    const sh = ov(s.sh, fx);
    if (sh) add('more', 'shopping', sh * adults, { unit: sh, local: true, fx: true });
    for (const [i, c] of (s.cx || []).entries()) {
      const v = fx.toUSD(+c.v || 0, c.c);
      const mult = { g: 1, p: all, d: nights, pd: all * nights }[c.u] ?? 1;
      if (v > 0) add('more', 'custom', v * mult, { name: c.n, idx: i });
    }
  }

  // Costs people forget
  {
    const sum = (keys) => lines.filter((l) => keys.includes(l.key)).reduce((a, l) => a + l.usd, 0);
    if (to.stx > 0) {
      const base = sum(['food', 'nightlife', 'attractions', 'shopping']);
      add('more', 'salestax', base * to.stx / 100, { pct: to.stx, base, local: true, fx: true });
    }
    const tipPct = tipFor(to);
    if (s.tp && tipPct > 0) {
      const food = lines.find((l) => l.key === 'food');
      const base = (food ? food.usd * P.TIP_SHARE[food.level] : 0) + sum(['nightlife']) * 0.5
        + (s.lt === 'taxi' ? sum(['local']) : 0) + (apSel?.per === 'v' ? sum(['airport']) : 0);
      if (base > 0) add('more', 'tips', base * tipPct / 100, { pct: tipPct, base, local: true, fx: true });
    }
    if (!fq.none && s.af) {
      const af = P.AIRPORT_FOOD[from.cc] || P.AIRPORT_FOOD.gen;
      const per = fx.toUSD(af.p, af.cur);
      const eaters = adults + kids * KID_FOOD;
      add('more', 'airportfood', per * 2 * eaters, { unit: per, qty: [[Math.ceil(eaters), 'traveler'], [2, 'way']] });
    }
    if (s.ls > 0) {
      const per = P.LUGGAGE_STORE * Math.max(0.5, to.pl / 100);
      add('more', 'luggage', per * s.ls, { unit: per, qty: [[s.ls, 'bag']], local: true, fx: true });
    }
    if (s.pe > 0) {
      const pet = P.PET[from.cc] || P.PET.gen;
      const per = ov(s.peo, fx) ?? fx.toUSD(pet.p, pet.cur);
      add('more', 'pets', per * cal * s.pe, { unit: per, qty: [[s.pe, 'pet'], [cal, 'day']] });
    }
    const pct = cardFeePct(s, from, to);
    if (pct > 0) {
      const base = lines.filter((l) => l.fx).reduce((a, l) => a + l.usd, 0);
      if (base > 0) add('more', 'cardfee', base * pct / 100, { pct, base });
    }
  }

  const subtotal = lines.reduce((a, l) => a + l.usd, 0);
  if (s.bf > 0) add('more', 'buffer', subtotal * s.bf / 100, { pct: s.bf });

  const total = lines.reduce((a, l) => a + l.usd, 0);
  const groups = Object.fromEntries(GROUPS.map((g) => [g, 0]));
  for (const l of lines) groups[l.group] += l.usd;
  const localSpend = lines.filter((l) => l.local).reduce((a, l) => a + l.usd, 0);

  return {
    from, to, people: ppl, nights, cal, lines, groups, total, subtotal,
    perPerson: total / payers, perDay: total / cal, localSpend,
    flight: fq, home: hq, airport: aq, local: lq, stay: sq, haifa,
    visa: visaDefault(s, from, to), dates: tripDates(s), tip: tipFor(to), cardFee: cardFeePct(s, from, to),
  };
}

// ───────── ways to save ─────────
export function savingsTips(s, fx, base = compute(s, fx)) {
  if (!base) return [];
  const tips = [];
  const tryPatch = (key, patch, extra = {}) => {
    const r = compute({ ...s, ...patch }, fx);
    const save = base.total - r.total;
    if (save > Math.max(1, base.total * 0.01)) tips.push({ key, patch, save, ...extra });
  };
  const fq = base.flight;
  if (!fq.none && !s.fo) {
    const cheapest = [...fq.list].sort((a, b) => a.usd + a.co * 2 * (s.co ? 1 : 0) - (b.usd + b.co * 2 * (s.co ? 1 : 0)))[0];
    if (cheapest && cheapest.id !== fq.sel.id) tryPatch('airline', { fa: cheapest.id }, { opt: cheapest });
    if ((s.fl ?? 1) > 0) tryPatch('deal', { fl: 0 });
    if (s.wk && !s.dd) tryPatch('midweek', { wk: 0 });
    if (s.ck > 0) tryPatch('nobags', { ck: 0 });
    if (s.cb && s.cb !== 'eco') tryPatch('economy', { cb: 'eco' });
  }
  if (s.dd) {
    let best = null;
    for (let k = -14; k <= 14; k++) {
      if (!k) continue;
      const patch = withDate(addDays(s.dd, k));
      const r = compute({ ...s, ...patch }, fx);
      if (r && (!best || r.total < best.total)) best = { patch, total: r.total };
    }
    if (best) tryPatch('date', best.patch, { date: best.patch.dd });
  }
  if (!s.fo && !fq.none && s.cf == null && base.cardFee > 1) tryPatch('card', { cf: 0 });
  let bestM = null;
  for (let m = 1; m <= 12 && !s.dd; m++) {
    if (m === s.m) continue;
    const r = compute({ ...s, m }, fx);
    if (!bestM || r.total < bestM.total) bestM = { m, total: r.total };
  }
  if (bestM) tryPatch('month', { m: bestM.m }, { month: bestM.m });
  const down = { upscale: 'mid', mid: 'budget', apt: 'budget', budget: 'hostel' };
  if (down[s.sy] && !s.syo) tryPatch('stay', { sy: down[s.sy] }, { type: down[s.sy] });
  if ((s.fd ?? 1) > 0 && !s.fdo) tryPatch('food', { fd: s.fd - 1 });
  if (!fq.none && !s.apo) {
    const cheapAp = [...base.airport].sort((a, b) => a.cost - b.cost)[0];
    if (cheapAp && cheapAp.i !== (s.ap || 0)) tryPatch('airport', { ap: cheapAp.i }, { opt: cheapAp });
  }
  if (!fq.none && (s.hm === 'taxi' || s.hm === 'valet') && !s.ho) tryPatch('home', { hm: 'train' });
  if (s.lt === 'taxi' && !s.lto) tryPatch('local', { lt: 'pt' });
  tips.sort((a, b) => b.save - a.save);
  // A better date is the most useful tip once dates are fixed, so it always makes the list.
  const top = tips.slice(0, 4);
  const date = tips.find((x) => x.key === 'date');
  if (date && !top.includes(date)) top[3] = date;
  return top;
}

// ───────── explore: every destination with the same settings ─────────
export const STYLES = {
  budget: { sy: 'budget', fd: 0, lt: 'pt', ins: 'basic', sim: 'esim', co: 1, ck: 0, st: 0, nl: 0, fare: { s: 'lcc', m: 'lcc', l: 'std' }, route: 'cheap', ap: 'cheap' },
  standard: { sy: 'mid', fd: 1, lt: 'pt', ins: 'basic', sim: 'esim', co: 1, ck: 0, st: 0, nl: 0, fare: { s: 'std', m: 'std', l: 'fsc' }, route: 'def', ap: 'first' },
  comfort: { sy: 'upscale', fd: 2, lt: 'taxi', ins: 'full', sim: 'esim', co: 1, ck: 1, st: 1, nl: 1, fare: { s: 'fsc', m: 'fsc', l: 'fsc' }, route: 'best', ap: 'taxi' },
};

export function styledState(s, id, style) {
  const st = STYLES[style] || STYLES.standard;
  const { seats } = people(s);
  const t = {
    ...s, to: id, fa: null, fo: null, apo: null, lto: null, cro: null, syo: null, fdo: null, vo: null, rm: null,
    at: {}, ca: {}, cx: [], sh: null, bf: 0, cr: 0, cb: 'eco',
    sy: st.sy, fd: st.fd, lt: st.lt, ins: st.ins, sim: st.sim, co: st.co, st: st.st, nl: st.nl,
    ck: st.ck ? Math.ceil(seats / 2) : 0,
  };
  return t;
}

export function explore(s, style, fx, ids = placeIds()) {
  const st = STYLES[style] || STYLES.standard;
  const from = getPlace(s.from);
  const out = [];
  for (const id of ids) {
    const to = getPlace(id);
    if (!to || to.id === from.id) continue;
    const t = styledState(s, id, style);
    const fq = flightQuote(t, from, to, fx);
    if (!fq.none) {
      if (fq.route) {
        const byPrice = [...fq.list].sort((a, b) => a.usd - b.usd);
        t.fa = st.route === 'cheap' ? byPrice[0].id : st.route === 'best' ? (fq.list.find((o) => o.kind === 'fsc') || byPrice.at(-1)).id : fq.def;
      } else t.fa = st.fare[fq.cls];
      const aq = airportQuote(t, to, fx);
      if (st.ap === 'cheap') t.ap = [...aq].sort((a, b) => a.cost - b.cost)[0].i;
      else if (st.ap === 'taxi') t.ap = Math.max(0, aq.findIndex((o) => o.kind === 'taxi' || o.per === 'v'));
      else t.ap = 0;
    }
    const r = compute(t, fx);
    if (!r) continue;
    const fly = r.groups.fly;
    out.push({
      id, place: to, total: r.total, fly, ground: r.total - fly, groups: r.groups, perPerson: r.perPerson, d: fq.d, hours: fq.hours,
      none: fq.none, restricted: restricted(from.cc, to.cc), limited: to.limited,
    });
  }
  return out;
}
