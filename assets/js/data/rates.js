// Fallback exchange rates: units of each currency per 1 US dollar.
// The site tries to load live rates when it opens; these are used if that fails.
// ILS and EUR come from the Bank of Israel representative rates of 16 Dec 2026
// (USD 3.3790 ₪, EUR 3.6173 ₪). The others are approximate.
export const FALLBACK_DATE = '2026-12-16';

export const FALLBACK_RATES = {
  USD: 1, ILS: 3.379, EUR: 0.9341, GBP: 0.79, CHF: 0.85, JPY: 152, CNY: 7.2, HKD: 7.8, MOP: 8.05,
  TWD: 31.5, KRW: 1400, SGD: 1.33, MYR: 4.3, THB: 33.5, VND: 26000, IDR: 16300, PHP: 57.5,
  INR: 87, PKR: 282, BDT: 122, LKR: 300, NPR: 139, BTN: 87, MVR: 15.42, KHR: 4020, LAK: 21500,
  MMK: 2100, MNT: 3450, KZT: 520, KGS: 87.5, TJS: 10, TMT: 3.5, UZS: 12300, AFN: 70, BND: 1.33,
  KPW: 900, AED: 3.6725, SAR: 3.75, QAR: 3.64, BHD: 0.376, OMR: 0.3845, KWD: 0.307, JOD: 0.709,
  IQD: 1310, IRR: 42000, LBP: 89500, SYP: 13000, YER: 530, EGP: 49.5, MAD: 9.7, TND: 3.0,
  DZD: 132, LYD: 5.5, XOF: 612.7, XAF: 612.7, KMF: 459.5, CVE: 103, STN: 21.8, XPF: 111.5,
  BAM: 1.827, DKK: 6.97, SEK: 10.3, NOK: 10.9, ISK: 134, PLN: 3.98, CZK: 23.35, HUF: 368,
  RON: 4.73, RSD: 109.5, MKD: 57.4, ALL: 91, MDL: 17.5, UAH: 41.5, BYN: 3.3, RUB: 82, GEL: 2.7,
  AMD: 387, AZN: 1.7, TRY: 46, NGN: 1550, GHS: 11.5, KES: 129, UGX: 3600, TZS: 2550, RWF: 1450,
  BIF: 2980, ETB: 158, ERN: 15, DJF: 177.7, SOS: 571, SDG: 600, SSP: 4600, ZAR: 18.2, NAD: 18.2,
  LSL: 18.2, SZL: 18.2, BWP: 13.6, ZMW: 23.5, MWK: 1750, MZN: 63.9, MGA: 4500, MUR: 46,
  SCR: 14.3, AOA: 915, CDF: 2850, GMD: 72, GNF: 8650, SLE: 22.7, LRD: 195, MRU: 39.8, GYD: 209,
  SRD: 38, TTD: 6.78, JMD: 160, BSD: 1, BBD: 2, BZD: 2, XCD: 2.7, AWG: 1.79, XCG: 1.79,
  KYD: 0.833, DOP: 63, HTG: 131, CUP: 120, MXN: 18.9, GTQ: 7.7, HNL: 26.2, NIO: 36.8, CRC: 505,
  COP: 4000, PEN: 3.55, BOB: 6.96, CLP: 950, ARS: 1500, UYU: 40.5, PYG: 7400, BRL: 5.5,
  CAD: 1.39, AUD: 1.55, NZD: 1.72, FJD: 2.28, PGK: 4.15, WST: 2.75, TOP: 2.38, VUV: 120,
  SBD: 8.4,
};

// Currencies offered in the display-currency menu, most used first.
export const DISPLAY_CURRENCIES = ['ILS', 'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'CHF', 'JPY', 'INR',
  'CNY', 'BRL', 'MXN', 'ZAR', 'TRY', 'AED', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'HUF', 'RON',
  'KRW', 'SGD', 'HKD', 'NZD', 'THB'];
