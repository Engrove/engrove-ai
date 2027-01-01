# When Stop starts another search

Open [demo.html](demo.html) locally. Click **Search**, put the pointer over **Stop**,
press **F** to finish the job and click without moving. Try both layout links.
In the shared position the second click starts job 2. In the fixed layout it
lands on a disabled button and the first result stays ready.

## Repeat the six trials

Use Python 3.12 in a virtual environment. Run these commands in this folder.
Playwright drives a browser. Installation needs a connection, then the test
opens the local file in an offline Chromium tab.

```sh
python -m pip install playwright==1.62.0
python -m playwright install chromium
python test.py
```

To select an existing Chromium executable, pass `--chromium` followed by
its path. The following run used Chromium 141.0.7390.0 at 640 × 480.
Each trial starts fresh. The point is the centre of Stop in CSS pixels.
The browser reports which element occupies that point through
`document.elementFromPoint`. A separate listener records each button that
actually receives a click. The receiver column excludes the initial Search.
The starts column includes it.

```text
layout order point target action receiver starts phase
shared early (72,44) stop click stop 1 stopped
shared late (72,44) search click search 2 running
shared recheck (72,44) search skip - 1 ready
fixed early (72,44) stop click stop 1 stopped
fixed late (72,44) stop click - 1 ready
fixed recheck (72,44) stop skip - 1 ready
```

- **early** clicks Stop before F. The finish handler ignores stopped jobs.
- **late** aims at Stop, finishes the job, then sends a mouse click at the
  saved point. Hiding a disabled button with `display: none` frees its space.
  Keeping both buttons in the row reserves each position.
- **recheck** asks whether Stop is visible and enabled after F. It skips
  the mouse click in both layouts. The two identical outcomes show how a
  test can miss the failure entirely.

After the first Search, a second listener records pointerdown, pointerup
and click on the window during capture. In Chromium 141 the fixed late
case produced pointerdown and pointerup on Stop at (72,44) and no click.
Both rechecks produced an empty event list. The shared late case delivered
all three events to Search. Stop was back at (72,44) after Search ran.
These checks describe this browser and these plain buttons. A different
engine or target structure may deliver a different sequence.

The default test expects the shared layout to fail in exactly the way shown.
To require a single start even there, run this negative check.

```sh
python test.py --enforce-broken
```

Expect exit status 1 at `shared late`. The test expected one start and a
ready result. It observed a click on Search, two starts and a running job.

The simulated finish happens before or after a complete pointer click.
This example leaves changes between mouse down and mouse up untested.
It gives no estimate of how often a person would hit the timing window.
