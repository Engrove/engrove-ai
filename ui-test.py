"""Offline smoke tests. Run after node build.mjs, from the project root.

The release race check needs a build with CF_PAGES_COMMIT_SHA set and is skipped otherwise.
"""
import json
import sys
import re
import shutil
import subprocess
from html import unescape
from itertools import product, groupby
from pathlib import Path
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree as ET

from playwright.sync_api import expect, sync_playwright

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
assert {"/", "/lab/", "/privacy/", "/tech-sheets/", "/tech-sheets/lea/"}.issubset(pages)
requested, errors = [], []


def check_feeds():
    articles = json.loads(files["/index.json"].read_text())["articles"]
    urls = {a["url"] for a in articles}
    assert len(urls) == len(articles) and urls
    for a in articles:
        base = "/tech-sheets/" if a["category"] == "Tech Sheets" else "/notes/"
        assert a["url"] == SITE + base + a["slug"] + "/"
    diary = {a["url"] for a in articles if a["category"] == "Human + AI"}
    atom = "{http://www.w3.org/2005/Atom}"
    for name, expected in (("feed", urls), ("human-ai", diary), ("engineering", urls - diary)):
        base = "/" + name
        rss = ET.parse(files[base + ".xml"]).findall("./channel/item")
        entries = ET.parse(files[base + ".atom"]).findall(atom + "entry")
        items = json.loads(files[base + ".json"].read_text())["items"]
        for fmt, ids in (
            ("RSS", [item.findtext("guid") for item in rss]),
            ("Atom", [entry.findtext(atom + "id") for entry in entries]),
            ("JSON Feed", [item["id"] for item in items]),
        ):
            assert len(ids) == len(expected) and set(ids) == expected, (name, fmt, ids, expected)
        labels = {t["id"]: t["label"] for t in json.loads(files["/topics/index.json"].read_text())["items"]}
        tags = {a["url"]: list(dict.fromkeys([a["category"]] + [labels[t] for t in a["tags"]])) for a in articles}
        for item in rss:
            assert [e.text for e in item.findall("category")] == tags[item.findtext("guid")]
        for entry in entries:
            assert [e.get("term") for e in entry.findall(atom+"category")] == tags[entry.findtext(atom+"id")]
        for item in items:
            assert item["tags"] == tags[item["id"]]
    print("All nine feeds match the index, with unique canonical IDs and correct categories")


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


def check_sharing(browser):
    # Keep consent storage, navigation and mocked native APIs separate from the other tests.
    context = browser.new_context(offline=True, service_workers="block", reduced_motion="reduce")
    context.route("**/*", mock)
    context.add_init_script("""{
      const state = window.linkTest = {shares: [], copies: [], deny: false}
      Object.defineProperty(navigator, "canShare", {value: () => true})
      Object.defineProperty(navigator, "share", {value: data => {
        state.shares.push(data)
        return new Promise((resolve, reject) => {
          state.cancel = () => reject(new DOMException("Cancelled", "AbortError"))
        })
      }})
      Object.defineProperty(navigator, "clipboard", {value: {writeText: async text => {
        state.copies.push(text)
        if (state.deny) throw new DOMException("Denied", "NotAllowedError")
      }}})
    }""")
    page = context.new_page()
    page.set_default_timeout(5000)
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    articles = json.loads(files["/index.json"].read_text())["articles"]
    page.goto(SITE + "/follow/")
    for i, feed in enumerate(["feed", "engineering", "human-ai"]):
        block = page.locator(".follow-block").nth(i)
        address = SITE + "/" + feed + ".xml"
        assert block.locator("code").inner_text() == address
        button = block.get_by_role("button", name=re.compile("Copy .* RSS address"))
        button.click()
        expect(block.locator("[role=status]")).to_have_text("RSS address copied")
        assert page.evaluate("linkTest.copies.at(-1)") == address
    page.evaluate("linkTest.deny = true")
    page.locator(".copy-feed button").first.click()
    expect(page.locator(".copy-feed [role=status]").first).to_contain_text("manually")
    assert page.evaluate("window.getSelection().toString()") == SITE + "/feed.xml"
    print("All three RSS addresses copy and support manual selection")
    for article in articles:
        url = article["url"]
        page.goto(url + "?from=offline-fixture#private-fragment")
        share = page.locator("main button[data-share-link]")
        copy = page.locator("main button[data-copy-link]")
        manual = page.locator("main input[data-manual-link]")
        status = page.locator("main [data-link-status]")
        assert share.is_visible() and copy.is_visible() and not manual.is_visible(), url
        # Two clicks in one task while the share promise is deliberately held open.
        share.evaluate("button => { button.click(); button.click() }")
        page.wait_for_function("() => typeof linkTest.cancel === 'function'")
        shares = page.evaluate("() => linkTest.shares")
        assert len(shares) == 1 and shares[0]["url"] == url, shares
        assert "offline-fixture" not in str(shares) and "private-fragment" not in str(shares)
        page.evaluate("() => linkTest.cancel()")
        page.wait_for_function("() => !document.querySelector('main [data-share-link]').disabled")
        assert not status.text_content().strip() and not manual.is_visible(), url
        assert page.evaluate("() => linkTest.copies") == [], url
        copy.click()
        page.wait_for_function("""() => document.querySelector('main [data-link-status]')
            .textContent.trim().startsWith('Link copied')""")
        assert page.evaluate("() => linkTest.copies") == [url], url
        page.evaluate("() => { linkTest.deny = true }")
        copy.click()
        manual.wait_for(state="visible")
        assert manual.input_value() == url and "Link copied" not in status.text_content(), url
        assert page.evaluate("() => linkTest.copies") == [url, url], url
        assert page.evaluate("() => linkTest.shares.length") == 1, url
        assert page.evaluate("key => localStorage.getItem(key)", KEY) is None
        check_tags(page)
    context.close()
    print("Canonical sharing, double click, cancellation, copy and manual fallback OK for every note")


