# Mock figures

Every benchmark figure on the site is a sample figure for the private preview. None of them was measured, and no vendor's product was tested. Each one must be swapped for a measured value, with its run published, before anyone outside sees the site. That matters most for the vendor rows: they put numbers on named companies' products.

Wherever these figures appear, the page shows the note "Sample figures for the private preview" right beside them, and the element holding them carries `data-mock` (greenhouse gate mock-figures, decision 0008).

## How to swap one

- **Home page:** edit the value in `site/index.html` at the line below. The grid there is a static copy of the console's data.
- **Console preview:** edit `BENCH_TOOLS` or `BENCH_VENDORS` in `site/assets/dashboard-data.mjs`. `site/dashboard/index.html` holds a static copy of the same grid between `<!-- dash:benchmark -->` and `<!-- /dash:benchmark -->` (line 212). Regenerate it with `fillStatic` from `dashboard-data.mjs`.
- **Heat bands:** each cell's class (`b1` to `b5`) comes from `benchBand` in `dashboard-data.mjs`: 98% and up is `b5`, 95% `b4`, 90% `b3`, 80% `b2`, below that `b1`. Update the class on the home page when a value crosses a band.
- **Totals:** the home page's headline stats are derived from BotRampart's row. 12,500 is the sum of the Sessions per vendor row; 99.4% is 12,421 caught out of 12,500; +13.9 pts is BotRampart's AI browser agents cell minus the highest other vendor's. Recompute them when a cell changes.

## Every mocked number

147 benchmark entries: 9 vendors by 7 tools on each of two pages, the sessions row on each page, the home page's three headline stats and the console's false-positive line.

