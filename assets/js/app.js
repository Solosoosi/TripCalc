import { html, render, useState, useEffect, useMemo, useRef, useCallback } from './preact.js';
import {
  Icon, Flag, Stepper, Switch, Options, Seg, CurrencySelect, MoneyInput, PlacePicker, useTip, useDismiss, fold,
} from './ui.js';
import { makeT } from './i18n.js';
import { COUNTRIES, REGIONS } from './data/countries.js';
import { CITIES } from './data/cities.js';
import { FALLBACK_RATES, FALLBACK_DATE } from './data/rates.js';
import { HOME_PRESETS, INSURANCE, CARD_FEE_CHOICES, SKI_INS, AIRPORT_FOOD, PET, CARD_FEE } from './data/presets.js';
import { CHECKED, GENERAL, ISRAEL, CITY_SOURCES } from './data/sources.js';
import * as M from './model.js';

const GROUP_ICON = { fly: 'plane', stay: 'bed', food: 'food', move: 'move', see: 'ticket', ess: 'shield', more: 'extra' };
const MAX_SAVED = 40;
const todayISO = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

// ───────── storage ─────────
const store = {
  get(k, d) {
    try { const v = localStorage.getItem('tripcalc:' + k); return v == null ? d : JSON.parse(v); } catch { return d; }
  },
  set(k, v) {
    try { localStorage.setItem('tripcalc:' + k, JSON.stringify(v)); } catch { /* private mode or full */ }
  },
};

// ───────── first visit ─────────
function guessLang() {
  const saved = store.get('lang', null);
  if (saved === 'he' || saved === 'en') return saved;
  const list = (navigator.languages || [navigator.language || 'en']).map((x) => String(x).toLowerCase());
  return list.some((x) => x.startsWith('he') || x.startsWith('iw')) ? 'he' : 'en';
}
function originFor(cc) {
  const k = COUNTRIES[cc];
  const cities = CITIES.filter((c) => c.cc === cc);
  return (cities.find((c) => c.iata === k?.iata) || cities[0])?.id || cc;
}
function firstState(lang) {
  let cc = 'IL';
  if (lang !== 'he') {
    try { cc = new Intl.Locale(navigator.language || 'en-US').maximize().region || 'US'; } catch { cc = 'US'; }
  }
  if (!COUNTRIES[cc]) cc = 'US';
  const cur = lang === 'he' ? 'ILS' : COUNTRIES[cc].cur in FALLBACK_RATES ? COUNTRIES[cc].cur : 'USD';
  return M.normalize({ ...M.DEFAULTS, from: originFor(cc), to: cc === 'GR' ? 'rom' : 'ath', cur });
}
function readHash() {
  const m = location.hash.match(/[#&]t=([\w-]+)/);
  return m ? M.decodeState(m[1]) : null;
}
function initialState(lang) {
  const fromLink = readHash();
  if (fromLink) return fromLink;
  const saved = store.get('state', null);
  return saved ? M.normalize(saved) : firstState(lang);
}

// ───────── exchange rates ─────────
const RATE_TTL = 12 * 3600 * 1000;
function cleanRates(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj || {})) if (/^[A-Z]{3}$/.test(k) && Number.isFinite(+v) && +v > 0) out[k] = +v;
  return out;
}
function initialRates() {
  const c = store.get('rates', null);
  if (c && c.rates && c.date) return { rates: { ...FALLBACK_RATES, ...cleanRates(c.rates) }, date: c.date, src: c.src || 'cached', at: c.at || 0 };
  return { rates: FALLBACK_RATES, date: FALLBACK_DATE, src: 'fallback', at: 0 };
}
async function getJSON(url) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 7000);
  try {
    const res = await fetch(url, { signal: ctl.signal, cache: 'no-store' });
    if (!res.ok) throw new Error(res.status);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}
async function fetchRates() {
  try {
    const j = await getJSON('https://open.er-api.com/v6/latest/USD');
    if (j.result === 'success' && j.rates) {
      return { rates: cleanRates(j.rates), date: new Date(j.time_last_update_unix * 1000).toISOString().slice(0, 10), src: 'er' };
    }
  } catch { /* try the next source */ }
  try {
    const j = await getJSON('https://api.frankfurter.dev/v1/latest?base=USD');
    if (j.rates) return { rates: { ...cleanRates(j.rates), USD: 1 }, date: j.date, src: 'ff' };
  } catch { /* keep the built-in rates */ }
  return null;
}

