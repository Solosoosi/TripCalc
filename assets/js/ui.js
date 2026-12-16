// Small, accessible building blocks shared by every view.
import { html, useState, useEffect, useLayoutEffect, useMemo, useRef, useId } from './preact.js';
import { ICONS } from './icons.js';
import { flagOf } from './i18n.js';
import { FALLBACK_RATES } from './data/rates.js';

export const Icon = ({ n, size = 20, cls = '' }) => html`<svg class=${'ic ' + cls} width=${size} height=${size}
  viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
  aria-hidden="true" focusable="false" dangerouslySetInnerHTML=${{ __html: ICONS[n] || '' }}></svg>`;

export const Flag = ({ cc }) => html`<span class="flag" aria-hidden="true">${flagOf(cc)}</span>`;

export function Stepper({ label, sub, value, min = 0, max = 99, onChange, t, compact }) {
  const id = useId();
  const what = label.toLowerCase ? (t.lang === 'en' ? label.toLowerCase() : label) : label;
  return html`<div class=${'stepper' + (compact ? ' compact' : '')}>
    <div class="stepper-label"><span id=${id}>${label}</span>${sub && html`<small>${sub}</small>`}</div>
    <div class="stepper-ctl" role="group" aria-labelledby=${id}>
      <button type="button" class="step-btn" aria-label=${t('ui.dec', { what })} disabled=${value <= min}
        onClick=${() => onChange(Math.max(min, value - 1))}><${Icon} n="minus" size=${16} /></button>
      <output aria-live="polite">${value}</output>
      <button type="button" class="step-btn" aria-label=${t('ui.inc', { what })} disabled=${value >= max}
        onClick=${() => onChange(Math.min(max, value + 1))}><${Icon} n="plus" size=${16} /></button>
    </div>
  </div>`;
}

export function Switch({ checked, onChange, label, sub, disabled }) {
  const id = useId();
  return html`<div class=${'switch-row' + (disabled ? ' is-disabled' : '')}>
    <label class="switch-text" for=${id}><span>${label}</span>${sub && html`<small>${sub}</small>`}</label>
    <button type="button" id=${id} role="switch" aria-checked=${checked ? 'true' : 'false'} class="switch" disabled=${disabled}
      onClick=${() => onChange(!checked)}><span class="knob"></span></button>
  </div>`;
}

