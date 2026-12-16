// Flight, airport, insurance and phone presets.

// Route-specific airline data. Prices are round trip per person without extras,
// [deal, typical, last-minute], in `cur`, measured in `month`. Bags are per direction.
// Source: the Athens research notes (consumer press, July 2026; Air Haifa 2027 site prices).
export const ROUTES = {
  'IL-ATH': {
    cur: 'ILS', month: 7, def: 'arkia',
    airlines: [
      { id: 'wizz', en: 'Wizz Air', he: 'וויז אייר', p: [450, 800, 1400], co: 109, ck: 145, seat: 45, kind: 'lcc',
        note: { en: 'Usually the cheapest. A carry-on trolley needs Priority.', he: 'הכי זולה בדרך כלל. טרולי רק עם Priority.' } },
      { id: 'sky', en: 'SKY express', he: 'סקיי אקספרס', p: [460, 1100, 1600], co: 0, ck: 224, seat: 40, kind: 'std',
        note: { en: 'Most sources say the trolley is included. Check when you book.', he: 'ברוב המקורות הטרולי כלול. כדאי לוודא בהזמנה.' } },
      { id: 'aegean', en: 'Aegean (estimate)', he: 'אג׳יאן (הערכה)', p: [700, 1150, 1800], co: 0, ck: 90, seat: 40, kind: 'fsl',
        note: { en: 'Light fare: a trolley or a personal item, not both.', he: 'ב-Light מקבלים טרולי או תיק אישי, לא את שניהם.' } },
      { id: 'bluebird', en: 'Blue Bird', he: 'בלו בירד', p: [800, 1200, 2100], co: 90, ck: 188, seat: 62, kind: 'std' },
      { id: 'airhaifa', en: 'Air Haifa (from Haifa)', he: 'אייר חיפה (מחיפה)', p: [1260, 1420, 1850], co: 132, ck: 233, seat: 50, kind: 'std', haifa: 1,
        note: { en: 'Flies from Haifa, so no trip to Ben Gurion. Summer 2027 is already on sale from €348.', he: 'יוצאת מחיפה, אז אין נסיעה לנתב״ג. קיץ 2027 כבר נמכר החל מ-€348.' } },
      { id: 'arkia', en: 'Arkia', he: 'ארקיע', p: [1000, 1550, 2100], co: 85, ck: 203, seat: 68, kind: 'std' },
      { id: 'israir', en: 'Israir', he: 'ישראייר', p: [900, 1750, 2000], co: 101, ck: 220, seat: 68, kind: 'std' },
      { id: 'elal', en: 'El Al Lite', he: 'אל על Lite', p: [1350, 1690, 2750], co: 0, ck: 215, seat: 68, kind: 'fsl',
        note: { en: 'Trolley included. Prices drop a lot in sales.', he: 'הטרולי כלול. במבצעים המחיר יורד משמעותית.' } },
      { id: 'elalc', en: 'El Al Classic', he: 'אל על Classic', p: [1590, 1930, 2990], co: 0, ck: 0, seat: 0, kind: 'fsc',
        note: { en: 'Trolley, checked bag and seat choice included.', he: 'טרולי ומזוודה כלולים, וגם בחירת מושב.' } },
    ],
  },
};

// Places that are restricted or not possible to visit from an origin country (passport or
// law). Shown as a warning and left out of Explore unless the user asks for them.
export const RESTRICTED = {
  IL: ['AF', 'BD', 'BN', 'DJ', 'DZ', 'ID', 'IQ', 'IR', 'KM', 'KP', 'KW', 'LB', 'LY', 'MR', 'MY', 'OM',
       'PK', 'PS', 'QA', 'SA', 'SO', 'SY', 'TN', 'YE'],
};

// Generic fare types used everywhere else. mult = price factor by haul
// (s: under 2,500 km, m: 2,500–4,500 km, l: longer). Bag and seat prices: USD per direction.
export const FARE_TYPES = [
  { id: 'lcc', mult: { s: 0.65, m: 0.7, l: 0.8 }, co: 32, ck: 45, seat: 12 },
  { id: 'std', mult: { s: 1, m: 1, l: 0.92 }, co: 28, ck: 60, seat: 18 },
  { id: 'fsl', mult: { s: 1.1, m: 1.05, l: 0.97 }, co: 0, ck: 60, ckL: 75, seat: 25 },
  { id: 'fsc', mult: { s: 1.3, m: 1.2, l: 1.05 }, co: 0, ck: 0, seat: 0 },
];