// ───────── formatting ─────────
function makeMoney(locale, cur, fx) {
  const opts = (max) => ({ style: 'currency', currency: cur, currencyDisplay: 'narrowSymbol', minimumFractionDigits: 0, maximumFractionDigits: max });
  const nf0 = new Intl.NumberFormat(locale, opts(0));
  const nf2 = new Intl.NumberFormat(locale, opts(2));
  const nf22 = new Intl.NumberFormat(locale, { ...opts(2), minimumFractionDigits: 2 });
  const money = (usd) => {
    const v = fx.fromUSD(usd || 0, cur);
    if (Math.abs(v) >= 10 || v === 0) return nf0.format(v);
    return (Math.round(v * 100) % 100 === 0 ? nf0 : nf22).format(v);
  };
  money.value = (usd) => fx.fromUSD(usd || 0, cur);
  money.in = (amount, c) => new Intl.NumberFormat(locale, { style: 'currency', currency: c, currencyDisplay: 'narrowSymbol', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount);
  money.cur = cur;
  return money;
}
const round = (v) => (v >= 100 ? Math.round(v) : Math.round(v * 100) / 100);

function placeName(t, p) {
  if (!p) return '';
  return p.kind === 'city' ? (t.lang === 'he' ? p.he : p.en) : t.country(p.cc);
}
function placeSub(t, p) {
  if (!p) return '';
  if (p.kind === 'city') return t.country(p.cc);
  return p.elsewhere ? t('pick.elsewhere') : t('pick.estimate');
}
function whoText(t, s, short) {
  const parts = [];
  if (s.ad) parts.push(t.n('n.adult', s.ad));
  if (s.sn) parts.push(t.n('n.senior', s.sn));
  if (s.kd) parts.push(t.n('n.child', s.kd));
  if (s.in) parts.push(t.n('n.infant', s.in));
  if (short && parts.length > 2) return t.n('n.traveler', s.ad + s.sn + s.kd + s.in);
  return parts.join(', ');
}
const arrow = (t) => (t.dir === 'rtl' ? '←' : '→');
function whenText(t, s) {
  if (!s.dd) return t.month(s.m);
  return `${t.dateShort(s.dd)} – ${t.dateShort(M.addDays(s.dd, s.n))}`;
}

function buildItems(t) {
  const en = new Intl.DisplayNames(['en'], { type: 'region' });
  const he = new Intl.DisplayNames(['he'], { type: 'region' });
  const names = (cc) => { try { return `${en.of(cc)} ${he.of(cc)}`; } catch { return cc; } };
  const order = Object.fromEntries(REGIONS.map((r, i) => [r, i]));
  const cities = CITIES.map((c, i) => {
    const k = COUNTRIES[c.cc];
    return {
      id: c.id, cc: c.cc, iata: c.iata, label: t.lang === 'he' ? c.he : c.en, sub: t.country(c.cc),
      group: t('reg.' + k.reg), o: order[k.reg] * 1000 + i,
      key: ' ' + fold([c.en, c.he, names(c.cc), c.iata, c.cc].join(' ')).replace(/[^\p{L}\p{N}]+/gu, ' '),
    };
  }).sort((a, b) => a.o - b.o);
  const collator = new Intl.Collator(t.locale);
  const countries = Object.values(COUNTRIES).map((k) => ({
    id: k.cc, cc: k.cc, iata: k.iata, label: t.country(k.cc),
    sub: M.hasCities(k.cc) ? t('pick.elsewhere') : t('pick.estimate'), group: t('pick.countries'),
    key: ' ' + fold([names(k.cc), k.city, k.iata, k.cc].join(' ')).replace(/[^\p{L}\p{N}]+/gu, ' '),
  })).sort((a, b) => collator.compare(a.label, b.label));
  return [...cities, ...countries];
}

// Short description of how a line was worked out.
function lineDetail(t, l, r, money) {
  switch (l.key) {
    case 'flight': {
      const sel = r.flight.sel;
      const name = r.flight.route ? (t.lang === 'he' ? sel.he : sel.en) : t('fare.' + sel.id);
      return `${name} · ${t.n('n.traveler', l.qty[0][0])} × ${money(l.unit)}`;
    }
    case 'carryon': case 'seats': return `${t.n('n.traveler', l.qty[0][0])} × 2 × ${money(l.unit)}`;
    case 'checked': return `${t.n('n.bag', l.qty[0][0])} × 2 × ${money(l.unit)}`;
    case 'airport': return l.opt[t.lang] || t('ap.' + l.opt.kind);
    case 'local': return `${t('local.' + l.mode)}${l.mode !== 'none' ? ' · ' + t.n('n.day', l.days) : ''}`;
    case 'car': return `${t.n('n.day', l.qty[0][0])}${l.cars > 1 ? ' · ' + t.n('n.car', l.cars) : ''}`;
    case 'lodging': {
      if (l.type === 'own') return t('stay.own');
      const unit = l.type === 'hostel' ? 'n.traveler' : l.type === 'apt' ? 'n.apt' : 'n.room';
      return `${t('stay.' + l.type)} · ${t.n('n.night', l.nights)} × ${t.n(unit, l.units)} × ${money(l.unit)}`;
    }
    case 'food': return `${t('food.l' + l.level)} · ${money(l.unit)} ${t('food.perDay')}`;
    case 'attractions': return t.n('n.item', l.count);
    case 'insurance': return t('ins.' + l.level);
    case 'sim': return `${t('sim.' + l.type)} · ${t.n('n.line', l.qty[0][0])} × ${money(l.unit)}`;
    case 'visa': return `${t.n('n.traveler', l.qty[0][0])} × ${money(l.unit)}`;
    case 'ski': return `${t.n('n.traveler', l.qty[0][0])} × ${t.n('n.day', l.qty[1][0])} × ${money(l.unit)}`;
    case 'citytax': {
      const parts = [];
      if (l.unit > 0) parts.push(`${t.n('n.adult', l.adults)} × ${t.n('n.night', l.nights)} × ${money(l.unit)}`);
      if (l.pct > 0) parts.push(t('q.ofStay', { pct: t.dec(l.pct, 2) }));
      return parts.join(' + ');
    }
    case 'salestax': case 'tips': case 'cardfee': return `${t.dec(l.pct, 3)}% × ${money(l.base)}`;
    case 'airportfood': return `${t.n('n.traveler', l.qty[0][0])} × 2 × ${money(l.unit)}`;
    case 'luggage': return `${t.n('n.bag', l.qty[0][0])} × ${money(l.unit)}`;
    case 'pets': return `${t.n('n.pet', l.qty[0][0])} × ${t.n('n.day', l.qty[1][0])} × ${money(l.unit)}`;
    case 'home': return t('home.' + l.mode);
    default: return '';
  }
}
function lineLabel(t, l) {
  if (l.key === 'custom') return l.name || t('l.custom');
  if (l.key === 'buffer') return t('l.buffer', { pct: l.pct });
  return t('l.' + l.key);
}

function summaryText(t, s, r, money, url) {
  const out = [];
  out.push(`${placeName(t, r.from)} ${arrow(t)} ${placeName(t, r.to)}`);
  out.push(`${whoText(t, s)} · ${t.n('n.night', s.n)} · ${whenText(t, s)}`);
  out.push(`${t('sum.total')}: ${money(r.total)} (${t('sum.pp', { price: money(r.perPerson) })})`);
  out.push('');
  for (const g of M.GROUPS) {
    if (r.groups[g] < 0.5) continue;
    out.push(`${t('g.' + g)}: ${money(r.groups[g])}`);
    for (const l of r.lines) if (l.group === g && l.usd >= 0.5) out.push(`  - ${lineLabel(t, l)}: ${money(l.usd)}`);
  }
  out.push('', t('disclaimer'), url);
  return out.join('\n');
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}

function useFlash() {
  const [on, setOn] = useState(null);
  const timer = useRef();
  const flash = (k) => { setOn(k); clearTimeout(timer.current); timer.current = setTimeout(() => setOn(null), 2200); };
  return [on, flash];
}

// ───────── app ─────────
function App() {
  const [lang, setLang] = useState(guessLang);
  const t = useMemo(() => makeT(lang), [lang]);
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || 'light');
  const [s, setS] = useState(() => initialState(lang));
  const [tab, setTabRaw] = useState('plan');
  const setTab = (k) => { setTabRaw(k); if (window.scrollY > 0) window.scrollTo({ top: 0 }); };
  const [rates, setRates] = useState(initialRates);
  const [rateOv, setRateOv] = useState(() => store.get('rateov', {}) || {});
  const [saved, setSaved] = useState(() => (Array.isArray(store.get('saved', [])) ? store.get('saved', []) : []));
  const [ratesOpen, setRatesOpen] = useState(false);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [tipBind, tipView] = useTip();

  const fx = useMemo(() => M.makeFx(rates.rates, rateOv), [rates, rateOv]);
  const r = useMemo(() => M.compute(s, fx), [s, fx]);
  const tips = useMemo(() => M.savingsTips(s, fx, r), [s, fx, r]);
  const money = useMemo(() => makeMoney(t.locale, s.cur, fx), [t, s.cur, fx]);
  const items = useMemo(() => buildItems(t), [t]);

  const update = useCallback((patch) => setS((p) => ({ ...p, ...(typeof patch === 'function' ? patch(p) : patch) })), []);
  const destReset = { fa: null, fo: null, ap: 0, apo: null, lto: null, cro: null, syo: null, fdo: null, vo: null, rm: null };
  const setTo = (id) => update({ to: id, ...destReset });
  const setFrom = (id) => update({ from: id, fa: null, fo: null, ho: null });
  const swap = () => update((p) => ({ from: p.to, to: p.from, ...destReset, ho: null }));

  useEffect(() => {
    const el = document.documentElement;
    el.lang = lang;
    el.dir = t.dir;
    document.title = lang === 'he' ? 'TripCalc · מחשבון עלות טיול' : 'TripCalc · Trip cost calculator';
    store.set('lang', lang);
  }, [lang]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0b1120' : '#0f1b33');
  }, [theme]);
  const chooseTheme = (th) => { setTheme(th); store.set('theme', th); };
  // The sticky header changes height (it wraps on phones): keep a CSS variable in step.
  useEffect(() => {
    const hd = document.querySelector('.top');
    if (!hd || !('ResizeObserver' in window)) return undefined;
    const ro = new ResizeObserver(() => document.documentElement.style.setProperty('--top-h', hd.offsetHeight + 'px'));
    ro.observe(hd);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const id = setTimeout(() => {
      store.set('state', s);
      history.replaceState(null, '', '#t=' + M.encodeState(s));
    }, 250);
    return () => clearTimeout(id);
  }, [s]);
  useEffect(() => { store.set('saved', saved); }, [saved]);
  useEffect(() => { store.set('rateov', rateOv); }, [rateOv]);
  useEffect(() => {
    const onHash = () => { const st = readHash(); if (st) setS(st); };
    const onPrint = () => document.querySelectorAll('.bd details').forEach((d) => { d.open = true; });
    window.addEventListener('hashchange', onHash);
    window.addEventListener('beforeprint', onPrint);
    if (Date.now() - (rates.at || 0) > RATE_TTL) {
      fetchRates().then((d) => {
        if (!d || !d.rates.USD) return;
        const entry = { rates: d.rates, date: d.date, src: d.src, at: Date.now() };
        store.set('rates', entry);
        setRates({ ...entry, rates: { ...FALLBACK_RATES, ...d.rates } });
      });
    }
    return () => { window.removeEventListener('hashchange', onHash); window.removeEventListener('beforeprint', onPrint); };
  }, []);

  const saveTrip = () => {
    const name = `${placeName(t, r.from)} ${arrow(t)} ${placeName(t, r.to)}, ${whenText(t, s)}`;
    setSaved((list) => [{ id: Date.now().toString(36), name, state: s, at: Date.now() }, ...list].slice(0, MAX_SAVED));
  };
  const openTrip = (st) => { setS(M.normalize(st)); setTab('plan'); window.scrollTo({ top: 0 }); };
  const hasOv = Object.keys(rateOv).length > 0;
  const ctx = { t, s, r, fx, money, update, items, tips, tipBind, rates, hasOv, setRatesOpen, setQuoteOpen, saveTrip, setTo, setFrom, swap };

  return html`
    <a class="skip" href="#main">${t('ui.skip')}</a>
    <${Header} t=${t} tab=${tab} setTab=${setTab} lang=${lang} setLang=${setLang} theme=${theme} setTheme=${chooseTheme}
      cur=${s.cur} setCur=${(c) => update({ cur: c })} first=${[r.to.lcur, r.to.pcur, COUNTRIES[r.from.cc]?.cur]} savedCount=${saved.length} />
    <main id="main" tabindex="-1">
      ${tab === 'plan' && html`<${Plan} ...${ctx} />`}
      ${tab === 'explore' && html`<${Explore} ...${ctx} onPlan=${(id) => { setTo(id); setTab('plan'); window.scrollTo({ top: 0 }); }} />`}
      ${tab === 'saved' && html`<${Saved} ...${ctx} saved=${saved} setSaved=${setSaved} openTrip=${openTrip} />`}
    </main>
    <${Footer} t=${t} rates=${rates} />
    <${RatesDialog} open=${ratesOpen} onClose=${() => setRatesOpen(false)} t=${t} fx=${fx} rates=${rates}
      rateOv=${rateOv} setRateOv=${setRateOv} cur=${s.cur} r=${r} />
    <${QuoteDialog} open=${quoteOpen} onClose=${() => setQuoteOpen(false)} t=${t} s=${s} r=${r} fx=${fx} money=${money}
      rates=${rates} hasOv=${hasOv} />
    ${tipView}
  `;
}

// ───────── header ─────────
function Header({ t, tab, setTab, lang, setLang, theme, setTheme, cur, setCur, first, savedCount }) {
  const tabs = [['plan', 'pencil'], ['explore', 'compass'], ['saved', 'bookmark']];
  const onKey = (e) => {
    const i = tabs.findIndex(([k]) => k === tab);
    const rtl = t.dir === 'rtl';
    const d = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const next = tabs[(i + d + tabs.length) % tabs.length][0];
    setTab(next);
    requestAnimationFrame(() => document.getElementById('tab-' + next)?.focus());
  };
  return html`<header class="top">
    <div class="top-in">
      <div class="brand">
        <span class="logo" aria-hidden="true"><${Icon} n="plane" size=${18} /></span>
        <span class="brand-text"><b>TripCalc</b><small>${t('app.tagline')}</small></span>
      </div>
      <div class="tabs" role="tablist" aria-label="TripCalc" onKeyDown=${onKey}>
        ${tabs.map(([k, ic]) => html`<button type="button" role="tab" id=${'tab-' + k} aria-controls=${'panel-' + k}
            aria-selected=${tab === k ? 'true' : 'false'} tabindex=${tab === k ? 0 : -1} class="tab" onClick=${() => setTab(k)}>
          <${Icon} n=${ic} size=${17} /><span>${t('tab.' + k)}</span>
          ${k === 'saved' && savedCount > 0 && html`<span class="count">${savedCount}</span>`}
        </button>`)}
      </div>
      <div class="tools">
        <${CurrencySelect} named value=${cur} onChange=${setCur} first=${first.filter(Boolean)} t=${t} cls="tool-cur" />
        <button type="button" class="tool" lang=${lang === 'he' ? 'en' : 'he'} title=${t('ui.langName')}
          onClick=${() => setLang(lang === 'he' ? 'en' : 'he')}><${Icon} n="globe" size=${17} /><span>${t('ui.lang')}</span></button>
        <button type="button" class="tool icon-only" aria-label=${theme === 'dark' ? t('ui.themeLight') : t('ui.theme')}
          title=${theme === 'dark' ? t('ui.themeLight') : t('ui.theme')}
          onClick=${() => setTheme(theme === 'dark' ? 'light' : 'dark')}><${Icon} n=${theme === 'dark' ? 'sun' : 'moon'} size=${18} /></button>
      </div>
    </div>
  </header>`;
}

function Footer({ t, rates }) {
  return html`<footer class="foot">
    <div class="foot-in">
      <p><b>TripCalc</b> · ${t('foot.made')} ${t('disclaimer')}</p>
      <p class="credits">${t('foot.credits')}
        ${rates.src === 'er' && html` · <a href="https://www.exchangerate-api.com" rel="noopener">${t('rates.by')}</a>`}
        · <a href="https://github.com/solosoosi/tripcalc" rel="noopener">GitHub</a></p>
    </div>
  </footer>`;
}

