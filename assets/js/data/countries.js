// Every country (plus a few popular territories) with the data the estimator needs
// when no detailed city data exists.
//
// Columns: ISO code | currency | region | price level | main airport | lat | lon | main city
//   region: eu Europe · me Middle East · af Africa · as Asia · na North America ·
//           la Latin America & Caribbean · oc Oceania
//   price level: rough tourist price level, USA = 100 (food, lodging, transport, tours).
//   Country names are not stored: the browser translates them (Intl.DisplayNames).
const RAW = `
AL ALL eu 45 TIA 41.41 19.72 Tirana
AD EUR eu 80 - 42.51 1.52 Andorra la Vella
AM AMD eu 48 EVN 40.15 44.40 Yerevan
AT EUR eu 92 VIE 48.11 16.57 Vienna
AZ AZN eu 50 GYD 40.47 50.05 Baku
BY BYN eu 45 MSQ 53.88 28.03 Minsk
BE EUR eu 92 BRU 50.90 4.48 Brussels
BA BAM eu 45 SJJ 43.82 18.33 Sarajevo
BG EUR eu 50 SOF 42.70 23.41 Sofia
HR EUR eu 72 ZAG 45.74 16.07 Zagreb
CY EUR eu 75 LCA 34.88 33.62 Larnaca
CZ CZK eu 65 PRG 50.10 14.26 Prague
DK DKK eu 125 CPH 55.62 12.65 Copenhagen
EE EUR eu 72 TLL 59.41 24.83 Tallinn
FI EUR eu 105 HEL 60.32 24.96 Helsinki
FR EUR eu 95 CDG 49.01 2.55 Paris
GE GEL eu 42 TBS 41.67 44.95 Tbilisi
DE EUR eu 88 BER 52.37 13.50 Berlin
GR EUR eu 70 ATH 37.94 23.94 Athens
HU HUF eu 60 BUD 47.44 19.26 Budapest
IS ISK eu 145 KEF 63.99 -22.62 Reykjavik
IE EUR eu 110 DUB 53.42 -6.27 Dublin
IT EUR eu 85 FCO 41.80 12.25 Rome
XK EUR eu 40 PRN 42.57 21.04 Pristina
LV EUR eu 62 RIX 56.92 23.97 Riga
LI CHF eu 150 - 47.14 9.52 Vaduz
LT EUR eu 60 VNO 54.64 25.29 Vilnius
LU EUR eu 110 LUX 49.63 6.21 Luxembourg
MT EUR eu 75 MLA 35.86 14.48 Valletta
MD MDL eu 42 RMO 47.00 28.86 Chisinau
MC EUR eu 160 - 43.73 7.42 Monaco
ME EUR eu 58 TGD 42.36 19.25 Podgorica
NL EUR eu 102 AMS 52.31 4.76 Amsterdam
MK MKD eu 42 SKP 41.96 21.62 Skopje
NO NOK eu 125 OSL 60.19 11.10 Oslo
PL PLN eu 58 WAW 52.17 20.97 Warsaw
PT EUR eu 72 LIS 38.77 -9.13 Lisbon
RO RON eu 52 OTP 44.57 26.08 Bucharest
RU RUB eu 50 SVO 55.97 37.41 Moscow
SM EUR eu 80 - 43.94 12.45 San Marino
RS RSD eu 50 BEG 44.82 20.31 Belgrade
SK EUR eu 62 BTS 48.17 17.21 Bratislava
SI EUR eu 72 LJU 46.22 14.46 Ljubljana
ES EUR eu 78 MAD 40.49 -3.57 Madrid
SE SEK eu 108 ARN 59.65 17.92 Stockholm
CH CHF eu 155 ZRH 47.46 8.55 Zurich
TR TRY eu 52 IST 41.26 28.74 Istanbul
UA UAH eu 35 KBP 50.34 30.89 Kyiv
GB GBP eu 105 LHR 51.47 -0.45 London
AE AED me 90 DXB 25.25 55.36 Dubai
BH BHD me 75 BAH 26.27 50.63 Manama
IL ILS me 120 TLV 32.01 34.89 Tel Aviv
IQ IQD me 45 BGW 33.26 44.23 Baghdad
IR IRR me 30 IKA 35.42 51.15 Tehran
JO JOD me 65 AMM 31.72 35.99 Amman
KW KWD me 75 KWI 29.24 47.97 Kuwait City
LB USD me 60 BEY 33.82 35.49 Beirut
OM OMR me 70 MCT 23.59 58.28 Muscat
PS ILS me 55 - 31.90 35.20 Ramallah
QA QAR me 85 DOH 25.27 51.61 Doha
SA SAR me 75 RUH 24.96 46.70 Riyadh
SY SYP me 30 DAM 33.41 36.52 Damascus
YE YER me 30 SAH 15.48 44.22 Sanaa
DZ DZD af 35 ALG 36.69 3.21 Algiers
AO AOA af 55 LAD -8.86 13.23 Luanda
BJ XOF af 45 COO 6.36 2.38 Cotonou
BW BWP af 60 GBE -24.56 25.92 Gaborone
BF XOF af 40 OUA 12.35 -1.51 Ouagadougou
BI BIF af 35 BJM -3.32 29.32 Bujumbura
CV CVE af 60 SID 16.74 -22.95 Sal
CM XAF af 45 DLA 4.01 9.72 Douala
CF XAF af 50 BGF 4.40 18.52 Bangui
TD XAF af 50 NDJ 12.13 15.03 N'Djamena
KM KMF af 50 HAH -11.53 43.27 Moroni
CG XAF af 55 BZV -4.25 15.25 Brazzaville
CD CDF af 55 FIH -4.39 15.44 Kinshasa
CI XOF af 50 ABJ 5.26 -3.93 Abidjan
DJ DJF af 60 JIB 11.55 43.16 Djibouti
EG EGP af 32 CAI 30.12 31.41 Cairo
GQ XAF af 60 SSG 3.76 8.71 Malabo
ER ERN af 45 ASM 15.29 38.91 Asmara
SZ SZL af 45 SHO -26.36 31.72 Mbabane
ET ETB af 38 ADD 8.98 38.80 Addis Ababa
GA XAF af 65 LBV 0.46 9.41 Libreville
GM GMD af 40 BJL 13.34 -16.65 Banjul
GH GHS af 50 ACC 5.61 -0.17 Accra
GN GNF af 45 CKY 9.58 -13.61 Conakry
GW XOF af 45 OXB 11.89 -15.65 Bissau
KE KES af 50 NBO -1.32 36.93 Nairobi
LS LSL af 40 MSU -29.46 27.55 Maseru
LR LRD af 50 ROB 6.23 -10.36 Monrovia
LY LYD af 35 MJI 32.89 13.28 Tripoli
MG MGA af 35 TNR -18.80 47.48 Antananarivo
MW MWK af 40 LLW -13.79 33.78 Lilongwe
ML XOF af 40 BKO 12.53 -7.95 Bamako
MR MRU af 40 NKC 18.31 -15.97 Nouakchott
MU MUR af 60 MRU -20.43 57.68 Port Louis
MA MAD af 45 CMN 33.37 -7.59 Casablanca
MZ MZN af 45 MPM -25.92 32.57 Maputo
NA NAD af 55 WDH -22.48 17.47 Windhoek
NE XOF af 40 NIM 13.48 2.18 Niamey
NG NGN af 40 LOS 6.58 3.32 Lagos
RW RWF af 50 KGL -1.97 30.14 Kigali
ST STN af 55 TMS 0.38 6.71 Sao Tome
SN XOF af 50 DSS 14.67 -17.07 Dakar
SC SCR af 105 SEZ -4.67 55.52 Victoria
SL SLE af 40 FNA 8.62 -13.20 Freetown
SO SOS af 45 MGQ 2.01 45.30 Mogadishu
ZA ZAR af 50 JNB -26.14 28.24 Johannesburg
SS SSP af 50 JUB 4.87 31.60 Juba
SD SDG af 35 PZU 19.43 37.23 Port Sudan
TZ TZS af 50 DAR -6.88 39.20 Dar es Salaam
TG XOF af 40 LFW 6.17 1.25 Lome
TN TND af 35 TUN 36.85 10.23 Tunis
UG UGX af 45 EBB 0.04 32.44 Entebbe
ZM ZMW af 45 LUN -15.33 28.45 Lusaka
ZW USD af 55 HRE -17.93 31.09 Harare
AF AFN as 30 KBL 34.57 69.21 Kabul
BD BDT as 32 DAC 23.84 90.40 Dhaka
BT BTN as 70 PBH 27.40 89.42 Paro
BN BND as 65 BWN 4.94 114.93 Bandar Seri Begawan
KH USD as 40 PNH 11.55 104.84 Phnom Penh
CN CNY as 55 PEK 40.08 116.58 Beijing
HK HKD as 95 HKG 22.31 113.91 Hong Kong
MO MOP as 85 MFM 22.15 113.59 Macau
IN INR as 28 DEL 28.56 77.10 Delhi
ID IDR as 38 CGK -6.13 106.66 Jakarta
JP JPY as 75 HND 35.55 139.78 Tokyo
KZ KZT as 42 ALA 43.35 77.04 Almaty
KG KGS as 35 FRU 43.06 74.48 Bishkek
LA LAK as 35 VTE 17.99 102.56 Vientiane
MY MYR as 45 KUL 2.75 101.71 Kuala Lumpur
MV USD as 120 MLE 4.19 73.53 Male
MN MNT as 40 UBN 47.65 106.82 Ulaanbaatar
MM MMK as 35 RGN 16.91 96.13 Yangon
NP NPR as 30 KTM 27.70 85.36 Kathmandu
KP KPW as 50 FNJ 39.22 125.67 Pyongyang
PK PKR as 28 ISB 33.55 72.83 Islamabad
PH PHP as 42 MNL 14.51 121.02 Manila
SG SGD as 100 SIN 1.36 103.99 Singapore
KR KRW as 78 ICN 37.46 126.44 Seoul
LK LKR as 38 CMB 7.18 79.88 Colombo
TW TWD as 62 TPE 25.08 121.23 Taipei
TJ TJS as 35 DYU 38.54 68.82 Dushanbe
TH THB as 45 BKK 13.69 100.75 Bangkok
TL USD as 55 DIL -8.55 125.52 Dili
TM TMT as 50 ASB 37.99 58.36 Ashgabat
UZ UZS as 36 TAS 41.26 69.28 Tashkent
VN VND as 35 SGN 10.82 106.66 Ho Chi Minh City
US USD na 100 JFK 40.64 -73.78 New York
CA CAD na 92 YYZ 43.68 -79.63 Toronto
MX MXN na 55 MEX 19.44 -99.07 Mexico City
AG XCD la 95 ANU 17.14 -61.79 St. John's
AR ARS la 62 EZE -34.82 -58.54 Buenos Aires
BS BSD la 110 NAS 25.04 -77.47 Nassau
BB BBD la 105 BGI 13.07 -59.49 Bridgetown
BZ BZD la 70 BZE 17.54 -88.31 Belize City
BO BOB la 35 LPB -16.51 -68.19 La Paz
BR BRL la 50 GRU -23.43 -46.47 Sao Paulo
CL CLP la 62 SCL -33.39 -70.79 Santiago
CO COP la 42 BOG 4.70 -74.15 Bogota
CR CRC la 75 SJO 9.99 -84.20 San Jose
CU CUP la 55 HAV 22.99 -82.41 Havana
DM XCD la 80 DOM 15.55 -61.30 Roseau
DO DOP la 60 SDQ 18.43 -69.67 Santo Domingo
EC USD la 50 UIO -0.13 -78.36 Quito
SV USD la 50 SAL 13.44 -89.06 San Salvador
GD XCD la 85 GND 12.00 -61.79 St. George's
GT GTQ la 48 GUA 14.58 -90.53 Guatemala City
GY GYD la 60 GEO 6.50 -58.25 Georgetown
HT HTG la 50 PAP 18.58 -72.29 Port-au-Prince
HN HNL la 48 SAP 15.45 -87.92 San Pedro Sula
JM JMD la 80 MBJ 18.50 -77.91 Montego Bay
NI NIO la 42 MGA 12.14 -86.17 Managua
PA USD la 65 PTY 9.07 -79.38 Panama City
PY PYG la 40 ASU -25.24 -57.52 Asuncion
PE PEN la 45 LIM -12.02 -77.11 Lima
KN XCD la 95 SKB 17.31 -62.72 Basseterre
LC XCD la 95 UVF 13.73 -60.95 Castries
VC XCD la 85 SVD 13.16 -61.15 Kingstown
SR SRD la 50 PBM 5.45 -55.19 Paramaribo
TT TTD la 70 POS 10.60 -61.34 Port of Spain
UY UYU la 75 MVD -34.84 -56.03 Montevideo
VE USD la 50 CCS 10.60 -66.99 Caracas
PR USD la 92 SJU 18.44 -66.00 San Juan
AW AWG la 100 AUA 12.50 -70.01 Oranjestad
CW XCG la 85 CUR 12.19 -68.96 Willemstad
TC USD la 130 PLS 21.77 -72.27 Providenciales
KY KYD la 140 GCM 19.29 -81.36 George Town
AU AUD oc 95 SYD -33.94 151.18 Sydney
NZ NZD oc 92 AKL -37.01 174.79 Auckland
FJ FJD oc 70 NAN -17.76 177.44 Nadi
PG PGK oc 70 POM -9.44 147.22 Port Moresby
WS WST oc 65 APW -13.83 -172.01 Apia
TO TOP oc 65 TBU -21.24 -175.15 Nuku'alofa
VU VUV oc 75 VLI -17.70 168.32 Port Vila
SB SBD oc 70 HIR -9.43 160.05 Honiara
KI AUD oc 70 TRW 1.38 173.15 Tarawa
MH USD oc 80 MAJ 7.06 171.27 Majuro
FM USD oc 80 PNI 6.98 158.21 Palikir
NR AUD oc 80 INU -0.55 166.92 Yaren
PW USD oc 90 ROR 7.37 134.54 Koror
TV AUD oc 75 FUN -8.53 179.20 Funafuti
PF XPF oc 135 PPT -17.55 -149.61 Papeete
NC XPF oc 110 NOU -22.01 166.21 Noumea
`;

export const COUNTRIES = {};
for (const line of RAW.trim().split('\n')) {
  const [cc, cur, reg, pl, iata, lat, lon, ...city] = line.trim().split(/\s+/);
  COUNTRIES[cc] = { cc, cur, reg, pl: +pl, iata: iata === '-' ? '' : iata, ll: [+lat, +lon], city: city.join(' ') };
}

// Places where most governments advise against all travel (war, unrest, closed borders) or
// regular commercial flights are suspended. They get a warning and are hidden in Explore.
// Based on the highest advisory levels in late 2026; these change, so check official advice.
export const LIMITED_FLIGHTS = new Set(['AF', 'BF', 'BY', 'CF', 'HT', 'IQ', 'IR', 'KP', 'LY', 'ML', 'MM', 'NE',
  'RU', 'SD', 'SO', 'SS', 'SY', 'UA', 'VE', 'YE']);

export const REGIONS = ['eu', 'me', 'af', 'as', 'na', 'la', 'oc'];
