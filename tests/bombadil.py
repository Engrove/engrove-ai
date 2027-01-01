"""Property checks for the built site. Run from the repository root on Linux x64."""
from collections import Counter
import hashlib
import json
import os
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
    <script src="/observe.js"></script><script src="/privacy.js" data-ga="G-TEST" data-clarity="test"></script>"""
    observer = """
    sessionStorage.removeItem('waiting')
    document.addEventListener('click',e=>{
      const el=e.target
      if(!el.matches('button,input'))return
      const action=el.name || el.value || (el.type==='submit' && el.form ? 'save':'open')
      const seen=new Set(JSON.parse(sessionStorage.seen||'[]'))
      seen.add(action)
      sessionStorage.seen=JSON.stringify([...seen])
      if(!['accept','reject','save'].includes(action))return
      const old=JSON.parse(sessionStorage.expected||'[false,false]')
      const expected=[...el.form.querySelectorAll('input')].map(box=>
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

    trace = folder / (spec+".bin")
    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            subprocess.run([exe, "browser", "test", f"http://127.0.0.1:{server.server_port}/",
                            "tests/"+spec+".ts", "--headless", "--no-screenshots",
                            "--chrome-grant-permissions", "local-network-access",
                            "--exit-on-violation", "--time-limit", "12s", "--height", "940",
                            "--output-path", trace], check=True, timeout=55)
        finally:
            server.shutdown()
    lines = subprocess.check_output([exe, "trace", "--json", trace], text=True, timeout=30)
    return [r for r in map(json.loads, lines.splitlines()) if "metadata" in r]


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        exe = binary(folder)
        rows = run(exe, folder, fixture(), "consent")
        settled = [dict(snapshot["value"], step=row["index"]) for row in rows
                   for snapshot in row["metadata"].get("snapshots", [])
                   if snapshot.get("name") == "observed" and snapshot["value"]["ready"]]
        coverage = {"open", "accept", "reject", "close", "save", "ga", "clarity"}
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