// ───────── plan ─────────
function Plan(p) {
  const { t, s, r } = p;
  const restricted = M.restricted(r.from.cc, r.to.cc);
  return html`<div role="tabpanel" id="panel-plan" aria-labelledby="tab-plan">
    <${Hero} ...${p} />
    <div class="plan">
      <div class="sections">
        <${SectionNav} t=${t} r=${r} money=${p.money} />
        ${(restricted || r.to.limited) && html`<div class="alert" role="note">
          <${Icon} n="alert" size=${20} />
          <div>
            ${restricted && html`<p>${t('fly.restricted', { country: t.country(r.from.cc) })}</p>`}
            ${r.to.limited && html`<p>${t('fly.limited')}</p>`}
          </div>
        </div>`}
        <${FlyCard} ...${p} />
        <${StayCard} ...${p} />
        <${FoodCard} ...${p} />
        <${MoveCard} ...${p} />
        <${SeeCard} ...${p} key=${'see-' + s.to} />
        <${EssCard} ...${p} />
        <${MoreCard} ...${p} />
      </div>
      <aside class="side" id="summary" aria-label=${t('sum.total')}>
        <${Pass} ...${p} />
      </aside>
    </div>
    <${MobileBar} ...${p} />
  </div>`;
}

function Hero({ t, s, update, items, setFrom, setTo, swap }) {
  const months = Array.from({ length: 12 }, (_, i) => i + 1);
  return html`<section class="hero" aria-labelledby="hero-title">
    <svg class="hero-arc" viewBox="0 0 1200 220" preserveAspectRatio="none" aria-hidden="true">
      <path d="M-20 210 C 300 20, 900 20, 1220 210" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3 12" stroke-linecap="round" />
    </svg>
    <div class="hero-in">
      <div class="hero-copy">
        <h1 id="hero-title">${t('hero.title')}</h1>
        <p>${t('hero.sub')}</p>
      </div>
      <div class="route">
        <div class="route-places">
          <${PlacePicker} label=${t('f.from')} value=${s.from} items=${items} onChange=${setFrom} t=${t} icon="takeoff" />
          <button type="button" class="swap" aria-label=${t('f.swap')} title=${t('f.swap')} onClick=${swap}><${Icon} n="swap" size=${18} /></button>
          <${PlacePicker} label=${t('f.to')} value=${s.to} items=${items} onChange=${setTo} t=${t} icon="landing" />
        </div>
        <div class="route-more">
          <${Travellers} t=${t} s=${s} update=${update} />
          <div class="field nights">
            <${Stepper} label=${t('f.nights')} value=${s.n} min=${1} max=${90} onChange=${(v) => update({ n: v, cr: Math.min(s.cr, v + 1) })} t=${t} compact />
          </div>
          <${WhenField} t=${t} s=${s} update=${update} months=${months} />
        </div>
      </div>
    </div>
  </section>`;
}

function WhenField({ t, s, update, months }) {
  const today = todayISO();
  const pickDates = () => {
    const y = +today.slice(0, 4);
    let dd = `${y}-${String(s.m).padStart(2, '0')}-15`;
    if (dd < today) dd = `${y + 1}${dd.slice(4)}`;
    update(M.withDate(dd));
    requestAnimationFrame(() => document.getElementById('dep')?.focus());
  };
  if (s.dd) {
    return html`<div class="field when">
      <div class="field-top">
        <label class="field-label" for="dep">${t('f.date')}</label>
        <button type="button" class="link-btn xs" onClick=${() => update({ dd: null })}>${t('f.byMonth')}</button>
      </div>
      <div class="select-wrap">
        <${Icon} n="calendar" size=${18} />
        <input id="dep" type="date" value=${s.dd} min=${today} max="2035-12-31" aria-describedby="dep-back"
          onChange=${(e) => update(M.withDate(e.target.value))} />
      </div>
      <small class="field-foot" id="dep-back">${t('f.back', { date: t.dateShort(M.addDays(s.dd, s.n)) })}</small>
    </div>`;
  }
  return html`<div class="field when">
    <div class="field-top">
      <label class="field-label" for="month">${t('f.month')}</label>
      <button type="button" class="link-btn xs" onClick=${pickDates}>${t('f.byDate')}</button>
    </div>
    <div class="select-wrap">
      <${Icon} n="calendar" size=${18} />
      <select id="month" value=${s.m} onChange=${(e) => update({ m: +e.target.value })}>
        ${months.map((m) => html`<option value=${m}>${t.month(m)}</option>`)}
      </select>
    </div>
  </div>`;
}

// Quick links to each part of the plan, with its running total. Highlights the part on screen.
function SectionNav({ t, r, money }) {
  const [cur, setCur] = useState('fly');
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return undefined;
    const seen = new Map();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => seen.set(e.target.id.slice(4), e.isIntersecting ? e.boundingClientRect.top : null));
      const top = [...seen].filter(([, v]) => v != null).sort((a, b) => a[1] - b[1])[0];
      if (top) setCur(top[0]);
    }, { rootMargin: '-30% 0px -55% 0px' });
    M.GROUPS.forEach((g) => { const el = document.getElementById('sec-' + g); if (el) io.observe(el); });
    return () => io.disconnect();
  }, []);
  const go = (e, g) => {
    e.preventDefault();
    setCur(g);
    document.getElementById('sec-' + g)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  };
  return html`<nav class="secnav" aria-label=${t('nav.label')}>
    <ul>
      ${M.GROUPS.map((g) => html`<li key=${g}>
        <a href=${'#sec-' + g} class=${cur === g ? 'on' : ''} aria-current=${cur === g ? 'true' : undefined} onClick=${(e) => go(e, g)}>
          <i class="sw" style=${{ background: `var(--c-${g})` }} aria-hidden="true"></i>
          <span>${t('g.' + g)}</span><b>${money(r.groups[g])}</b>
        </a>
      </li>`)}
    </ul>
  </nav>`;
}

function Travellers({ t, s, update }) {
  const [open, setOpen] = useState(false);
  const ref = useRef();
  useDismiss(open, setOpen, ref);
  const others = (k) => s.ad + s.sn + s.kd - s[k];
  return html`<div class="picker trav" ref=${ref}>
    <span class="field-label" id="trav-l">${t('f.who')}</span>
    <button type="button" class="picker-btn" id="trav-b" aria-haspopup="dialog" aria-expanded=${open ? 'true' : 'false'}
      aria-labelledby="trav-l trav-b" onClick=${() => setOpen(!open)}>
      <${Icon} n="users" size=${18} cls="picker-ic" />
      <span class="picker-val" id="trav-v"><span class="picker-name">${whoText(t, s, true)}</span></span>
      <${Icon} n="chevron" size=${16} cls="chev" />
    </button>
    ${open && html`<div class="pop trav-pop" role="dialog" aria-label=${t('f.who')}>
      <${Stepper} label=${t('p.adults')} value=${s.ad} min=${others('ad') > 0 ? 0 : 1} max=${30} onChange=${(v) => update({ ad: v })} t=${t} />
      <${Stepper} label=${t('p.seniors')} sub=${t('p.seniorsSub')} value=${s.sn} min=${others('sn') > 0 ? 0 : 1} max=${30} onChange=${(v) => update({ sn: v })} t=${t} />
      <${Stepper} label=${t('p.kids')} sub=${t('p.kidsSub')} value=${s.kd} min=${others('kd') > 0 ? 0 : 1} max=${30} onChange=${(v) => update({ kd: v })} t=${t} />
      <${Stepper} label=${t('p.infants')} sub=${t('p.infantsSub')} value=${s.in} min=${0} max=${10} onChange=${(v) => update({ in: v })} t=${t} />
      <button type="button" class="btn primary block" onClick=${() => setOpen(false)}>${t('p.done')}</button>
    </div>`}
  </div>`;
}

function Card({ g, t, total, money, children, aside }) {
  return html`<section class="card" id=${'sec-' + g} style=${{ '--c': `var(--c-${g})` }} aria-labelledby=${'h-' + g}>
    <header class="card-head">
      <span class="card-ic" aria-hidden="true"><${Icon} n=${GROUP_ICON[g]} size=${20} /></span>
      <h2 id=${'h-' + g}>${t('sec.' + g)}</h2>
      ${aside}
      <span class="card-total"><i class="sw" aria-hidden="true"></i>${money(total)}</span>
    </header>
    <div class="card-body">${children}</div>
  </section>`;
}
const Sub = ({ children }) => html`<h3 class="sub-h">${children}</h3>`;
const Note = ({ icon = 'info', children, tone }) => html`<p class=${'note' + (tone ? ' ' + tone : '')}><${Icon} n=${icon} size=${16} /><span>${children}</span></p>`;

