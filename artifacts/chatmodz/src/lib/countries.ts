// Every ISO 3166-1 country. The name comes from the browser so it is spelled
// the usual way in English; the image is a small flag from a free CDN.

const CODES =
  "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ " +
  "CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR " +
  "GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP " +
  "KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT " +
  "MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW " +
  "SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG " +
  "UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW";

// Short names people type that are not the official country name.
const ALIASES: Record<string, string> = {
  uk: "GB",
  britain: "GB",
  england: "GB",
  scotland: "GB",
  wales: "GB",
  usa: "US",
  america: "US",
  uae: "AE",
  emirates: "AE",
  holland: "NL",
  "ivory coast": "CI",
  "czech republic": "CZ",
  "south korea": "KR",
  korea: "KR",
  "north korea": "KP",
  burma: "MM",
  swaziland: "SZ",
  macedonia: "MK",
  "cape verde": "CV",
  "east timor": "TL",
  "vatican city": "VA",
  "russia federation": "RU",
  "united states of america": "US",
};

export type Country = {
  code: string;
  name: string;
  flag: string;
};

function regionName(code: string): string {
  try {
    const names = new Intl.DisplayNames(["en"], { type: "region" });
    return names.of(code) || code;
  } catch {
    return code;
  }
}

export const COUNTRIES: Country[] = CODES.split(" ")
  .map((code) => ({
    code,
    name: regionName(code),
    flag: `https://flagcdn.com/w40/${code.toLowerCase()}.png`,
  }))
  .sort((a, b) => a.name.localeCompare(b.name, "en"));

const BY_NAME = new Map(COUNTRIES.map((country) => [country.name, country]));
const BY_CODE = new Map(COUNTRIES.map((country) => [country.code, country]));

/** Find a saved country name, so an old free-text value still shows a flag. */
export function countryByName(value: string): Country | undefined {
  return BY_NAME.get(value);
}

/** Filter the list by name or code. Short names like "uk" also work. */
export function searchCountries(query: string): Country[] {
  const text = query.trim().toLowerCase();
  if (!text) return COUNTRIES;
  const aliasCode = ALIASES[text];
  const alias = aliasCode ? BY_CODE.get(aliasCode) : undefined;
  const starts: Country[] = [];
  const contains: Country[] = [];
  for (const country of COUNTRIES) {
    if (country === alias) {
      starts.unshift(country);
      continue;
    }
    const name = country.name.toLowerCase();
    if (name.startsWith(text) || country.code.toLowerCase() === text) starts.push(country);
    else if (name.includes(text)) contains.push(country);
  }
  return [...starts, ...contains];
}