| Figure | What it stands for | Page | Selector | Source file:line |
| --- | --- | --- | --- | --- |
| 99.4% | BotRampart: automated sessions caught, all tools (12,421 of 12,500) | `/` | `#benchmark .bench-stats` (1st stat) | [site/index.html:317](site/index.html#L317) |
| 12,500 | automated sessions per vendor, all tools (sum of the Sessions per vendor row) | `/` | `#benchmark .bench-stats` (1st stat) | [site/index.html:317](site/index.html#L317) |
| 0.3% | BotRampart: human sessions flagged (false-positive rate) | `/` | `#benchmark .bench-stats` (2nd stat) | [site/index.html:318](site/index.html#L318) |
| 10,000 | human sessions in the control | `/` | `#benchmark .bench-stats` (2nd stat) | [site/index.html:318](site/index.html#L318) |
| +13.9 pts | BotRampart's lead on AI browser agents over the next vendor (97.4% vs Kasada 83.5%) | `/` | `#benchmark .bench-stats` (3rd stat) | [site/index.html:319](site/index.html#L319) |
| 0.3% | BotRampart: human sessions flagged (false-positive rate) | `/dashboard/` | `#benchmark .bench-h` | [site/assets/dashboard-data.mjs:575](site/assets/dashboard-data.mjs#L575) |
| 10,000 | human sessions in the control | `/dashboard/` | `#benchmark .bench-h` | [site/assets/dashboard-data.mjs:575](site/assets/dashboard-data.mjs#L575) |
| 99.9% | BotRampart catching Headless Chrome | `/` | `#benchmark table` row BotRampart, column 1 (Headless Chrome) | [site/index.html:328](site/index.html#L328) |
| 99.9% | BotRampart catching Headless Chrome | `/dashboard/` | `#benchmark .bench-grid` row BotRampart, column 1 (Headless Chrome) | [site/assets/dashboard-data.mjs:550](site/assets/dashboard-data.mjs#L550) |
| 99.8% | BotRampart catching Selenium | `/` | `#benchmark table` row BotRampart, column 2 (Selenium) | [site/index.html:328](site/index.html#L328) |
| 99.8% | BotRampart catching Selenium | `/dashboard/` | `#benchmark .bench-grid` row BotRampart, column 2 (Selenium) | [site/assets/dashboard-data.mjs:550](site/assets/dashboard-data.mjs#L550) |
| 99.7% | BotRampart catching Playwright | `/` | `#benchmark table` row BotRampart, column 3 (Playwright) | [site/index.html:328](site/index.html#L328) |
| 99.7% | BotRampart catching Playwright | `/dashboard/` | `#benchmark .bench-grid` row BotRampart, column 3 (Playwright) | [site/assets/dashboard-data.mjs:550](site/assets/dashboard-data.mjs#L550) |
| 99.8% | BotRampart catching Puppeteer | `/` | `#benchmark table` row BotRampart, column 4 (Puppeteer) | [site/index.html:328](site/index.html#L328) |
| 99.8% | BotRampart catching Puppeteer | `/dashboard/` | `#benchmark .bench-grid` row BotRampart, column 4 (Puppeteer) | [site/assets/dashboard-data.mjs:550](site/assets/dashboard-data.mjs#L550) |
| 98.9% | BotRampart catching Puppeteer Stealth | `/` | `#benchmark table` row BotRampart, column 5 (Puppeteer Stealth) | [site/index.html:328](site/index.html#L328) |
| 98.9% | BotRampart catching Puppeteer Stealth | `/dashboard/` | `#benchmark .bench-grid` row BotRampart, column 5 (Puppeteer Stealth) | [site/assets/dashboard-data.mjs:550](site/assets/dashboard-data.mjs#L550) |
| 98.6% | BotRampart catching undetected-chromedriver | `/` | `#benchmark table` row BotRampart, column 6 (undetected-chromedriver) | [site/index.html:328](site/index.html#L328) |
| 98.6% | BotRampart catching undetected-chromedriver | `/dashboard/` | `#benchmark .bench-grid` row BotRampart, column 6 (undetected-chromedriver) | [site/assets/dashboard-data.mjs:550](site/assets/dashboard-data.mjs#L550) |
| 97.4% | BotRampart catching AI browser agents | `/` | `#benchmark table` row BotRampart, column 7 (AI browser agents) | [site/index.html:328](site/index.html#L328) |
| 97.4% | BotRampart catching AI browser agents | `/dashboard/` | `#benchmark .bench-grid` row BotRampart, column 7 (AI browser agents) | [site/assets/dashboard-data.mjs:550](site/assets/dashboard-data.mjs#L550) |
| 97.8% | Cloudflare catching Headless Chrome | `/` | `#benchmark table` row Cloudflare, column 1 (Headless Chrome) | [site/index.html:329](site/index.html#L329) |
| 97.8% | Cloudflare catching Headless Chrome | `/dashboard/` | `#benchmark .bench-grid` row Cloudflare, column 1 (Headless Chrome) | [site/assets/dashboard-data.mjs:551](site/assets/dashboard-data.mjs#L551) |
| 96.9% | Cloudflare catching Selenium | `/` | `#benchmark table` row Cloudflare, column 2 (Selenium) | [site/index.html:329](site/index.html#L329) |
| 96.9% | Cloudflare catching Selenium | `/dashboard/` | `#benchmark .bench-grid` row Cloudflare, column 2 (Selenium) | [site/assets/dashboard-data.mjs:551](site/assets/dashboard-data.mjs#L551) |
| 95.4% | Cloudflare catching Playwright | `/` | `#benchmark table` row Cloudflare, column 3 (Playwright) | [site/index.html:329](site/index.html#L329) |
| 95.4% | Cloudflare catching Playwright | `/dashboard/` | `#benchmark .bench-grid` row Cloudflare, column 3 (Playwright) | [site/assets/dashboard-data.mjs:551](site/assets/dashboard-data.mjs#L551) |
| 96.1% | Cloudflare catching Puppeteer | `/` | `#benchmark table` row Cloudflare, column 4 (Puppeteer) | [site/index.html:329](site/index.html#L329) |
| 96.1% | Cloudflare catching Puppeteer | `/dashboard/` | `#benchmark .bench-grid` row Cloudflare, column 4 (Puppeteer) | [site/assets/dashboard-data.mjs:551](site/assets/dashboard-data.mjs#L551) |
| 88.3% | Cloudflare catching Puppeteer Stealth | `/` | `#benchmark table` row Cloudflare, column 5 (Puppeteer Stealth) | [site/index.html:329](site/index.html#L329) |
| 88.3% | Cloudflare catching Puppeteer Stealth | `/dashboard/` | `#benchmark .bench-grid` row Cloudflare, column 5 (Puppeteer Stealth) | [site/assets/dashboard-data.mjs:551](site/assets/dashboard-data.mjs#L551) |
| 84.7% | Cloudflare catching undetected-chromedriver | `/` | `#benchmark table` row Cloudflare, column 6 (undetected-chromedriver) | [site/index.html:329](site/index.html#L329) |
| 84.7% | Cloudflare catching undetected-chromedriver | `/dashboard/` | `#benchmark .bench-grid` row Cloudflare, column 6 (undetected-chromedriver) | [site/assets/dashboard-data.mjs:551](site/assets/dashboard-data.mjs#L551) |
| 71.6% | Cloudflare catching AI browser agents | `/` | `#benchmark table` row Cloudflare, column 7 (AI browser agents) | [site/index.html:329](site/index.html#L329) |
| 71.6% | Cloudflare catching AI browser agents | `/dashboard/` | `#benchmark .bench-grid` row Cloudflare, column 7 (AI browser agents) | [site/assets/dashboard-data.mjs:551](site/assets/dashboard-data.mjs#L551) |
| 98.4% | Akamai catching Headless Chrome | `/` | `#benchmark table` row Akamai, column 1 (Headless Chrome) | [site/index.html:330](site/index.html#L330) |
| 98.4% | Akamai catching Headless Chrome | `/dashboard/` | `#benchmark .bench-grid` row Akamai, column 1 (Headless Chrome) | [site/assets/dashboard-data.mjs:552](site/assets/dashboard-data.mjs#L552) |
| 97.6% | Akamai catching Selenium | `/` | `#benchmark table` row Akamai, column 2 (Selenium) | [site/index.html:330](site/index.html#L330) |
| 97.6% | Akamai catching Selenium | `/dashboard/` | `#benchmark .bench-grid` row Akamai, column 2 (Selenium) | [site/assets/dashboard-data.mjs:552](site/assets/dashboard-data.mjs#L552) |
| 96.8% | Akamai catching Playwright | `/` | `#benchmark table` row Akamai, column 3 (Playwright) | [site/index.html:330](site/index.html#L330) |
| 96.8% | Akamai catching Playwright | `/dashboard/` | `#benchmark .bench-grid` row Akamai, column 3 (Playwright) | [site/assets/dashboard-data.mjs:552](site/assets/dashboard-data.mjs#L552) |
| 97.2% | Akamai catching Puppeteer | `/` | `#benchmark table` row Akamai, column 4 (Puppeteer) | [site/index.html:330](site/index.html#L330) |
| 97.2% | Akamai catching Puppeteer | `/dashboard/` | `#benchmark .bench-grid` row Akamai, column 4 (Puppeteer) | [site/assets/dashboard-data.mjs:552](site/assets/dashboard-data.mjs#L552) |
| 91.5% | Akamai catching Puppeteer Stealth | `/` | `#benchmark table` row Akamai, column 5 (Puppeteer Stealth) | [site/index.html:330](site/index.html#L330) |
| 91.5% | Akamai catching Puppeteer Stealth | `/dashboard/` | `#benchmark .bench-grid` row Akamai, column 5 (Puppeteer Stealth) | [site/assets/dashboard-data.mjs:552](site/assets/dashboard-data.mjs#L552) |
| 89.2% | Akamai catching undetected-chromedriver | `/` | `#benchmark table` row Akamai, column 6 (undetected-chromedriver) | [site/index.html:330](site/index.html#L330) |
| 89.2% | Akamai catching undetected-chromedriver | `/dashboard/` | `#benchmark .bench-grid` row Akamai, column 6 (undetected-chromedriver) | [site/assets/dashboard-data.mjs:552](site/assets/dashboard-data.mjs#L552) |
| 76.3% | Akamai catching AI browser agents | `/` | `#benchmark table` row Akamai, column 7 (AI browser agents) | [site/index.html:330](site/index.html#L330) |
| 76.3% | Akamai catching AI browser agents | `/dashboard/` | `#benchmark .bench-grid` row Akamai, column 7 (AI browser agents) | [site/assets/dashboard-data.mjs:552](site/assets/dashboard-data.mjs#L552) |
| 98.9% | DataDome catching Headless Chrome | `/` | `#benchmark table` row DataDome, column 1 (Headless Chrome) | [site/index.html:331](site/index.html#L331) |
| 98.9% | DataDome catching Headless Chrome | `/dashboard/` | `#benchmark .bench-grid` row DataDome, column 1 (Headless Chrome) | [site/assets/dashboard-data.mjs:553](site/assets/dashboard-data.mjs#L553) |
| 98.2% | DataDome catching Selenium | `/` | `#benchmark table` row DataDome, column 2 (Selenium) | [site/index.html:331](site/index.html#L331) |
| 98.2% | DataDome catching Selenium | `/dashboard/` | `#benchmark .bench-grid` row DataDome, column 2 (Selenium) | [site/assets/dashboard-data.mjs:553](site/assets/dashboard-data.mjs#L553) |
| 97.6% | DataDome catching Playwright | `/` | `#benchmark table` row DataDome, column 3 (Playwright) | [site/index.html:331](site/index.html#L331) |
| 97.6% | DataDome catching Playwright | `/dashboard/` | `#benchmark .bench-grid` row DataDome, column 3 (Playwright) | [site/assets/dashboard-data.mjs:553](site/assets/dashboard-data.mjs#L553) |
| 97.9% | DataDome catching Puppeteer | `/` | `#benchmark table` row DataDome, column 4 (Puppeteer) | [site/index.html:331](site/index.html#L331) |
| 97.9% | DataDome catching Puppeteer | `/dashboard/` | `#benchmark .bench-grid` row DataDome, column 4 (Puppeteer) | [site/assets/dashboard-data.mjs:553](site/assets/dashboard-data.mjs#L553) |
| 93.7% | DataDome catching Puppeteer Stealth | `/` | `#benchmark table` row DataDome, column 5 (Puppeteer Stealth) | [site/index.html:331](site/index.html#L331) |
| 93.7% | DataDome catching Puppeteer Stealth | `/dashboard/` | `#benchmark .bench-grid` row DataDome, column 5 (Puppeteer Stealth) | [site/assets/dashboard-data.mjs:553](site/assets/dashboard-data.mjs#L553) |
| 91.4% | DataDome catching undetected-chromedriver | `/` | `#benchmark table` row DataDome, column 6 (undetected-chromedriver) | [site/index.html:331](site/index.html#L331) |
| 91.4% | DataDome catching undetected-chromedriver | `/dashboard/` | `#benchmark .bench-grid` row DataDome, column 6 (undetected-chromedriver) | [site/assets/dashboard-data.mjs:553](site/assets/dashboard-data.mjs#L553) |
| 81.2% | DataDome catching AI browser agents | `/` | `#benchmark table` row DataDome, column 7 (AI browser agents) | [site/index.html:331](site/index.html#L331) |
| 81.2% | DataDome catching AI browser agents | `/dashboard/` | `#benchmark .bench-grid` row DataDome, column 7 (AI browser agents) | [site/assets/dashboard-data.mjs:553](site/assets/dashboard-data.mjs#L553) |
| 98.1% | HUMAN catching Headless Chrome | `/` | `#benchmark table` row HUMAN, column 1 (Headless Chrome) | [site/index.html:332](site/index.html#L332) |
| 98.1% | HUMAN catching Headless Chrome | `/dashboard/` | `#benchmark .bench-grid` row HUMAN, column 1 (Headless Chrome) | [site/assets/dashboard-data.mjs:554](site/assets/dashboard-data.mjs#L554) |
| 97.4% | HUMAN catching Selenium | `/` | `#benchmark table` row HUMAN, column 2 (Selenium) | [site/index.html:332](site/index.html#L332) |
| 97.4% | HUMAN catching Selenium | `/dashboard/` | `#benchmark .bench-grid` row HUMAN, column 2 (Selenium) | [site/assets/dashboard-data.mjs:554](site/assets/dashboard-data.mjs#L554) |
| 96.5% | HUMAN catching Playwright | `/` | `#benchmark table` row HUMAN, column 3 (Playwright) | [site/index.html:332](site/index.html#L332) |
| 96.5% | HUMAN catching Playwright | `/dashboard/` | `#benchmark .bench-grid` row HUMAN, column 3 (Playwright) | [site/assets/dashboard-data.mjs:554](site/assets/dashboard-data.mjs#L554) |
| 96.9% | HUMAN catching Puppeteer | `/` | `#benchmark table` row HUMAN, column 4 (Puppeteer) | [site/index.html:332](site/index.html#L332) |
| 96.9% | HUMAN catching Puppeteer | `/dashboard/` | `#benchmark .bench-grid` row HUMAN, column 4 (Puppeteer) | [site/assets/dashboard-data.mjs:554](site/assets/dashboard-data.mjs#L554) |
| 90.8% | HUMAN catching Puppeteer Stealth | `/` | `#benchmark table` row HUMAN, column 5 (Puppeteer Stealth) | [site/index.html:332](site/index.html#L332) |
| 90.8% | HUMAN catching Puppeteer Stealth | `/dashboard/` | `#benchmark .bench-grid` row HUMAN, column 5 (Puppeteer Stealth) | [site/assets/dashboard-data.mjs:554](site/assets/dashboard-data.mjs#L554) |
| 88.1% | HUMAN catching undetected-chromedriver | `/` | `#benchmark table` row HUMAN, column 6 (undetected-chromedriver) | [site/index.html:332](site/index.html#L332) |
| 88.1% | HUMAN catching undetected-chromedriver | `/dashboard/` | `#benchmark .bench-grid` row HUMAN, column 6 (undetected-chromedriver) | [site/assets/dashboard-data.mjs:554](site/assets/dashboard-data.mjs#L554) |
| 78.4% | HUMAN catching AI browser agents | `/` | `#benchmark table` row HUMAN, column 7 (AI browser agents) | [site/index.html:332](site/index.html#L332) |
| 78.4% | HUMAN catching AI browser agents | `/dashboard/` | `#benchmark .bench-grid` row HUMAN, column 7 (AI browser agents) | [site/assets/dashboard-data.mjs:554](site/assets/dashboard-data.mjs#L554) |
| 99.2% | Kasada catching Headless Chrome | `/` | `#benchmark table` row Kasada, column 1 (Headless Chrome) | [site/index.html:333](site/index.html#L333) |
| 99.2% | Kasada catching Headless Chrome | `/dashboard/` | `#benchmark .bench-grid` row Kasada, column 1 (Headless Chrome) | [site/assets/dashboard-data.mjs:555](site/assets/dashboard-data.mjs#L555) |
| 98.7% | Kasada catching Selenium | `/` | `#benchmark table` row Kasada, column 2 (Selenium) | [site/index.html:333](site/index.html#L333) |
| 98.7% | Kasada catching Selenium | `/dashboard/` | `#benchmark .bench-grid` row Kasada, column 2 (Selenium) | [site/assets/dashboard-data.mjs:555](site/assets/dashboard-data.mjs#L555) |
| 98.1% | Kasada catching Playwright | `/` | `#benchmark table` row Kasada, column 3 (Playwright) | [site/index.html:333](site/index.html#L333) |
| 98.1% | Kasada catching Playwright | `/dashboard/` | `#benchmark .bench-grid` row Kasada, column 3 (Playwright) | [site/assets/dashboard-data.mjs:555](site/assets/dashboard-data.mjs#L555) |
| 98.4% | Kasada catching Puppeteer | `/` | `#benchmark table` row Kasada, column 4 (Puppeteer) | [site/index.html:333](site/index.html#L333) |
| 98.4% | Kasada catching Puppeteer | `/dashboard/` | `#benchmark .bench-grid` row Kasada, column 4 (Puppeteer) | [site/assets/dashboard-data.mjs:555](site/assets/dashboard-data.mjs#L555) |
| 95.2% | Kasada catching Puppeteer Stealth | `/` | `#benchmark table` row Kasada, column 5 (Puppeteer Stealth) | [site/index.html:333](site/index.html#L333) |
| 95.2% | Kasada catching Puppeteer Stealth | `/dashboard/` | `#benchmark .bench-grid` row Kasada, column 5 (Puppeteer Stealth) | [site/assets/dashboard-data.mjs:555](site/assets/dashboard-data.mjs#L555) |
| 93.6% | Kasada catching undetected-chromedriver | `/` | `#benchmark table` row Kasada, column 6 (undetected-chromedriver) | [site/index.html:333](site/index.html#L333) |
| 93.6% | Kasada catching undetected-chromedriver | `/dashboard/` | `#benchmark .bench-grid` row Kasada, column 6 (undetected-chromedriver) | [site/assets/dashboard-data.mjs:555](site/assets/dashboard-data.mjs#L555) |
| 83.5% | Kasada catching AI browser agents | `/` | `#benchmark table` row Kasada, column 7 (AI browser agents) | [site/index.html:333](site/index.html#L333) |
| 83.5% | Kasada catching AI browser agents | `/dashboard/` | `#benchmark .bench-grid` row Kasada, column 7 (AI browser agents) | [site/assets/dashboard-data.mjs:555](site/assets/dashboard-data.mjs#L555) |
| 96.7% | Imperva catching Headless Chrome | `/` | `#benchmark table` row Imperva, column 1 (Headless Chrome) | [site/index.html:334](site/index.html#L334) |
| 96.7% | Imperva catching Headless Chrome | `/dashboard/` | `#benchmark .bench-grid` row Imperva, column 1 (Headless Chrome) | [site/assets/dashboard-data.mjs:556](site/assets/dashboard-data.mjs#L556) |
| 95.8% | Imperva catching Selenium | `/` | `#benchmark table` row Imperva, column 2 (Selenium) | [site/index.html:334](site/index.html#L334) |
| 95.8% | Imperva catching Selenium | `/dashboard/` | `#benchmark .bench-grid` row Imperva, column 2 (Selenium) | [site/assets/dashboard-data.mjs:556](site/assets/dashboard-data.mjs#L556) |
| 94.2% | Imperva catching Playwright | `/` | `#benchmark table` row Imperva, column 3 (Playwright) | [site/index.html:334](site/index.html#L334) |
| 94.2% | Imperva catching Playwright | `/dashboard/` | `#benchmark .bench-grid` row Imperva, column 3 (Playwright) | [site/assets/dashboard-data.mjs:556](site/assets/dashboard-data.mjs#L556) |
| 94.9% | Imperva catching Puppeteer | `/` | `#benchmark table` row Imperva, column 4 (Puppeteer) | [site/index.html:334](site/index.html#L334) |
| 94.9% | Imperva catching Puppeteer | `/dashboard/` | `#benchmark .bench-grid` row Imperva, column 4 (Puppeteer) | [site/assets/dashboard-data.mjs:556](site/assets/dashboard-data.mjs#L556) |
| 86.4% | Imperva catching Puppeteer Stealth | `/` | `#benchmark table` row Imperva, column 5 (Puppeteer Stealth) | [site/index.html:334](site/index.html#L334) |
| 86.4% | Imperva catching Puppeteer Stealth | `/dashboard/` | `#benchmark .bench-grid` row Imperva, column 5 (Puppeteer Stealth) | [site/assets/dashboard-data.mjs:556](site/assets/dashboard-data.mjs#L556) |
| 82.9% | Imperva catching undetected-chromedriver | `/` | `#benchmark table` row Imperva, column 6 (undetected-chromedriver) | [site/index.html:334](site/index.html#L334) |
| 82.9% | Imperva catching undetected-chromedriver | `/dashboard/` | `#benchmark .bench-grid` row Imperva, column 6 (undetected-chromedriver) | [site/assets/dashboard-data.mjs:556](site/assets/dashboard-data.mjs#L556) |
| 68.9% | Imperva catching AI browser agents | `/` | `#benchmark table` row Imperva, column 7 (AI browser agents) | [site/index.html:334](site/index.html#L334) |
| 68.9% | Imperva catching AI browser agents | `/dashboard/` | `#benchmark .bench-grid` row Imperva, column 7 (AI browser agents) | [site/assets/dashboard-data.mjs:556](site/assets/dashboard-data.mjs#L556) |
| 98.6% | F5 (Shape) catching Headless Chrome | `/` | `#benchmark table` row F5 (Shape), column 1 (Headless Chrome) | [site/index.html:335](site/index.html#L335) |
| 98.6% | F5 (Shape) catching Headless Chrome | `/dashboard/` | `#benchmark .bench-grid` row F5 (Shape), column 1 (Headless Chrome) | [site/assets/dashboard-data.mjs:557](site/assets/dashboard-data.mjs#L557) |
| 97.9% | F5 (Shape) catching Selenium | `/` | `#benchmark table` row F5 (Shape), column 2 (Selenium) | [site/index.html:335](site/index.html#L335) |
| 97.9% | F5 (Shape) catching Selenium | `/dashboard/` | `#benchmark .bench-grid` row F5 (Shape), column 2 (Selenium) | [site/assets/dashboard-data.mjs:557](site/assets/dashboard-data.mjs#L557) |
| 97.0% | F5 (Shape) catching Playwright | `/` | `#benchmark table` row F5 (Shape), column 3 (Playwright) | [site/index.html:335](site/index.html#L335) |
| 97.0% | F5 (Shape) catching Playwright | `/dashboard/` | `#benchmark .bench-grid` row F5 (Shape), column 3 (Playwright) | [site/assets/dashboard-data.mjs:557](site/assets/dashboard-data.mjs#L557) |
| 97.3% | F5 (Shape) catching Puppeteer | `/` | `#benchmark table` row F5 (Shape), column 4 (Puppeteer) | [site/index.html:335](site/index.html#L335) |
| 97.3% | F5 (Shape) catching Puppeteer | `/dashboard/` | `#benchmark .bench-grid` row F5 (Shape), column 4 (Puppeteer) | [site/assets/dashboard-data.mjs:557](site/assets/dashboard-data.mjs#L557) |
| 92.1% | F5 (Shape) catching Puppeteer Stealth | `/` | `#benchmark table` row F5 (Shape), column 5 (Puppeteer Stealth) | [site/index.html:335](site/index.html#L335) |
| 92.1% | F5 (Shape) catching Puppeteer Stealth | `/dashboard/` | `#benchmark .bench-grid` row F5 (Shape), column 5 (Puppeteer Stealth) | [site/assets/dashboard-data.mjs:557](site/assets/dashboard-data.mjs#L557) |
| 90.3% | F5 (Shape) catching undetected-chromedriver | `/` | `#benchmark table` row F5 (Shape), column 6 (undetected-chromedriver) | [site/index.html:335](site/index.html#L335) |
| 90.3% | F5 (Shape) catching undetected-chromedriver | `/dashboard/` | `#benchmark .bench-grid` row F5 (Shape), column 6 (undetected-chromedriver) | [site/assets/dashboard-data.mjs:557](site/assets/dashboard-data.mjs#L557) |
| 74.8% | F5 (Shape) catching AI browser agents | `/` | `#benchmark table` row F5 (Shape), column 7 (AI browser agents) | [site/index.html:335](site/index.html#L335) |
| 74.8% | F5 (Shape) catching AI browser agents | `/dashboard/` | `#benchmark .bench-grid` row F5 (Shape), column 7 (AI browser agents) | [site/assets/dashboard-data.mjs:557](site/assets/dashboard-data.mjs#L557) |
| 95.9% | Arkose Labs catching Headless Chrome | `/` | `#benchmark table` row Arkose Labs, column 1 (Headless Chrome) | [site/index.html:336](site/index.html#L336) |
| 95.9% | Arkose Labs catching Headless Chrome | `/dashboard/` | `#benchmark .bench-grid` row Arkose Labs, column 1 (Headless Chrome) | [site/assets/dashboard-data.mjs:558](site/assets/dashboard-data.mjs#L558) |
| 95.1% | Arkose Labs catching Selenium | `/` | `#benchmark table` row Arkose Labs, column 2 (Selenium) | [site/index.html:336](site/index.html#L336) |
| 95.1% | Arkose Labs catching Selenium | `/dashboard/` | `#benchmark .bench-grid` row Arkose Labs, column 2 (Selenium) | [site/assets/dashboard-data.mjs:558](site/assets/dashboard-data.mjs#L558) |
| 93.8% | Arkose Labs catching Playwright | `/` | `#benchmark table` row Arkose Labs, column 3 (Playwright) | [site/index.html:336](site/index.html#L336) |
| 93.8% | Arkose Labs catching Playwright | `/dashboard/` | `#benchmark .bench-grid` row Arkose Labs, column 3 (Playwright) | [site/assets/dashboard-data.mjs:558](site/assets/dashboard-data.mjs#L558) |
| 94.6% | Arkose Labs catching Puppeteer | `/` | `#benchmark table` row Arkose Labs, column 4 (Puppeteer) | [site/index.html:336](site/index.html#L336) |
| 94.6% | Arkose Labs catching Puppeteer | `/dashboard/` | `#benchmark .bench-grid` row Arkose Labs, column 4 (Puppeteer) | [site/assets/dashboard-data.mjs:558](site/assets/dashboard-data.mjs#L558) |
| 87.9% | Arkose Labs catching Puppeteer Stealth | `/` | `#benchmark table` row Arkose Labs, column 5 (Puppeteer Stealth) | [site/index.html:336](site/index.html#L336) |
| 87.9% | Arkose Labs catching Puppeteer Stealth | `/dashboard/` | `#benchmark .bench-grid` row Arkose Labs, column 5 (Puppeteer Stealth) | [site/assets/dashboard-data.mjs:558](site/assets/dashboard-data.mjs#L558) |
| 85.5% | Arkose Labs catching undetected-chromedriver | `/` | `#benchmark table` row Arkose Labs, column 6 (undetected-chromedriver) | [site/index.html:336](site/index.html#L336) |
| 85.5% | Arkose Labs catching undetected-chromedriver | `/dashboard/` | `#benchmark .bench-grid` row Arkose Labs, column 6 (undetected-chromedriver) | [site/assets/dashboard-data.mjs:558](site/assets/dashboard-data.mjs#L558) |
| 79.1% | Arkose Labs catching AI browser agents | `/` | `#benchmark table` row Arkose Labs, column 7 (AI browser agents) | [site/index.html:336](site/index.html#L336) |
| 79.1% | Arkose Labs catching AI browser agents | `/dashboard/` | `#benchmark .bench-grid` row Arkose Labs, column 7 (AI browser agents) | [site/assets/dashboard-data.mjs:558](site/assets/dashboard-data.mjs#L558) |
| 2,000 | sessions per vendor: Headless Chrome | `/` | `#benchmark tfoot` column 1 | [site/index.html:339](site/index.html#L339) |
| 2,000 | sessions per vendor: Headless Chrome | `/dashboard/` | `#benchmark .bench-grid tfoot` column 1 | [site/assets/dashboard-data.mjs:541](site/assets/dashboard-data.mjs#L541) |
| 2,000 | sessions per vendor: Selenium | `/` | `#benchmark tfoot` column 2 | [site/index.html:339](site/index.html#L339) |
| 2,000 | sessions per vendor: Selenium | `/dashboard/` | `#benchmark .bench-grid tfoot` column 2 | [site/assets/dashboard-data.mjs:542](site/assets/dashboard-data.mjs#L542) |
| 2,000 | sessions per vendor: Playwright | `/` | `#benchmark tfoot` column 3 | [site/index.html:339](site/index.html#L339) |
| 2,000 | sessions per vendor: Playwright | `/dashboard/` | `#benchmark .bench-grid tfoot` column 3 | [site/assets/dashboard-data.mjs:543](site/assets/dashboard-data.mjs#L543) |
| 2,000 | sessions per vendor: Puppeteer | `/` | `#benchmark tfoot` column 4 | [site/index.html:339](site/index.html#L339) |
| 2,000 | sessions per vendor: Puppeteer | `/dashboard/` | `#benchmark .bench-grid tfoot` column 4 | [site/assets/dashboard-data.mjs:544](site/assets/dashboard-data.mjs#L544) |
| 2,000 | sessions per vendor: Puppeteer Stealth | `/` | `#benchmark tfoot` column 5 | [site/index.html:339](site/index.html#L339) |
| 2,000 | sessions per vendor: Puppeteer Stealth | `/dashboard/` | `#benchmark .bench-grid tfoot` column 5 | [site/assets/dashboard-data.mjs:545](site/assets/dashboard-data.mjs#L545) |
| 2,000 | sessions per vendor: undetected-chromedriver | `/` | `#benchmark tfoot` column 6 | [site/index.html:339](site/index.html#L339) |
| 2,000 | sessions per vendor: undetected-chromedriver | `/dashboard/` | `#benchmark .bench-grid tfoot` column 6 | [site/assets/dashboard-data.mjs:546](site/assets/dashboard-data.mjs#L546) |
| 500 | sessions per vendor: AI browser agents | `/` | `#benchmark tfoot` column 7 | [site/index.html:339](site/index.html#L339) |
| 500 | sessions per vendor: AI browser agents | `/dashboard/` | `#benchmark .bench-grid tfoot` column 7 | [site/assets/dashboard-data.mjs:547](site/assets/dashboard-data.mjs#L547) |

## Digits in names

The mock-figures gate reads every digit inside a marked figure, so the vendor name in the grid's row headers is listed too. It is a name, not a figure.

| Figure | What it stands for | Page | Selector | Source file:line |
| --- | --- | --- | --- | --- |
| F5 (Shape) | vendor row header, not a figure | `/` | `#benchmark table` row header | [site/index.html:335](site/index.html#L335) |
| F5 (Shape) | vendor row header, not a figure | `/dashboard/` | `#benchmark .bench-grid` row header | [site/assets/dashboard-data.mjs:557](site/assets/dashboard-data.mjs#L557) |

## Home hero: console tile (removed)

The console tile that sat over the home page's decision log (41,208 sessions, 3,914 stopped, 1,206 challenged) was removed on 2026-11-24 with the decision log itself (audit #9: the gate and the decision log told the same story twice, and the tile's numbers disagreed with the console's).

## Mocked text

- **The method paragraph** (`/` `#benchmark .bench-method`, [site/index.html:345](site/index.html#L345)) describes how the figures would be produced: each tool against the same test origin, protected in turn by each product in its default configuration, caught before the third protected request, people on the same origin as the control, a right of reply for every vendor. No such run has happened.
- **The console's benchmark intro** (`/dashboard/` `#benchmark .bench-h`, [site/assets/dashboard-data.mjs:575](site/assets/dashboard-data.mjs#L575)) says the same in short.

## Not covered here

- **Console sample data.** The rest of the console preview (`/dashboard/`) is generated from a fixed seed in `site/assets/dashboard-data.mjs` and labelled "Sample data" on the page. It is not listed figure by figure here.
- **The comparison page** (`/field/`) cites public sources for every vendor claim through `claims.yaml`. It has no benchmark figures.

## First screen and top bar (2026-11-19)

The home page's first-screen console is sample figures too. It sits in `figure.fs-console[data-mock]` with the sample note in its caption. Since 2026-11-24 (audit #9) its counts are the console's own sample data for shop.example.com over the last 24 hours (`siteData()` in `site/assets/dashboard-data.mjs`), so the hero, the console picture and `/dashboard/` show one dataset; `test/story.test.mjs` fails when they drift. (The sample GitHub star count that was in the top bar was removed on 2026-11-24, audit #11: the footer and the open-source section link the real repository instead.)

| Page | Figure | What it stands for | Selector | Source file:line |
| --- | --- | --- | --- | --- |
| `/` | last 24 h | the window the hero console covers, as in the console | `.fs-bar` | [site/index.html:38](site/index.html#L38) |
| `/` | 55,342 sessions | sessions in the last 24 hours, all verdicts (42,143 + 11,742 + 766 + 691); the console's Sessions card | `.fs-sum` (1st) | [site/index.html:40](site/index.html#L40) |
| `/` | 42,143 allowed | sessions allowed: sessions less those challenged, throttled and blocked | `.fs-sum .v-allow` | [site/index.html:41](site/index.html#L41) |
| `/` | 11,742 challenged | challenges issued (proof-of-work 10,582 + human check 1,160); the console's Challenges card | `.fs-sum .v-challenge` | [site/index.html:42](site/index.html#L42) |
| `/` | 766 throttled | sessions throttled once no grant was left | `.fs-sum .v-rate` | [site/index.html:43](site/index.html#L43) |
| `/` | 691 blocked | sessions blocked (766 + 691 = the console's 1,457 throttled or blocked) | `.fs-sum .v-block` | [site/index.html:44](site/index.html#L44) |
| `/` | 22 inputs, proof-of-work in 380 ms | the human row | `.fs-rows li` (1st) | [site/index.html:47](site/index.html#L47) |
| `/` | 40 product pages in a minute | the scraper row | `.fs-rows li` (2nd) | [site/index.html:48](site/index.html#L48) |
| `/` | no input after 30 requests | the headless browser row | `.fs-rows li` (3rd) | [site/index.html:49](site/index.html#L49) |
| `/` | throttle 429 | the AI agent row's verdict (HTTP status) | `.fs-rows li` (4th) | [site/index.html:50](site/index.html#L50) |

## Recorded cases (2026-12-03)

The three recorded cases under `site/assets/cases/` are sample data, not measurements: no site's traffic was recorded and no model was asked. Each file carries `"sample_data": true` and a note that opens "Sample data."; `npm run replay` prints "Sample data." on its second line; the spec's examples built on them say "sample data" in their summaries. `site/assets/caseloop.mjs` computes every derived figure from the counters in the files, and `test/caseloop.test.mjs` fails when a figure here, in the spec or in the README drifts from what it computes.

| Figure | What it stands for | Where | Source |
| --- | --- | --- | --- |
| 412 sessions, 38 searches apiece, two TLS families | the scrape in CASE-0214, as the Warden's finding states it | `/assets/cases/case-0214.json`, `/spec/openapi.yaml` (`Case0214`) | [site/assets/cases/case-0214.json](site/assets/cases/case-0214.json) `model.warden.finding`, `recorded.tool_results` |
| six times its baseline (`x6_plus`) | cohort search spend in the two windows that open CASE-0214 (14,640 and 15,120 units against 2,400) | same | `recorded.detect_windows` |
| 4 named queries, 1,930 rows | rows the Warden's read tools returned (120 + 412 + 24 + 1,374) | same | `recorded.tool_results` |
| 1.9% of sessions affected, 0 signed-in | the simulation of the drafted change: 412 of 21,700 sessions in the recorded 24 hours | same, and `Change0214` in the spec | `recorded.traffic_24h` |
| policy v12, v13, v14; 60-minute expiry; 10:05, 10:06, 10:07, 10:12, 10:27, 11:12 | the versions and times of CASE-0214 | same, and `PolicyVersion13` in the spec | `policy`, `recorded.decision`, `recorded.windows_after_apply` |
| 1.2 times baseline; pass rate unchanged (94%); 22 min | the verdict three windows after the change went live, and detect to verified | same | `recorded.windows_after_apply`, `recorded.baseline` |
| 230 sessions, 12 sign-in attempts apiece; 16 times its baseline; 1.0% of sessions, 0 signed-in | CASE-0217, the login change the envelope hands to a person | `/assets/cases/case-0217.json` | [site/assets/cases/case-0217.json](site/assets/cases/case-0217.json) |
| 690 sessions; four times its baseline; 4.1% of sessions; pass rate down 5 pt; three complaints; reverted after 10 minutes | CASE-0031, the harmful change that reverts itself (scenario: induced friction) | `/assets/cases/case-0031.json` | [site/assets/cases/case-0031.json](site/assets/cases/case-0031.json) |
| the six inbox rows (CASE-0217, 0216, 0215, 0214, 0212, 0198) and the Warden's status counts | the sample case inbox and agent status in the spec's examples | `/spec/openapi.yaml` (`listCases`, `AgentRunning`) | [spec/openapi.yaml](spec/openapi.yaml) |

## The Warden's sample cases in the docs (2026-12-03)

The docs for the Warden tell one made-up case, CASE-0214, with the same ids, times and numbers on every page, and show two more for what it does not cover. None is typed into a page: `scripts/docs.mjs` replays the recordings under `site/assets/cases/` with `site/assets/caseloop.mjs` (`replayOf`, `caseOf`), so a page shows what `npm run replay` prints. Four markers render them: `<!-- @case-file -->` (a `figure.casefile[data-mock]` that ends with "Sample data. CASE-0214 is made up to show the format of a case file."), `<!-- @case-change -->` (two code blocks titled as sample data), `<!-- @slack-approval -->` (a `figure.approval[data-mock]` that ends with "Sample conversation. CASE-0214 is made up to show the format.") and the timeline diagram `site/assets/docs/warden-verify.svg`, whose annotation and caption say sample data. No case has run: none of these figures was measured. `test/docs-warden.test.mjs` fails when a page shows a case the replay does not compute.

| Page | Figure | What it stands for | Selector | Source file:line |
| --- | --- | --- | --- | --- |
| `/docs/agent/`, `/docs/cases/`, `/docs/playbooks/` | six times its baseline, band `x6_plus`, windows 10:00 and 10:05, answer `a_01JD7K` | the Detect row of CASE-0214 | `figure.casefile .cf-row` (Detect) | `site/assets/cases/case-0214.json` (replayed: `timeline[0]`) |
| `/docs/agent/`, `/docs/cases/`, `/docs/playbooks/` | 412 sessions, 38 searches apiece, two TLS families, 4 named queries, 1,930 rows, window 09:35 to 10:05, CASE-0198 | the Investigate row | `figure.casefile .cf-row` (Investigate) | same (`timeline[1]`) |
| `/docs/agent/`, `/docs/cases/`, `/docs/changes/`, `/docs/autonomy/` | 1.9% of sessions affected (412 of 21,700), 0 signed-in, diff +6 −0 against policy v12, `budget_factor` 0.5, expire in 60 minutes, success under x2, harm −2 pt | the Draft row, the change block with its diff, and the Slack approval message | `figure.casefile .cf-row` (Draft), the two code blocks under `#change`, `figure.approval` | same (`timeline[2]`, `change`); the message's sentences are `APPROVAL` in `scripts/docs.mjs` |
| `/docs/agent/`, `/docs/cases/`, `/docs/verify/`, `/docs/autonomy/` | approved by MK at 10:12, policy v13, workflow `w_8831` | the Apply row and the approval message's confirmation | `figure.casefile .cf-row` (Apply), `figure.approval` | same (`timeline[3]`) |
| `/docs/agent/`, `/docs/cases/`, `/docs/verify/` | three windows later (10:27), cohort spend at 1.2 times baseline, pass rate unchanged | the Verify row and the timeline diagram | `figure.casefile .cf-row` (Verify), `figure.diagram` | same (`timeline[4]`), `site/assets/docs/warden-verify.svg` |
| `/docs/agent/`, `/docs/cases/`, `/docs/verify/` | expiry at 11:12, reverted as v14, three more windows at baseline | the Roll back row and the timeline diagram | `figure.casefile .cf-row` (Roll back), `figure.diagram` | same (`timeline[5]`), `site/assets/docs/warden-verify.svg` |
| `/docs/agent/`, `/docs/cases/` | 22 min | detect (10:05) to verified (10:27) | `figure.casefile .cf-state`, the inbox row | same (`case.header`), `site/docs/cases.md` (`#inbox`) |
| `/docs/autonomy/` | CASE-0217: 03:12, 1.0% of sessions affected, 0 signed-in, policy v16, reason `path_class_never`, approvers mk and ops-oncall | the Draft and Apply rows of the login change that waits for a person | `#fits figure.casefile` | `site/assets/cases/case-0217.json` (replayed) |
| `/docs/verify/` | CASE-0031: applied at 14:22 as policy v5 by rule `allow[0]`, workflow `w_0457`; two windows later spend at 2.2 times baseline, pass rate down 5 pt, three complaints; reverted as v6 after 10 minutes | the Apply, Verify and Roll back rows of the change that reverts itself | `#harmful figure.casefile` | `site/assets/cases/case-0031.json` (replayed) |
| `/docs/cases/` | CASE-0217, CASE-0216, CASE-0215, CASE-0214, CASE-0212, CASE-0198 with their titles, states and verdicts (checkout traffic x4, 30 days, BR-9Q2X, rule `risk-5`) | the console's case inbox, beside "Sample data. These six cases are made up to show the inbox."; ids and titles are the spec's `listCases` example | `#inbox` table | `site/docs/cases.md` (`#inbox`) |
| `/docs/changes/`, `/docs/autonomy/`, `/docs/verify/` | `chg_0214_1` | the id of the change in CASE-0214, in the CLI and HTTP samples | code samples | `site/docs/changes.md`, `site/docs/autonomy.md`, `site/docs/verify.md` |
| `/docs/cases/`, `/docs/playbooks/` | `asn:AS64501`, `ja4_family:t13d1516h2` | two of the indicators CASE-0214 saves | `#anatomy` and `#attack` tables | `site/assets/cases/case-0214.json` (`model.warden.finding.indicators`) |

Not sample figures: the values in the envelope block on `/docs/autonomy/` and `/docs/models/` (5%, 0, 60m, 30m, 3 windows, 2pt, 0.5%, 20 cases a day, 40 model dollars a month) are the example policy's settings, which a reader changes in their own file. `/docs/models/` gives no dollar or token figure for an investigation: none is measured.

## The Warden's sample case in the guides (2026-12-03)

The architecture design and the user guide reuse the same made-up case, CASE-0214, and the same sample answer for BR-9Q2X that the home page shows. Nothing here was measured. `test/docs-guides.test.mjs` holds each block against the spec's examples or the replay of `site/assets/cases/case-0214.json`.

| Page | Figure | What it stands for | Selector | Source file:line |
| --- | --- | --- | --- | --- |
| `/docs/operate/` | CASE-0214 as a case file and its approval message | the same components as `/docs/cases/` and `/docs/autonomy/` | `figure.casefile[data-mock]`, `figure.approval[data-mock]` | `site/assets/cases/case-0214.json` (replayed), `APPROVAL` in `scripts/docs.mjs` |
| `/docs/operate/` | BR-9Q2X: rule `risk-5`, policy v15, +4 and +2 (the automation flag, five network changes in the hour), risk 6, 34 requests with pointer and key input, 4 rows, window 16:16–16:21 (17 Nov, the day CASE-0216 opens); filed as CASE-0216 | the Slack answer by reference, beside "Sample conversation. Session BR-9Q2X is made up to show the format." | the code block under `#why` | `site/docs/operate.md` (`#why`), the same conversation as `site/index.html` |
| `/docs/operate/` | `chg_0214_1`, CASE-0031 | ids in the CLI samples | code samples | `site/docs/operate.md` |
| `/docs/architecture/` | v13 published 10:12 by core-workflow, approver mk via slack, expires 11:12; v14 published 11:12, reverts v13, reason expiry; run `w_8831` | what the workflow run of CASE-0214 left on the policy versions, in a block titled "(sample data)" | the code block under `#workflow` | `site/docs/architecture.md` (`#workflow`); `versions` of the replay |
| `/docs/architecture/` | `a_01JD7K`, CASE-0214, `chg_0214_1`, diff +6 −0, v12 → v13 → v14, `cases/2026/11/16/CASE-0214.json` | the case data flow diagram, annotated and captioned "sample data" | `#case-flow figure.diagram` | `site/assets/docs/warden-case-flow.svg` |
| `/docs/inside/` | the case file of CASE-0214, abridged: 22 minutes to verified, 1,930 rows in four queries (120, 412, 24, 1,374), indicators AS64501, AS64502, t13d1516h2, t13d1715h2, policy versions 12, 13, 14 | the case store's file format, in a block titled "(sample data)" with the sample note under it | the first code block under `#cases` | `site/docs/inside.md` (`#cases`); the spec's `Case0214` example |
| `/docs/inside/` | policy v13 and v14 as run `w_8831` published them | what a workflow run records, in blocks titled "(sample data)" | the two code blocks under `#workflow` | `site/docs/inside.md` (`#workflow`); `versions` of the replay |
## Developer guide and reference (2026-12-03)

These pages show the loop with the same sample cases as the recordings above. Nothing here is a measurement. Every terminal block is printed by `site/assets/caseloop.mjs` from a recording or a spec example, each sits beside "Sample data" or "(sample data)" in its title, and `test/developer-docs.test.mjs` compares each block with what the code prints.

| Page | Figure | What it stands for | Where on the page | Source |
| --- | --- | --- | --- | --- |
| `/docs/getting-started/` | the whole `npm run replay` output for CASE-0214 (412 sessions, 1.9%, v12 to v13 to v14, 1.2 times baseline, 22 min) | step 5, "Replay a case" | `#replay`, the block "Expected output: CASE-0214, the six stages" | `site/assets/cases/case-0214.json`, replayed |
| `/docs/mcp/` | the six inbox rows; CASE-0217's timeline (230 sessions, 16 times its baseline, 1.0%, policy v16); the receipts of `chg_0214_1` and `chg_0217_1` (412 of 21,700 sessions, 230 of 22,400, pass rate 94.0% against a 92.0% limit); `chg_0187_1` (cost 5 to 6, v7 to v9) | what each `br` command prints, and the worked session | `#cases`, `#changes`, `#session` | `spec/openapi.yaml` (`listCases`, `revertChange`), `site/assets/cases/case-0214.json`, `case-0217.json`, replayed |
| `/docs/mcp/`, `/docs/configuration/` | the Warden's status: `tool-model-1`, 2 open, 1 awaiting approval, 0 queued, 1 opened today, 19 Nov 03:15 and 03:20, "Search index rebuild until 05:00" | `br agent status`, `pause` and `resume` | `#agent`, `#warden` | `spec/openapi.yaml` (`AgentRunning`, `pauseAgent`) |
| `/docs/wire/`, `/docs/sdk/`, `/docs/policy/` | policy v13's `overrides` entry (`chg_0214_1`, `budget_factor` 0.5, expires 11:12), the diff +6 −0, the evaluated tests (1.2 against 2; 0.94 against 0.92) | the temporary change of CASE-0214 as the SDK and the policy file see it | `#overrides`, `#tests` | `spec/openapi.yaml` (`PolicyVersion13`, `Change0214`), replayed |
| `/docs/policy/` | a draft that touches 1.9% of sessions refused at a 1% ceiling | the 422 for a draft over the site's ceiling | `#ceiling` | `spec/openapi.yaml` (`draftChange`, `tooWide`); `checkCeiling` on CASE-0214's simulation |
| `/docs/api/` | CASE-0217 in the inbox; `chg_0214_1` abridged; the Warden's status abridged | the first calls for cases, changes and the Warden | `#quickstart` | `spec/openapi.yaml` (`listCases`, `Change0214`, `AgentRunning`) |
| `/assets/cases/*.json` | `priced_paths` counts in each baseline and window: 97% completed in CASE-0214 and CASE-0217; 96% then 92% after the change in CASE-0031, 97% after its revert | what `priced_paths.completion_rate` reads; no recorded case declares a test on it | not on a page | `recorded.baseline`, `recorded.windows_after_apply`, `recorded.windows_after_revert` |

Not sample figures: the 20% default of `autonomy.limits.max_sessions_affected` is a setting a reader changes in their own file, and the 72 and 96 columns the CLI wraps at are formatting.

## The Warden: the canonical case, the case inbox and the Warden benchmark (2026-12, agent-first)

The agent-first home page and the Warden's page (`/agent/`) show one made-up case, CASE-0214, the console's case inbox and the Warden benchmark. None of it was measured: no part of the Warden has been built or run. Each block carries `data-mock` and sits beside "Sample data" and the note "Sample figures for the private preview". The case's ids, times and numbers are the same on every page, in the console, in the spec examples and in the reference replay; change them everywhere or nowhere.

The first-screen console and the gate that the "First screen and top bar (2026-11-19)" table above lists were replaced on the home page by the hero case; those rows describe figures the page no longer shows.

### The canonical case and the case inbox

| Page | Figure | What it stands for | Selector | Source file |
| --- | --- | --- | --- | --- |
| `/`, `/agent/` | CASE-0214 · 10:05 to 11:12 · closed · contained · 22 min | the case's id, its first and last entry, and detect (10:05) to verified (10:27) | `.cf-head`, `.ui-bar` | site/index.html, site/agent/index.html |
| `/`, `/agent/` | 10:05 detect · six times its baseline · state_5m 10:00, 10:05 · answer a_01JD7K · bands cost_vs_baseline x6_plus | the detect entry: two five-minute windows and the decision model's answer id | `.cf-stage`, `.cf-row` (1st), `#stage-detect .art` | site/index.html, site/agent/index.html |
| `/`, `/agent/` | 10:06 investigate · 412 sessions · 38 searches apiece · two TLS families · CASE-0198 · 4 named queries · 1,930 rows · window 09:35 to 10:05 | the investigate entry and its evidence line | `.cf-stage`, `.cf-row` (2nd), `#stage-investigate .art` | site/index.html, site/agent/index.html |
| `/`, `/agent/` | 10:07 draft · sessions under 10 minutes old · expire in 60 minutes · last 24 hours · 1.9% of sessions affected, 0 signed-in · diff +6 −0 against policy v12 · success: cohort spend back under x2 · harm: human-check pass rate −2 pt | the draft entry: the change, its simulation and its two tests | `.cf-stage`, `.cf-row` (3rd), `#stage-draft .art` | site/index.html, site/agent/index.html |
| `/`, `/agent/` | lower_cohort_budget · search · new-sessions/hosting · expires 60m · chg_0214_1 · budget_factor: 0.5 | the typed change and the six added lines of its diff | `#stage-draft .art`, `.cf-panel`, `.cf-diff` | site/index.html, site/agent/index.html |
| `/`, `/agent/` | 10:12 apply · policy v13 · 60-minute expiry · approver mk@ · workflow w_8831 | the apply entry | `.cf-stage`, `.cf-row` (4th), `#stage-apply .art` | site/index.html, site/agent/index.html |
| `/`, `/agent/` | 10:27 verify · three windows later · 1.2 times baseline | the verify entry | `.cf-stage`, `.cf-row` (5th), `#stage-verify .art` | site/index.html, site/agent/index.html |
| `/`, `/agent/` | 11:12 roll back · v13's change reverted as v14 · v12 → v13 → v14 | the roll back entry and the three policy versions | `.cf-stage`, `.cf-row` (6th), `#stage-rollback .art`, `.cf-meta` | site/index.html, site/agent/index.html |
| `/` | Slack: 10:07 drafted · Approve for 60 min · 10:12 approved · 10:27 published as policy v13 | the approval message in Slack, the same case | `#stage-apply .slk`, `#work .w-slack` | site/index.html |
| `/`, `/agent/` | pull request: +6 −0 · compiles against policy v12 · last 24 hours: 1.9% of sessions, 0 signed-in · expires 60 minutes after merge | the same change as a pull request on the policy file | `.w-pr .art`, `.if-pr .art` | site/index.html, site/agent/index.html |
| `/`, `/agent/` | CASE-0217 · CASE-0216 · BR-9Q2X · rule risk-5 · CASE-0215 · checkout traffic x4 · CASE-0214 · 22 min · CASE-0212 · 30 days · CASE-0198 | the console's case inbox, newest first | `.inbox`, `.cases-t` | site/index.html, site/agent/index.html |
| `/agent/` | BR-9Q2X · 16:40 · challenged at 16:21 · risk-5 · policy v15 · (+4) · five network changes in the hour (+2) · risk 6 · 34 requests with pointer and key input · 4 rows · window 16:16–16:21 · CASE-0216 | the Slack answer for BR-9Q2X, now filed as CASE-0216 | `.if-slack .art` | site/agent/index.html |

### The Warden benchmark

Eight scenarios, each run three ways. No vendor is named or tested: the comparison is BotRampart's own floor against itself.

| Page | Figure | What it stands for | Selector | Source file |
| --- | --- | --- | --- | --- |
| `/agent/` | 8 of 8 | scenarios passed with the Warden | `#benchmark-agent .ab-stats` (1st) | site/agent/index.html |
| `/agent/` | 4 of 8 | scenarios passed on the default policy alone | `#benchmark-agent .ab-stats` (2nd) | site/agent/index.html |
| `/agent/` | 0 | harmful changes left standing after the verify step | `#benchmark-agent .ab-stats` (3rd) | site/agent/index.html |
| `/agent/` | scenario 1: spend stays at 6 times baseline · contained for 60 min · contained in 22 min · 0 signed-in sessions affected | slow distributed scrape, the three runs | `#benchmark-agent tbody tr` (1st) | site/agent/index.html |
| `/agent/` | scenario 2: human check for the cohort in 10 min, lapses in 60 min · draft ready in 3 min · 0 unattended changes on login | credential stuffing burst on login | `#benchmark-agent tbody tr` (2nd) | site/agent/index.html |
| `/agent/` | scenario 3: 41% of the wave gets through · 12% gets through · 96.8% of real sign-ups complete · 3% gets through · 99.2% of real sign-ups complete | fake sign-up wave | `#benchmark-agent tbody tr` (3rd) | site/agent/index.html |
| `/agent/` | scenario 4: throttled at budget · 0 blocked | AI browser agents at scale | `#benchmark-agent tbody tr` (4th) | site/agent/index.html |
| `/agent/` | scenario 5: 0.4% of people see a visible check | an organic spike | `#benchmark-agent tbody tr` (5th) | site/agent/index.html |
| `/agent/` | scenario 6: 0.4% · 3.9% of people slowed · 1.7% for 15 min | induced friction | `#benchmark-agent tbody tr` (6th) | site/agent/index.html |
| `/agent/` | scenario 7: rule found in 1 min · 37 other sessions it caught | a false-positive complaint | `#benchmark-agent tbody tr` (7th) | site/agent/index.html |
| `/agent/` | scenario 8: directives expire within 60 min · 4 cases queue · 0 changes applied | the model is down, or slow | `#benchmark-agent tbody tr` (8th) | site/agent/index.html |
| `/agent/` | passed · partly · failed: 4 · 1 · 3, then 3 · 4 · 1, then 8 · 0 · 0, of 8 scenarios | the totals row for the three runs | `#benchmark-agent tfoot` | site/agent/index.html |
| `/agent/` | scenario numbers 1 2 3 4 5 6 7 8 | row labels, not figures | `#benchmark-agent tbody th` | site/agent/index.html |

## The console's case inbox (2026-12-03)

The console preview (`/dashboard/`) opens on Cases. Nothing in that view was measured, and nothing in it is typed into the page: `scripts/console.mjs` writes it between `<!-- dash:cases -->` and `<!-- /dash:cases -->` from the spec's examples and from the replay of the recordings under `site/assets/cases/`, and `test/console-cases.test.mjs` holds the built page against both. Every block carries the "Sample data" tag, under the console's sample banner. To change a figure, change the spec example or the recording, then run `node scripts/console.mjs`.

| Page | Figure | What it stands for | Selector | Source file:line |
| --- | --- | --- | --- | --- |
| `/dashboard/` | running, L2 · Envelope, 2 open cases, 1 draft waiting for a person, 1 case today, 0 queued, model on your key and reachable, last window 19 Nov 03:15 UTC, nine tools | the Warden's status strip | `#cases .ci-status [data-agent]` | `spec/openapi.yaml` (`AgentRunning`), read by `statusStrip` in `scripts/console.mjs` |
| `/dashboard/` | CASE-0217, CASE-0216, CASE-0215, CASE-0214, CASE-0212, CASE-0198 with their type, title, state, verdict and opening time | the six inbox rows, newest first | `#cases .ci-list li` | `spec/openapi.yaml` (`listCases`, example `inbox`), read by `inboxList` |
| `/dashboard/` | "login is outside the envelope"; "contained in 22 min" | why CASE-0217 waits (its envelope check, `path_class_never`) and CASE-0214's detect to verified | `#cases .ci-list [data-f]` | the replays of `case-0217.json` and `case-0214.json` (`rowText`) |
| `/dashboard/` | "rule loosened for sessions with input, approved by MK"; "weekly pass" | words the plan's inbox table gives CASE-0216 and CASE-0212 beyond the spec's fields | `#cases .ci-list [data-f]`, `#case-0216`, `#case-0212` | `INBOX_NOTES` in `scripts/console.mjs` |
| `/dashboard/#case-0214` | the six stage rows (10:05 to 11:12), `chg_0214_1` with its parameters, diff +6 −0 against policy v12, 412 of 21,700 sessions (1.9%), 0 signed-in, the two tests (×1.2 against 2; 94% against 92%, baseline 94%), approver mk via slack, run `w_8831`, v12 → v13 → v14, verdict worked after 3 windows, four indicators | the case file of CASE-0214 | `#case-0214` | `site/assets/cases/case-0214.json` (replayed); "also in CASE-0198" from the spec's `Case0214` example |
| `/dashboard/#case-0217` | four stage rows (03:10 to 03:12), 16 times its baseline, 230 sessions, 12 sign-in attempts apiece, `chg_0217_1`, `budget_factor` 0.25, 230 of 22,400 sessions (1.0%), policy v16, approvers mk and ops-oncall | the case file of CASE-0217, waiting for a person; its three choices are the Slack approval message's, switched off | `#case-0217` | `site/assets/cases/case-0217.json` (replayed); `APPROVAL` in `scripts/docs.mjs` |
| `/dashboard/#case-0031` | six stage rows (14:20 to 14:32), 690 sessions, 736 of 18,000 sessions (4.1%), rule `allow[0]`, run `w_0457`, v4 → v5 → v6, ×2.2 against 2, pass rate 90% against 93% (baseline 95%), 0.80% against 0.50%, verdict harmful after 2 windows, reverted in 10 min | the case file of CASE-0031, from the scenario site | `#case-0031` | `site/assets/cases/case-0031.json` (replayed) |
| `/dashboard/#case-0216`, `#case-0215`, `#case-0212`, `#case-0198` | the opening and closing times, stage reached, state and verdict of each | the inbox entry of a case with no recording, in one sentence and as fields | `#case-0216 [data-entry]` and the like | `spec/openapi.yaml` (`listCases`, example `inbox`), written by `entryFile`; AS64501 and AS64502 on CASE-0198 from the spec's `Case0214` example |

Not in this view: any token count or dollar figure for an investigation. None is measured.

## The inner pages: playbooks and the meter (agent-first)

The four playbook pages under `/solutions/` and `/meter/` show recorded cases and example drafts. None of it was measured. The three recorded cases are the ones `npm run replay` prints (`site/assets/cases/case-0214.json`, `case-0217.json`, `case-0031.json`), and `test/inner-pages.test.mjs` holds each page's text to `replayCase`'s output. Each figure sits beside "Sample data".

| Page | Figure | What it stands for | Selector | Source file |
| --- | --- | --- | --- | --- |
| `/solutions/accounts/` | CASE-0217 · awaiting approval · 03:10 detect · 16 times its baseline · state_5m 03:05, 03:10 · answer a_01JDEQ · 03:11 investigate · 230 sessions · 12 sign-in attempts apiece · over_60pct · 4 named queries · 1,876 rows · window 02:40 to 03:10 · 03:12 draft · 60 minutes · 1.0% of sessions affected, 0 signed-in · diff +6 −0 against policy v16 · 03:12 apply, waiting | the recorded login case: a draft that waits for a person, nothing applied | `#playbook .cf-log` | site/solutions/accounts/index.html |
| `/solutions/accounts/` | lower_cohort_budget · login · new-sessions/consumer-broadband · budget factor 0.25 · expires 60m · path_class_never · MK or ops-oncall | the typed change in CASE-0217 and why the envelope refuses it | `#playbook .cf-side` | site/solutions/accounts/index.html |
| `/solutions/publishers/` | CASE-0214 · closed · contained · 22 min, and its six entries from 10:05 to 11:12 | the canonical case, the same text as on `/` and `/agent/` (listed above) | `#playbook .cf-log` | site/solutions/publishers/index.html |
| `/solutions/commerce/` | CASE-0215 · checkout traffic x4 · launch sale · closed · did nothing, and says why | the organic spike in the console's case inbox | `#playbook .cells.c2 .cell` (1st) | site/solutions/commerce/index.html |
| `/solutions/commerce/` | lower_cohort_budget · cart · new-sessions/hosting · 60m | an example draft for a drop under attack | `#playbook .cells.c2 .cell` (2nd) | site/solutions/commerce/index.html |
| `/solutions/commerce/` | set_path_cost · cart to 80 units | the change the Slack answer drafts for the next drop (the 80 units and 19 sessions were already on the page) | `#console .chat` | site/solutions/commerce/index.html |
| `/solutions/saas/` | set_mint_limit · asn · baseline_x2 | an example draft for a fake sign-up wave | `#playbook .cells.c2 .cell` (1st) | site/solutions/saas/index.html |
| `/meter/` | CASE-0031 · harmful · reverted in 10 min · 14:20 detect · four times its baseline · answer a_01JDMX · 690 sessions · 34 searches apiece · 20_to_40pct · five TLS families · 1,745 rows · 4.1% of sessions affected · policy v4 → v5 → v6 · workflow w_0457 · 2.2 times baseline · pass rate down 5 pt · three new complaints | the recorded case where the envelope applied a change and the harm test took it out, the timeline `npm run replay -- case-0031` prints | `#safe ~ pre[data-mock]`, `.code-cap` | site/meter/index.html |

## The simulation example at the site's recorded scale (2026-12-03)

The `simulatePolicy` example replays one day of `site_123` (16 Nov 09:00 to 17 Nov 09:00). Its counts are made up at the scale the recordings hold for that site, not measured. `test/spec-versions.test.mjs` reads both recorded days and fails when the example leaves the range between them.

| Page | Figure | What it stands for | Selector | Source file:line |
| --- | --- | --- | --- | --- |
| `/docs/api/` | 21,946 sessions and 1,445,923 requests evaluated | one day between the two recorded days of the site: 21,700 sessions and 1,460,680 requests (15 to 16 Nov, CASE-0214) and 22,400 and 1,418,770 (18 to 19 Nov, CASE-0217), taken at the simulated day's place in time between them. Requests are each group's recorded spend over the cost of a request, on the path classes that cost something | the `simulatePolicy` 200 example | `spec/openapi.yaml` (`simulatePolicy`), `recorded.traffic_24h` in `site/assets/cases/case-0214.json` and `case-0217.json` |
| `/docs/api/` | rule matches: `over-budget` 88, `not-a-browser` 24 | the example's shares of those sessions: 0.4% challenged and 0.11% blocked, rounded to whole sessions | the same example | `spec/openapi.yaml` (`simulatePolicy`) |

## The console's counters: one story with the cases (2026-12-03)

The console's other views (Overview, Decisions, Policy, Ask the Warden, Settings, and the sidebar and top bar around them) tell the same days and the same policy version as the Cases view. Nothing here was measured. The window, the version, the policy file and the version history are read from the spec and the recordings by `story` in `scripts/console.mjs`; the counts are the same seeded sample figures as before, and `test/console-align.test.mjs` pins them and holds the rest against the sources.

| Page | Figure | What it stands for | Selector | Source file:line |
| --- | --- | --- | --- | --- |
| `/dashboard/` | Last 24 h · 18 Nov 03:15 to 19 Nov 03:15 UTC | the counters' window: the 24 hours that end at the Warden's last window | `.range[data-console="window"]`, the chart's hours, decision times, the answers' "window" | `spec/openapi.yaml` (`AgentRunning`, `last_window`); `WINDOW_END` in `site/assets/dashboard-data.mjs`, held by test |
| `/dashboard/` | policy v16, published 18 Nov 08:30 UTC | the version in force: the one CASE-0217 is drafted against. Every sample decision falls after its publication, so each carries v16 | `[data-console="policy"]`, `#decisions .detail-sub`, `#policy .file-h`, `#policy [data-policy-sim] th`, `#agent .meta`, `#settings .instances` | `site/assets/cases/case-0217.json` (`policy.version`, `policy.published_at`); `POLICY_VERSION`, `POLICY_PUBLISHED`, held by test |
| `/dashboard/#policy` | the policy file, 92 lines: five path classes (0, 1, 5, 10, 20 units), the budget, mint limits, six risk lines, six rules, the autonomy envelope (approvers mk and ops-oncall, 5%, 60m, 30m, 20 cases a day, 40 model dollars a month as caps) | the file in force, printed from the recording | `#policy .pol-file pre` | `site/assets/cases/case-0217.json` (`policy.policy`), printed by `policyLines` in `site/assets/caseloop.mjs` |
| `/dashboard/#policy` | v16, v15, v14, v13, v12 with their dates, publishers, approvers, expiry and workflow run | the version history of the first sample site | `#policy [data-policy-history] li` | v16: `case-0217.json`; v15: `spec/openapi.yaml` (`putPolicy`, example `v15`); v14, v13, v12: the replay of `case-0214.json` |
| `/dashboard/#agent` | "Replay … against version 12"; "They differ in one rule, risk-5" | the sample replay answer: the file in force against the version CASE-0214 starts from | the sixth sample answer | `REPLAY_BASE` in `site/assets/dashboard-data.mjs`, held against the two recordings by `story` |
| `/dashboard/` | "decision model in shadow mode"; "rule ai-escalation runs with mode: log" | how the file in force uses the decision model: one rule reads its answer, and that rule logs | `[data-console="policy"]`, `#settings .kv` | `site/assets/cases/case-0217.json` (`policy.policy.rules`) |
| `/dashboard/` | 55,342 sessions, 2,753,892 requests, 11,742 challenges, 1,457 throttled or blocked, the 28 decision records (BR-L4F4P6 first) and every other counter | the seeded sample counters, unchanged: the same figures at new times | `#overview`, `#decisions`, `#policy [data-policy-sim]`, `#agent`, `#settings` | `siteData` in `site/assets/dashboard-data.mjs`; pinned by digest in `test/console-align.test.mjs` |

Not aligned, and left as it was: the counts themselves. The Overview's 55,342 sessions and CASE-0217's simulation of 22,400 sessions describe nearly the same 24 hours, and the Overview's busiest cohort (hosting networks on search, 04:15 to 10:15 on 18 Nov) has no case in the inbox. The counters come from a fixed seed and the cases from recordings; neither was changed to meet the other.

## The console's first site: the site and the day of CASE-0217 (2026-12-04)

The first sample site's counters (`site_123`, shop.example.com) describe the site and the 24 hours that CASE-0217's recording counted. Nothing here was measured. The figures marked "recording" are read from `site/assets/cases/case-0217.json`, its replay and the spec's `AgentRunning` example by `recordedFacts` in `scripts/console-recorded.mjs`, which writes them into the recorded block of `site/assets/dashboard-data.mjs`; `test/console-traffic.test.mjs` holds the page against the recording. The figures marked "sample" are generated from the site's seed in proportion to the recorded sessions, because the recording does not fix them.

This block supersedes, for the first site, the last row of "The console's counters: one story with the cases (2026-12-03)" and the paragraph under it: 55,342 sessions, 2,753,892 requests, 11,742 challenges, 1,457 throttled or blocked, the 28 decision records that began with BR-L4F4P6, and the hosting-network scrape on search are no longer shown anywhere. The window in that block's first row is superseded too: it is now the recording's, 18 Nov 03:10 to 19 Nov 03:10 UTC. The other two sample sites (`site_tickets`, `site_news`) keep every figure; their digests stay pinned in `test/console-align.test.mjs`.

| Page | Figure | What it stands for | Selector | Source |
| --- | --- | --- | --- | --- |
| `/dashboard/` | Last 24 h · 18 Nov 03:10 to 19 Nov 03:10 UTC | recording: the 24 hours it counted, the ones CASE-0217's simulation replays. The Warden's last window (03:15) closes one five-minute window later, and the Overview says so | `.range[data-console="window"]`, `[data-standout] .card-foot` | `recorded.traffic_24h.from`, `.to`; `AgentRunning.last_window` |
| `/dashboard/#overview` | 22,400 sessions; 8,175 signed in | recording: sessions over the window, and the sessions of the groups with a login ID | `.kpi` (1st) | `recorded.traffic_24h.sessions`, `.groups[].signed_in` |
| `/dashboard/#overview` | 1,418,770 requests on priced paths | recording: each path class's units divided by its price (general 1,074,880, search 328,845, checkout 8,105, login 6,940) | `.kpi` (2nd), small line | `recorded.traffic_24h.groups[].spend`, `policy.policy.path_classes[].cost` |
| `/dashboard/#overview` | 2.0M requests (2,026,814) | sample: the priced requests plus 608,044 requests for static files, three sevenths of the priced ones | `.kpi` (2nd) | `recordedSite` in `site/assets/dashboard-data.mjs` |
| `/dashboard/#overview` | 20,834 challenges; 1,140 human checks; proof-of-work 19,694 issued and 19,175 passed (97.4%); human check 1,072 passed (94.0%); 17,585 provisional sessions | sample, except two anchors from the recording: 17,585 is the sessions of the new-sessions groups, and every group holds tier 1, so each of them passed a proof-of-work at least once. The human-check pass rate is set to the baseline CASE-0217's harm test compares against (1,128 of 1,200) | `.kpi` (3rd), `.tiers` | `recordedSite`; `recorded.baseline.human_check` |
| `/dashboard/#overview` | 169 throttled or blocked (34 throttled, 135 blocked), 0.8% of decisions | sample | `.kpi` (4th), `.tiers + .card-foot` | `recordedSite` |
| `/dashboard/#overview` | Standing out: 03:00 to 03:05, ×16.2, 4,860 units against 300; 03:05 to 03:10, ×16.7, 5,010 against 300; credential_stuffing 0.97, a_01JDEQ | recording: the two windows that opened CASE-0217 and the decision model's answer for each; the sentences are the replay's Detect and Apply texts | `[data-standout]` | `recorded.detect_windows`, `model.decision_model`; `replayCase` |
| `/dashboard/#overview` | spend by path class, per hour: 2,950,605 units in all (search 1,644,225, general 1,074,880, checkout 162,100, login 69,400) | recording for each class's total (a group's sessions times the units one of them spent); sample for how a total falls across the 24 hours: a daily curve that peaks where the window ends, with the 27,600 login units of the case's 230 sessions in the last hour | `.dchart`, the answer "Where did the spend go?" | `recorded.traffic_24h.groups`; `recordedSite` |
| `/dashboard/#overview` | risk signals: automation flag 25 sessions, no input after 30 requests 324, implausible proof-of-work timing 13 | recording for 230 of the 324 (the case's group carries that line); sample for the rest | `.signals` | `recorded.traffic_24h.groups[].risk_lines`; `recordedSite` |
| `/dashboard/#overview` | cohorts over the 24 hours: five cohorts with their sessions, signed-in sessions and units per path class, and the row of totals | recording: the eight groups added up by cohort | `[data-cohorts]` | `recorded.traffic_24h.groups` |
| `/dashboard/#decisions` | 28 decision records, BR-KS730J first: 21 by over-budget (16 challenges, 5 throttles), 2 by risk-5, 5 blocked by not-a-browser | sample rows. Each is built as what a request showed and stamped with the first rule of the policy file in force that matches it. None is matched by ai-escalation and none names a model answer or a directive: two windows must agree before an answer is a directive, and for CASE-0217 the second closes at 03:10, where the 24 hours end | `.dec-table`, `.rule-trace` | `recordedDecisions`, `firstRule`, `directiveFrom` in `site/assets/dashboard-data.mjs`; rules, prices and risk lines from `policy.policy` |
| `/dashboard/#decisions` | "The 230 sessions CASE-0217 is about are not in this list": risk 2, 180 credits left, 10 units a request, first rule to match `default`, from the sync after 03:10 UTC | recording: the case's group (its risk, its credits left), the price of a login request, and the end of the second window that agreed; the rule is the first of the file that matches those fields with no model answer to read | `[data-unlisted]` | `recorded.traffic_24h.groups[0]`, `policy.policy`, `model.decision_model`; `firstRule`, `directiveFrom` |
| `/dashboard/#policy` | Simulation · chg_0217_1: 22,400 sessions evaluated, 230 would meet a challenge or throttle they did not meet, 1.0%, 0 signed-in | recording: the simulation of the change CASE-0217 drafted, as its replay computes it | `[data-policy-sim]` | `replayCase` (`change.simulation`) |
| `/dashboard/#agent` | the six sample answers: pass rates (the tier figures above), "the rule's condition holds for 230 sessions, none signed in" (a replay count, not matches logged in the window), "16.7 times its baseline", "Search took 56% of 2,950,605 units", "27,600 of its 69,400 units came from the 230 sessions", the busiest hour (140,189 requests from 02:10) | recording and sample as in the rows above; the busiest hour follows the sample curve | `#agent .thread` | `recordedThread` |
| `/dashboard/#settings` | site_123; instances inst_8ca39c, inst_f3c903, inst_53c216, synced 03:09 UTC | recording for the site id; sample for the instances | `#settings .kv`, `.instances` | `case.site`; `recordedSite` |

## The hero case's chart (2026-12-04, Signal Paper)

The home page's first screen draws CASE-0214 as a chart: the search spend of new sessions on hosting networks in each five-minute window from 09:40 to 11:20, as a multiple of its baseline. It sits inside the hero case's `data-mock` figure, beside "Sample data". Nothing in it was measured. Its four marked times and the two stated levels are the case's own (the rows above); the height of every other window is drawn for the picture.

| Page | Figure | What it stands for | Selector | Source |
| --- | --- | --- | --- | --- |
| `/` | time axis 09:40, 10:00, 10:20, 10:40, 11:00, 11:20; the description's 09:50 | the 100 minutes the chart covers, from 25 minutes before the case opens to 8 minutes after the revert; 09:50 is the last window at the baseline | `.hero-case .cc-xs`, `#cc-d` | site/index.html |
| `/` | scale ×1, ×2, ×4, ×6 | multiples of the cohort's baseline; ×1 is the baseline | `.hero-case .cc-ys` | site/index.html |
| `/` | six times the baseline in the windows that end at 10:00 and 10:05 | the case: "six times its baseline for a second window", `state_5m 10:00, 10:05` | `.hero-case .cc-plot`, `#cc-d` | site/index.html |
| `/` | case opened 10:05 · v13 applied 10:12 · verified 10:27 · v14 reverted 11:12 | the case's Detect, Apply, Verify and Roll back times and its two policy versions | `.hero-case .cc-evs` | site/index.html |
| `/` | 1.2 times the baseline at 10:27 | the case's Verify stage: "cohort spend at 1.2 times baseline" | `.hero-case .cc-plot`, `#cc-d` | site/index.html |
| `/` | playhead 10:05, 10:06, 10:07, 10:12, 10:27, 11:12 | the six stage times, shown one at a time while the case plays | `.hero-case .cc-ph` | site/index.html |
| `/` | every other window's height (1.0 to 1.9 before the case; 6.2, 6.5, 6.3 and 4.1 around it; 1.1 to 1.6 after) | sample: drawn so the curve meets the case's stated levels; none is quoted in text | `.hero-case .cc-plot svg` | site/index.html |
