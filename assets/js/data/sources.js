// Where the checked prices come from. Shown in the price quote so anyone can verify them.
// CHECKED: when the 2025–2026 prices below were last compared with these sources.
export const CHECKED = '2026-12-16';

const S = (t, u) => ({ t, u });

// For every trip
export const GENERAL = [
  S('ETIAS: €20 fee, no start date yet (Dec 2026)', 'https://www.flight-delayed.com/en/blog/2026/12/08/etias-start-date-fee-who-needs-it'),
  S('US ESTA: $40 from 30 Sep 2025', 'https://www.businesstravelnewseurope.com/Management/US-confirms-increase-in-ESTA-fee-from-30-September'),
  S('UK ETA: £16 from 9 Apr 2025', 'https://www.businesstravelnewseurope.com/Air-Travel/UK-government-confirms-ETA-fee-hike'),
  S('Japan departure tax: ¥3,000 from 1 Jul 2026', 'https://www.japan.travel/en/ca/news/japans-international-tourist-tax-is-increasing/'),
  S('European tourist taxes 2026', 'https://www.mappr.co/europe-tourist-taxes/'),
];

// For trips from Israel
export const ISRAEL = [
  S('Card fees abroad: 3% on most bank cards (Bizportal)', 'https://www.bizportal.co.il/additives/1108/fx-fees-abroad.html'),
  S('Card fee comparison 2026 (TheMarker)', 'https://www.supermarker.themarker.com/CreditCards/CompareCreditCards.aspx?cur=cal-regular'),
  S('Travel insurance comparison 2026 (TheMarker)', 'https://www.supermarker.themarker.com/BituachNesiot/CompareTravelInsurance.aspx'),
  S('Baggage prices 2026: El Al, Arkia, Israir', 'https://www.poenta.co.il/article/luggage-price-flights/'),
  S('Ben Gurion parking 2025 (Maariv)', 'https://www.maariv.co.il/lifestyle/travel/article-1297880'),
  S('Summer 2025 fares by destination (Maariv)', 'https://www.maariv.co.il/lifestyle/travel/article-1203842'),
  S('Average fares: Athens, Budapest, Larnaca (Israel Hayom)', 'https://www.israelhayom.co.il/travel/aviation/article/19766688'),
  S('Larnaca round-trip average, last 12 months (KAYAK)', 'https://www.he.kayak.com/flight-routes/Israel-IL0/Larnaca-LCA'),
  S('Dog boarding prices (Midrag)', 'https://www.midrag.co.il/Content/Price/13383'),
  S('Foreign airlines back at Ben Gurion, 2026 (Globes)', 'https://en.globes.co.il/en/article-foreign-airlines-resuming-israel-flights-this-week-1001539862'),
];

// Per destination
export const CITY_SOURCES = {
  ath: [
    S('Athens research notes (project brief)', ''),
    S('Greek climate resilience fee 2026 (AADE)', 'https://www.aade.gr/sites/default/files/2026-02/FAQs_en_telos_anthektikotitas_stin_klimatiki_krisi_02_02_2026.pdf'),
  ],
  par: [
    S('Paris prices 2026: Louvre €32, Eiffel €36.70, metro €2.55', 'https://www.europeantourism.org/things-to-do-in-paris/'),
    S('Paris travel guide 2026', 'https://travelermania.com/guides/paris/'),
  ],
  rom: [
    S('Rome transport 2026: BIT €1.50, passes', 'https://publictransportguide.com/rome-metro-ticket-prices-2026/'),
    S('Rome museum tickets 2026', 'https://www.artvisitguide.com/rome-museum-tickets-2026/'),
  ],
  bcn: [
    S('Park Güell & Sagrada Família 2026', 'https://www.machupicchu.org/park-guell-sagrada-familia-2026-combined-planning-guide.htm'),
    S('Barcelona tourist tax 2026', 'https://budgetbro.app/blog/tourist-taxes-europe-2026-barcelona-venice-edinburgh'),
  ],
  lon: [
    S('Tower of London 2026', 'https://wander.london/things-to-do/tower-of-london/'),
    S('London Eye 2026', 'https://wander.london/things-to-do/london-eye/'),
    S('London costs 2026: Tube, caps, airport trains', 'https://radicalstorage.com/travel/is-london-expensive/'),
  ],
  ams: [
    S('Amsterdam attraction tickets 2026', 'https://www.amsterdamtourism.org/amsterdam-attractions-tickets/'),
    S('Amsterdam prices 2026', 'https://holland-explorer.com/amsterdam-prices/'),
  ],
  prg: [
    S('Prague prices checked Nov 2026', 'https://www.prague-guide.co.uk/is-prague-expensive/'),
    S('Prague airport to the centre 2026', 'https://www.prague-guide.co.uk/prague-airport-to-city-centre/'),
  ],
  bud: [
    S('Budapest costs 2026: baths, transport', 'https://www.budapestcitybreaks.com/city/budapest/articles/what-budapest-still-costs-in-2026'),
    S('Széchenyi Baths 2026', 'https://szchenyibaths.com/'),
  ],
  vie: [S('Vienna accommodation tax 5% from Jul 2026', 'https://www.mappr.co/europe-tourist-taxes/')],
  lis: [S('Lisbon tourist tax €4', 'https://www.mappr.co/europe-tourist-taxes/')],
  dxb: [S('Dubai price index 2026', 'https://www.dubaispots.com/en/dubai-price-index/')],
  bkk: [
    S('Grand Palace tickets 2026', 'https://voyagewindow.com/destinations/thailand/bangkok/guides/grand-palace-tickets-and-hours/'),
    S('Bangkok costs', 'https://www.traveldojo.com/bangkok/costs/'),
  ],
  nyc: [
    S('NYC fares 2026 (subway $3)', 'https://en.wikipedia.org/wiki/New_York_City_transit_fares'),
    S('NYC trip cost 2026', 'https://www.theusaguides.com/practical/new-york-trip-cost/'),
  ],
  lca: [S('Larnaca airport guide (Cyprus Mail, Sep 2026)', 'https://cyprus-mail.com/2026/09/04/larnaca-airport-lca-the-complete-guide-for-arrivals-transfers-and-parking')],
  tbs: [S('Tbilisi prices 2026', 'https://sakhva-travel.com/en/blog/tbilisi-prices-2026/')],
};
