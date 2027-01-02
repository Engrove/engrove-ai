"""Property checks for the built site. Run from the repository root on Linux x64."""
from collections import Counter
import hashlib
import json
import os
import re
from pathlib import Path
import subprocess
import tarfile
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

# npm's published 0.9.0 tarball, pinned independently of the registry response.
URL = "https://registry.npmjs.org/@antithesishq/bombadil/-/bombadil-0.9.0.tgz"
DIGEST = "b3ea9ad9f00b72425ee88ba3b44f629a019c51b36be793cfa4fa7266cb57d1f2"


def binary(folder):
    archive = os.getenv("BOMBADIL_TARBALL")
    if not archive:
        subprocess.run(["npm", "pack", "--ignore-scripts", "--silent", URL],
                       cwd=folder, check=True, timeout=90)
        archive = next(folder.glob("*.tgz"))
    if hashlib.sha256(Path(archive).read_bytes()).hexdigest() != DIGEST:
        raise ValueError("Unexpected Bombadil package")
    exe = folder / "bombadil"
    with tarfile.open(archive) as tar:
        exe.write_bytes(tar.extractfile("package/binaries/bombadil-linux-x64").read())
    exe.chmod(0o700)
    return exe


# Local stand-ins for the origin and both remote scripts. The production
# URLs, exclusions and persisted choices are checked separately in ui-test.py.
def fixture():
    js = Path("dist/privacy.js").read_text()
    for before, after in [
        ("location.origin === 'https://' + domain", "location.hostname === '127.0.0.1'"),
        ("'https://www.googletagmanager.com/gtag/js?id=' + ga + '&l=engroveAILayer'", "'/ga'"),
        ("'https://www.clarity.ms/tag/' + clarity", "'/clarity'"),
    ]:
        if js.count(before) != 1:
            raise ValueError("Update the local fixture for the current script")
        js = js.replace(before, after)
    html = """<!doctype html><meta charset="utf-8"><title>Consent test</title>
    <link rel="stylesheet" href="/stylesheet.css"><button data-choices>Privacy choices</button>
    <footer><aside id="measurement-note" hidden></aside></footer>
    <button data-fresh>Fresh visit</button>
    <script src="/observe.js"></script><script src="/privacy.js" data-ga="G-TEST" data-clarity="test" data-notice-seconds="__TTL__"></script>"""
    html = html.replace("__TTL__", str(json.loads(Path("settings.json").read_text())["noticeSeconds"]))
    observer = """
    sessionStorage.removeItem('waiting')
    document.addEventListener('click',e=>{
      const el=e.target
      if(!el.matches('button,input'))return
      if(el.hasAttribute('data-fresh')){
        localStorage.removeItem('engroveai.privacy.v1')
        sessionStorage.removeItem('expected')
        sessionStorage.waiting='reload'
        location.reload()
        return
      }
      const fromFooter=!!el.closest('#measurement-note')
      const action=el.name || el.value || (el.type==='submit' && el.form ? 'save':'open')
      const seen=new Set(JSON.parse(sessionStorage.seen||'[]'))
      seen.add(fromFooter?'footer-'+action:action)
      sessionStorage.seen=JSON.stringify([...seen])
      if(!['accept','reject','save'].includes(action))return
      const old=JSON.parse(sessionStorage.expected||'[false,false]')
      const expected=[...document.querySelectorAll('dialog input')].map(box=>
        action==='save'?box.checked:action==='accept')
      sessionStorage.expected=JSON.stringify(expected)
      // A withdrawal reloads the document. Check the first settled state there.
      if(old.some((v,i)=>v&&!expected[i]))sessionStorage.waiting='reload'
    },true)
    """
    return {"/": ("text/html", html), "/privacy.js": ("text/javascript", js),
            "/observe.js": ("text/javascript", observer),
            "/stylesheet.css": ("text/css", Path("dist/stylesheet.css").read_text()),
            "/ga": ("text/javascript", ""), "/clarity": ("text/javascript", ""),
            "/favicon.ico": ("image/x-icon", "")}


