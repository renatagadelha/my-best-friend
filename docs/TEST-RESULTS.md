# Validation summary · December 2026

- Node.js v24: 14 unit tests passed. Syntax check passed for JS files and test files.
- Chromium 138 / Playwright: 14 grouped browser-integration checks passed in both HTTP and file:// modes with deterministic mocked API and image routes. The local stylesheet and default SVG were checked for loading.
  1. English UI, original 1-second double heartbeat, CSS-only heart shape and reduced-motion behavior.
  2. Landscape image fills the square frame with object-fit: cover.
  3. Personalization, literal rendering of markup-like names, save, restore, delete, and preservation of unrelated local storage.
  4. Rejection of an untrusted image URL and successful in-frame retry.
  5. HTTP 404 from image host and simulated display error recover with another photo while preserving name, font and color.
  6. Photo endpoint failure recovers through the in-frame retry button.
  7. Recovery from invalid stored JSON.
  8. Malformed API payload, HTTP failure and retry.
  9. Cancellation / superseded photo request cannot replace newer selection.
  10. Restoration of a previously saved photo while the list endpoint is unavailable.
  11. Unavailable saved image recovers when the breed list service returns.
  12. Responsive viewport checks at 320, 390, 768 and 1280 px; no uncaught JS errors in the primary browser scenario.
  13. Blocked local storage still permits preview.
  14. Storage quota failure does not show a false save confirmation.
- During the v2 review, the actual Dog CEO API list response (112 root breeds) and one Retriever random photo response were retrieved and validated separately, and the photo resource was downloaded successfully.
- In v3, a live HTTP request to the breed endpoint with `Origin: null` (the origin of local file requests) returned HTTP success, 112 root breeds, and `Access-Control-Allow-Origin: *`.
- The updated English desktop and mobile screenshots use actual API response data and a downloaded photo replayed through controlled browser routes. A third screenshot illustrates a simulated image-load failure. This is a local rendering of the demo, not evidence of deployment to the author's website.

Not yet verified: live app on the production hosting origin, server response headers, browser matrix beyond Chromium, formal WCAG compliance, external asset permissions, and a complete penetration test.