export const FARE_LEVEL = [0.65, 1, 1.55];      // deal, typical, last minute
export const WEEKEND = 1.12;                     // Thursday–Sunday departures
export const CABIN = { eco: { s: 1, m: 1, l: 1 }, pre: { s: 1.6, m: 1.65, l: 1.7 }, bus: { s: 2.6, m: 3, l: 3.6 } };
export const INFANT_FARE = 0.1;

// Typical round-trip economy fare (USD) for a distance, before season, market and fare type.
export function baseFare(km) {
  return km < 3000 ? 160 + 0.085 * km : 415 + 0.07 * (km - 3000);
}

// Flights from Israel cost more than the distance suggests (fewer foreign carriers).
// Calibrated in December 2026 against 2025 averages: Larnaca about $190, Budapest about $290
// (lastminute.co.il index), Barcelona about $585 and Bangkok about $980 in summer 2025 (Maariv),
// New York from about $1,300 in July (Arkia).
export const MARKET = { IL: { s: 1.05, m: 1.1, l: 1.2 } };

// Lodging season factors by month (Jan..Dec), averaging about 1.
export const SEASONS = {
  med:    [0.75, 0.75, 0.8, 0.9, 1.0, 1.15, 1.3, 1.3, 1.1, 0.95, 0.75, 0.85],
  eu:     [0.8, 0.8, 0.85, 0.95, 1.05, 1.1, 1.15, 1.1, 1.05, 0.95, 0.85, 1.0],
  trop:   [1.2, 1.2, 1.1, 1.0, 0.85, 0.8, 0.85, 0.85, 0.75, 0.85, 1.0, 1.25],
  trop_s: [1.0, 0.9, 0.85, 0.95, 0.95, 1.05, 1.25, 1.25, 1.05, 1.0, 0.95, 1.2],
  south:  [1.25, 1.15, 1.05, 0.95, 0.85, 0.8, 0.85, 0.85, 0.9, 1.0, 1.05, 1.25],
  desert: [1.1, 1.1, 1.1, 1.0, 0.85, 0.75, 0.75, 0.75, 0.85, 1.0, 1.1, 1.25],
  asia_n: [0.85, 0.85, 1.15, 1.25, 1.0, 0.9, 1.0, 1.05, 0.95, 1.1, 1.1, 0.95],
  ski:    [1.15, 1.1, 1.0, 0.85, 0.75, 0.8, 0.9, 0.85, 0.8, 0.85, 1.0, 1.5],
};

// Holiday demand at the departure end (Jan..Dec).
export const ORIGIN_SEASON = {
  IL:  [0.9, 0.85, 0.95, 1.15, 0.95, 1.0, 1.15, 1.2, 1.1, 1.05, 0.85, 1.0],
  gen: [0.9, 0.9, 0.95, 1.05, 1.0, 1.05, 1.15, 1.15, 0.95, 0.95, 0.9, 1.1],
};
// The same for Israel outside holiday periods, used when exact dates are known: the
// holiday windows (IL_HOLIDAYS) then add their own factor. July and August keep the
// summer school holiday.
export const ORIGIN_BASE = { IL: [0.9, 0.85, 0.95, 0.95, 0.95, 1.0, 1.15, 1.2, 0.95, 0.95, 0.85, 0.95] };

// Getting from home to the departure airport. Prices in `cur`.
// train: round trip per person · park: per car per day · valet: per car up to 5 days,
// then per extra day · taxi: per car per direction.
export const HOME_PRESETS = {
  IL: { cur: 'ILS', train: 61, park: 50, valet: 350, valetDay: 45, taxi: 500, trainNote: 1 },
};
export const HOME_GENERIC_USD = { train: 16, park: 22, valet: 120, valetDay: 18, taxi: 60 };

// Travel insurance per person per day: [credit card, basic, with cancellation & baggage].
export const INSURANCE = { IL: { cur: 'ILS', day: [0, 8.75, 14.5] }, gen: { cur: 'USD', day: [0, 3, 6] } };
export const INSURANCE_DEST = { US: 2.2, CA: 1.8, JP: 1.2, AU: 1.3, NZ: 1.3, SG: 1.2, CH: 1.3 };
export const SENIOR_INSURANCE = 2.2;

