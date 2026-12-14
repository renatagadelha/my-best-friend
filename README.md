# My Best Friend

A browser-based dog photo card maker originally developed in 2019 as part of a frontend coding challenge that required integrating a third-party API of my choice.

Revisited in December 2026 as a personal portfolio project, the application was modernized with a focus on code maintainability, security, accessibility, resilience, and automated testing, while preserving its original visual identity.

Users can select a dog breed, generate a random photograph, personalize the caption, and save or delete a card locally. The application integrates with the public [Dog CEO API](https://dog.ceo/dog-api/) and requires no backend, authentication, build process, or runtime package dependencies.

![Preview My Best Friend](./screenshots/desktop.png)

## Tech stack
HTML5 · CSS Grid · Vanilla JavaScript · Classic scripts / IIFE · Fetch API · AbortController · Web Storage · Content Security Policy · Node.js test runner

## Links
- [Live Demo](https://demos.renatagadelha.com/my-best-friend/)
- [Blog Post](https://renatagadelha.com/blog/)

## Run locally

Extract the entire ZIP, open the `public` folder and double-click `index.html`. No local server, installation, terminal, or build is needed. Keep the CSS, JS files and assets alongside the HTML.

An internet connection is still required for the live breed list and photos. The API presently allows credential-free cross-origin requests; an API outage or future CORS policy change may affect local use.

For optional HTTP testing, run:

```sh
python3 -m http.server 8080 --directory public
```

Then open http://localhost:8080/.

## Architecture

```
public/
.github/
  workflows/
    deploy.yml        Automated testing and GitHub Pages deployment

public/
  index.html          Semantic form, preview, status region and CSP
  style.css           Responsive UI, card styling and reduced-motion support
  model.js            Input, API and storage validation and formatting
  api.js              Dog CEO API client, timeouts and request cancellation
  app.js              UI coordination, event handling and persistence
  assets/             Original project visual assets

tests/
  model.test.js       Data validation and storage tests
  api.test.js         API client tests
  browser_test.py     Optional mocked end-to-end tests

docs/
  SECURITY.md         Security assessment and mitigation strategies
  TEST-RESULTS.md     Test results and known limitations

screenshots/
  desktop.png         Desktop preview
  mobile.png          Mobile preview
  photo-error.png     Image error handling and recovery preview
```

The application has no build step. The three JavaScript files use classic deferred scripts and isolated function scopes, with one namespaced object for sharing validated data and API functions. They load in order (model, API, UI) and work with both file:// and HTTP(S). Relative asset paths also support nested hosting paths.

## Testing

With Node.js 22 or later:

```sh
npm test
```

Node's built-in test runner covers input validation, URL restrictions, JSON/schema validation, storage behavior, failed HTTP responses and request options. No npm install is required.

Optional browser tests require Python 3, Playwright and Chromium:

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/browser_test.py
python tests/browser_test.py --file
```

Use the `CHROMIUM_PATH` environment variable if you already have a compatible Chromium browser. The default suite starts a local HTTP server; `--file` tests the directly opened local HTML instead. Both mock API and image responses. These development tools are not needed in production.

## Data and privacy

The application uses one namespaced local storage key, `renatagadelha.mybestfriend.v2`. It stores a breed identifier, photo URL, optional name, font/color selections, version and timestamp. There are no accounts or uploads; the caption and selected styles are not sent to the API. The name is limited to 40 UTF-16 code units.

The browser sends ordinary requests for breeds, photos and their resources to Dog CEO. API fetches omit credentials, block redirects and omit referrer information. Photos are third-party image requests; browser privacy settings and the remote service govern their handling. The app does not add analytics.

The saved card exists in the current browser, subject to the browser's storage settings, origin and privacy policies. There is no cross-device sync. Older `mybestfriend` storage is intentionally not migrated or removed. A broken or unavailable photo displays a “Try another photo” button inside the card preview. It requests a fresh random image of the selected breed without losing the name, font or text color. The existing form button “New photo” also remains available. For pages opened with file://, localStorage behavior varies by browser, location and privacy settings. The application handles unavailable storage gracefully; a card saved locally does not automatically transfer to a hosted demo.

## Documentation

- [Security Review](./docs/SECURITY.md) — Security assessment, 
  identified vulnerabilities, mitigation strategies, and remaining risks.
- [Test Results](./docs/TEST-RESULTS.md) — Automated test coverage,
  browser integration checks, and known limitations.