function FlyCard({ t, s, r, update, money }) {
  const fq = r.flight;
  if (fq.none) {
    return html`<${Card} g="fly" t=${t} total=${r.groups.fly} money=${money}>
      <${Note}>${fq.d < 20 ? t('fly.same') : t('fly.none', { km: t.int(fq.d) })}<//>
    <//>`;
  }
  const sel = fq.sel;
  const ex = r.from.cc === 'IL' ? 'IL' : 'gen';
  const opts = fq.list.map((o) => ({
    v: o.id,
    title: fq.route ? (t.lang === 'he' ? o.he : o.en) : t('fare.' + o.id),
    price: money(o.usd),
    sub: fq.route ? (o.note ? o.note[t.lang] : t('fare.' + o.kind)) : t(`fareEx.${ex}.${o.id}`),
  }));
  const seats = r.people.seats;
  const dates = s.dd ? M.tripDates(s, todayISO()) : null;
  const lead = dates?.lead;
  const leadKey = lead == null ? null : lead < 0 ? 'past' : lead < 14 ? 'late' : lead <= 60 ? 'mid' : 'early';
  const leadLevel = { late: 2, mid: 1, early: 0 }[leadKey];
  return html`<${Card} g="fly" t=${t} total=${r.groups.fly} money=${money}>
    <${Note} icon="clock">${t('fly.info', { km: t.int(fq.d), h: t.dec(fq.hours, 1) })}<//>
    ${fq.holiday && html`<${Note} icon="calendar" tone="warn">${t('fly.hol.' + fq.holiday.id, { pct: Math.round((fq.holiday.f - 1) * 100) })}<//>`}
    ${leadKey && html`<p class="note"><${Icon} n="info" size=${16} /><span>${t('fly.lead.' + leadKey, { n: t.int(lead) })}</span>
      ${leadLevel != null && leadLevel !== s.fl && !s.fo && html`<button type="button" class="btn sm" onClick=${() => update({ fl: leadLevel })}>${t('fly.useLevel')}</button>`}</p>`}
    <div class="field-label with-hint"><span>${fq.route ? t('fly.airline') : t('fly.fare')}</span><small>${t('fly.rt')}</small></div>
    <${Options} label=${fq.route ? t('fly.airline') : t('fly.fare')} value=${sel.id} options=${opts} onChange=${(v) => update({ fa: v })}
      cls=${opts.length === 4 ? 'cols-2' : 'cols-3'} />
    <div class="row-2">
      <${Seg} label=${t('fly.level')} value=${s.fl} onChange=${(v) => update({ fl: v })}
        options=${[0, 1, 2].map((v) => ({ v, title: t('fly.lvl' + v) }))} />
      <${Seg} label=${t('fly.cabin')} value=${s.cb} onChange=${(v) => update({ cb: v })}
        options=${['eco', 'pre', 'bus'].map((v) => ({ v, title: t('fly.cab.' + v) }))} />
    </div>
    <div class="list">
      <${Switch} label=${t('fly.weekend')} sub=${s.dd ? t('fly.weekendAuto', { day: t.weekday(s.dd) }) : t('fly.weekendSub')} checked=${!!s.wk}
        disabled=${!!s.dd} onChange=${(v) => update({ wk: v ? 1 : 0 })} />
      <${Switch} label=${t('fly.carryon')} checked=${sel.co === 0 || !!s.co} disabled=${sel.co === 0}
        sub=${sel.co > 0 ? t('fly.carryonFee', { price: money(sel.co) }) : t('fly.carryonIncl')} onChange=${(v) => update({ co: v ? 1 : 0 })} />
      <${Stepper} label=${t('fly.checked')} value=${s.ck} min=${0} max=${Math.max(10, seats * 3)} t=${t}
        sub=${sel.ck > 0 ? t('fly.checkedSub', { price: money(sel.ck) }) : t('fly.checkedIncl')} onChange=${(v) => update({ ck: v })} />
      <${Switch} label=${t('fly.seats')} checked=${sel.seat === 0 ? false : !!s.st} disabled=${sel.seat === 0}
        sub=${sel.seat > 0 ? t('fly.seatsSub', { price: money(sel.seat) }) : t('fly.carryonIncl')} onChange=${(v) => update({ st: v ? 1 : 0 })} />
    </div>
    ${s.in > 0 && html`<${Note}>${t('fly.infants')}<//>`}
    <${MoneyInput} label=${t('fly.override')} value=${s.fo} onChange=${(v) => update({ fo: v })} cur=${s.cur} t=${t}
      first=${[r.to.pcur, COUNTRIES[r.from.cc]?.cur]} placeholder=${t.int(money.value(sel.usd))} />
  <//>`;
}

function StayCard({ t, s, r, update, money }) {
  const sq = r.stay;
  const line = r.lines.find((l) => l.key === 'lodging');
  const tax = r.lines.find((l) => l.key === 'citytax');
  const type = line.type;
  const perKey = (ty) => (ty === 'hostel' ? 'stay.perBed' : ty === 'apt' ? 'stay.perApt' : 'stay.perRoom');
  const opts = M.STAY_TYPES.map((ty) => ({
    v: ty, title: t('stay.' + ty),
    price: ty === 'own' ? t('stay.free') : money(sq.unit[ty]),
    sub: ty === 'own' ? '' : t(perKey(ty)),
  }));
  const f = sq.season;
  const pct = Math.round(Math.abs(f - 1) * 100);
  const season = f >= 1.05 ? t('stay.high', { month: t.month(s.m), pct }) : f <= 0.95 ? t('stay.low', { month: t.month(s.m), pct }) : t('stay.avg', { month: t.month(s.m) });
  const hasTax = (r.to.tt > 0 || r.to.ttp > 0) && type !== 'own';
  const unit = type === 'hostel' ? 'bed' : type === 'apt' ? 'apt' : 'room';
  return html`<${Card} g="stay" t=${t} total=${r.groups.stay} money=${money}>
    <${Options} label=${t('sec.stay')} value=${type} options=${opts} onChange=${(v) => update({ sy: v, syo: null })} cls="cols-3" />
    ${type !== 'own' && html`<${Note} icon="calendar">${season}<//>`}
    ${['budget', 'mid', 'upscale'].includes(type) && html`<div class="list">
      <${Stepper} label=${t('stay.rooms')} sub=${t('stay.roomsSub', { n: sq.roomsAuto })} value=${s.rm ?? sq.roomsAuto} min=${1} max=${30} t=${t}
        onChange=${(v) => update({ rm: v === sq.roomsAuto ? null : v })} />
    </div>`}
    ${hasTax && html`<div class="list">
      <${Switch} label=${t('stay.tax')} sub=${`${t('stay.taxSub')}${tax ? ' · ' + money(tax.usd) : ''}`} checked=${s.tx !== 0}
        onChange=${(v) => update({ tx: v ? 1 : 0 })} />
    </div>`}
    ${type !== 'own' && html`<${MoneyInput} label=${t('stay.override', { unit: t('unit.' + unit) })} value=${s.syo}
      onChange=${(v) => update({ syo: v })} cur=${s.cur} t=${t} first=${[r.to.pcur]} placeholder=${t.int(money.value(sq.unit[type]))} />`}
  <//>`;
}

function FoodCard({ t, s, r, fx, update, money }) {
  const to = r.to;
  const opts = [0, 1, 2].map((l) => ({ v: l, title: t('food.l' + l), price: money(fx.toUSD(to.food[l], to.pcur)), sub: t('food.s' + l) }));
  return html`<${Card} g="food" t=${t} total=${r.groups.food} money=${money}>
    <div class="field-label with-hint"><span>${t('sec.food')}</span><small>${t('food.perDay')}</small></div>
    <${Options} label=${t('sec.food')} value=${s.fd} options=${opts} onChange=${(v) => update({ fd: v, fdo: null })} cls="cols-3" />
    ${r.people.kids > 0 && html`<${Note}>${t('food.kids')}<//>`}
    <div class="row-2">
      <${Seg} label=${t('food.night')} value=${s.nl} onChange=${(v) => update({ nl: v })}
        options=${[0, 1, 2].map((v) => ({ v, title: t('food.n' + v) }))} />
      <p class="seg-hint">${t('food.nightSub')}</p>
    </div>
    <${MoneyInput} label=${t('food.override')} value=${s.fdo} onChange=${(v) => update({ fdo: v })} cur=${s.cur} t=${t}
      first=${[to.pcur]} placeholder=${t.int(money.value(fx.toUSD(to.food[s.fd], to.pcur)))} />
  <//>`;
}

function MoveCard({ t, s, r, fx, update, money }) {
  const fq = r.flight;
  const hq = r.home;
  const lq = r.local;
  const to = r.to;
  const homeSub = {
    train: t('home.trainSub', { price: money(hq.unit.train) }), park: t('home.parkSub', { price: money(hq.unit.park) }),
    valet: t('home.valetSub', { price: money(hq.unit.valetDay) }), taxi: t('home.taxiSub', { price: money(hq.unit.taxi) }),
    ride: t('home.rideSub'),
  };
  const homeOpts = M.HOME_MODES.map((m) => ({ v: m, title: t('home.' + m), price: money(hq.cost[m]), sub: homeSub[m] }));
  const apOpts = r.airport.map((o) => ({
    v: o.i, title: o[t.lang] || t('ap.' + o.kind), price: money(o.cost),
    sub: (o.rt ? t('ap.rt', { price: money(o.u) }) : o.per === 'v' ? t('ap.v', { price: money(o.u), cap: o.cap }) : t('ap.p', { price: money(o.u) }))
      + (o.cov ? ' · ' + t('ap.cov', { n: o.cov }) : ''),
  }));
  const apSel = r.airport[s.ap] || r.airport[0];
  const localSub = { pt: t('local.ptSub'), walk: t('local.walkSub'), taxi: t('local.taxiSub', { price: money(lq.taxiDay) }), none: t('local.noneSub') };
  const localOpts = M.LOCAL_MODES.map((m) => ({ v: m, title: t('local.' + m), price: money(lq.cost[m]), sub: localSub[m] }));
  const carDaily = fx.toUSD(to.car, to.pcur);
  const fuel = 14 * Math.max(0.5, to.pl / 100);
  const ground = r.lines.find((l) => l.key === 'ground');
  return html`<${Card} g="move" t=${t} total=${r.groups.move} money=${money}>
    ${!fq.none && html`
      <${Sub}>${t('move.home')}<//>
      ${r.haifa ? html`<${Note} icon="info">${t('home.haifa')}<//>` : html`
        <${Options} label=${t('move.home')} value=${s.hm} options=${homeOpts} onChange=${(v) => update({ hm: v, ho: null })} cls="cols-3" />
        ${['park', 'valet', 'taxi'].includes(s.hm) && html`<div class="list">
          <${Stepper} label=${t('move.cars')} value=${s.hc} min=${1} max=${10} onChange=${(v) => update({ hc: v })} t=${t} />
        </div>`}
        ${s.hm !== 'ride' && html`<${MoneyInput} label=${t('ov.home.' + s.hm)} value=${s.ho} onChange=${(v) => update({ ho: v })} cur=${s.cur} t=${t}
          first=${[COUNTRIES[r.from.cc]?.cur]} placeholder=${t.int(money.value(hq.unit[s.hm]))} />`}
      `}
      <${Sub}>${t('move.airport')}<//>
      <${Options} label=${t('move.airport')} value=${apSel?.i} options=${apOpts} onChange=${(v) => update({ ap: v, apo: null })} cls="cols-2" />
      <${MoneyInput} label=${t(apSel?.rt ? 'ov.ap.rt' : apSel?.per === 'v' ? 'ov.ap.v' : 'ov.ap.p')} value=${s.apo} onChange=${(v) => update({ apo: v })} cur=${s.cur} t=${t}
        first=${[to.pcur]} placeholder=${apSel ? t.int(money.value(apSel.u)) : ''} />
    `}
    ${ground && html`<${Note}>${t('l.ground')}: ${money(ground.usd)}<//>`}
    <${Sub}>${t('move.local')}<//>
    <${Options} label=${t('move.local')} value=${s.lt} options=${localOpts} onChange=${(v) => update({ lt: v, lto: null })} cls="cols-2" />
    ${lq.covered > 0 && s.lt !== 'taxi' && s.lt !== 'none' && html`<${Note}>${t('local.covered', { n: lq.covered })}<//>`}
    ${(s.lt === 'pt' || s.lt === 'walk' || s.lt === 'taxi') && html`<${MoneyInput} label=${t('ov.local.' + s.lt)} value=${s.lto}
      onChange=${(v) => update({ lto: v })} cur=${s.cur} t=${t} first=${[to.pcur]}
      placeholder=${t.int(money.value(s.lt === 'taxi' ? lq.taxiDay : s.lt === 'walk' ? lq.one : lq.day))} />`}
    <${Sub}>${t('move.car')}<//>
    <div class="list">
      <${Stepper} label=${t('move.carDays')} sub=${t('move.carSub', { price: money(carDaily), fuel: money(fuel) })}
        value=${s.cr} min=${0} max=${s.n + 1} onChange=${(v) => update({ cr: v })} t=${t} />
    </div>
    ${s.cr > 0 && html`<${MoneyInput} label=${t('ov.car')} value=${s.cro} onChange=${(v) => update({ cro: v })} cur=${s.cur} t=${t}
      first=${[to.pcur]} placeholder=${t.int(money.value(carDaily))} />`}
  <//>`;
}