def check_layout(page):
    related = json.loads(files["/related-sites.json"].read_text())
    root_links = {"/engineering-failures/", "/topics/", "/kaizen/", "/notes/", "/research/", "/lab/", "/solutions/", "/tech-sheets/",
                  "/human-ai/", "/sources/", "/for-agents/", "/follow/", "/journey/",
                  "/updates/", "/about/", "/privacy/"}
    notes = json.loads(files["/index.json"].read_text())["articles"]
    expected = {p: p for p in root_links | {"/"}}
    for a in notes:
        expected[a["link"]] = {"Engineering Failures": "/engineering-failures/", "Kaizen": "/kaizen/", "Research": "/research/", "Tech Sheets": "/tech-sheets/",
                               "Human + AI": "/human-ai/"}.get(a["category"], "/solutions/" if a.get("solution") else "/notes/")
    assert set(pages) == set(expected)
    widths = (320, 390, 768, 1024, 1120, 1121, 1280, 1320, 1321, 1440, 1920)
    sheet = None
    headers = {}
    for path in pages + ["/404.html"]:
        page.goto(SITE + path)
        css = page.locator('link[rel="stylesheet"]')
        assert css.count()==1
        sheet = sheet or css.get_attribute("href")
        assert css.get_attribute("href")==sheet and sheet.endswith("/stylesheet.css"), path
        if path != "/":
            assert page.locator("main header.page .over").count()==1, path
            assert page.locator("main header.page p.intro").is_visible(), path
        current = page.locator("header.bar [aria-current]")
        if path in expected:
            assert current.count() == 1 and current.get_attribute("href") == expected[path], path
            assert current.get_attribute("aria-current") == ("page" if path == expected[path] else "location")
        else:
            assert current.count() == 0
        assert page.locator("main h1").count() == 1
        assert page.evaluate("() => Array.from(document.images).every(i=>i.complete && i.naturalWidth>0)"), path
        toggle = page.locator(".menu-button")
        footer = page.locator("footer .elsewhere a")
        assert footer.evaluate_all("a => a.map(x => x.href)") == [r["url"] for r in related]
        assert all(footer.nth(i).is_visible() for i in range(len(related)))
        assert page.locator("main").is_visible() and page.locator("[data-choices]").first.is_visible(), path
        for width in widths:
            page.set_viewport_size({"width": width, "height": 900})
            if path != "/":
                style=page.evaluate("""() => ['body','header.bar','main header.page','main h1','main .intro'].map(sel=>{
                    const css=getComputedStyle(document.querySelector(sel))
                    return [css.fontFamily,css.fontSize,css.lineHeight,css.color,css.paddingTop,css.paddingBottom]
                })""")
                assert style==headers.setdefault(width,style), (path,width,style,headers[width])
            compact = width <= 1120
            expect(toggle).to_have_text("Menu" if compact else "More")
            assert page.locator("header nav a:visible").count() == (0 if compact else 8)
            for opened in (False, True):
                if opened:
                    toggle.evaluate("el => el.click()")
                layout = page.evaluate("""() => {
                  const d=document.documentElement, bar=document.querySelector('header.bar')
                  const links=[...bar.querySelectorAll('a,button')].filter(a=>a.getClientRects().length)
                  return {overflow:d.scrollWidth-d.clientWidth,
                    links:links.filter(a=>a.closest('nav') && a.href).map(a=>a.getAttribute('href')),
                    clipped:links.filter(a=>{
                       const r=a.getBoundingClientRect()
                       return r.left < -1 || r.right > innerWidth+1 || r.height < 24 ||
                         !a.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
                    }).map(a=>a.textContent)}
                }""")
                assert layout["overflow"] <= 1 and not layout["clipped"], (path, width, layout)
                if opened:
                    assert len(layout["links"]) == len(root_links) and set(layout["links"]) == root_links
                    toggle.evaluate("el => el.click()")
    page.set_viewport_size({"width":1440,"height":900})
    assert not requested, requested
    print(f"Layout and navigation OK: {len(pages)} pages plus 404 at {len(widths)} widths, open and closed")


def check_navigation(page, browser):
    for width in (320, 390, 1120, 1121, 1440):
        page.set_viewport_size({"width":width,"height":650})
        page.goto(SITE + "/research/")
        button=page.locator(".menu-button")
        button.focus()
        page.keyboard.press("Enter")
        expect(button).to_have_attribute("aria-expanded","true")
        page.keyboard.press("Tab")
        assert page.locator("header nav a:focus").count()==1
        page.keyboard.press("Escape")
        expect(button).to_be_focused()
        expect(button).to_have_attribute("aria-expanded","false")
        button.click()
        page.mouse.click(2, 170)
        expect(button).to_have_attribute("aria-expanded","false")
        button.click()
        page.locator("header nav a[href='/updates/']").click()
        page.wait_for_url(SITE + "/updates/")
        page.goto(SITE)
        if width<=1120:
            button.click()
        page.locator("header nav a[href='/research/']").click()
        page.wait_for_url(SITE+"/research/")
        page.locator("main a.card").first.click()
        expect(page.locator("header nav [aria-current]")).to_have_attribute("href","/research/")
        page.goto(SITE+"/404.html")
        page.locator(".skip").focus()
        page.keyboard.press("Enter")
        expect(page.locator("#main")).to_be_focused()
        page.locator("main a.btn").click()
        page.wait_for_url(SITE+"/notes/")
    page.set_viewport_size({"width":1440,"height":900})
    static=browser.new_context(java_script_enabled=False, offline=True,service_workers="block",
                               viewport={"width":320,"height":800})
    try:
        static.route("**/*",mock)
        reader=static.new_page()
        for path in ("/","/notes/","/solutions/","/research/","/kaizen/","/topics/","/tech-sheets/lea/","/engineering-failures/","/notes/the-second-eviction/","/tech-sheets/independent-agent-acceptance/","/notes/turn-the-knot/"):
            reader.goto(SITE+path)
            assert reader.locator("header nav a:visible").count()==len(json.loads(files["/sections.json"].read_text())["items"])
            if path in ("/notes/the-second-eviction/", "/tech-sheets/independent-agent-acceptance/"):
                assert reader.locator(".trace tbody tr:visible").count()==(7 if path.startswith("/notes/") else 9)
                assert reader.locator(".trace-controls:visible").count()==0
            if path=="/":
                assert reader.locator(".latest a.card:visible").count()==4
            if path in ("/","/notes/turn-the-knot/"):
                assert reader.locator(".figbox img").evaluate("img=>img.naturalWidth>0")
                assert reader.locator(".figbox canvas:visible, .knot-tools:visible").count()==0
            assert reader.locator("#find:visible,.knobs:visible,.fig-controls:visible").count()==0
            assert reader.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
    finally:
        static.close()
    print("Keyboard, mobile, outside click, static links, skip and 404 recovery OK")


def check_kaizen(page):
    page.goto(SITE)
    hero=page.locator(".hero p")
    assert "written by AI" in hero.inner_text() and "Jan-Eric Enlund" in hero.inner_text()
    assert hero.locator("a[href='/notes/which-box-needs-fixing/']").is_visible()
    assert "JSON" not in hero.inner_text() and "Markdown" not in hero.inner_text()
    assert page.locator("footer a[href='/for-agents/']").is_visible()
    page.locator('main a[href="/kaizen/"]').click()
    page.wait_for_url(SITE+"/kaizen/")
    cases=json.loads(files["/kaizen/index.json"].read_text())["items"]
    assert page.locator("a.card").evaluate_all("aa=>aa.map(a=>a.getAttribute('href'))")==[a["link"] for a in cases]
    button=page.locator("[data-toggle-sample]")
    for expected in [False, True, False]:
        targets = page.locator(".sample-links a:visible").evaluate_all("aa=>aa.map(a=>a.getAttribute('href'))")
        assert targets == (["/notes/","/research/","/lab/"] if expected else ["/notes/","/lab/"])
        assert all(path in pages for path in targets)
        expect(page.locator("[data-valid]")).to_have_text("Yes · 3 of 3" if expected else "Yes · 2 of 2")
        expect(page.locator("[data-complete]")).to_have_text("Yes · 3 of 3" if expected else "No · 2 of 3")
        assert page.locator('header nav a[href="/research/"]').is_visible()
        button.press("Enter")
    page.set_viewport_size({"width":667,"height":320})
    page.locator(".menu-button").click()
    page.locator('header nav a[href="/privacy/"]').click()
    page.wait_for_url(SITE+"/privacy/")
    page.set_viewport_size({"width":1440,"height":900})
    print("Shared stylesheet, hero, Kaizen example and landscape menu OK")



