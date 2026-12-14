"""Optional browser integration checks (Python 3 and Playwright + Chromium).
Run: python tests/browser_test.py [--file]
All Dog API responses are mocked; no external service or photos are required.
"""
import base64
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import threading
import sys
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1] / "public"
KEY = "renatagadelha.mybestfriend.v2"
BEAGLE = "https://images.dog.ceo/breeds/beagle/demo.png"
HOUND = "https://images.dog.ceo/breeds/hound-afghan/demo.png"
BEAGLE_NEW = "https://images.dog.ceo/breeds/beagle/another.png"
HOUND_NEW = "https://images.dog.ceo/breeds/hound-afghan/another.png"
PNG = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAABAAAAAICAIAAAB/FOjAAAAAFklEQVR4nGMsXjibgRTARJLqUQ1EAgCeWAG/q7g3ZQAAAABJRU5ErkJggg==")


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def route_api(page, state):
    def responder(route):
        url = route.request.url
        if url.endswith("/breeds/list/all"):
            if state.get("offline"):
                return route.fulfill(status=503, headers={"Access-Control-Allow-Origin": "*"}, body="offline")
            message = {"<img src=x onerror=alert(1)>": []} if state.get("bad_list") else {"hound": ["afghan"], "beagle": []}
        else:
            state["photo_calls"] = state.get("photo_calls", 0) + 1
            if state.get("photo_api_error"):
                return route.fulfill(status=503, headers={"Access-Control-Allow-Origin": "*"}, body="offline")
            message = state.get("photo", BEAGLE) if "/breed/beagle/" in url else state.get("hound_photo", HOUND)
        route.fulfill(json={"status": "success", "message": message},
                      headers={"Access-Control-Allow-Origin": "*"})
    page.route("https://dog.ceo/api/**", responder)
    def image_responder(route):
        if state.get("bad_image") == route.request.url:
            return route.fulfill(status=404, content_type="text/plain", body="Not found")
        return route.fulfill(status=200, content_type="image/png", body=PNG)
    page.route("https://images.dog.ceo/**", image_responder)