function SeeCard({ t, s, r, fx, update, money }) {
  const to = r.to;
  const [cat, setCat] = useState('all');
  const [form, setForm] = useState({ n: '', a: '', k: '', c: to.pcur });
  const sel = M.selectedAttractions(s, to);
  const cats = [...new Set(to.att.map((a) => a.cat))];
  const list = to.att.filter((a) => cat === 'all' || a.cat === cat);
  const mine = (s.ca && s.ca[to.id]) || [];
  const kids = r.people.kids;
  const toggle = (id) => {
    const next = new Set(sel);
    if (next.has(id)) next.delete(id); else next.add(id);
    update((p) => ({ at: { ...p.at, [to.id]: [...next] } }));
  };
  const priceText = (a) => {
    if (a.g) return t('see.group', { price: money(fx.toUSD(a.a, to.pcur)), g: a.g });
    if (!a.a && !a.k) return t('see.free');
    const ad = a.a ? `${money(fx.toUSD(a.a, to.pcur))} ${t('see.adult')}` : `${t('see.free')} ${t('see.adult')}`;
    if (!kids) return ad;
    return `${ad} · ${a.k ? money(fx.toUSD(a.k, to.pcur)) : t('see.free')} ${t('see.child')}`;
  };
  const add = (e) => {
    e.preventDefault();
    const a = parseFloat(form.a) || 0;
    const k = parseFloat(form.k) || 0;
    if (!form.n.trim() && !a) return;
    update((p) => ({ ca: { ...p.ca, [to.id]: [...((p.ca && p.ca[to.id]) || []), { n: form.n.trim().slice(0, 60), a, k, c: form.c }] } }));
    setForm({ n: '', a: '', k: '', c: form.c });
  };
  const remove = (i) => update((p) => ({ ca: { ...p.ca, [to.id]: mine.filter((_, j) => j !== i) } }));
  const count = sel.size + mine.length;
  return html`<${Card} g="see" t=${t} total=${r.groups.see} money=${money}
      aside=${html`<span class="pill">${t('see.count', { n: count })}</span>`}>
    ${to.generic && html`<${Note}>${t('see.generic')}<//>`}
    <div class="chips" role="radiogroup" aria-label=${t('sec.see')}>
      ${['all', ...cats].map((c) => html`<button type="button" role="radio" aria-checked=${cat === c ? 'true' : 'false'} class="chip"
        onClick=${() => setCat(c)}>${c === 'all' ? t('see.all') : t('cat.' + c)}</button>`)}
      <span class="chips-end">
        <button type="button" class="link-btn" onClick=${() => update((p) => { const at = { ...p.at }; delete at[to.id]; return { at }; })}>${t('see.suggested')}</button>
        <button type="button" class="link-btn" onClick=${() => update((p) => ({ at: { ...p.at, [to.id]: [] } }))}>${t('see.clear')}</button>
      </span>
    </div>
    <ul class="atts">
      ${list.map((a) => {
        const on = sel.has(a.id);
        return html`<li key=${a.id}><button type="button" role="checkbox" aria-checked=${on ? 'true' : 'false'} class="att" onClick=${() => toggle(a.id)}>
          <span class="box" aria-hidden="true">${on && html`<${Icon} n="check" size=${14} />`}</span>
          <span class="att-text">
            <span class="att-name">${t.lang === 'he' ? a.he : a.en}</span>
            <span class="att-meta"><span class="tag">${t('cat.' + a.cat)}</span>${priceText(a)}</span>
          </span>
          <span class="att-cost">${money(M.attractionCost(a, s, to.pcur, fx))}</span>
        </button></li>`;
      })}
      ${mine.map((c, i) => html`<li key=${'c' + i} class="att mine">
        <span class="box on" aria-hidden="true"><${Icon} n="check" size=${14} /></span>
        <span class="att-text">
          <span class="att-name">${c.n || t('l.custom')}</span>
          <span class="att-meta"><span class="tag">${t('see.mine')}</span>${money(fx.toUSD(c.a, c.c))} ${t('see.adult')}${kids ? ` · ${money(fx.toUSD(c.k, c.c))} ${t('see.child')}` : ''}</span>
        </span>
        <button type="button" class="icon-btn" aria-label=${t('see.remove', { name: c.n || t('l.custom') })} onClick=${() => remove(i)}><${Icon} n="trash" size=${16} /></button>
      </li>`)}
    </ul>
    <form class="add-form" onSubmit=${add}>
      <span class="field-label">${t('see.add')}</span>
      <div class="add-row">
        <input type="text" aria-label=${t('see.name')} placeholder=${t('see.name')} value=${form.n} maxlength="60"
          onInput=${(e) => setForm({ ...form, n: e.target.value })} />
        <input type="text" inputmode="decimal" aria-label=${t('see.adultPrice')} placeholder=${t('see.adultPrice')} value=${form.a}
          onInput=${(e) => setForm({ ...form, a: e.target.value })} />
        <input type="text" inputmode="decimal" aria-label=${t('see.childPrice')} placeholder=${t('see.childPrice')} value=${form.k}
          onInput=${(e) => setForm({ ...form, k: e.target.value })} />
        <${CurrencySelect} value=${form.c} first=${[to.pcur, s.cur]} t=${t} onChange=${(c) => setForm({ ...form, c })} />
        <button type="submit" class="btn"><${Icon} n="plus" size=${16} />${t('see.addBtn')}</button>
      </div>
    </form>
  <//>`;
}

const skiPrice = (cc) => { const k = SKI_INS[cc] || SKI_INS.gen; return [k.p, k.cur]; };
function EssCard({ t, s, r, fx, update, money }) {
  const q = M.essQuote(s, r.from, r.to, fx);
  const adults = r.people.adults;
  const insOpts = ['card', 'basic', 'full'].map((l) => ({
    v: l, title: t('ins.' + l), price: l === 'card' ? t('stay.free') : money(q.ins[l]),
    sub: l === 'card' ? t('ins.cardSub') : t('ins.sub', { price: money(q.ins[l]) }),
  }));
  const simOpts = ['esim', 'roam', 'none'].map((ty) => ({
    v: ty, title: t('sim.' + ty), price: ty === 'none' ? t('stay.free') : money(q.sim[ty]), sub: ty === 'none' ? '' : t('sim.sub', { price: money(q.sim[ty]) }),
  }));
  const v = r.visa;
  const visaUSD = fx.toUSD(v.amount, v.cur);
  const hint = r.from.cc === r.to.cc ? 'none' : v.hint || 'generic';
  return html`<${Card} g="ess" t=${t} total=${r.groups.ess} money=${money}>
    <${Sub}>${t('ins.title')}<//>
    <${Options} label=${t('ins.title')} value=${s.ins} options=${insOpts} onChange=${(x) => update({ ins: x, inso: null })} cls="cols-3" />
    ${s.sn > 0 && html`<${Note}>${t('ins.seniors')}<//>`}
    <div class="list">
      <${Switch} label=${t('ins.ski')} sub=${t('ins.skiSub', { price: money(fx.toUSD(...skiPrice(r.from.cc))) })} checked=${!!s.sk}
        onChange=${(x) => update({ sk: x ? 1 : 0 })} />
    </div>
    <${MoneyInput} label=${t('ins.override')} value=${s.inso} onChange=${(x) => update({ inso: x })} cur=${s.cur} t=${t}
      first=${[INSURANCE[r.from.cc]?.cur]} placeholder=${t.int(money.value(q.ins[s.ins]))} />
    <${Sub}>${t('sim.title')}<//>
    <${Options} label=${t('sim.title')} value=${s.sim} options=${simOpts} onChange=${(x) => update({ sim: x, simo: null })} cls="cols-3" />
    ${s.sim !== 'none' && html`<div class="list">
      <${Stepper} label=${t('sim.lines')} value=${s.ln ?? adults} min=${0} max=${40} t=${t} onChange=${(x) => update({ ln: x === adults ? null : x })} />
    </div>
    <${MoneyInput} label=${t('sim.override')} value=${s.simo} onChange=${(x) => update({ simo: x })} cur=${s.cur} t=${t}
      placeholder=${t.int(money.value(q.sim[s.sim]))} />`}
    <${Sub}>${t('visa.title')}<//>
    <${Note} icon="info">${t('visa.' + hint)}${visaUSD > 0 ? ' ' + t('visa.sub', { price: money(visaUSD) }) : ''}<//>
    ${r.from.cc !== r.to.cc && html`<${MoneyInput} label=${t('visa.override')} value=${s.vo} onChange=${(x) => update({ vo: x })} cur=${s.cur} t=${t}
      first=${[v.cur]} placeholder=${t.int(money.value(visaUSD))} />`}
  <//>`;
}