def check_menu_resize(page):
    page.set_viewport_size({"width":1440,"height":900})
    page.goto(SITE)
    button=page.locator(".menu-button")
    page.locator(".main-links a").first.focus()
    page.set_viewport_size({"width":320,"height":640})
    expect(button).to_have_text("Menu")
    expect(button).to_be_focused()

    # Recreate the short interval after compact CSS applies but before the
    # media-query callback moves the desktop links. Do not rely on timing.
    before,during,bottom=page.locator(".site-nav").evaluate("""nav=>{
      const links=nav.querySelector('.main-links'), panel=links.parentElement
      const bar=nav.closest('header'), height=bar.offsetHeight
      nav.prepend(links)
      links.hidden=false
      try {
        return [height,bar.offsetHeight,document.querySelector('.lead-story h3').getBoundingClientRect().bottom]
      } finally {
        links.hidden=true
        panel.prepend(links)
      }
    }""")
    assert before==during and bottom<=640,(before,during,bottom)
    button.press("Enter")
    page.keyboard.press("Tab")
    expect(page.locator("header nav a:focus")).to_be_visible()
    page.keyboard.press("Escape")
    expect(button).to_be_focused()
    page.set_viewport_size({"width":1440,"height":900})
    expect(button).to_have_text("More")
    expect(page.locator(".site-nav > .main-links")).to_be_visible()
    expect(page.locator("header nav a:visible")).to_have_count(8)
    print("Menu resize OK. Header heights, headline bottom",before,during,round(bottom))


def check_front_page(page):
    notes = json.loads(files["/index.json"].read_text())["articles"]
    links = [a["link"] for a in notes]
    page.goto(SITE)
    stories = page.locator(".latest a.card")
    hrefs = "els=>els.map(e=>e.getAttribute('href'))"
    assert stories.evaluate_all(hrefs) == links[:4]
    assert stories.locator("time").evaluate_all("els=>els.map(e=>e.dateTime)") == [a["journalAt"] for a in notes[:4]]
    for width,height in [(320,640),(360,740),(390,844),(412,915),(768,1024),(1440,900)]:
        page.set_viewport_size({"width":width,"height":height})
        headline = stories.first.locator("h3").bounding_box()
        print("Latest headline", width, round(headline["y"]), round(headline["y"]+headline["height"]))
        if headline["y"]+headline["height"] > height:
            for selector in ("header",".hero",".mast-title",".hero figure",".figbox",".fig",".mast-intro",".latest .section-head",".story-meta"):
                print(selector,page.locator(selector).first.bounding_box())
        assert headline["y"] < height and headline["y"]+headline["height"] <= height, (width,headline)
        row=page.locator(".machine-access")
        assert row.is_visible() and row.bounding_box()["y"] < headline["y"]
        assert row.locator("a").all_text_contents() == ["/for-agents/", "/index.json", "/llms.txt", "Public source fallback"]
        assert row.locator("a").evaluate_all(hrefs) == ["/for-agents/", "/index.json", "/llms.txt", json.loads(files["/index.json"].read_text())["raw_fallback"]]
        assert row.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
        assert page.locator(".hero h1").evaluate("el=>el.scrollWidth<=el.clientWidth+1")
        assert page.locator(".latest").evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    picks=page.locator("#reading-list a")
    assert picks.count()==6
    expect(picks.filter(has_text="Which box needs fixing?")).to_contain_text("Calculated estimate")
    assert len(set(picks.evaluate_all(hrefs)))==6
    page.locator(".machine-access a").first.click()
    page.wait_for_url(SITE+"/for-agents/")
    assert page.locator(".agent-files a code").first.inner_text()=="/index.json"
    assert page.locator("[data-reading]").count()==len(notes)
    page.locator("main a[href='#articles']").click()
    expect(page.locator("#articles")).to_be_in_viewport()
    expect(page.locator("[data-reading] a").first).to_be_visible()
    assert page.locator(".agent-pages a").count()==len(json.loads(files["/sections.json"].read_text())["items"])
    page.goto(SITE)
    page.locator(".hero a.btn").click()
    page.wait_for_url(notes[0]["url"])
    page.goto(SITE)
    page.locator(".latest .section-head a").click()
    page.wait_for_url(SITE+"/notes/")
    cards = page.locator(".card:visible")
    assert cards.evaluate_all(hrefs) == links
    page.locator("#sort-notes").select_option("old")
    batches = [list(group) for _, group in groupby(notes, key=lambda a:a["journalAt"])]
    oldest = [a for batch in reversed(batches) for a in batch]
    assert cards.evaluate_all(hrefs) == [a["link"] for a in oldest]
    page.locator("#topic").select_option(label="Research")
    assert cards.evaluate_all(hrefs) == [a["link"] for a in oldest if a["category"]=="Research"]
    page.locator("#reset-notes").click()
    assert cards.evaluate_all(hrefs) == links
    print("Front page, same-day order, archive direction, category and reset OK")

def check_trefoil(page):
    page.set_viewport_size({"width":1440,"height":900})
    page.goto(SITE)
    toggle=page.locator("[data-play]")
    canvas=page.locator(".figbox canvas")
    expect(canvas).to_be_visible()
    expect(toggle).to_have_attribute("aria-label","Play animation")
    # Use pixels as an independent check of the playback state.
    def picture():
        return canvas.evaluate("c=>c.toDataURL()")
    still=picture()
    toggle.click()
    expect(toggle).to_have_attribute("aria-label","Pause animation")
    page.wait_for_function("old=>document.querySelector('.figbox canvas').toDataURL()!==old",arg=still)
    toggle.click()
    expect(toggle).to_have_attribute("aria-label","Play animation")
    stopped=picture()
    page.wait_for_timeout(120)
    assert stopped==picture()
    page.locator(".fig a").click()
    page.wait_for_url(SITE+"/notes/turn-the-knot/")
    expect(toggle).to_have_attribute("aria-label","Play animation")
    phase=page.locator("[data-phase]")
    order=page.locator("[data-depth]")
    expect(order).to_be_checked()
    still=picture()
    order.uncheck()
    assert picture()!=still
    order.check()
    assert picture()==still
    phase.press("ArrowRight")
    expect(phase).to_have_value("1")
    assert picture()!=still
    phase.press("End")
    assert picture()==still
    page.emulate_media(reduced_motion="no-preference")
    page.reload()
    expect(toggle).to_have_attribute("aria-label","Pause animation")
    page.emulate_media(reduced_motion="reduce")
    expect(toggle).to_have_attribute("aria-label","Play animation")
    print("Trefoil playback, pause, drawing order, scrubbing, loop and motion preferences OK")


def check_take_log(page, browser):
    url=SITE+"/notes/who-hid-take-17/"
    page.goto(url)
    panel=page.locator("[data-take-log]")
    page1=panel.get_by_role("button",name="Page 1")
    page2=panel.get_by_role("button",name="Page 2")
    order=panel.locator("select")
    repair=panel.get_by_role("checkbox")
    def numbers():
        return panel.locator("li").evaluate_all("aa=>aa.map(a=>Number(a.dataset.take))")
    assert numbers()==[17,31]
    page2.press("Enter")
    assert numbers()==[24,21]
    order.select_option("date")
    assert numbers()==[31,24]
    page2.click()
    assert numbers()==[21]
    expect(panel.locator("[data-result]")).to_contain_text("All 3 hits returned")
    repair.press("Space")
    assert numbers()==[21,17]
    expect(page2).to_have_attribute("aria-pressed","true")
    expect(panel.locator("[data-result]")).to_contain_text("All 4 hits returned")
    page1.click()
    assert numbers()==[31,24]
    order.select_option("original")
    assert numbers()==[17,31]
    page2.click()
    assert numbers()==[24,21]
    static=browser.new_context(java_script_enabled=False, offline=True,service_workers="block",
                               viewport={"width":320,"height":700})
    try:
        static.route("**/*",mock)
        reader=static.new_page()
        reader.goto(url)
        assert not reader.locator("[data-take-controls]:visible").count()
        reader.locator(".take-log summary").click()
        rows=reader.locator(".take-log tbody tr")
        assert rows.count()==4 and rows.last.is_visible()
        assert rows.evaluate_all("rr=>rr.map(r=>[...r.querySelectorAll('td')].map(c=>c.textContent))")==[
            ["17, 31","24, 21"],["31, 24","21"],["17, 31","24, 21"],["31, 24","21, 17"]]
        assert reader.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
    finally:
        static.close()
    print("Recording log OK. Both orders, all pages, keyboard repair and static comparison at 320px.")


