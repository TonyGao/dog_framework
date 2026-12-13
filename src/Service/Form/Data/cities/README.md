# Bundled city data

Bundled city lists for major developed countries, generated from:

- Source: https://github.com/dr5hn/countries-states-cities-database
- Files: `contributions/cities/{ISO2}.json`
- License: ODC Open Database License (ODbL) — see the source repository LICENSE
- Filter: population >= 50,000 and a state/region code is present
- Labels: native city name, with a `zh` translation when the source provides one

Countries bundled: US, CA, GB, DE, FR, IT, ES, NL, BE, AT, CH, SE, NO, DK, FI, IE,
PT, PL, CZ, AU, NZ, JP, KR, SG.

Other countries can be imported on demand from the same source (population >= 20,000)
into `var/i18n/cities/{ISO2}.json` through the admin import action.