function MoreCard({ t, s, r, fx, update, money }) {
  const [form, setForm] = useState({ n: '', v: '', c: s.cur, u: 'g' });
  const add = (e) => {
    e.preventDefault();
    const v = parseFloat(form.v);
    if (!Number.isFinite(v) || v <= 0) return;
    update((p) => ({ cx: [...p.cx, { n: form.n.trim().slice(0, 60), v, c: form.c, u: form.u }] }));
    setForm({ ...form, n: '', v: '' });
  };
  const customLines = r.lines.filter((l) => l.key === 'custom');
  const ln = (k) => r.lines.find((l) => l.key === k);
  const homeCur = COUNTRIES[r.from.cc]?.cur;
  const feeDefault = CARD_FEE[r.from.cc] ?? CARD_FEE.gen;
  const fee = s.cf ?? feeDefault;
  const feeChoices = [...new Set([...CARD_FEE_CHOICES, fee])].sort((a, b) => a - b);
  const af = AIRPORT_FOOD[r.from.cc] || AIRPORT_FOOD.gen;
  const pet = PET[r.from.cc] || PET.gen;
  return html`<${Card} g="more" t=${t} total=${r.groups.more} money=${money}>
    <${Sub}>${t('hid.title')}<//>
    ${r.cardFee > 0 || s.cf != null ? html`
      <div class="field-label with-hint first"><span>${t('hid.card')}</span>
        <small>${t('hid.cardSub', { pct: t.dec(fee, 2), cur: t.currency(r.to.lcur), price: money(ln('cardfee')?.usd || 0) })}</small></div>
      <${Seg} label=${t('hid.card')} hideLabel value=${fee} onChange=${(v) => update({ cf: v === feeDefault ? null : v })}
        options=${feeChoices.map((v) => ({ v, title: `${t.dec(v, 2)}%` }))} />
      <${Note}>${r.from.cc === 'IL' ? t('hid.cardHint') : t('hid.cardHintGen')}<//>`
    : html`<${Note}>${t('hid.cardNone')}<//>`}
    ${r.to.stx > 0 && html`<${Note} icon="receipt">${t('hid.salestax', { pct: t.dec(r.to.stx, 3) })} ${money(ln('salestax')?.usd || 0)}<//>`}
    <div class="list">
      <${Switch} label=${t('hid.tips')} sub=${r.tip > 0 ? `${t('hid.tipsSub', { pct: r.tip })}${ln('tips') ? ' · ' + money(ln('tips').usd) : ''}` : t('hid.tipsNone')}
        checked=${r.tip > 0 && !!s.tp} disabled=${r.tip === 0} onChange=${(v) => update({ tp: v ? 1 : 0 })} />
      ${!r.flight.none && html`<${Switch} label=${t('hid.af')} sub=${t('hid.afSub', { price: money(fx.toUSD(af.p, af.cur)) })}
        checked=${!!s.af} onChange=${(v) => update({ af: v ? 1 : 0 })} />`}
      <${Stepper} label=${t('hid.pets')} sub=${t('hid.petsSub', { price: money(ln('pets')?.unit ?? fx.toUSD(pet.p, pet.cur)) })}
        value=${s.pe} min=${0} max=${10} t=${t} onChange=${(v) => update({ pe: v })} />
      <${Stepper} label=${t('hid.luggage')} sub=${t('hid.luggageSub', { price: money(10 * Math.max(0.5, r.to.pl / 100)) })}
        value=${s.ls} min=${0} max=${20} t=${t} onChange=${(v) => update({ ls: v })} />
    </div>
    ${s.pe > 0 && html`<${MoneyInput} label=${t('ov.pets')} value=${s.peo} onChange=${(x) => update({ peo: x })} cur=${s.cur} t=${t}
      first=${[homeCur]} placeholder=${t.int(money.value(fx.toUSD(pet.p, pet.cur)))} />`}
    <${Sub}>${t('more.shop')}<//>
    <${MoneyInput} open label=${`${t('more.shop')} · ${t('more.shopSub')}`} value=${s.sh} onChange=${(x) => update({ sh: x })} cur=${s.cur} t=${t}
      first=${[r.to.lcur]} placeholder="0" />
    <${Sub}>${t('more.custom')}<//>
    ${s.cx.length > 0 && html`<ul class="cx">
      ${s.cx.map((c, i) => {
        const l = customLines.find((x) => x.idx === i);
        return html`<li key=${i}>
          <span class="cx-name">${c.n || t('l.custom')}</span>
          <span class="cx-meta">${money.in(c.v, c.c)} ${t('more.u.' + c.u)}</span>
          <span class="cx-sum">${money(l ? l.usd : 0)}</span>
          <button type="button" class="icon-btn" aria-label=${`${t('more.remove')}: ${c.n || t('l.custom')}`}
            onClick=${() => update((p) => ({ cx: p.cx.filter((_, j) => j !== i) }))}><${Icon} n="trash" size=${16} /></button>
        </li>`;
      })}
    </ul>`}
    <form class="add-form" onSubmit=${add}>
      <span class="field-label">${t('more.add')}</span>
      <div class="add-row">
        <input type="text" aria-label=${t('more.name')} placeholder=${t('more.name')} value=${form.n} maxlength="60" onInput=${(e) => setForm({ ...form, n: e.target.value })} />
        <input type="text" inputmode="decimal" aria-label=${t('more.amount')} placeholder=${t('more.amount')} value=${form.v} onInput=${(e) => setForm({ ...form, v: e.target.value })} />
        <${CurrencySelect} value=${form.c} first=${[s.cur, r.to.lcur]} t=${t} onChange=${(c) => setForm({ ...form, c })} />
        <select aria-label=${t('more.amount')} value=${form.u} onChange=${(e) => setForm({ ...form, u: e.target.value })}>
          ${M.CUSTOM_UNITS.map((u) => html`<option value=${u}>${t('more.u.' + u)}</option>`)}
        </select>
        <button type="submit" class="btn"><${Icon} n="plus" size=${16} />${t('see.addBtn')}</button>
      </div>
    </form>
    <div class="range-field">
      <label class="field-label" for="buffer">${t('more.buffer')}<small>${t('more.bufferSub')}</small></label>
      <div class="range-row">
        <input id="buffer" type="range" min="0" max="30" step="1" value=${s.bf} onInput=${(e) => update({ bf: +e.target.value })}
          aria-valuetext=${`${s.bf}%`} style=${{ '--p': `${(s.bf / 30) * 100}%` }} />
        <output for="buffer">${s.bf}%</output>
      </div>
    </div>
  <//>`;
}

// ───────── the summary "boarding pass" ─────────
function Pass({ t, s, r, fx, money, update, tips, tipBind, rates, hasOv, setRatesOpen, setQuoteOpen, saveTrip }) {
  const [flash, setFlash] = useFlash();
  const groups = M.GROUPS.filter((g) => r.groups[g] >= 0.5);
  const total = r.total || 1;
  const fq = r.flight;
  const code = (p) => p.iata || p.cc;
  const local = r.localSpend;
  const localCur = r.to.lcur;
  const budgetUSD = s.budget ? fx.toUSD(s.budget.v, s.budget.c) : null;
  const tipText = (tp) => {
    switch (tp.key) {
      case 'airline': return fq.route ? t('tip.airline', { name: t.lang === 'he' ? tp.opt.he : tp.opt.en }) : t('tip.fare.' + tp.opt.id);
      case 'month': return t('tip.month', { month: t.month(tp.month) });
      case 'stay': return t('tip.stay', { name: t.lang === 'en' ? t('stay.' + tp.type).toLowerCase() : t('stay.' + tp.type) });
      case 'food': return t('tip.food' + tp.patch.fd);
      case 'airport': return t('tip.airport', { name: tp.opt[t.lang] || t('ap.' + tp.opt.kind) });
      case 'date': return t('tip.date', { date: t.dateShort(tp.date) });
      default: return t('tip.' + tp.key);
    }
  };
  const link = () => location.href.split('#')[0] + '#t=' + M.encodeState(s);
  return html`<section class="pass" aria-labelledby="pass-title">
    <div class="pass-top">
      <div class="pass-kicker"><span>${t('sum.pass')}</span><span>${whoText(t, s, true)} · ${t.n('n.night', s.n)} · ${whenText(t, s)}</span></div>
      <div class="pass-route">
        <div class="pass-end"><b class="code-lg">${code(r.from)}</b><span>${placeName(t, r.from)}</span></div>
        <div class="pass-path" aria-hidden="true">
          <span class="dash"></span><${Icon} n="plane" size=${18} cls="pass-plane" /><span class="dash"></span>
          <small>${fq.none ? t('sum.noFlight') : t('ex.hShort', { h: t.dec(fq.hours, 1) })}</small>
        </div>
        <div class="pass-end end"><b class="code-lg">${code(r.to)}</b><span>${placeName(t, r.to)}</span></div>
      </div>
    </div>
    <div class="pass-body">
      <h2 id="pass-title" class="pass-label">${t('sum.total')}</h2>
      <div class="hero-num" aria-live="polite">${money(r.total)}</div>
      <p class="pass-sub">${t('sum.pp', { price: money(r.perPerson) })} · ${t('sum.pd', { price: money(r.perDay) })}</p>
      <div class="segbar" aria-hidden="true">
        ${groups.map((g) => html`<span class="segbar-part" style=${{ flexGrow: r.groups[g], background: `var(--c-${g})` }}
          ...${tipBind([{ c: `var(--c-${g})`, k: t('g.' + g), v: `${money(r.groups[g])} · ${Math.round((r.groups[g] / total) * 100)}%` }])}></span>`)}
      </div>
      <ul class="bd">
        ${groups.map((g) => html`<li key=${g}>
          <details>
            <summary>
              <i class="sw" style=${{ background: `var(--c-${g})` }} aria-hidden="true"></i>
              <span class="bd-name">${t('g.' + g)}</span>
              <span class="bd-pct">${Math.round((r.groups[g] / total) * 100)}%</span>
              <span class="bd-amt">${money(r.groups[g])}</span>
              <${Icon} n="chevron" size=${16} cls="chev" />
            </summary>
            <ul class="bd-lines">
              ${r.lines.filter((l) => l.group === g && l.usd >= 0.5).map((l) => html`<li>
                <span class="bd-line-text"><span>${lineLabel(t, l)}</span><small>${lineDetail(t, l, r, money)}</small></span>
                <span class="bd-amt">${money(l.usd)}</span>
              </li>`)}
            </ul>
          </details>
        </li>`)}
      </ul>
    </div>
    <div class="perf" aria-hidden="true"></div>
    <div class="pass-body">
      <div class="split">
        <div><span class="pass-label">${t('sum.prepaid')}</span><b>${money(r.total - local)}</b></div>
        <div><span class="pass-label">${t('sum.there')}</span><b>${money(local)}</b>
          ${localCur !== s.cur && html`<small>${t('sum.local', { price: money.in(fx.fromUSD(local, localCur), localCur) })}</small>`}</div>
      </div>
      <${Budget} t=${t} s=${s} update=${update} money=${money} total=${r.total} budgetUSD=${budgetUSD} />
      ${tips.length > 0 && html`<div class="tips">
        <h3 class="pass-label"><${Icon} n="piggy" size=${16} />${t('sum.tips')}</h3>
        <ul>
          ${tips.map((tp) => html`<li key=${tp.key}>
            <span class="tip-text"><span>${tipText(tp)}</span><small>${t('sum.saves', { price: money(tp.save) })}</small></span>
            <button type="button" class="btn sm" onClick=${() => update(tp.patch)}
              aria-label=${`${t('sum.apply')}: ${tipText(tp)}`}>${t('sum.apply')}</button>
          </li>`)}
        </ul>
      </div>`}
      <button type="button" class="btn quote-btn block" onClick=${() => setQuoteOpen(true)}>
        <${Icon} n="receipt" size=${17} />${t('q.open')}</button>
      <div class="actions">
        <button type="button" class="btn primary" onClick=${() => { saveTrip(); setFlash('save'); }}>
          <${Icon} n=${flash === 'save' ? 'check' : 'bookmark'} size=${16} />${flash === 'save' ? t('act.saved') : t('act.save')}</button>
        <button type="button" class="btn" onClick=${async () => { if (await copyText(link())) setFlash('link'); }}>
          <${Icon} n=${flash === 'link' ? 'check' : 'link'} size=${16} />${flash === 'link' ? t('act.linkDone') : t('act.link')}</button>
        <button type="button" class="btn" onClick=${async () => { if (await copyText(summaryText(t, s, r, money, link()))) setFlash('copy'); }}>
          <${Icon} n=${flash === 'copy' ? 'check' : 'copy'} size=${16} />${flash === 'copy' ? t('act.copyDone') : t('act.copy')}</button>
        <button type="button" class="btn" onClick=${() => window.print()}><${Icon} n="print" size=${16} />${t('act.print')}</button>
      </div>
      <span class="sr-only" aria-live="polite">${flash === 'save' ? t('act.saved') : flash === 'link' ? t('act.linkDone') : flash === 'copy' ? t('act.copyDone') : ''}</span>
      <div class="barcode" aria-hidden="true"></div>
      <p class="rates-line">
        ${t('rates.line', { src: t('rates.' + (hasOv ? 'mine' : rates.src === 'fallback' ? 'fallback' : 'live')), date: t.date(rates.date) })}
        <button type="button" class="link-btn" onClick=${() => setRatesOpen(true)}>${t('rates.edit')}</button>
      </p>
      <p class="fine">${t('disclaimer')}</p>
    </div>
  </section>`;
}