// Arrow keys move the choice inside a radio group (reversed in right-to-left layouts).
function radioKeys(e, values, value, onChange) {
  const rtl = document.documentElement.dir === 'rtl';
  const next = { ArrowDown: 1, ArrowUp: -1, ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[e.key];
  let i = values.indexOf(value);
  if (e.key === 'Home') i = 0;
  else if (e.key === 'End') i = values.length - 1;
  else if (next) i = (i + next + values.length) % values.length;
  else return;
  e.preventDefault();
  onChange(values[i]);
  const group = e.currentTarget;
  requestAnimationFrame(() => group.querySelector('[aria-checked="true"]')?.focus());
}

// A group of option cards: title, price, a short explanation.
export function Options({ label, value, options, onChange, cls = '' }) {
  const values = options.map((o) => o.v);
  const sel = values.includes(value) ? value : values[0];
  return html`<div class=${'opts ' + cls} role="radiogroup" aria-label=${label}
      onKeyDown=${(e) => radioKeys(e, values, sel, onChange)}>
    ${options.map((o) => html`<button type="button" key=${o.v} role="radio" aria-checked=${o.v === sel ? 'true' : 'false'}
        tabindex=${o.v === sel ? 0 : -1} class="opt" onClick=${() => onChange(o.v)}>
      <span class="opt-top">
        ${o.icon && html`<${Icon} n=${o.icon} size=${18} />`}
        <span class="opt-title">${o.title}</span>
        ${o.price != null && html`<span class="opt-price">${o.price}</span>`}
      </span>
      ${o.sub && html`<span class="opt-sub">${o.sub}</span>`}
      ${o.badge && html`<span class="opt-badge">${o.badge}</span>`}
    </button>`)}
  </div>`;
}

// A compact segmented control.
export function Seg({ label, value, options, onChange, hideLabel }) {
  const values = options.map((o) => o.v);
  const id = useId();
  return html`<div class="seg-wrap">
    <span id=${id} class=${'field-label' + (hideLabel ? ' sr-only' : '')}>${label}</span>
    <div class="seg" role="radiogroup" aria-labelledby=${id} onKeyDown=${(e) => radioKeys(e, values, value, onChange)}>
      ${options.map((o) => html`<button type="button" key=${o.v} role="radio" aria-checked=${o.v === value ? 'true' : 'false'}
        tabindex=${o.v === value ? 0 : -1} onClick=${() => onChange(o.v)}>${o.title}</button>`)}
    </div>
  </div>`;
}

const ALL_CURRENCIES = Object.keys(FALLBACK_RATES).sort();

export function currencySymbol(cur, locale) {
  try {
    const p = new Intl.NumberFormat(locale, { style: 'currency', currency: cur, currencyDisplay: 'narrowSymbol' })
      .formatToParts(1).find((x) => x.type === 'currency');
    return p ? p.value : cur;
  } catch {
    return cur;
  }
}

export function CurrencySelect({ value, onChange, first = [], t, label, cls = '', named }) {
  const top = [...new Set([value, ...first, 'USD', 'EUR'])].filter((c) => c in FALLBACK_RATES);
  const rest = ALL_CURRENCIES.filter((c) => !top.includes(c));
  const text = (c, main) => {
    if (!named) return c;
    const sym = currencySymbol(c, t.locale);
    // Hebrew readers know the currencies by name ("שקל חדש"), not by ISO code.
    if (t.lang === 'he' && main) return sym && sym !== c ? `${sym} ${t.currency(c)}` : t.currency(c);
    return sym && sym !== c ? `${c} ${sym}` : c;
  };
  return html`<select class=${'cur-select ' + cls} aria-label=${label || t('ui.currency')} value=${value}
      onChange=${(e) => onChange(e.target.value)}>
    ${top.map((c) => html`<option key=${c} value=${c} title=${t.currency(c)}>${text(c, true)}</option>`)}
    <optgroup label=${t('ui.more')}>
      ${rest.map((c) => html`<option key=${c} value=${c} title=${t.currency(c)}>${text(c)}</option>`)}
    </optgroup>
  </select>`;
}

// "Found a price?" field: an amount in any currency, or empty for the estimate.
// Folded into a small link until it is used, unless `open` is set.
export function MoneyInput({ label, value, onChange, cur, first, placeholder, t, open: always }) {
  const [txt, setTxt] = useState(value ? String(value.v) : '');
  const [c, setC] = useState(value?.c || cur);
  const [open, setOpen] = useState(!!value);
  const inputRef = useRef();
  const id = useId();
  useLayoutEffect(() => { if (open && !value && !always) inputRef.current?.focus(); }, [open]);
  useEffect(() => { if (value) setOpen(true); }, [!!value]);
  useEffect(() => {
    setTxt(value ? String(value.v) : '');
    if (value) setC(value.c);
  }, [value?.v, value?.c]);
  useEffect(() => { if (!value) setC(cur); }, [cur]);
  const parse = (s) => {
    const v = parseFloat(String(s).replace(/[,\s]/g, ''));
    return s.trim() === '' || !Number.isFinite(v) || v < 0 ? null : v;
  };
  if (!open && !always) {
    return html`<div class="money folded">
      <button type="button" class="link-btn" onClick=${() => setOpen(true)}><${Icon} n="edit" size=${15} />${label}</button>
    </div>`;
  }
  return html`<div class=${'money' + (value ? ' is-set' : '')}>
    <label class="field-label" for=${id}>${label}</label>
    <div class="money-row">
      <input id=${id} ref=${inputRef} type="text" inputmode="decimal" autocomplete="off" value=${txt} placeholder=${placeholder}
        onInput=${(e) => { setTxt(e.target.value); const v = parse(e.target.value); onChange(v == null ? null : { v, c }); }} />
      <${CurrencySelect} value=${c} first=${first} t=${t}
        onChange=${(nc) => { setC(nc); const v = parse(txt); if (v != null) onChange({ v, c: nc }); }} />
      ${(value || !always) && html`<button type="button" class="icon-btn" aria-label=${value ? t('ui.reset') : t('pick.close')}
        title=${value ? t('ui.reset') : t('pick.close')}
        onClick=${() => { setTxt(''); onChange(null); if (!always) setOpen(false); }}><${Icon} n=${value ? 'reset' : 'x'} size=${16} /></button>`}
    </div>
  </div>`;
}

// Closes a popover when the user clicks outside it or presses Escape.
export function useDismiss(open, setOpen, ref) {
  useEffect(() => {
    if (!open) return undefined;
    const down = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key); };
  }, [open]);
}

export const fold = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

