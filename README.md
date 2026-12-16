# TripCalc

**What will the trip really cost?** A trip price and attractions calculator for any country, in
English and Hebrew, that runs as a static site on GitHub Pages.

It started from an Athens trip calculator and its research notes, and now covers every country
(205 countries and territories), with detailed prices for 115 popular cities and about 900
attractions.

## What it does

**Plan a trip.** Pick where you leave from, where you go, who travels (adults, seniors, children,
infants), how many nights, and either a month or your exact departure date. Every cost is estimated,
and every estimate can be replaced with a price you found, in any currency:

- **Flights:** real airline prices for Israel to Athens (Wizz Air, SKY express, Aegean, Blue Bird,
  Air Haifa, Arkia, Israir, El Al Lite and Classic), and fare types everywhere else, priced by
  distance, season and market. Deal, typical or last-minute prices, cabin class, weekend departures,
  carry-on trolleys, checked bags and seat selection.
- **Where you sleep:** hostel, budget, mid-range or upscale hotel, apartment, or friends, with the
  season of the month you travel, rooms for your group and the local city tax.
- **Food and drink:** budget, moderate or splurge, children counted at 70%, and nightlife.
- **Getting around:** the ride to the airport at home (train, parking, valet, taxi, a lift; Ben
  Gurion prices for Israel), the airport transfer at the destination (metro, bus, express train,
  taxi, tourist tickets that include it), the cheapest mix of local transport passes, taxis, and
  car rental with fuel.
- **Attractions:** a priced list for each city (adult and child prices, group prices for boats and
  tours), filters by type, and your own additions.
- **Insurance, phone and entry:** travel insurance (senior rates included), eSIM or roaming, and
  visa or entry fees such as ESTA, the UK ETA or ETA-IL.
- **Costs people forget:** the foreign-currency fee on your card (3% on most Israeli cards), tips
  at the local rate (20% in the USA, 0 in Japan), US and Canadian sales tax, which is not in the
  menu price, food at the airport, a pet boarding kennel at home, luggage storage on the last day,
  and ski insurance.
- **Extras:** shopping, any other cost (in total, per person, per day or per person per day) and a
  buffer for surprises.

**Exact dates.** Pick a departure date and the calculator knows the day of the week, the return
date, how far ahead you are booking, and Israeli holidays: flights from Israel cost more over
Pesach (about +35%), the Tishrei holidays (+30%), Hanukkah and Shavuot. It warns you, and suggests a
cheaper date within two weeks.

**Get a full price quote:** a table of every item, how it is worked out (for example 2 adults × 4
nights × ₪9 city tax), whether you pay it before you go or there, the amount in local money, and the
sources the prices come from with the date they were checked. Print it or save it as a PDF.

**See the total** on a boarding-pass summary: total, per person and per day, a breakdown by
category, what you pay before you go and what you spend there (also in local money), a budget
meter, and the biggest ways to save, each with an Apply button. Copy a share link, copy a text
summary, save the trip or print it.

**Explore** ranks every destination for the same travellers, nights and month, in a budget,
standard or comfort style, with filters for region, flight time and name.

**Saved** keeps trips in your browser and compares them side by side.

Also: light and dark mode, any display currency, live exchange rates with your own rates if your
bank or card uses different ones, keyboard and screen-reader support, and a layout for phones.

## Publish it on GitHub Pages

The site has no build step: it is plain HTML, CSS and JavaScript modules.

1. On GitHub, open the repository's **Settings**, then **Pages**.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Choose the branch with this code and the **/ (root)** folder, then **Save**.
4. After a minute the site is live at `https://<user>.github.io/<repository>/`.

## Run it on your computer

JavaScript modules need a web server (opening `index.html` as a file will not work):

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

Run the cost-engine tests with Node.js 20 or later:

```sh
node --test tests/*.test.mjs
```

## How prices are worked out

All prices are **estimates**. Real prices change every day, so check before you book.

- **Athens from Israel** follows the research notes behind the original calculator: airline prices
  and bag fees per airline, Ben Gurion train and parking prices, the Athens airport metro, bus, taxi
  and 3-day tourist ticket, food levels, attraction tickets, insurance and eSIM prices. With the
  default choices (2 adults, 4 nights in July, Arkia, carry-on trolleys) and the forgotten costs
  turned off, the total before lodging is about 5,600 ₪, as in the original.