def run(file_mode=False):
    server = None
    if file_mode:
        url = (ROOT / "index.html").as_uri()
    else:
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(ROOT)))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        url = f"http://127.0.0.1:{server.server_port}/"
    print("Testing file:// mode" if file_mode else "Testing HTTP mode")
    try:
        with sync_playwright() as p:
            kwargs = {"headless": True, "args": ["--no-sandbox"]}
            if os.environ.get("CHROMIUM_PATH"):
                kwargs["executable_path"] = os.environ["CHROMIUM_PATH"]
            browser = p.chromium.launch(**kwargs)
            context = browser.new_context(viewport={"width": 1280, "height": 800})
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            state = {}
            route_api(page, state)
            page.goto(url)
            expect(page.locator("#breed")).to_be_enabled()
            # Verify the English UI and the CSS-only double heartbeat.
            expect(page.locator("html")).to_have_attribute("lang", "en")
            expect(page.locator("#form-title")).to_have_text("Personalize your card")
            expect(page.locator("#breed option").first).to_have_text("Select a breed")
            expect(page.locator("label[for='breed']")).to_have_text("Breed")
            expect(page.locator("#new-photo")).to_have_text("New photo")
            expect(page.locator("#save")).to_have_text("Save card")
            expect(page.locator("#remove")).to_have_text("Delete saved card")
            heart = page.locator(".heart")
            expect(heart).to_have_attribute("aria-hidden", "true")
            expect(heart).to_have_css("animation-name", "heartbeat")
            expect(heart).to_have_css("animation-duration", "1s")
            expect(heart).to_have_css("animation-iteration-count", "infinite")
            frames = heart.evaluate("el => el.getAnimations()[0].effect.getKeyframes().map(f => [f.offset,f.transform])")
            assert frames == [[0,"scale(0.75)"],[0.2,"scale(1)"],[0.4,"scale(0.75)"],[0.6,"scale(1)"],[0.8,"scale(0.75)"],[1,"scale(0.75)"]], frames
            assert heart.evaluate("el => getComputedStyle(el, '::before').content") == '""'
            assert heart.evaluate("el => getComputedStyle(el, '::after').content") == '""'
            page.emulate_media(reduced_motion="reduce")
            expect(heart).to_have_css("animation-name", "none")
            page.emulate_media(reduced_motion="no-preference")
            expect(heart).to_have_css("animation-name", "heartbeat")
            print("PASS: English UI, original double heartbeat and reduced-motion support")
            # Check local CSS and initial SVG were loaded, not just the JS.
            assert page.evaluate("getComputedStyle(document.querySelector('.workspace')).display") == "grid"
            assert page.locator("#dog-picture").evaluate("img => img.complete && img.naturalWidth > 0")
            expect(page.locator("#save")).to_be_disabled()
            expect(page.locator("#remove")).to_be_disabled()
            page.select_option("#breed", "beagle")
            expect(page.locator("#save")).to_be_enabled()
            expect(page.locator("#dog-picture")).to_have_attribute("src", BEAGLE)
            expect(page.locator("#dog-picture")).to_have_css("object-fit", "cover")
            assert page.locator("#dog-picture").evaluate("""img => {
              const frame = img.parentElement;
              return img.naturalWidth === 16 && img.naturalHeight === 8
                && Math.abs(img.clientWidth - frame.clientWidth) <= 1
                && Math.abs(img.clientHeight - frame.clientHeight) <= 1
                && Math.abs(frame.clientHeight - frame.clientWidth) <= 1;
            }""")
            expect(page.locator("#photo-error")).to_be_hidden()
            print("PASS: landscape image fills the entire square photo area with cover")
            name = "<img src=x onerror=alert(1)>"
            page.fill("#dog-name", name)
            expect(page.locator("#card-name")).to_have_text(name)
            assert page.locator("#card-name img").count() == 0
            page.select_option("#font", "classic")
            page.select_option("#color", "red")
            expect(page.locator("#card")).to_have_attribute("data-font", "classic")
            expect(page.locator("#card")).to_have_attribute("data-color", "red")
            page.click("#save")
            expect(page.locator("#status")).to_have_text("Card saved in this browser.")
            expect(page.locator("#saved-at")).to_contain_text("Saved on")
            page.reload()
            expect(page.locator("#save")).to_be_enabled()
            expect(page.locator("#dog-name")).to_have_value(name)
            expect(page.locator("#breed")).to_have_value("beagle")
            expect(page.locator("#font")).to_have_value("classic")
            expect(page.locator("#color")).to_have_value("red")
            expect(page.locator("#dog-picture")).to_have_attribute("src", BEAGLE)
            page.evaluate("localStorage.setItem('unrelated', 'keep')")
            page.click("#remove")
            expect(page.locator("#save")).to_be_disabled()
            expect(page.locator("#remove")).to_be_disabled()
            expect(page.locator("#card-name")).to_have_text("My Best Friend")
            expect(page.locator("#dog-picture")).to_have_attribute("src", "./assets/dog-default.svg")
            assert page.evaluate("(key) => localStorage.getItem(key)", KEY) is None
            assert page.evaluate("localStorage.getItem('unrelated')") == "keep"
            print("PASS: personalization, safe text, save, reload, deletion and storage isolation")

            state["photo"] = "https://example.invalid/attack.jpg"
            page.select_option("#breed", "beagle")
            expect(page.locator("#status")).to_contain_text("Unable to load the photo")
            expect(page.locator("#save")).to_be_disabled()
            expect(page.locator("#photo-retry")).to_be_visible()
            expect(page.locator("#photo-retry")).to_be_enabled()
            state.pop("photo")
            page.click("#photo-retry")
            expect(page.locator("#save")).to_be_enabled()
            expect(page.locator("#photo-error")).to_be_hidden()
            print("PASS: unsafe photo rejected, in-frame retry succeeds")

            # A real image load failure (HTTP 404), rather than a malformed URL.
            page.fill("#dog-name", "Charlie")
            page.select_option("#font", "classic")
            page.select_option("#color", "blue")
            state["bad_image"] = BEAGLE
            page.click("#new-photo")
            expect(page.locator("#photo-retry")).to_be_enabled()
            expect(page.locator("#dog-picture")).to_be_hidden()
            expect(page.locator("#save")).to_be_disabled()
            state["photo"] = BEAGLE_NEW
            calls = state["photo_calls"]
            page.click("#photo-retry")
            expect(page.locator("#dog-picture")).to_have_attribute("src", BEAGLE_NEW)
            expect(page.locator("#save")).to_be_enabled()
            expect(page.locator("#photo-error")).to_be_hidden()
            expect(page.locator("#card-name")).to_have_text("Charlie")
            expect(page.locator("#card")).to_have_attribute("data-font", "classic")
            expect(page.locator("#card")).to_have_attribute("data-color", "blue")
            assert state["photo_calls"] == calls + 1
            # Simulate a later display-image error after a successful preload.
            page.locator("#dog-picture").dispatch_event("error")
            expect(page.locator("#photo-retry")).to_be_enabled()
            expect(page.locator("#save")).to_be_disabled()
            state.pop("bad_image")
            state.pop("photo")
            page.click("#photo-retry")
            expect(page.locator("#save")).to_be_enabled()
            print("PASS: image 404 and later display error recover with a fresh photo, customization preserved")

            state["photo_api_error"] = True
            page.click("#new-photo")
            expect(page.locator("#photo-retry")).to_be_enabled()
            expect(page.locator("#save")).to_be_disabled()
            state.pop("photo_api_error")
            page.click("#photo-retry")
            expect(page.locator("#save")).to_be_enabled()
            expect(page.locator("#photo-error")).to_be_hidden()
            print("PASS: photo endpoint failure recovers using the in-frame retry")

            page.evaluate("(key) => localStorage.setItem(key, '{broken')", KEY)
            page.reload()
            expect(page.locator("#status")).to_contain_text("invalid")
            expect(page.locator("#remove")).to_be_enabled()
            page.click("#remove")
            expect(page.locator("#remove")).to_be_disabled()
            print("PASS: invalid JSON recovery")

            state["bad_list"] = True
            page.reload()
            expect(page.locator("#retry")).to_be_visible()
            expect(page.locator("#breed")).to_be_disabled()
            state.pop("bad_list")
            state["offline"] = True
            page.click("#retry")
            expect(page.locator("#retry")).to_be_visible()
            state.pop("offline")
            page.click("#retry")
            expect(page.locator("#breed")).to_be_enabled()
            print("PASS: malformed API list, HTTP error, retry")

            held = []
            def delay_beagle(route):
                held.append(route)
            page.route("https://dog.ceo/api/breed/beagle/images/random", delay_beagle)
            page.select_option("#breed", "beagle")
            expect(page.locator("#save")).to_be_disabled()
            # Dispatch a newer request while the first one is pending.
            page.select_option("#breed", "hound")
            expect(page.locator("#save")).to_be_enabled()
            expect(page.locator("#dog-picture")).to_have_attribute("src", HOUND)
            if held:
                try:
                    held[0].fulfill(json={"status":"success","message":BEAGLE},
                                    headers={"Access-Control-Allow-Origin":"*"})
                except Exception:
                    pass  # Chromium can cancel the old route entirely.
            expect(page.locator("#dog-picture")).to_have_attribute("src", HOUND)
            page.unroute("https://dog.ceo/api/breed/beagle/images/random", delay_beagle)
            print("PASS: superseded photo request does not replace newer selection")

            page.select_option("#breed", "hound")
            expect(page.locator("#save")).to_be_enabled()
            expect(page.locator("#dog-picture")).to_have_attribute("src", HOUND)
            page.click("#save")
            state["offline"] = True
            page.reload()
            expect(page.locator("#retry")).to_be_visible()
            expect(page.locator("#dog-picture")).to_have_attribute("src", HOUND)
            expect(page.locator("#save")).to_be_disabled()
            page.click("#remove")
            expect(page.locator("#dog-picture")).to_have_attribute("src", "./assets/dog-default.svg")
            state.pop("offline")
            page.click("#retry")
            expect(page.locator("#breed")).to_be_enabled()
            print("PASS: saved image restoration with breed service unavailable")

            page.select_option("#breed", "hound")
            expect(page.locator("#save")).to_be_enabled()
            page.click("#save")
            state["offline"] = True
            state["bad_image"] = HOUND
            page.reload()
            expect(page.locator("#photo-retry")).to_be_enabled()
            expect(page.locator("#save")).to_be_disabled()
            state.pop("offline")
            state.pop("bad_image")
            state["hound_photo"] = HOUND_NEW
            page.click("#photo-retry")
            expect(page.locator("#dog-picture")).to_have_attribute("src", HOUND_NEW)
            expect(page.locator("#save")).to_be_enabled()
            expect(page.locator("#photo-error")).to_be_hidden()
            page.click("#remove")
            expect(page.locator("#dog-picture")).to_have_attribute("src", "./assets/dog-default.svg")
            print("PASS: unavailable saved image recovers after the breed service returns")

            for width in [320, 390, 768, 1280]:
                page.set_viewport_size({"width": width, "height": 850})
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), width
            assert errors == [], errors
            print("PASS: responsive widths and no uncaught JS errors")

            blocked = browser.new_context()
            blocked.add_init_script("Object.defineProperty(window, 'localStorage', {get() { throw new DOMException('blocked', 'SecurityError'); }})")
            page = blocked.new_page()
            route_api(page, {})
            page.goto(url)
            expect(page.locator("#breed")).to_be_enabled()
            page.select_option("#breed", "beagle")
            expect(page.locator("#status")).to_contain_text("Browser storage is unavailable")
            expect(page.locator("#save")).to_be_disabled()
            expect(page.locator("#dog-picture")).to_have_attribute("src", BEAGLE)
            print("PASS: browser storage blocked, preview remains functional")

            quota = browser.new_context()
            quota.add_init_script("Storage.prototype.setItem = function() { throw new DOMException('quota', 'QuotaExceededError'); }")
            page = quota.new_page()
            route_api(page, {})
            page.goto(url)
            expect(page.locator("#breed")).to_be_enabled()
            page.select_option("#breed", "beagle")
            expect(page.locator("#save")).to_be_enabled()
            page.click("#save")
            expect(page.locator("#status")).to_contain_text("Unable to save your card")
            expect(page.locator("#remove")).to_be_disabled()
            print("PASS: quota exceeded, no false save confirmation")
            browser.close()
    finally:
        if server is not None:
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    run(file_mode="--file" in sys.argv)