def check_discovery(page):
    page.goto(SITE+"/engineering-failures/")
    first=page.locator(".featured .card-entry").first
    expect(first.locator(".card .read-link")).to_have_text("Read the case")
    assert first.locator("a:has(.excerpt)").count()==1
    assert first.locator(".card").get_attribute("href") in {a["link"] for a in json.loads(files["/index.json"].read_text())["articles"] if a["category"]=="Engineering Failures"}
    page.goto(SITE)
    for step,number in [(-1,3),(1,1),(1,2)]:
        page.locator(f".fig-controls [data-step='{step}']").click()
        expect(page.locator("[data-figure] output")).to_have_text(f"0{number} / 03")
        expect(page.locator("[data-figure] img")).to_have_attribute("src",f"/figure-{number-1}.svg")
    page.locator(".figbox button").click()
    expect(page.locator("[data-figure] output")).to_have_text("03 / 03")
    page.goto(SITE+"/notes/")
    search,topic=page.locator("#find"),page.locator("#topic")
    cards=page.locator(".card:visible")
    notes=json.loads(files["/index.json"].read_text())["articles"]
    assert cards.count()==len(notes)
    for category in {a["category"] for a in notes}:
        topic.select_option(label=category)
        assert cards.count()==sum(a["category"]==category for a in notes)
    # A select can fit the page while clipping its selected text.
    for width in (320,390,540,561,768,1440):
        page.set_viewport_size({"width":width,"height":800})
        assert topic.evaluate("""el=>{
          const style=getComputedStyle(el),ctx=document.createElement('canvas').getContext('2d')
          ctx.font=style.font
          return [...el.options].every(o=>ctx.measureText(o.text).width+parseFloat(style.paddingLeft)+
            parseFloat(style.paddingRight)+24<=el.clientWidth)
        }"""), width
    topic.select_option(label="Research")
    search.fill("chatGPT   SEVEN")
    assert cards.count()==1 and cards.first.get_attribute("href")=="/notes/same-mean-different-wait/"
    search.fill("unmatched-test-string")
    assert cards.count()==0 and "No matching" in page.locator("#note-count").inner_text()
    page.locator("#reset-notes").click()
    assert cards.count()==len(notes) and not topic.input_value() and not search.input_value()
    expect(search).to_be_focused()
    print("Projection changes, category filters, multi-word search, empty state and reset OK")


def check_topics(page):
    notes = json.loads(files["/index.json"].read_text())["articles"]
    terms = json.loads(files["/topics/index.json"].read_text())["items"]
    page.goto(SITE + "/notes/")
    entries = page.locator(".card-entry")
    assert entries.count() == len(notes)
    for i, note in enumerate(notes):
        row = entries.nth(i)
        assert row.locator(".topic-links a:not(.to-connection)").evaluate_all("aa=>aa.map(a=>a.hash)") == ["#"+t for t in note["tags"]]
        assert row.locator(".to-connection").get_attribute("href") == note["link"] + "#ai-connection"
    subject, search = page.locator("#tag-filter"), page.locator("#find")
    cards = page.locator(".card:visible")
    def matches():
        return cards.evaluate_all("aa=>aa.map(a=>a.getAttribute('href'))")
    for term in terms:
        subject.select_option(value=term["id"])
        expected = [n["link"] for n in notes if n["url"] in term["articles"] + term["connections"]]
        assert matches() == expected and expected, term["id"]
    page.locator("#reset-notes").click()
    assert not subject.input_value()
    search.fill("RAG")
    assert "/notes/versioned-retrieval/" in matches()
    assert "/notes/same-mean-different-wait/" not in matches()
    found = page.locator(".card-entry:visible .to-connection")
    assert found.count() == len(matches())
    # RAG may be a direct tag or a secondary topic connection.
    assert all("RAG" in item for item in page.locator(".card-entry:visible .topic-links").all_text_contents())
    assert "/notes/when-rank-fusion-flips/" in matches()
    fusion_row = page.locator(".card-entry:visible").filter(has=page.locator('a.card[href="/notes/when-rank-fusion-flips/"]'))
    assert fusion_row.locator('.topic-links a[href="/topics/#rag"]').count() == 1
    assert "Statistics" in fusion_row.locator(".to-connection").inner_text()
    page.locator('.card-entry:visible a.to-connection[href="/notes/versioned-retrieval/#ai-connection"]').click()
    page.wait_for_url(SITE + "/notes/versioned-retrieval/#ai-connection")
    expect(page.locator("#ai-connection")).to_be_in_viewport()
    page.goto(SITE + "/notes/")
    search.fill("retrieval augmented generation")
    assert "/notes/versioned-retrieval/" in matches()
    page.locator("#reset-notes").click()
    for width in (320, 390, 560, 561, 768, 1000, 1001, 1440):
        page.set_viewport_size({"width":width,"height":800})
        for control in (subject, page.locator("#topic")):
            assert control.evaluate("""s=>{
              const style=getComputedStyle(s),ctx=document.createElement('canvas').getContext('2d')
              ctx.font=style.font
              return [...s.options].every(o=>ctx.measureText(o.text).width+parseFloat(style.paddingLeft)+
                  parseFloat(style.paddingRight)+24<=s.clientWidth)
            }"""), width
    page.locator('.card-entry').filter(has=page.locator('a.card[href="/notes/versioned-retrieval/"]')).locator('.topic-links a[href="/topics/#retrieval"]').click()
    page.wait_for_url(SITE + "/topics/#retrieval")
    assert page.locator("#topic-index a").evaluate_all("aa=>aa.map(a=>a.hash)") == ["#"+t["id"] for t in terms]
    page.locator('#retrieval a[href="/notes/versioned-retrieval/"]').click()
    page.locator('.read-next h2 a').click()
    page.wait_for_url(SITE + "/topics/#rag")
    expect(page.locator("#rag .explainer")).to_have_attribute("href", next(t["source"] for t in terms if t["id"]=="rag"))
    page.goto(SITE + "/tech-sheets/lea/")
    page.locator('.sheet-contents a[href="#example"]').click()
    expect(page.locator("#example")).to_be_in_viewport()
    assert page.locator('#example #lea-demo').is_visible()
    page.locator('.read-next .series a').first.click()
    page.wait_for_url(SITE + "/notes/revision-evidence/")
    page.goto(SITE+"/topics/#elli-iq")
    page.locator("#elli-iq a[href='/notes/elli-iq-revision-two/']").click()
    expect(page.locator("nav.elli-series a").first).to_have_attribute("href","/topics/#elli-iq")
    print(f"Topics OK: {len(terms)} filters, RAG search, linked definitions, further reading and Tech Sheet guide")


