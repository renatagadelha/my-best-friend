# Code review and security notes

## Review of original 2019 implementation

| Priority | Original code | Issue | Revision |
| --- | --- | --- | --- |
| High | `createSelectOptions()` and `notifyUser()` use `innerHTML` | Directly interpolating remote data or messages is an unsafe DOM sink, with potential DOM-based XSS if untrusted data reaches it. No exploitation was demonstrated. | Construct options as DOM nodes, use `textContent` for plain text, validate API payloads. |
| High | jQuery 3.3.1, Popper 1.14.7 and Bootstrap 4.3.1 are loaded over CDNs | Unnecessary, old third-party JavaScript increases the supply-chain and maintenance surface; the app logic itself does not need the libraries. | Removed all external scripts, and removed the old ESLint dependency tree. There are no runtime npm dependencies. |
| High | Remote/stored image URL is assigned directly to `src` | Unvalidated network destinations could load unanticipated images or tracking resources. | Exact HTTPS origin, pathname, extension and URL-length validation; CSP limits allowed image and API hosts. |
| Medium | `JSON.parse(localStorage.getItem(...))` followed by property reads | First visit can return null. Malformed JSON, invalid fields or blocked storage can throw and break initialization. | Validate schema/version, type, enum, timestamp and URL; handle errors and blocked or full storage. |
| Medium | `Math.floor(Math.random() * data.length) + 1` | Excludes index 0 and sometimes selects an out-of-bounds index, including for one-element arrays. Fetches an entire breed's image list. | Use the API's single random-photo endpoint; validate and preload the image before enabling save. |
| Medium | Parallel list retrieval and restoration with `setTimeout(..., 100)` | A fixed delay does not guarantee breeds have loaded. Multiple requests can resolve out of order. | Sequence startup with await; cancel superseded photo requests; compare controller identity before rendering. |
| Medium | No HTTP request timeout, limited error recovery | Slow or failed API responses may leave users unable to act. | Ten-second timeout per API request and per image preload; explicit feedback/retry; preserve the rest of the UI. |
| Medium | Only checks whether `Storage` exists | Storage can exist but throw on access or quota. | Wrap access, reads, writes and deletes in try/catch; confirm a save/delete only after successful storage operation. |
| Medium | Unvalidated font/color values and unlimited caption | Unexpected values or oversized content can corrupt state or layout. | Allowlisted values, semantic options, maxlength and normalized names; only enumerated CSS data attributes control styling. |
| Medium | Delete button resets fields without resetting card/date | UI becomes inconsistent; delete is enabled even with no saved data. | Remove only this project's namespaced key and reset UI, pending requests, image and date. |
| Low | Missing doctype/lang; invalid unitless delete positioning; continuous animation | Accessibility, layout and maintenance issues. | Semantic HTML, proper labels, live status, disabled states, visible keyboard focus, CSS-only heartbeat with prefers-reduced-motion; responsive Grid. |
| Low | Date formatting and alert classes implemented manually | Unpadded time, stale success/error classes, no immediate save date update. | Intl.DateTimeFormat, explicit feedback states and immediate timestamp rendering. |
| Low | Original dev test command exits with an error | No executable test suite. | Native Node tests plus optional mocked browser tests. |

## Defense in depth

The HTML contains a restrictive meta Content Security Policy. The static hosting configuration should also send security headers (see DEPLOYMENT.md). CSP is not a substitute for safe DOM construction and validation. Restricting image URLs does not verify the accuracy or suitability of the photograph itself.

The application has no server-side code and no private API credentials. This eliminates some common risks (e.g. SQL injection on this app's own backend), not all web threats. Browser storage is not a secure vault; no passwords, tokens, sensitive personal information, or authentication data should be stored.

The WordPress website and demo should preferably have separate origins. A subdirectory of the same domain shares the origin's local storage and script trust; namespacing avoids accidental key collisions, not cross-app access. Review broad-domain cookies and cross-origin configuration when using a subdomain. Do not share a WordPress login session or credentials with the demo host. Review server configuration separately.

## References

- OWASP: [DOM based XSS Prevention](https://cheatsheetseries.owasp.org/cheatsheets/DOM_based_XSS_Prevention_Cheat_Sheet.html)
- Dog CEO API: [Breed endpoints](https://dog.ceo/dog-api/documentation/breed), [List all breeds](https://dog.ceo/dog-api/documentation/)
- MDN: [CSP frame-ancestors](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors)

## Remaining risks and limits

The external API and image host can fail, alter their format, return unexpected content or change policies. The demo has no moderation system or offline catalogue. For local previews, the HTML loads classic scripts without weakening the existing CSP. Browser behavior of file:// storage may vary; the app gracefully handles blocked storage. Publicly hosted static files should be delivered via HTTPS. The original asset ownership and challenge publication terms still require verification by the author. A code review and automated tests are not a comprehensive penetration test or security guarantee.
