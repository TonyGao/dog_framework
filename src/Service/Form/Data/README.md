# Country region data

`country_regions.json` is generated from the Unicode CLDR subdivision data:

- Source: `cldr-subdivisions-full/subdivisions/en/en.json`
- Project: https://github.com/unicode-org/cldr-json
- License: Unicode License v3

The file is grouped by ISO 3166-1 alpha-2 country code; subdivision keys are the
ISO 3166-2 subdivision part without the country prefix (for example `CN` → `AH`,
rendered as `CN-AH`).

## Chinese cities

`cn_cities.json` is generated from https://github.com/modood/Administrative-divisions-of-China
(`dist/pca-code.json`, WTFPL). It contains province-level municipalities' districts and each
province's prefecture-level cities (no district level for provinces).