// Phone data per line for the trip: base + per day.
export const SIM = {
  IL: { cur: 'ILS', esim: [25, 2.5], roam: [59, 10] },
  gen: { cur: 'USD', esim: [8, 0.8], roam: [5, 9] },
};
export const SIM_REGION = { eu: 1, me: 1, as: 1.2, na: 1.3, la: 1.3, af: 1.5, oc: 1.5 };

// Attractions offered where no city data exists. USD at price level 100.
export const GENERIC_ATT = [
  ['g_city', 'Guided city tour', 'סיור מודרך בעיר', 35, 20, 'tour', 1],
  ['g_museum', 'Main museum', 'המוזיאון המרכזי', 22, 8, 'museum', 1],
  ['g_site', 'Historic site or landmark', 'אתר היסטורי או אתר מפורסם', 20, 8, 'site'],
  ['g_nature', 'National park or nature reserve', 'פארק לאומי או שמורת טבע', 20, 10, 'nature'],
  ['g_trip', 'Day trip or excursion', 'טיול יום', 90, 60, 'trip'],
  ['g_boat', 'Boat trip', 'שייט', 35, 20, 'tour'],
  ['g_food', 'Food tour or cooking class', 'סיור אוכל או סדנת בישול', 70, 45, 'tour'],
  ['g_show', 'Show or concert', 'מופע או קונצרט', 60, 40, 'show'],
  ['g_fun', 'Theme park or water park', 'פארק שעשועים או פארק מים', 60, 50, 'fun'],
  ['g_spa', 'Spa or thermal baths', 'ספא או מרחצאות', 40, 25, 'fun'],
];

// ───────── costs people forget ─────────
// Foreign-currency card fee (% of what you pay abroad in another currency) by home country.
// Israel: most bank credit cards charge 3% (Bank of Israel, end of 2025); some cards 0–2.5%.
export const CARD_FEE = { IL: 3, gen: 2 };
export const CARD_FEE_CHOICES = [0, 1, 2, 2.5, 3];

// Usual tip, % of restaurant bills and taxi fares. Country first, then region.
export const TIPS = {
  US: 20, CA: 18, MX: 12, IL: 12, GB: 10, IE: 10, JP: 0, KR: 0, CN: 0, TW: 0, HK: 5, SG: 0,
  AU: 5, NZ: 5, AE: 10, EG: 12, MA: 10, TH: 8, VN: 5, IN: 10,
  reg: { eu: 7, me: 10, af: 10, as: 5, na: 18, la: 10, oc: 5 },
};
// Share of the daily food budget spent where tipping applies: [budget, moderate, splurge].
export const TIP_SHARE = [0.3, 0.75, 0.95];

// Food and drink at the two airports, per person per direction, in `cur`.
export const AIRPORT_FOOD = { IL: { cur: 'ILS', p: 70 }, gen: { cur: 'USD', p: 15 } };

// Pet care at home per pet per day (dog boarding), in `cur`. Israel 2025: home boarding
// 80–100 ₪, kennel hotel 100–120 ₪ (Midrag).
export const PET = { IL: { cur: 'ILS', p: 95 }, gen: { cur: 'USD', p: 40 } };

// Left-luggage on the last day, per bag, USD at price level 100.
export const LUGGAGE_STORE = 10;

// Winter-sports extension to travel insurance, per person per day, in `cur`
// (TheMarker comparison, 2026: from about $64 for 10 days).
export const SKI_INS = { IL: { cur: 'USD', p: 6.4 }, gen: { cur: 'USD', p: 6 } };

// School holidays and festivals in Israel push up fares from Israel. Hebrew-calendar windows
// [month, first day, month, last day] and the fare factor, checked against each trip date.
export const IL_HOLIDAYS = [
  { id: 'pesach', from: ['Nisan', 8], to: ['Nisan', 22], f: 1.35 },
  { id: 'tishrei', from: ['Elul', 28], to: ['Tishri', 24], f: 1.3 },
  { id: 'hanukkah', from: ['Kislev', 25], to: ['Tevet', 3], f: 1.12 },
  { id: 'shavuot', from: ['Sivan', 4], to: ['Sivan', 7], f: 1.1 },
];