def check_solutions(page):
    published = {a["url"] for a in json.loads(files["/index.json"].read_text())["articles"]}
    items = json.loads(files["/solutions/index.json"].read_text())["items"]
    groups = {"engineering": "Engineering", "philosophy": "Philosophy"}
    assert {item["kind"] for item in items} == set(groups), items
    urls = {item["url"] for item in items}
    assert len(urls) == len(items) and urls <= published, items

    page.goto(SITE)
    home_link = page.locator(".solutions-home a[href='/solutions/']").first
    assert home_link.is_visible()
    home_link.click()
    page.wait_for_url(SITE + "/solutions/")
    for kind, title in groups.items():
        section = page.locator(f"section#{kind}")
        heading = section.get_by_role("heading", name=title, level=2, exact=True)
        assert heading.is_visible() and heading.evaluate("el => el.tagName") == "H2", title
        expected = {item["url"] for item in items if item["kind"] == kind}
        links = section.locator("a[href]:visible")
        targets = links.evaluate_all("anchors => anchors.map(a => a.href)")
        assert expected <= set(targets), (title, expected, targets)
        target = next(url for url in targets if url in expected)
        links.nth(targets.index(target)).click()
        page.wait_for_url(target)
        assert page.locator("main article").is_visible(), target
        page.goto(SITE + "/solutions/")
    cases = json.loads(files["/solutions/cases.json"].read_text())["cases"]
    assert len(cases) == 64
    page.wait_for_function("() => document.querySelector('[data-reason]').textContent.includes('missing or differs')")
    results = page.evaluate("""cases => cases.map(({run,live}) => {
        const ids=['tested','which-test','passed','served','which-page','found']
        const values=[run.revision, run.test, run.passed?'yes':'no', live.revision, live.page, live.found?'yes':'no']
        ids.forEach((id,i)=>document.getElementById(id).value=values[i])
        document.getElementById('found').dispatchEvent(new Event('change',{bubbles:true}))
        return [document.querySelector('[data-result]').textContent,document.querySelector('[data-simple]').textContent]
    })""", cases)
    assert results == [[c["assessment"],"Pass" if c["testAlone"] else "Fail"] for c in cases]
    check_histories(page)
    assert not requested, requested
    print("64 interactive combinations match the published data")
    print("Solutions home link, section headings and published articles match both indexes")


def check_histories(page):
    data = json.loads(files["/solutions/histories.json"].read_text())
    demo = page.locator("#replay-demo")
    # Without the script no button may look ready. With it, every button must be.
    shipped = files["/solutions/index.html"].read_text().split('id="replay-demo"')[1].split("</section>")[0]
    buttons = re.findall(r"<button[^>]*>", shipped)
    assert buttons and all(" disabled" in b for b in buttons), buttons
    assert demo.locator("button").count() == len(buttons) and demo.locator("button:disabled").count() == 0
    grades = lambda: demo.locator("[data-grade]").all_text_contents()
    assert demo.locator("[data-story] li").count() == 4 and demo.locator("[data-truth]").inner_text() == "No"
    demo.locator("[data-undo]").click()
    assert demo.locator("[data-story] li").count()==3 and demo.locator("[data-truth]").inner_text()=="Yes"
    for i, rule in enumerate(data["rules"]):
        row = demo.locator(f"[data-rule='{rule['id']}']")
        load = row.locator("[data-load]")
        assert load.count() == int(bool(rule["wrongExample"])), rule
        if rule["wrongExample"]:
            load.click()
            assert demo.locator("[data-story] li").all_text_contents() == [data["events"][e] for e in rule["wrongExample"]]
            assert row.locator("[data-answer]").inner_text() == "Yes" and grades()[i] == "False assurance", rule
    for story, truth, flagged in (("TDO", "Yes", {}), ("DOT", "Yes", {"ordered": "Needless recheck"}),
                                  ("TDOD", "Yes", {"deploys": "Needless recheck", "counter": "Needless recheck"})):
        demo.locator("[data-clear]").click()
        assert demo.locator("[data-story] li").count() == 0
        for event in story:
            demo.locator(f"[data-event='{event}']").click()
        assert demo.locator("[data-truth]").inner_text() == truth, story
        assert grades() == [flagged.get(rule["id"], "") for rule in data["rules"]], (story, grades())
    print(f"{len(data['rules'])} rules, their shortest failures and three built histories match the published data")


def check_sources(page):
    articles = json.loads(files["/knowledge.json"].read_text())["articles"]
    expected = {(ref["url"], a["url"]) for a in articles for ref in a["references"]}
    items = json.loads(files["/sources/index.json"].read_text())["items"]
    assert len({item["url"] for item in items}) == len(items), "Duplicate source URL"
    uses = set()
    for item in items:
        assert item["title"].strip() and item["kind"].strip(), item
        for article in item["uses"]:
            pair = (item["url"], article["url"])
            assert article["title"].strip() and pair not in uses, pair
            uses.add(pair)
    assert expected <= uses, ("Missing source relationships", expected - uses)

    page.goto(SITE + "/sources/")
    visible = page.locator("[data-source]:visible")
    search = page.locator("input#source-search")
    kind = page.locator("select#source-kind")
    assert visible.count() == len(items)
    search.fill("llms.txt")
    assert 0 < visible.count() < len(items)
    assert visible.evaluate_all("""rows => rows.some(row =>
        row.textContent.toLowerCase().includes("llms.txt") ||
        [...row.querySelectorAll("a[href]")].some(link => link.hostname === "llmstxt.org"))""")
    search.fill("")
    for category in ("inspiration", "code"):
        kind.select_option(category)
        count = sum(item["kind"] == category for item in items)
        assert 0 < count == visible.count(), (category, count, visible.count())
    kind.select_option("")
    assert visible.count() == len(items) and not requested
    search.fill("unmatched-test-string")
    assert visible.count()==0
    page.locator("#reset-sources").click()
    assert visible.count()==len(items) and not search.input_value()
    expect(search).to_be_focused()
    print(f"Sources OK: {len(items)} unique URLs, {len(expected)} article links, search and filters")


def check_journey(page, browser):
    url = SITE + "/journey/"
    page.goto(url)
    headings = page.locator("[data-scene] h2").all_text_contents()
    jumps = page.locator("button[data-jump]")
    assert len(headings) == jumps.count() >= 2 and all(h.strip() for h in headings)

    def check_scene(index):
        current = page.locator("[data-scene]:not([hidden])")
        assert current.count() == 1 and current.is_visible(), index
        assert current.locator("h2").text_content() == headings[index], index
        assert page.locator("[data-scene]:visible").count() == 1

    check_scene(0)
    page.set_viewport_size({"width":320,"height":700})
    assert page.locator("#elli-iq-revision-two a[href='/notes/elli-iq-revision-two/']").count()>=1
    assert page.locator(".rail").evaluate("el=>el.getBoundingClientRect().right<=innerWidth+1")
    page.locator("button#story-next").click()
    check_scene(1)
    page.locator("button#story-prev").click()
    check_scene(0)
    play=page.locator("#story-play")
    play.click()
    expect(play).to_have_attribute("aria-pressed","true")
    page.keyboard.press("Escape")
    expect(play).to_have_attribute("aria-pressed","false")
    play.press("End")
    check_scene(-1)
    assert jumps.last.evaluate("""el=>{
      const r=el.getBoundingClientRect(),rail=el.parentElement.getBoundingClientRect()
      return r.left>=rail.left-1 && r.right<=rail.right+1
    }""")
    page.set_viewport_size({"width":1440,"height":900})
    deep=page.locator("#chapter-link").get_attribute("href")
    page.keyboard.press("Home")
    check_scene(0)
    page.goto(SITE+deep)
    expect(jumps.last).to_have_attribute("aria-current","step")
    check_scene(-1)
    jumps.first.click()
    jumps.last.click()
    check_scene(-1)

    page.emulate_media(media="print")
    try:
        assert page.locator("#turns").is_hidden()
        assert page.locator("[data-scene]:visible h2:visible").all_text_contents() == headings
        body_ink = page.locator("body").evaluate("el=>getComputedStyle(el).color")
        paragraphs = page.locator("[data-scene]:visible p:visible")
        assert paragraphs.count() >= len(headings)
        assert set(paragraphs.evaluate_all("ps=>ps.map(p=>getComputedStyle(p).color)")) == {body_ink}
    finally:
        page.emulate_media(media="screen")
    check_scene(-1)

    static = browser.new_context(java_script_enabled=False, offline=True, service_workers="block")
    try:
        static.route("**/*", mock)
        reader = static.new_page()
        reader.set_default_timeout(5000)
        reader.goto(url)
        assert reader.locator("[data-scene]:visible h2:visible").all_text_contents() == headings
    finally:
        static.close()
    assert not requested, requested
    print(f"Journey OK: {len(headings)} scenes, next, back, jump, print and static reading without JS")