def run(exe, folder, files, spec):
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path not in files:
                self.send_error(404)
                return
            mime, data = files[self.path]
            self.send_response(200)
            self.send_header("Content-Type", mime+"; charset=utf-8")
            self.send_header("Content-Security-Policy", "default-src 'self'; connect-src 'none'")
            self.end_headers()
            self.wfile.write(data.encode())

        def log_message(self, *args):
            pass

    # A cold browser can exhaust the time limit while waiting for its driver.
    # Only an empty, otherwise successful trace may be started again. A
    # violation, tool error or incomplete set of actions still fails the job.
    for attempt in (1, 2):
        trace = folder / f"{spec}-{attempt}.bin"
        rows = explore(exe, spec, trace, Handler)
        if rows:
            return rows
        if attempt == 1:
            print(f"Bombadil {spec}: no recorded states, restarting the browser once", flush=True)
    raise AssertionError(f"Bombadil {spec}: no recorded states in either attempt")


def explore(exe, spec, trace, handler):
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            outcome = subprocess.run([exe, "browser", "test", f"http://127.0.0.1:{server.server_port}/",
                            "tests/"+spec+".ts", "--headless", "--no-screenshots",
                            "--chrome-grant-permissions", "local-network-access",
                            "--exit-on-violation", "--time-limit", "20s", "--height", "940",
                            "--output-path", trace], stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                            text=True, timeout=55)
            if outcome.returncode:
                raise subprocess.CalledProcessError(outcome.returncode, "Bombadil "+spec, output=outcome.stdout)
        finally:
            server.shutdown()
    lines = subprocess.check_output([exe, "trace", "--json", trace], text=True, timeout=30)
    return [r for r in map(json.loads, lines.splitlines()) if "metadata" in r]


def article_fixture():
    # Keep both real, generated controls above the fold. Use only assets
    # referenced by this edition. The full pages are checked in ui-test.py.
    panels = []
    for slug in ("versioned-retrieval", "which-box-needs-fixing"):
        article = Path("dist/notes", slug, "index.html").read_text()
        panels.append(re.search(r'<fieldset class="challenge".*?</fieldset>', article, re.S)[0])
    disclosure = re.search(r'<details class="md-reader"><summary>Challenge a result</summary>.*?</details>', article, re.S)[0]
    observer = """
    document.addEventListener('click',e=>{
      if(e.target.matches('summary')){
        document.body.dataset.expanded=String(!e.target.parentElement.open)
        return
      }
      if(!e.target.dataset.case)return
      const seen=new Set(JSON.parse(document.body.dataset.seen||'[]'))
      seen.add(e.target.dataset.case)
      document.body.dataset.seen=JSON.stringify([...seen])
    },true)
    """
    scripts = {"/"+p.relative_to("dist").as_posix(): ("text/javascript",p.read_text())
               for name in ("challenges.js", "experiment.js")
               for p in Path("dist/static").glob("*/"+name)}
    url = next(path for path in scripts if path.endswith("/challenges.js"))
    page = f"""<!doctype html><meta charset="utf-8"><title>Trial check</title>
    <link rel="stylesheet" href="/stylesheet.css"><main>{"".join(panels)}{disclosure}</main>
    <script src="/observe.js"></script><script type="module" src="{url}"></script>"""
    return {**scripts, "/": ("text/html",page), "/observe.js": ("text/javascript",observer),
            "/stylesheet.css": ("text/css", Path("dist/stylesheet.css").read_text()),
            "/favicon.ico": ("image/x-icon","")}


def workbench_fixture(slug):
    html = Path('dist/tech-sheets', slug, 'index.html').read_text()
    trace = re.search(r'<div class="trace" .*?</table></div></div>', html, re.S)[0]
    script = re.search(r'src="(/static/[a-f0-9]+/workbench.js)"', html)[1]
    page = f'''<!doctype html><meta charset="utf-8"><title>Trace test</title>
    <link rel="stylesheet" href="/stylesheet.css"><main>{trace}</main>
    <script src="/observe.js"></script><script type="module" src="{script}"></script>'''
    observer = '''
    document.addEventListener('click',e=>{
      const b=e.target.closest('button')
      if(!b)return
      const step=b.dataset.step
      const state=document.body.dataset
      const target=step===undefined?[...document.querySelectorAll('tbody button')].indexOf(b):
        step==='0'?0:Number(state.expected||0)+Number(step)
      state.expected=String(target)
      const seen=new Set(JSON.parse(state.seen||'[]'))
      seen.add(step===undefined?'row'+target:'step'+step)
      state.seen=JSON.stringify([...seen])
    },true)
    '''
    return {'/':('text/html',page),'/observe.js':('text/javascript',observer),
            script:('text/javascript',Path('dist'+script).read_text()),
            '/stylesheet.css':('text/css',Path('dist/stylesheet.css').read_text()),
            '/favicon.ico':('image/x-icon','')}