- **Other cities** use estimates of typical 2025–2026 prices in the local currency, not live quotes:
  food per day, hotels per night (averaged over the year, then adjusted for the month), public
  transport and passes, airport transfers, car rental, city tax and attractions. Replace any of them
  on the page with a price you found, or correct them in `assets/js/data/cities.js`.
- **Checked against 2025–2026 prices** in December 2026, for the cities most people fly to from
  Israel (Athens, Paris, Rome, Barcelona, London, Amsterdam, Prague, Budapest, Vienna, Lisbon,
  Dubai, Bangkok, New York, Larnaca, Tbilisi): transport fares and passes, airport trains, main
  attractions and city taxes. Flight prices from Israel were calibrated to published average
  fares (for example about $190 to Larnaca, $260 to Athens, $290 to Budapest). Each quote lists its
  sources; they are kept in `assets/js/data/sources.js`.
- **Costs people forget** use published figures: Israeli card foreign-currency fees (3% on most
  cards, 0–2.5% on some), the ESTA ($40 since September 2025), the UK ETA (£16), Japan's departure
  tax (¥3,000 from July 2026), Ben Gurion parking (50 ₪ a day in the economy lot), kennel prices
  (80–120 ₪ a day) and tipping customs by country.
- **Countries without city data** are estimated from a tourist price level (USA = 100) and the main
  city's airport.
- **Flights** without airline data: a distance-based round-trip fare, adjusted for the season at the
  destination, holiday demand at home (by the Hebrew calendar when you give a date), the home market (flights from Israel cost more) and the fare
  type. A trip under 250 km counts a train or bus instead.
- **Exchange rates** load live from [Exchange Rate API](https://www.exchangerate-api.com) (with
  [Frankfurter](https://frankfurter.dev) as a backup) and are cached for 12 hours. If neither
  answers, built-in rates are used: the dollar and euro rates in shekels are the Bank of Israel
  representative rates of 16 December 2026, and the others are approximate. You can type your own
  rates.
- **Travel warnings:** places where most governments advise against travel, or where regular flights
  are suspended, get a warning and are hidden in Explore unless you ask for them. From Israel, places
  closed to Israeli passports are treated the same way. These lists change; check official advice.

Nothing you enter leaves your browser. Trips are kept in the browser's local storage, and a share
link carries the trip inside the link itself.

## Files

| Path | What it holds |
|------|---------------|
| `index.html` | The page |
| `assets/css/app.css` | Styles, both themes, right-to-left, phone layout and print |
| `assets/js/app.js` | The interface: plan, explore and saved views |
| `assets/js/ui.js` | Shared controls: place search, steppers, switches, option cards, price fields |
| `assets/js/model.js` | The cost engine (no page code, used by the tests too) |
| `assets/js/i18n.js` | English and Hebrew text |
| `assets/js/data/countries.js` | Every country: currency, region, price level, main airport |
| `assets/js/data/cities.js` | City prices and attractions; the format is described at the top |
| `assets/js/data/presets.js` | Airlines, fare types, seasons, Israeli holidays, airport, insurance, phone, tipping and card-fee presets |
| `assets/js/data/rates.js` | Built-in exchange rates |
| `assets/js/data/sources.js` | Where the prices come from, and when they were checked |
| `tests/model.test.mjs` | Tests for the cost engine |

To add a city, copy an entry in `assets/js/data/cities.js` and change its prices; the comment at
the top of the file explains each field.

## Credits

Fonts: [Rubik](https://github.com/googlefonts/rubik) and
[JetBrains Mono](https://github.com/JetBrains/JetBrainsMono) (SIL Open Font License 1.1). Flags:
[Twemoji Country Flags](https://github.com/talkjs/country-flag-emoji-polyfill) (code MIT, graphics
by Twitter under CC BY 4.0). Icons: [Lucide](https://lucide.dev) (ISC). Built with
[Preact](https://preactjs.com) (MIT) and [htm](https://github.com/developit/htm) (Apache 2.0).
Their license texts are in [`LICENSES/`](LICENSES/).