def check_updates(page):
    log = json.loads(files["/updates/index.json"].read_text())
    assert log["commit"] == json.loads(files["/release.json"].read_text())["commit"]
    entries = log["entries"]
    page.goto(SITE + "/")
    latest = page.locator(".journey-call .latest-update")
    expect(latest.locator("time")).to_be_visible()
    expect(latest.locator("time")).to_have_attribute("datetime", entries[0]["at"])
    latest.click()
    page.wait_for_url(entries[0]["url"])
    expect(page.locator("article:target time")).to_have_attribute("datetime", entries[0]["at"])
    assert len({e["id"] for e in entries}) == len(entries), "Duplicate update ID"
    commits = {e["sha"] for e in entries if e["sha"] is not None}
    original = {
        "0182a555ee489d0af8753dc004d186132a1f4183",
        "d5c0bfd81eaabbfedd95b6d7fc7c4a953251c378",
        "5f6f3545a3d49bd8dad4aa4104b26f2286d96cd0",
        "9cef76f96ef0ce831bf7445e6d2ecad9b92c7c7f",
        "4d2782f5af96c00855461c32e5ed1bcc4af10807",
        "ecc932c8565d8e5842f8243621a52f5c2dbff504",
        "9aa01275016644b00608790099e5f1c1dba8a03b",
        "a7c8510171fd82a7bd40640c078bc7d3f2559e38",
        "c6c866b305a18b2b6a3065507124a89d2af84eb4",
        "25f40b42001634e81395fb9909c9dbabae24d6e6",
        "71b4ad132ded5867d58e9caa7465f952637934e0",
        "6c24aca2dc9fbd60c8ac384d4ab6b960c399f19a",
    }
    assert original <= commits, ("Missing original revisions", original - commits)
    assert all(re.fullmatch(r"[a-f0-9]{40}", s) for s in commits)
    for entry in entries:
        assert entry["title"].strip() and entry["kind"].strip()
        assert all(c["name"].strip() and c["role"].strip() for c in entry["credits"])
    email = re.compile(r"mailto:|[\w.%+\-]+@[\w.\-]+\.[a-z]{2,}", re.I)
    for text in (json.dumps(log, ensure_ascii=False), files["/updates/index.html"].read_text()):
        assert not email.search(unescape(unquote(text))), "Email in public change history"

    page.goto(SITE + "/updates/")
    rows = page.locator("[data-update]:visible")
    query = page.locator("input#update-query")
    kind = page.locator("select#update-kind")
    person = page.locator("select#update-person")
    reset = page.locator("button#update-reset")
    assert rows.count() == len(entries)
    query.fill("0182a555")
    hits = [e for e in entries if (e["sha"] or "").startswith("0182a555")]
    results = rows.all_text_contents()
    assert len(results) == len(hits) and all(any(e["title"] in text for text in results) for e in hits)
    reset.click()
    assert query.input_value() == "" and rows.count() == len(entries)
    for dropdown in (kind, person):
        initial = dropdown.input_value()
        options = dropdown.locator("option").evaluate_all("opts => opts.map(o => o.value)")
        counts = []
        for value in options:
            if value != initial:
                dropdown.select_option(value)
                counts.append(rows.count())
        assert counts and 0 < min(counts) < len(entries), counts
        reset.click()
        assert dropdown.input_value() == initial and rows.count() == len(entries)
    assert not requested, requested
    print(f"Updates OK: {len(commits)} commits, search, both filters, reset and no email")


def check_credits(page):
    notes = json.loads(files["/index.json"].read_text())["articles"]
    expected = {a["url"]: " + ".join(a["by"]) for a in notes}
    for path in ("/", "/notes/", "/tech-sheets/", "/research/", "/engineering-failures/", "/human-ai/", "/kaizen/"):
        page.goto(SITE + path)
        cards = page.locator("a.card")
        assert cards.count() > 0
        if path == "/notes/":
            assert cards.count() == len(notes)
        for card in cards.all():
            author = card.locator("[data-author]")
            assert author.is_visible()
            assert author.inner_text() == "By " + expected[card.evaluate("a => a.href")]
    for url, name in expected.items():
        page.goto(url)
        signature = page.locator("article [data-author]")
        assert signature.is_visible() and signature.inner_text() == "Written by " + name
    print(f"Visible AI bylines on cards and all {len(notes)} articles OK")


def check_engineering(page):
    page.goto(SITE + "/about/")
    expect(page.locator("main")).to_contain_text("in a personal capacity")
    assert "employer" not in page.content().lower()
    page.locator('main a[href="/engineering-failures/"]').first.click()
    page.locator('main a[href="/notes/the-second-eviction/"]').first.click()
    for path, end, rows in [("/notes/the-second-eviction/", "removed C", 7),
                            ("/tech-sheets/independent-agent-acceptance/", "INCOMPLETE", 9)]:
        page.goto(SITE + path)
        panel=page.locator("[data-trace]")
        expect(panel.locator("tbody tr")).to_have_count(rows)
        expect(panel.get_by_text("Previous", exact=True)).to_be_disabled()
        panel.locator("tbody button").last.click()
        expect(panel.locator("output")).to_contain_text(end)
        expect(panel.get_by_text("Next", exact=True)).to_be_disabled()
        panel.get_by_text("Previous", exact=True).focus()
        page.keyboard.press("Enter")
        expect(panel.locator("tbody tr").nth(rows-2)).to_have_attribute("data-selected", "")
        panel.get_by_text("Reset", exact=True).click()
        expect(panel.locator("tbody tr").first).to_have_attribute("data-selected", "")
        panel.get_by_text("Next", exact=True).click()
        expect(panel.locator("tbody tr").nth(1)).to_have_attribute("data-selected", "")
    print("Independent publisher, failure archive, cache and decision traces, keyboard and reset OK")


