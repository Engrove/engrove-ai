"""Offline smoke tests. Run after node build.mjs, from the project root."""
import json
import shutil
from itertools import product
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

SITE = "https://ai.engroveaudio.com"
PREVIEW = "https://preview.engrove-ai.pages.dev"
KEY = "engroveai.privacy.v1"
settings = json.loads(Path("settings.json").read_text())
GA = f"https://www.googletagmanager.com/gtag/js?id={settings['ga']}&l=engroveAILayer"
CLARITY = f"https://www.clarity.ms/tag/{settings['clarity']}"
root = Path("dist").resolve(strict=True)
files = {"/" + f.relative_to(root).as_posix(): f for f in root.rglob("*")
         if f.is_file() and f.resolve().is_relative_to(root)}
pages = sorted(p.removesuffix("index.html") for p in files
               if p.endswith(".html") and p != "/404.html")
assert {"/", "/lab/", "/privacy/"}.issubset(pages)
requested, errors = [], []


def mock(route):
    req = route.request
    url = urlsplit(req.url)
    path = url.path + ("index.html" if url.path.endswith("/") else "")
    if req.method == "GET" and f"{url.scheme}://{url.netloc}" in (SITE, PREVIEW) and path in files:
        return route.fulfill(path=files[path])
    if req.method == "GET" and req.resource_type == "script" and req.url in (GA, CLARITY):
        requested.append(req.url)
        return route.fulfill(content_type="application/javascript",
                             body="window.mockLoads = (window.mockLoads || 0) + 1")
    errors.append(f"Unexpected request: {req.url}")
    route.abort()


def check_layout(page):
    for path in pages:
        page.goto(SITE + path)
        assert page.locator("main").is_visible() and page.locator("[data-choices]").first.is_visible(), path
        for width in (320, 390, 768, 1440):
            page.set_viewport_size({"width": width, "height": 900})
            layout = page.evaluate("""() => {
              const d = document.documentElement, nav = document.querySelector('header nav')
              const links = [...nav.querySelectorAll('a')]
              return {overflow: Math.max(d.scrollWidth-d.clientWidth, nav.scrollWidth-nav.clientWidth),
                links: links.map(a => a.getAttribute('href')),
                clipped: links.filter(a => {
                  const r = a.getBoundingClientRect()
                  return !r.width || !r.height || r.left < -1 || r.right > innerWidth+1 ||
                    !a.contains(document.elementFromPoint(r.x+r.width/2, r.y+r.height/2))
                }).map(a => a.textContent)}
            }""")
            assert layout["overflow"] <= 1 and not layout["clipped"], (path, width, layout)
            assert layout["links"] and set(layout["links"]) <= set(pages), (path, layout)
    assert not requested, requested
    print(f"Layout and navigation OK: {len(pages)} pages at four widths")


def check_lab(page):
    page.goto(SITE)
    page.locator("header nav a[href='/lab/']").click()
    page.wait_for_url(SITE + "/lab/")
    lab = page.locator("#lab-demo")
    assert lab.locator("option").count() == 6
    answers = ["500 rows", "250 rows", "No answer", "100 rows", "400 rows", "800 rows"]
    for mode, expected, score in (("lexical", ["100 rows"] * 4 + ["400 rows"] * 2, "2/6"),
                                  ("valid", answers, "6/6")):
        button = lab.locator(f'[data-mode="{mode}"]')
        button.click()
        assert button.get_attribute("aria-pressed") == "true" and score in button.inner_text()
        for i, answer in enumerate(expected):
            lab.locator("select").select_option(index=i)
            assert lab.locator(".ex-result strong").inner_text() == answer, (mode, i)
            assert lab.locator(".ex-picked").count() == int(answer != "No answer")
            assert lab.locator(".ex-result b").inner_text().lower().startswith(
                "correct" if answer == answers[i] else "incorrect"), (mode, i)
    assert not requested, requested
    print("Both retrieval methods OK for all six cases")


def check_tags(page, expected=()):
    if expected:
        page.wait_for_function("n => window.mockLoads === n", arg=len(expected))
    tags = page.evaluate("() => [...document.scripts].filter(s => s.src && "
                         "new URL(s.src).origin !== location.origin).map(s => s.src)")
    assert sorted(tags) == sorted(requested) == sorted(expected), (page.url, tags, requested, expected)
    requested.clear()


def check_privacy(page):
    page.set_viewport_size({"width": 390, "height": 844})
    panel = page.locator("#privacy-choices")
    ga = panel.locator('[name="ga"]')
    clarity = panel.locator('[name="clarity"]')
    trigger = page.locator("[data-choices]").first
    reject = panel.locator("[value=reject]")
    for g, c in product((False, True), repeat=2):
        page.goto(SITE + "/privacy/")
        check_tags(page)
        assert not panel.is_visible()
        trigger.click()
        assert not ga.is_checked() and not clarity.is_checked()
        ga.set_checked(g)
        clarity.set_checked(c)
        check_tags(page)
        panel.locator("[type=submit]").click()
        expected = ([GA] if g else []) + ([CLARITY] if c else [])
        check_tags(page, expected)
        page.goto(SITE)
        check_tags(page, expected)
        trigger.click()
        assert ga.is_checked() == g and clarity.is_checked() == c
        if expected:
            with page.expect_event("load"):
                reject.click()
        else:
            reject.click()
        check_tags(page)
        page.reload()
        check_tags(page)
    trigger.click()
    ga.check()
    clarity.check()
    panel.locator("[type=submit]").click()
    check_tags(page, [GA, CLARITY])
    for suffix in ("?test=1", "/lab/#main", "/404.html"):
        page.goto(SITE + "/" + suffix.lstrip("/"))
        check_tags(page)
    page.goto(PREVIEW)
    check_tags(page)
    page.evaluate("""k => localStorage.setItem(k, JSON.stringify({
        ga:true, clarity:true, until: Date.now()+86400000
    }))""", KEY)
    page.reload()
    trigger.click()
    assert ga.is_disabled() and clarity.is_disabled()
    check_tags(page)
    print("Consent, revocation, exact vendor URLs and excluded origins/URLs OK")


with sync_playwright() as pw:
    chrome = shutil.which("google-chrome") or shutil.which("google-chrome-stable")
    assert chrome, "Google Chrome is required on the test runner"
    browser = pw.chromium.launch(executable_path=chrome, args=["--disable-background-networking"])
    context = browser.new_context(offline=True, service_workers="block", reduced_motion="reduce")
    context.route("**/*", mock)
    tab = context.new_page()
    tab.set_default_timeout(5000)
    tab.on("pageerror", lambda exc: errors.append(str(exc)))
    check_layout(tab)
    check_lab(tab)
    tab.goto(SITE)
    for slug in ("starting-over", "two-verdicts"):
        assert tab.locator(f".collab a[href='/notes/{slug}/']").is_visible()
    for path in pages:
        if path.startswith('/notes/') and path != '/notes/':
            tab.goto(SITE + path)
            tab.get_by_role("link", name="Markdown", exact=True).click()
            md = tab.locator("#markdown pre")
            assert md.is_visible()
            assert md.text_content() == files[path+"index.md"].read_text()
            tab.get_by_role("button", name="Select text", exact=True).click()
            assert tab.evaluate("() => window.getSelection().toString()").strip() == md.text_content().strip()
    assert not requested
    print("Human + AI links and inline Markdown selection OK for every note")
    check_privacy(tab)
    context.close()
    browser.close()
    assert not errors, errors