def check_bench(exe, folder, slug, size):
    out = folder / slug
    out.mkdir()
    rows = run(exe, out, workbench_fixture(slug), 'workbench')
    states = [shot['value'] for row in rows for shot in row['metadata'].get('snapshots', [])
              if shot.get('name') == 'bench' and shot['value']['ready']]
    controls = {'step1','step-1','step0'} | {'row'+str(i) for i in range(size)}
    if not states or set(states[-1]['seen']) != controls or {s['current'] for s in states} != set(range(size)):
        raise AssertionError('Incomplete trace for '+slug)
    print(f'Bombadil 0.9.0 {slug}: {len(states)} states, {len(controls)} controls exercised')


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        exe = binary(folder)
        rows = run(exe, folder, fixture(), "consent")
        settled = [dict(snapshot["value"], step=row["index"]) for row in rows
                   for snapshot in row["metadata"].get("snapshots", [])
                   if snapshot.get("name") == "observed" and snapshot["value"]["ready"]]
        coverage = {"open", "accept", "reject", "close", "save", "ga", "clarity",
                    "footer-accept", "footer-reject", "footer-choose", "footer-hide"}
        missing = coverage.difference(*(v["seen"] for v in settled))
        outcomes = {tuple(v["stored"]) for v in settled}
        if (missing or not settled or rows[-1]["index"] - settled[-1]["step"] > 3
                or not {(False, False), (True, True)}.issubset(outcomes)):
            raise AssertionError(f"Unverified consent actions or pending withdrawal: {missing}")
        for v in settled:
            if not v["expected"] == v["active"] == v["stored"]:
                raise AssertionError("Unexpected consent state")
        print(f"Bombadil 0.9.0 consent: {len(rows)} states, {len(settled)} settled, "
              f"all {len(coverage)} controls exercised, stored states",
              Counter(tuple(v["stored"]) for v in settled))

        broken = fixture()
        mime, js = broken['/privacy.js']
        original = 'localStorage.setItem(key, JSON.stringify(p))'
        assert js.count(original) == 1
        broken['/privacy.js'] = (mime, js.replace(original, 'void p'))
        negative = folder / 'negative'
        negative.mkdir()
        try:
            run(exe, negative, broken, "consent")
        except subprocess.CalledProcessError as error:
            if "onlyExplicitChoices was violated" not in error.output:
                raise AssertionError(error.output[-1500:]) from error
            print("Bombadil detected missing consent storage in a disposable copy")
        else:
            raise AssertionError("Bombadil missed a broken save")

        rows = run(exe, folder, article_fixture(), "articles")
        states = [shot["value"] for row in rows for shot in row["metadata"].get("snapshots", [])
                  if shot.get("name") == "trials" and len(shot["value"]["picked"]) == 2]
        required = {"original", "first", "last", "agree", "missing", "10", "12", "13", "16"}
        clicks = {key for state in states for key in state["seen"]}
        picked = {item["keys"][0] for state in states for item in state["picked"]}
        if clicks != required or picked != required:
            raise AssertionError(f"Unverified article controls: {required-clicks}, {required-picked}")
        if {s["expanded"] for s in states if s["toggled"]} != {False, True}:
            raise AssertionError("Disclosure must open and close")
        print(f"Bombadil 0.9.0 articles: {len(states)} states, {len(clicks)} cases and feedback disclosure exercised")

        check_bench(exe, folder, 'retain-the-cabinet-between-edits', 7)
        check_bench(exe, folder, 'independent-agent-acceptance', 9)
