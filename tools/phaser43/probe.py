"""Serve only the isolated scene and two pinned official ESM files on loopback."""
import argparse
import hashlib
import json
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
import subprocess
import time

HERE = Path(__file__).resolve().parent
DIGESTS = {
    "phaser3.js": "9327deb5e2f7d382cd054842f641fd504b9a784a730a2bdb94ea63516790ead1",
    "phaser4.js": "5d4b22d425d03eca0dddca625c1eaf064e0fc531b988f915f8f2ffe485bc98b3",
}


def files(directory):
    data = {"/" + name: (HERE / name).read_bytes() for name in ["index.html", "scene.js"]}
    for name, digest in DIGESTS.items():
        raw = (directory / name).read_bytes()
        if hashlib.sha256(raw).hexdigest() != digest:
            raise ValueError("Unexpected engine bytes: " + name)
        data["/" + name] = raw
    return data


class Probe(BaseHTTPRequestHandler):
    def do_GET(self):
        path = self.path.split("?")[0]
        if path not in self.server.files:
            return self.send_error(404)
        raw = self.server.files[path]
        self.send_response(200)
        self.send_header("Content-Type", "text/javascript" if path.endswith(".js") else "text/html")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_POST(self):
        if self.path != "/result":
            return self.send_error(404)
        length = int(self.headers.get("Content-Length", "0"))
        if not 0 < length <= 16384:
            return self.send_error(400)
        self.server.result = json.loads(self.rfile.read(length))
        self.send_response(204)
        self.end_headers()


def check(row, version):
    if row.get("version") != {"3": "3.90.0", "4": "4.3.0"}[version] or not row.get("pass"):
        raise RuntimeError(row)
    if row["matter"][3] > 0.001 or row["n"] != 120:
        raise RuntimeError(row)
    if version == "4":
        for hz60, hz120 in row["camera"]:
            if abs(hz60[0] - hz120[0]) > 0.01:
                raise RuntimeError(row)


def main():
    args = argparse.ArgumentParser()
    args.add_argument("engines", type=Path)
    args.add_argument("--browser", help="WebKitGTK MiniBrowser executable")
    args.add_argument("--order", default="344334")
    options = args.parse_args()
    with HTTPServer(("127.0.0.1", 0), Probe) as server:
        server.files = files(options.engines)
        url = "http://127.0.0.1:%d/index.html?v=" % server.server_port
        if not options.browser:
            print(url + "3", url + "4", flush=True)
            server.serve_forever()
            return
        server.timeout = 0.5
        for v in options.order:
            server.result = None
            process = subprocess.Popen([options.browser, url + v])
            try:
                deadline = time.monotonic() + 90
                while server.result is None and process.poll() is None and time.monotonic() < deadline:
                    server.handle_request()
                if server.result is None:
                    raise RuntimeError("No browser result for " + v)
                print(json.dumps(server.result), flush=True)
                check(server.result, v)
            finally:
                process.terminate()
                try:
                    process.wait(5)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait()


if __name__ == "__main__":
    main()
