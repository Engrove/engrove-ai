"""A controlled finish between choosing a mouse position and clicking there."""

from argparse import ArgumentParser
from pathlib import Path

from playwright.sync_api import sync_playwright

DEMO = Path(__file__).with_name("demo.html").resolve().as_uri()


def check(condition, message):
    if not condition:
        raise AssertionError(message)


def trial(page, layout, order):
    page.goto(f"{DEMO}?layout={layout}")
    page.get_by_role("button", name="Search", exact=True).click()
    stop = page.locator("#stop")
    box = stop.bounding_box()
    check(box and stop.is_enabled(), "Missing active Stop")
    x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
    # Observe delivery independently of the test runner's decision to send.
    page.evaluate("""() => {
        window.deliveries = []
        for (const kind of ['pointerdown', 'pointerup', 'click']) {
            window.addEventListener(kind, e => {
                window.deliveries.push([e.type, e.target.id, e.clientX, e.clientY])
            }, true)
        }
    }""")
    page.mouse.move(x, y)

    def under_pointer():
        return page.evaluate("([x, y]) => document.elementFromPoint(x, y).id", [x, y])

    check(under_pointer() == "stop", "Pointer missed Stop before completion")
    before = page.evaluate("snapshot()")
    check(before == dict(phase="running", starts=1, clicks=["search"]), before)

    if order != "early":
        page.keyboard.press("f")
        check(page.evaluate("snapshot().phase") == "ready", "Missing completion")

    # Rechecking availability can skip the very click under investigation.
    send = order != "recheck" or (stop.is_visible() and stop.is_enabled())
    target = under_pointer()
    if send:
        page.mouse.click(x, y)
    if order == "early":
        page.keyboard.press("f")

    after = page.evaluate("snapshot()")
    received = after["clicks"][len(before["clicks"]):]
    print(layout, order, f"({x:g},{y:g})", target, "click" if send else "skip",
          ",".join(received) or "-", after["starts"], after["phase"])
    check(send == (order != "recheck"), "Unexpected pointer action")
    check(target == ("search" if layout == "shared" and order != "early" else "stop"),
          "Unexpected target at the original point")
    events = page.evaluate("window.deliveries")
    expected = [[name, target, x, y] for name in ("pointerdown", "pointerup")] if send else []
    expected += [["click", button, x, y] for button in received]
    check(events == expected, f"{layout} {order} pointer delivery changed: {events}")
    if layout == "shared" and order == "late":
        check(under_pointer() == "stop", "Expected Stop back at the point after Search")
    return received, after["starts"], after["phase"]


def main():
    parser = ArgumentParser()
    parser.add_argument("--chromium", help="Use an existing Chromium executable")
    parser.add_argument("--enforce-broken", action="store_true",
                        help="Require safe late clicks even in the deliberately broken layout")
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium)
        page = browser.new_page(viewport={"width": 640, "height": 480}, offline=True)
        page.set_default_timeout(5000)
        print("Chromium", browser.version)
        print("layout order point target action receiver starts phase")
        for layout in ("shared", "fixed"):
            for order in ("early", "late", "recheck"):
                result = trial(page, layout, order)
                expected = (["stop"], 1, "stopped") if order == "early" else ([], 1, "ready")
                if layout == "shared" and order == "late" and not args.enforce_broken:
                    expected = (["search"], 2, "running")
                check(result == expected, f"{layout} {order} expected {expected}, observed {result}")
        browser.close()


if __name__ == "__main__":
    main()