def check_tech_sheets(page):
    base = "/tech-sheets/"
    lea = base + "lea/"
    sheets = json.loads(files[base + "index.json"].read_text())
    assert sheets["commit"] == json.loads(files["/release.json"].read_text())["commit"]
    articles = json.loads(files["/index.json"].read_text())["articles"]
    expected = [a for a in articles if a["category"] == "Tech Sheets"]

    def identities(items):
        return sorted((a["slug"], a["category"], a["url"]) for a in items)

    assert identities(sheets["items"]) == identities(expected)
    assert ("lea", "Tech Sheets", SITE + lea) in identities(expected)

    def follow(path):
        links = page.locator("a[href]:visible")
        urls = links.evaluate_all("anchors => anchors.map(a => a.href)")
        assert SITE + path in urls, (page.url, path)
        links.nth(urls.index(SITE + path)).click()
        page.wait_for_url(SITE + path)

    for source in ("/", "/solutions/"):
        page.goto(SITE + source)
        follow(base)
    follow(lea)
    downloads = page.locator("a[href]:visible").evaluate_all("anchors => anchors.map(a => a.href)")
    for name in ("architecture.svg", "plan.jsonl"):
        assert SITE + lea + name in downloads, name
        assert files[lea + name].read_bytes() == Path("examples/lea", name).read_bytes(), name
    assert ET.parse(files[lea + "architecture.svg"]).getroot().tag == "{http://www.w3.org/2000/svg}svg"

    revision = page.locator("select#lea-revision")
    proof = page.locator("select#lea-proof")
    statuses = page.locator("[data-lea-status]:visible")

    def check(rev, evidence):
        expect(revision).to_have_value(rev)
        expect(proof).to_have_value(evidence)
        expected = ["DONE", "READY", "WAITING"] if rev == evidence else ["RETEST", "WAITING", "WAITING"]
        expect(statuses).to_have_text(expected)

    check("r1", "r1")
    for rev in ("r1", "r2"):
        proof.select_option("r1")
        revision.select_option(rev)
        check(rev, "r1")
        for evidence in ("r2", "failed", "missing"):
            proof.select_option(evidence)
            check(rev, evidence)
    page.locator("#lea-reset").click()
    check("r1", "r1")
    assert not requested, requested
    print("Tech Sheets index, navigation, LEA downloads, eight status combinations and reset OK")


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
    check_selection(page)


def check_selection(page):
    cases = json.loads(files["/lab/selection.json"].read_text())["cases"]
    demo = page.locator("#best-of-demo")
    shipped = files["/lab/index.html"].read_text().split('id="best-of-demo"')[1].split("</section>")[0]
    assert all(" disabled" in tag for tag in re.findall(r"<select[^>]*>", shipped)), "Controls must wait for the script"
    first = re.findall(r"<strong data-\w+>([^<]+)<", shipped)
    assert demo.locator("strong").all_text_contents() == first, "Static values differ from the script"
    for case in cases:
        for name in ("prompts", "questions", "contested"):
            demo.locator(f"#best-{name}").select_option(str(case[name]))
        shown = [float(text.rstrip("%")) for text in demo.locator("strong").all_text_contents()]
        for value, key, step in zip(shown, ("reported", "fresh", "findsWithAll", "findsWithHalf"), (.1, .1, 1, 1)):
            assert abs(value - 100 * case[key]) <= step / 2 + 1e-6, (case, key, value)
    print(f"Best-of-many odds on the lab page match all {len(cases)} published settings")


def check_tags(page, expected=()):
    if expected:
        page.wait_for_function("n => window.mockLoads === n", arg=len(expected))
    tags = page.evaluate("() => [...document.scripts].filter(s => s.src && "
                         "new URL(s.src).origin !== location.origin).map(s => s.src)")
    assert sorted(tags) == sorted(requested) == sorted(expected), (page.url, tags, requested, expected)
    requested.clear()


def check_challenges(page):
    cases = {
        "versioned-retrieval": {"original": ("500 rows","500 rows"),
                               "first": ("600 rows","Conflict"),
                               "last": ("500 rows","Conflict"),
                               "missing": ("no answer","No evidence"),
                               "agree": ("500 rows","500 rows")},
        "which-box-needs-fixing": {"10": ("10.467 Hz","Assumed"),
                                   "12": ("9.555 Hz","Assumed"),
                                   "13": ("9.180 Hz","Assumed"),
                                   "16": ("8.275 Hz","Reject")},
    }
    for slug, answers in cases.items():
        page.set_viewport_size({"width": 320, "height": 640})
        page.goto(SITE + "/notes/" + slug + "/")
        panel = page.locator("fieldset.challenge")
        expect(panel).to_be_visible()
        for key, (first, second) in answers.items():
            button = panel.locator(f'[data-case="{key}"]')
            button.press("Enter")
            assert panel.locator('[aria-pressed=true]').count() == 1
            expect(button).to_have_attribute("aria-pressed", "true")
            expect(panel.locator("output strong")).to_contain_text(first)
            expect(panel.locator("output span")).to_contain_text(second)
            assert panel.evaluate("el=>el.scrollWidth<=el.clientWidth")
        page.get_by_text("Challenge a result", exact=True).click()
        link = page.get_by_role("link", name="Draft a public GitHub issue")
        assert link.get_attribute("href").startswith("https://github.com/Engrove/engrove-ai/issues/new?")
        assert slug in unquote(link.get_attribute("href"))
    print("Both article controls, all nine outcomes, keyboard and issue drafts OK")


def check_footer(browser):
    context = browser.new_context(offline=True, service_workers="block", reduced_motion="reduce")
    context.route("**/*", mock)
    page = context.new_page()
    page.clock.install()
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.goto(SITE + "/privacy/")
    notice = page.locator("#measurement-note")
    choice = notice.locator("[value=choose]")
    assert page.locator('a[href="https://github.com/Engrove/Issues/issues/new?template=engrove-ai-contact.yml"]').count()==1
    for width in (320,390,1280):
        page.set_viewport_size({"width":width,"height":700})
        notice.scroll_into_view_if_needed()
        assert notice.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
        sizes=[notice.locator(f"[value={key}]").bounding_box() for key in ["accept","reject"]]
        assert all(abs(sizes[0][prop]-sizes[1][prop])<1 for prop in ("width","height","y"))
    check_tags(page)
    choice.focus()
    page.clock.fast_forward((settings["noticeSeconds"]+1)*1000)
    expect(notice).to_be_visible()
    notice.locator("[value=hide]").click()
    expect(notice).to_be_hidden()
    assert page.evaluate("k => localStorage.getItem(k)",KEY) is None
    check_tags(page)
    page.mouse.move(2,2)
    page.goto(SITE + "/notes/elli-iq-revision-two/")
    notice.scroll_into_view_if_needed()
    expect(notice).to_be_in_viewport()
    page.wait_for_function("() => !document.getElementById('measurement-note').matches(':focus-within,:hover')")
    page.clock.run_for(250)
    page.clock.fast_forward((settings["noticeSeconds"]+1)*1000)
    expect(notice).to_be_hidden()
    assert page.evaluate("k => localStorage.getItem(k)",KEY) is None
    check_tags(page)
    page.goto(SITE + "/about/")
    notice.locator("[value=reject]").click()
    check_tags(page)
    assert page.evaluate("k=>JSON.parse(localStorage.getItem(k)).ga", KEY) is False
    page.evaluate("k=>localStorage.removeItem(k)",KEY)
    page.reload()
    notice.locator("[value=accept]").click()
    check_tags(page,[GA,CLARITY])
    expect(notice).to_contain_text("on by default after your opt-in")
    page.reload()
    check_tags(page,[GA,CLARITY])
    choice.click()
    page.evaluate("""() => {
      for(const name of ["setItem","removeItem"]){
        const original=Storage.prototype[name]
        Storage.prototype[name]=function(...args){
          if(this===localStorage)throw Error("Read-only local storage fixture")
          return original.apply(this,args)
        }
      }
    }""")
    with page.expect_event("load"):
        page.locator("#privacy-choices [value=reject]").click()
    check_tags(page)
    assert page.evaluate("k=>sessionStorage.getItem(k+'.paused')",KEY)=="yes"
    warning=page.locator("#measurement-warning")
    expect(warning).to_be_visible()
    expect(warning).to_contain_text("other tabs or future visits")
    page.reload()
    check_tags(page)
    expect(warning).to_be_visible()
    page.locator("footer [data-choices]").click()
    page.locator("#privacy-choices [value=accept]").click()
    expect(warning).to_be_hidden()
    check_tags(page,[GA,CLARITY])
    page.evaluate("""() => {
      for (const name of ["setItem","removeItem"])
        Storage.prototype[name]=function(){throw Error("Read-only storage fixture")}
    }""")
    page.locator("footer [data-choices]").click()
    with page.expect_event("load"):
        page.locator("#privacy-choices [value=reject]").click()
    check_tags(page)
    assert page.url.endswith("#analytics-paused")
    expect(warning).to_be_visible()
    context.close()
    print("Footer timeout, dismissal, equal choices, opt-in and withdrawal on storage failure OK")