function Budget({ t, s, update, money, total, budgetUSD }) {
  const [txt, setTxt] = useState(s.budget ? String(s.budget.v) : '');
  useEffect(() => { setTxt(s.budget ? String(s.budget.v) : ''); }, [s.budget?.v]);
  const over = budgetUSD != null && total > budgetUSD;
  const pct = budgetUSD ? Math.min(100, (total / budgetUSD) * 100) : 0;
  return html`<div class="budget">
    <label class="pass-label" for="budget">${t('sum.budget')}</label>
    <div class="budget-row">
      <input id="budget" type="text" inputmode="decimal" placeholder=${t('sum.budgetSet')} value=${txt}
        onInput=${(e) => {
          setTxt(e.target.value);
          const v = parseFloat(e.target.value.replace(/[,\s]/g, ''));
          update({ budget: Number.isFinite(v) && v > 0 ? { v, c: s.cur } : null });
        }} />
      <span class="budget-cur">${s.budget ? s.budget.c : s.cur}</span>
    </div>
    ${budgetUSD != null && html`<div class=${'meter ' + (over ? 'bad' : 'good')}>
      <div class="meter-track"><span style=${{ width: pct + '%' }}></span></div>
      <p><${Icon} n=${over ? 'alert' : 'check'} size=${16} />${over ? t('sum.over', { price: money(total - budgetUSD) }) : t('sum.within', { price: money(budgetUSD - total) })}</p>
    </div>`}
  </div>`;
}