// Searchable list of every city and country.
export function PlacePicker({ label, value, items, onChange, t, icon }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const wrap = useRef();
  const input = useRef();
  const list = useRef();
  const id = useId();
  useDismiss(open, setOpen, wrap);
  const cur = items.find((i) => i.id === value);
  const results = useMemo(() => {
    const f = fold(q.trim());
    if (!f) return items;
    const scored = [];
    for (const it of items) {
      let s = -1;
      if (it.iata && fold(it.iata) === f) s = 0;
      else if (fold(it.label).startsWith(f)) s = 1;
      else if (it.key.includes(' ' + f)) s = 2;
      else if (it.key.includes(f)) s = 3;
      if (s >= 0) scored.push([s, it]);
    }
    return scored.sort((a, b) => a[0] - b[0]).map((x) => x[1]).slice(0, 80);
  }, [q, items]);
  useEffect(() => { setActive(0); }, [q]);
  useLayoutEffect(() => {
    if (open) { setQ(''); input.current?.focus(); }
  }, [open]);
  useEffect(() => {
    list.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);
  const choose = (it) => { onChange(it.id); setOpen(false); };
  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(results.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (results[active]) choose(results[active]); }
    else if (e.key === 'Escape') { setOpen(false); }
  };
  let lastGroup = null;
  return html`<div class="picker" ref=${wrap}>
    <span class="field-label" id=${id + 'l'}>${label}</span>
    <button type="button" class="picker-btn" id=${id + 'b'} aria-haspopup="dialog" aria-expanded=${open ? 'true' : 'false'}
        aria-labelledby=${id + 'l ' + id + 'b'} onClick=${() => setOpen(!open)}>
      ${icon && html`<${Icon} n=${icon} size=${18} cls="picker-ic" />`}
      <span class="picker-val" id=${id + 'v'}>
        ${cur && html`<${Flag} cc=${cur.cc} />`}
        <span class="picker-name">${cur ? cur.label : ''}</span>
        <span class="picker-sub">${cur ? cur.sub : ''}</span>
      </span>
      ${cur?.iata && html`<span class="code">${cur.iata}</span>`}
    </button>
    ${open && html`<div class="pop picker-pop" role="dialog" aria-label=${label}>
      <div class="pop-search">
        <${Icon} n="search" size=${18} />
        <input ref=${input} type="text" role="combobox" aria-expanded="true" aria-controls=${id + 'list'}
          aria-activedescendant=${results[active] ? `${id}o${active}` : undefined} aria-autocomplete="list"
          aria-label=${label} placeholder=${t('pick.search')} value=${q} autocomplete="off" spellcheck="false"
          onInput=${(e) => setQ(e.target.value)} onKeyDown=${onKey} />
        <button type="button" class="icon-btn" aria-label=${t('pick.close')} onClick=${() => setOpen(false)}><${Icon} n="x" size=${18} /></button>
      </div>
      <ul class="pop-list" role="listbox" id=${id + 'list'} ref=${list} aria-label=${label}>
        ${results.length === 0 && html`<li class="pop-empty" role="presentation">${t('pick.none')}</li>`}
        ${results.map((it, i) => {
          const head = !q && it.group !== lastGroup ? it.group : null;
          lastGroup = it.group;
          return html`${head && html`<li class="pop-head" role="presentation">${head}</li>`}
            <li key=${it.id} id=${`${id}o${i}`} data-i=${i} role="option" aria-selected=${it.id === value ? 'true' : 'false'}
              class=${'pop-item' + (i === active ? ' is-active' : '')} onPointerMove=${() => active !== i && setActive(i)}
              onClick=${() => choose(it)}>
              <${Flag} cc=${it.cc} />
              <span class="pop-text"><span class="pop-name">${it.label}</span><span class="pop-sub">${it.sub}</span></span>
              ${it.iata && html`<span class="code">${it.iata}</span>`}
            </li>`;
        })}
      </ul>
    </div>`}
  </div>`;
}

// Floating hint that follows the pointer. The same numbers are always visible as text too.
export function useTip() {
  const [tip, setTip] = useState(null);
  const bind = (lines) => ({
    onPointerMove: (e) => setTip({ x: e.clientX, y: e.clientY, lines }),
    onPointerLeave: () => setTip(null),
  });
  const view = tip && html`<div class="tip" aria-hidden="true"
      style=${{ left: Math.min(tip.x + 14, window.innerWidth - 260) + 'px', top: tip.y + 16 + 'px' }}>
    ${tip.lines.map((l) => html`<div class="tip-row">${l.c && html`<i class="sw" style=${{ background: l.c }}></i>`}
      <span>${l.k}</span><b>${l.v}</b></div>`)}
  </div>`;
  return [bind, view];
}