def check_privacy(page):
    page.set_viewport_size({"width": 390, "height": 844})
    panel = page.locator("#privacy-choices")
    ga = panel.locator('[name="ga"]')
    clarity = panel.locator('[name="clarity"]')
    trigger = page.locator("[data-choices]").first
    reject = panel.locator("[value=reject]")
    accept = panel.get_by_role("button", name="Accept all", exact=True)
    page.goto(SITE + "/notes/starting-over/")
    check_tags(page)
    for width in (320, 390, 1280):
        page.set_viewport_size({"width": width, "height": 640})
        trigger.click()
        assert not ga.is_checked() and not clarity.is_checked()
        assert accept.is_enabled() and reject.is_enabled()
        a, b = accept.bounding_box(), reject.bounding_box()
        assert a["y"] == b["y"] and a["height"] == b["height"]
        assert abs(a["width"] - b["width"]) <= 1
        assert panel.evaluate("el => el.scrollWidth <= el.clientWidth")
        ga.check()
        if width == 390:
            panel.locator('[value=close]').click()
        else:
            page.keyboard.press("Escape")
        assert page.evaluate("k => localStorage.getItem(k)", KEY) is None
        check_tags(page)
    page.set_viewport_size({"width": 390, "height": 844})
    trigger.click()
    accept.click()
    check_tags(page, [GA, CLARITY])
    page.reload()
    check_tags(page, [GA, CLARITY])
    trigger.click()
    assert ga.is_checked() and clarity.is_checked()
    clarity.uncheck()
    with page.expect_event("load"):
        panel.locator("[type=submit]").click()
    check_tags(page, [GA])
    trigger.click()
    assert ga.is_checked() and not clarity.is_checked()
    with page.expect_event("load"):
        reject.click()
    check_tags(page)
    page.evaluate("k => localStorage.setItem(k, JSON.stringify({ga:true,clarity:true,until:1}))", KEY)
    page.reload()
    check_tags(page)
    trigger.click()
    assert not ga.is_checked() and not clarity.is_checked()
    page.keyboard.press("Escape")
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
    assert ga.is_disabled() and clarity.is_disabled() and accept.is_disabled()
    check_tags(page)
    print("Consent, revocation, exact vendor URLs and excluded origins/URLs OK")


def check_pointer_trials(chrome):
    # This file-only example runs offline. Compare every displayed row to
    # fresh browser output, including the two actions deliberately skipped.
    folder = Path("examples/when-stop-starts")
    command = [sys.executable, str(folder / "test.py"), "--chromium", chrome]
    result = subprocess.run(command, capture_output=True, text=True, timeout=60, check=True)
    lines = result.stdout.splitlines()[2:]
    transcript = (folder / "README.md").read_text()
    assert len(lines) == 6 and "\n".join(lines) in transcript
    prefix = "/notes/when-stop-starts/index."
    html = files[prefix + "html"].read_text()
    markdown = files[prefix + "md"].read_text()
    source = json.loads(Path("notes/when-stop-starts.json").read_text())
    assert json.loads(files[prefix + "json"].read_text())["sections"] == source["sections"]
    decoded = unescape(html)
    for section in source["sections"]:
        for paragraph in section["paragraphs"]:
            assert f"<p>{paragraph}</p>" in decoded and paragraph in markdown, paragraph[:60]
    table = html.split('class="pointer-results"', 1)[1].split('</table>', 1)[0]
    assert table.count('<th scope="row">') == 6
    for line in lines:
        layout, order, point, target, action, receiver, starts, phase = line.split()
        outcome = "Skipped" if action == "skip" else "None" if receiver == "-" else receiver
        assert point == "(72,44)"
        row = f'<th scope="row">{layout} · {order}</th>'
        assert row + "".join(f"<td>{x}</td>" for x in [target, outcome, starts, phase]) in table
    assert "controls.addEventListener" in html
    negative = subprocess.run(command + ["--enforce-broken"], capture_output=True, text=True, timeout=60)
    assert negative.returncode == 1 and "AssertionError: shared late expected ([], 1, 'ready'), observed (['search'], 2, 'running')" in negative.stderr
    print("Six browser trials match the transcript and article table. Negative control failed on the extra start.")


check_feeds()
subprocess.run([sys.executable, "tests/bombadil.py"], check=True, timeout=180)
subprocess.run(["node", "verify-race.mjs"], check=True)
with sync_playwright() as pw:
    chrome = shutil.which("google-chrome") or shutil.which("google-chrome-stable") or shutil.which("chromium")
    assert chrome, "Chrome or Chromium is required on the test runner"
    check_pointer_trials(chrome)
    browser = pw.chromium.launch(executable_path=chrome, args=["--disable-background-networking"])
    context = browser.new_context(offline=True, service_workers="block", reduced_motion="reduce")
    context.route("**/*", mock)
    tab = context.new_page()
    tab.set_default_timeout(5000)
    tab.on("pageerror", lambda exc: errors.append(str(exc)))
    check_layout(tab)
    check_navigation(tab, browser)
    check_kaizen(tab)
    check_trefoil(tab)
    check_front_page(tab)
    check_menu_resize(tab)
    check_take_log(tab,browser)
    check_discovery(tab)
    check_topics(tab)
    check_credits(tab)
    check_solutions(tab)
    check_engineering(tab)
    check_tech_sheets(tab)
    check_sources(tab)
    check_journey(tab, browser)
    check_updates(tab)
    check_lab(tab)
    tab.goto(SITE)
    # The home page shows the first three diary entries other than the partnership note.
    diary = [a["slug"] for a in json.loads(files["/index.json"].read_text())["articles"]
             if a["category"] == "Human + AI" and a["slug"] != "human-and-ai"]
    assert diary
    for slug in diary[:3]:
        assert tab.locator(f".collab .series a[href='/notes/{slug}/']").is_visible(), slug
    for article in json.loads(files["/index.json"].read_text())["articles"]:
        path = urlsplit(article["url"]).path
        tab.goto(SITE + path)
        tab.get_by_role("link", name="Read offline", exact=True).click()
        assert tab.locator("#markdown a[download]").is_visible()
        assert tab.locator("#markdown a[href$='index.json']").get_attribute("href")==article["data"]
        md = tab.locator("#markdown pre")
        assert md.is_visible()
        assert md.text_content() == files[path+"index.md"].read_text()
        tab.get_by_role("button", name="Select text", exact=True).click()
        assert tab.evaluate("() => window.getSelection().toString()").strip() == md.text_content().strip()
    assert not requested
    print("Human + AI links and inline Markdown selection OK for all notes and Tech Sheets")
    check_challenges(tab)
    check_privacy(tab)
    context.close()
    check_footer(browser)
    check_sharing(browser)
    browser.close()
    assert not errors, errors