function MobileBar({ t, r, money }) {
  // Hide the bar while the summary is on screen: it would repeat the total and cover the list.
  const [away, setAway] = useState(false);
  useEffect(() => {
    const el = document.getElementById('summary');
    if (!el || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver(([e]) => setAway(e.isIntersecting), { rootMargin: '0px 0px -25% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return html`<div class=${'mbar' + (away ? ' away' : '')}>
    <div class="mbar-text"><b>${money(r.total)}</b><small>${t('sum.pp', { price: money(r.perPerson) })}</small></div>
    <button type="button" class="btn primary" onClick=${() => document.getElementById('summary')?.scrollIntoView({ behavior: 'smooth' })}>
      ${t('ui.breakdown')}<${Icon} n="chevron" size=${16} /></button>
  </div>`;
}

// ───────── exchange-rate dialog ─────────
function RatesDialog({ open, onClose, t, fx, rates, rateOv, setRateOv, cur, r }) {
  const ref = useRef();
  const base = useMemo(() => M.makeFx(rates.rates, {}), [rates]);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  const list = [...new Set([r.to.pcur, r.to.lcur, HOME_PRESETS[r.from.cc]?.cur, COUNTRIES[r.from.cc]?.cur, 'USD', 'EUR', ...Object.keys(rateOv)])]
    .filter((c) => c && c !== cur && c in FALLBACK_RATES);
  const set = (c, txt) => {
    const v = parseFloat(String(txt).replace(/[,\s]/g, ''));
    setRateOv((o) => {
      const n = { ...o };
      if (Number.isFinite(v) && v > 0) n[c] = [cur, v]; else delete n[c];
      return n;
    });
  };
  const fmt = (v) => new Intl.NumberFormat(t.locale, { maximumSignificantDigits: 5 }).format(v);
  return html`<dialog ref=${ref} class="dialog" aria-labelledby="rates-title" onClose=${onClose} onCancel=${onClose}>
    <form method="dialog" class="dialog-in">
      <h2 id="rates-title">${t('rates.title')}</h2>
      <p class="muted">${t('rates.desc')}</p>
      <ul class="rates">
        ${list.map((c) => html`<li key=${c + cur}>
          <label for=${'rate-' + c}>${t('rates.one', { cur: c })}<small>${t.currency(c)}</small></label>
          <input id=${'rate-' + c} type="text" inputmode="decimal" defaultValue=${rateOv[c] ? fmt(fx.cross(c, cur)) : ''}
            placeholder=${fmt(base.cross(c, cur))} onInput=${(e) => set(c, e.target.value)} />
          <span class="code">${cur}</span>
        </li>`)}
      </ul>
      <p class="muted small">${t('rates.line', { src: t('rates.' + (rates.src === 'fallback' ? 'fallback' : 'live')), date: t.date(rates.date) })}
        ${rates.src === 'er' && html` · <a href="https://www.exchangerate-api.com" rel="noopener">${t('rates.by')}</a>`}</p>
      <div class="dialog-actions">
        <button type="button" class="btn" onClick=${() => { setRateOv({}); ref.current?.querySelectorAll('input').forEach((i) => { i.value = ''; }); }}>${t('rates.reset')}</button>
        <button type="submit" class="btn primary">${t('rates.done')}</button>
      </div>
    </form>
  </dialog>`;
}

// ───────── the full price quote ─────────
// Every line with how it is worked out, when it is paid, local money and the sources.
function QuoteDialog({ open, onClose, t, s, r, fx, money, rates, hasOv }) {
  const ref = useRef();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  const print = () => {
    const root = document.documentElement;
    root.classList.add('print-quote');
    const done = () => { root.classList.remove('print-quote'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    window.print();
    setTimeout(done, 1000);
  };
  const groups = M.GROUPS.filter((g) => r.groups[g] >= 0.5);
  const localCur = r.to.lcur;
  const showLocal = localCur !== s.cur;
  const citySrc = CITY_SOURCES[r.to.id];
  const sources = [...(citySrc || []), ...(r.from.cc === 'IL' ? ISRAEL : []), ...GENERAL];
  const route = `${placeName(t, r.from)} ${arrow(t)} ${placeName(t, r.to)}`;
  return html`<dialog ref=${ref} class="dialog quote" aria-labelledby="quote-title" onClose=${onClose} onCancel=${onClose}>
    ${open && html`<div class="dialog-in quote-in">
      <header class="quote-head">
        <div>
          <p class="quote-kicker">TripCalc · ${t('q.title')}</p>
          <h2 id="quote-title">${route}</h2>
          <p class="muted">${whoText(t, s)} · ${t.n('n.night', s.n)} · ${whenText(t, s)}</p>
        </div>
        <button type="button" class="icon-btn" aria-label=${t('q.close')} onClick=${onClose}><${Icon} n="x" size=${18} /></button>
      </header>
      <div class="quote-scroll">
        <table class="qt">
          <thead><tr>
            <th scope="col">${t('q.item')}</th><th scope="col" class="qt-how">${t('q.how')}</th>
            <th scope="col" class="qt-when">${t('q.when')}</th><th scope="col" class="num">${t('q.amount')}</th>
          </tr></thead>
          ${groups.map((g) => html`<tbody key=${g}>
            <tr class="qt-group">
              <th scope="rowgroup" colspan="3"><i class="sw" style=${{ background: `var(--c-${g})` }} aria-hidden="true"></i>${t('g.' + g)}</th>
              <td class="num">${money(r.groups[g])}</td>
            </tr>
            ${r.lines.filter((l) => l.group === g && l.usd >= 0.5).map((l) => html`<tr>
              <th scope="row">${lineLabel(t, l)}${l.overridden ? html` <span class="tag">${t('q.mine')}</span>` : ''}</th>
              <td class="qt-how">${lineDetail(t, l, r, money)}</td>
              <td class="qt-when">${l.local ? t('q.there') : t('q.before')}</td>
              <td class="num">${money(l.usd)}${showLocal && l.fx ? html`<small>${money.in(fx.fromUSD(l.usd, localCur), localCur)}</small>` : ''}</td>
            </tr>`)}
          </tbody>`)}
          <tfoot>
            <tr class="qt-total"><th scope="row" colspan="3">${t('sum.total')}</th><td class="num">${money(r.total)}</td></tr>
            <tr><td colspan="4" class="qt-sub">${t('sum.pp', { price: money(r.perPerson) })} · ${t('sum.pd', { price: money(r.perDay) })}
              · ${t('sum.prepaid')}: ${money(r.total - r.localSpend)} · ${t('sum.there')}: ${money(r.localSpend)}</td></tr>
          </tfoot>
        </table>
        <section class="quote-src" aria-labelledby="qs-title">
          <h3 id="qs-title">${t('q.sources')}</h3>
          <p class="muted">${citySrc ? t('q.checked', { date: t.date(CHECKED) }) : t('q.estimated')}</p>
          <ul>${sources.map((x) => html`<li>${x.u ? html`<a href=${x.u} target="_blank" rel="noopener">${x.t}</a>` : x.t}</li>`)}</ul>
          <p class="muted small">${t('q.rates')}: ${t('rates.line', { src: t('rates.' + (hasOv ? 'mine' : rates.src === 'fallback' ? 'fallback' : 'live')), date: t.date(rates.date) })}
            · ${t('q.made', { date: t.date(todayISO()) })}</p>
          <p class="muted small">${t('disclaimer')}</p>
        </section>
      </div>
      <div class="dialog-actions">
        <button type="button" class="btn" onClick=${onClose}>${t('q.close')}</button>
        <button type="button" class="btn primary" onClick=${print}><${Icon} n="print" size=${16} />${t('q.print')}</button>
      </div>
    </div>`}
  </dialog>`;
}

// ───────── explore ─────────
function Explore({ t, s, fx, money, tipBind, onPlan }) {
  const [style, setStyle] = useState(() => store.get('exStyle', 'standard'));
  const [reg, setReg] = useState('all');
  const [hours, setHours] = useState(0);
  const [sort, setSort] = useState('cheap');
  const [q, setQ] = useState('');
  const [showR, setShowR] = useState(false);
  const [limit, setLimit] = useState(40);
  useEffect(() => { store.set('exStyle', style); }, [style]);
  useEffect(() => { setLimit(40); }, [style, reg, hours, sort, q, showR]);
  const rows = useMemo(() => M.explore(s, style, fx), [s, style, fx]);
  const from = M.getPlace(s.from);
  const hidden = rows.filter((x) => x.restricted || x.limited).length;
  const f = fold(q.trim());
  const shown = rows.filter((x) => {
    if (reg !== 'all' && x.place.reg !== reg) return false;
    if (hours && !x.none && x.hours > hours) return false;
    if (!showR && (x.restricted || x.limited)) return false;
    if (f) {
      const name = fold(`${x.place.en} ${x.place.he || ''} ${t.country(x.place.cc)} ${x.place.iata}`);
      if (!name.includes(f)) return false;
    }
    return true;
  }).sort((a, b) => (sort === 'near' ? a.d - b.d : a.total - b.total));
  const max = Math.max(1, ...shown.map((x) => x.total));
  const legend = M.GROUPS.filter((g) => shown.some((x) => x.groups[g] >= 0.5));
  const styles = ['budget', 'standard', 'comfort'];
  return html`<div role="tabpanel" id="panel-explore" aria-labelledby="tab-explore" class="page">
    <div class="page-head">
      <h1>${t('ex.title')}</h1>
      <p class="muted">${t('ex.sub', { who: whoText(t, s), nights: t.n('n.night', s.n), month: t.month(s.m), from: placeName(t, from) })} ${t('ex.change')}</p>
    </div>
    <div class="ex-controls card">
      <div class="field-label">${t('ex.style')}</div>
      <${Options} label=${t('ex.style')} value=${style} onChange=${setStyle} cls="cols-3"
        options=${styles.map((v) => ({ v, title: t('ex.' + v), sub: t('ex.' + v + 'Sub') }))} />
      <div class="ex-filters">
        <div class="seg-wrap grow">
          <span class="field-label" id="reg-l">${t('ex.region')}</span>
          <div class="chips" role="radiogroup" aria-labelledby="reg-l">
            ${['all', ...REGIONS].map((g) => html`<button type="button" role="radio" class="chip" aria-checked=${reg === g ? 'true' : 'false'}
              onClick=${() => setReg(g)}>${t('reg.' + g)}</button>`)}
          </div>
        </div>
        <div class="ex-row-filters">
          <label class="mini-field"><span class="field-label">${t('ex.hours')}</span>
            <select value=${hours} onChange=${(e) => setHours(+e.target.value)}>
              <option value="0">${t('ex.hAny')}</option>
              ${[3, 5, 8, 12].map((h) => html`<option value=${h}>${t('ex.h', { h })}</option>`)}
            </select></label>
          <label class="mini-field"><span class="field-label">${t('ex.sort')}</span>
            <select value=${sort} onChange=${(e) => setSort(e.target.value)}>
              <option value="cheap">${t('ex.cheap')}</option><option value="near">${t('ex.near')}</option>
            </select></label>
          <label class="mini-field grow"><span class="field-label">${t('ex.search')}</span>
            <span class="input-ic"><${Icon} n="search" size=${16} /><input type="search" value=${q} onInput=${(e) => setQ(e.target.value)} /></span></label>
        </div>
        ${hidden > 0 && html`<${Switch} label=${t('ex.restricted')} sub=${t('ex.restrictedSub', { n: hidden })} checked=${showR} onChange=${setShowR} />`}
      </div>
    </div>
    <div class="ex-meta">
      <span>${t('ex.count', { n: t.int(shown.length) })}</span>
      <span class="legend" aria-hidden="true">
        ${legend.map((g) => html`<span key=${g}><i class="sw" style=${{ background: `var(--c-${g})` }}></i>${t('g.' + g)}</span>`)}
      </span>
    </div>
    ${shown.length === 0 && html`<p class="empty">${t('ex.none')}</p>`}
    <ol class="ex-list">
      ${shown.slice(0, limit).map((x, i) => {
        const p = x.place;
        const name = placeName(t, p);
        const sub = p.kind === 'city' ? t.country(p.cc) : t('reg.' + p.reg);
        const time = x.none ? t('ex.noFlight') : t('ex.hShort', { h: t.dec(x.hours, 1) });
        const fg = t('ex.flyGround', { fly: money(x.fly), ground: money(x.ground) });
        return html`<li key=${x.id} class="ex-row">
          <span class="ex-rank">${i + 1}</span>
          <div class="ex-place">
            <${Flag} cc=${p.cc} />
            <span class="ex-name"><b>${name}</b><small>${sub} · ${time}</small></span>
            ${x.restricted && html`<span class="badge warn">${t('ex.warn')}</span>`}
            ${x.limited && html`<span class="badge">${t('ex.limited')}</span>`}
          </div>
          <div class="ex-chart">
            <div class="ex-bar" style=${{ width: `${(x.total / max) * 100}%` }}
              ...${tipBind([{ k: name, v: money(x.total) }, ...M.GROUPS.filter((g) => x.groups[g] >= 0.5)
                .map((g) => ({ c: `var(--c-${g})`, k: t('g.' + g), v: money(x.groups[g]) }))])}>
              ${M.GROUPS.filter((g) => x.groups[g] >= 0.5).map((g) => html`<span key=${g} style=${{ flexGrow: x.groups[g], background: `var(--c-${g})` }}></span>`)}
            </div>
            <small class="ex-split">${fg}</small>
          </div>
          <div class="ex-amt"><b>${money(x.total)}</b><small>${t('ex.pp', { price: money(x.perPerson) })}</small></div>
          <button type="button" class="btn sm ex-go" onClick=${() => onPlan(x.id)} aria-label=${`${t('ex.plan')}: ${name}`}>
            <span class="ex-go-text">${t('ex.plan')}</span><${Icon} n="open" size=${16} /></button>
        </li>`;
      })}
    </ol>
    ${shown.length > limit && html`<div class="more-wrap"><button type="button" class="btn" onClick=${() => setLimit(limit + 60)}>${t('ex.more')}</button></div>`}
    <p class="fine center">${t('disclaimer')}</p>
  </div>`;
}

// ───────── saved trips ─────────
function Saved({ t, fx, money, saved, setSaved, openTrip }) {
  const rows = useMemo(() => saved.map((sv) => {
    const st = M.normalize(sv.state);
    return { ...sv, st, r: M.compute(st, fx) };
  }).filter((x) => x.r), [saved, fx]);
  const rename = (id, name) => setSaved((list) => list.map((x) => (x.id === id ? { ...x, name } : x)));
  const del = (id) => setSaved((list) => list.filter((x) => x.id !== id));
  const cheapest = rows.length ? Math.min(...rows.map((x) => x.r.total)) : 0;
  return html`<div role="tabpanel" id="panel-saved" aria-labelledby="tab-saved" class="page">
    <div class="page-head">
      <h1>${t('sv.title')}</h1>
      ${rows.length > 0 && html`<p class="muted">${t('sv.updated')}</p>`}
    </div>
    ${rows.length === 0 && html`<div class="empty card"><${Icon} n="bookmark" size=${28} /><p>${t('sv.empty')}</p></div>`}
    <ul class="saved">
      ${rows.map((x) => html`<li key=${x.id} class="card saved-card">
        <input class="saved-name" type="text" value=${x.name} aria-label=${t('sv.name')} maxlength="80"
          onInput=${(e) => rename(x.id, e.target.value)} />
        <p class="saved-route"><${Flag} cc=${x.r.from.cc} /> ${placeName(t, x.r.from)} ${arrow(t)} <${Flag} cc=${x.r.to.cc} /> ${placeName(t, x.r.to)}</p>
        <p class="muted">${whoText(t, x.st)} · ${t.n('n.night', x.st.n)} · ${t.month(x.st.m)}</p>
        <div class="saved-total"><b>${money(x.r.total)}</b><span class="muted">${t('sum.pp', { price: money(x.r.perPerson) })}</span></div>
        <div class="segbar thin" aria-hidden="true">
          ${M.GROUPS.filter((g) => x.r.groups[g] >= 0.5).map((g) => html`<span class="segbar-part" style=${{ flexGrow: x.r.groups[g], background: `var(--c-${g})` }}></span>`)}
        </div>
        <div class="saved-actions">
          <button type="button" class="btn primary sm" onClick=${() => openTrip(x.st)}><${Icon} n="open" size=${16} />${t('sv.open')}</button>
          <button type="button" class="btn sm" onClick=${() => del(x.id)} aria-label=${`${t('sv.delete')}: ${x.name}`}><${Icon} n="trash" size=${16} />${t('sv.delete')}</button>
        </div>
      </li>`)}
    </ul>
    ${rows.length > 1 && html`<section class="card compare" aria-labelledby="cmp-title">
      <h2 id="cmp-title">${t('sv.compare')}</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th scope="col"><span class="sr-only">${t('sv.name')}</span></th>
            ${rows.map((x) => html`<th scope="col">${x.name}</th>`)}</tr></thead>
          <tbody>
            ${M.GROUPS.map((g) => html`<tr>
              <th scope="row"><i class="sw" style=${{ background: `var(--c-${g})` }} aria-hidden="true"></i>${t('g.' + g)}</th>
              ${rows.map((x) => html`<td>${money(x.r.groups[g])}</td>`)}
            </tr>`)}
            <tr class="total-row"><th scope="row">${t('sv.total')}</th>
              ${rows.map((x) => html`<td class=${x.r.total === cheapest ? 'best' : ''}>${x.r.total === cheapest && html`<${Icon} n="star" size=${14} />`}${money(x.r.total)}</td>`)}</tr>
            <tr><th scope="row">${t('sv.pp')}</th>${rows.map((x) => html`<td>${money(x.r.perPerson)}</td>`)}</tr>
          </tbody>
        </table>
      </div>
    </section>`}
  </div>`;
}

const root = document.getElementById('app');
root.textContent = '';
render(html`<${App} />`, root);
