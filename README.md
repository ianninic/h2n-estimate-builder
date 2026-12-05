# H2N Estimate Builder

[![CI](https://github.com/ianninic/h2n-estimate-builder/actions/workflows/ci.yml/badge.svg)](https://github.com/ianninic/h2n-estimate-builder/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A browser tool for writing roofing and home repair estimates: pick the type of work, enter the job, get a priced estimate with Good, Better and Best options, and download a customer-ready PDF. Built for H2N Home Services, a Huntsville, Alabama home repair and remodeling company.

![Building a roofing estimate from start to a customer-ready page](docs/screenshots/demo.gif)

**Live demo:** https://h2n-estimate.hsvnewhomes.com

The demo runs entirely in your browser. Nothing you type is sent anywhere, and the prices in it are sample figures, not H2N's real price list.

## Features

- **Seven types of work:** roofing, small repair and handyman, siding and exterior trim, gutters, windows and doors, interior and remodel, and general line items.
- **Roofing takeoff:** enter the roof area from a measurement report, or a footprint and pitch, plus waste, stories, layers, linear feet and counts. It works out squares, bundles, underlayment, drip edge, vents and labor.
- **Good, Better and Best:** three shingle tiers priced side by side on the customer estimate, with warranty wording for each.
- **Internal breakdown:** material, labor and other cost, overhead, profit and gross margin are shown to you and never on the customer's copy.
- **Customer estimate:** a clean one-page estimate with scope of work, options, deposit and balance, terms and signature lines. Print it or download a PDF.
- **Price book:** edit unit costs, saved quick-add line items, trip and minimum charges, and company details.
- **Saved drafts:** estimates are stored in your browser. Export and import them as JSON to back up or move devices.
- **Works on a phone** so an estimate can be started on the job site.

<p>
  <img src="docs/screenshots/customer-estimate.png" alt="The customer estimate page" width="48%">
  <img src="docs/screenshots/mobile.png" alt="The builder on a phone" width="30%">
</p>

## Tech stack

- Plain HTML, CSS and JavaScript. No framework and no build step.
- [jsPDF](https://github.com/parallax/jsPDF) and jsPDF-AutoTable for PDFs, vendored in `vendor/`.
- `localStorage` for saved estimates, with an in-memory fallback when storage is blocked.

## Run it

```bash
git clone https://github.com/ianninic/h2n-estimate-builder.git
cd h2n-estimate-builder
python3 -m http.server 8000
# open http://localhost:8000
```

Any static file server works, or open `index.html` directly.

## Optional: sync to a Google Sheet

By default the tool is fully local. If you run your own Google Apps Script web app that accepts `saveEstimateBuilder` posts, put its URL in [`config.js`](config.js) and the "Project Sheet" picker, sync button and links appear. Leave `config.js` empty to keep everything in the browser.

## Sample data

Every unit cost in the price book is an example figure for demonstration. Set your own supplier and crew rates in the Price book tab before you use the output with a customer. The company name and terms are editable defaults, not legal advice.

## Project layout

```
index.html   the app shell
app.js       pricing, rendering, PDF and storage logic
style.css    styles
config.js    optional sync settings (empty by default)
vendor/      jsPDF and AutoTable
assets/      H2N logos
docs/        screenshots
```

## License

Code is released under the [MIT License](LICENSE). Third-party components are listed in [THIRD-PARTY.md](THIRD-PARTY.md). The H2N Home Services name and logos are not covered by the MIT license.
