"""Validate just the two Linux artifacts of Pages run 107. No Windows inference."""
import hashlib
import io
import json
import posixpath
import re
import sys
import tarfile
import zipfile
from pathlib import Path

BASE = "cd1e75717fef81153d8eb0b91401250142b88073"


def checked_zip(path, expected):
    data = Path(path).read_bytes()
    if hashlib.sha256(data).hexdigest() != expected:
        raise ValueError("Expected the pinned Actions artifact: " + path)
    return zipfile.ZipFile(io.BytesIO(data))


with checked_zip(sys.argv[1], "99fdf3072804f57109b0a6e3e196436e2ad7833d92eb34084c38a097dd6d37e4") as z:
    with tarfile.open(fileobj=io.BytesIO(z.read("artifact.tar"))) as tar:
        files = {m.name.removeprefix("./"): tar.extractfile(m).read() for m in tar if m.isfile()}
with checked_zip(sys.argv[2], "d7f7812616e9444edde6225599f696ccbe7fa8917f7d35ed47c59ddcd59dc5a8") as z:
    verified = {m.filename: z.read(m) for m in z.infolist() if not m.is_dir()}
if files != verified or len(files) != 98 or len({p.casefold() for p in files}) != 98:
    raise ValueError("Unexpected Linux package contents or case collision")

# Frozen snapshot of the public production check's 62 markers at BASE.
markers = json.loads(Path(__file__).with_name("markers.json").read_text(encoding="utf-8"))
if len(set(markers)) != 62:
    raise ValueError("Incomplete marker snapshot")
hits, edges, references = [], set(), []
counts = {"text": 0, "js": 0}
signals = {"CRLF": r"\r\n", "drive": r"[a-zA-Z]:\\\\", "runner": "/home/runner/",
           "commit": BASE, "ISO_day": r"2026-12-22T\d\d:"}
for path, raw in files.items():
    if not re.search(r"\.(html|[cm]?js|css|json|map|svg|txt|webmanifest)$", path, re.I):
        continue
    counts["text"] += 1
    text = raw.decode("utf-8")
    decoded = re.sub(r"\\(?:u\{([\da-f]{1,6})\}|u([\da-f]{4})|x([\da-f]{2}))",
                     lambda m: chr(int(next(x for x in m.groups() if x), 16)), text, flags=re.I)
    if (any(k in path or k in text or k in decoded for k in markers)
            or re.search(r'\bkind\s*:\s*["\x27\x60]present\.expand["\x27\x60]\s*,\s*capacity\b', decoded)
            or re.search("__EMBERWOOD_TEST__|installTestHooks|uninstallTestHooks", text)):
        hits.append(path)
    if not path.endswith((".js", ".html", ".css", ".json")):
        continue
    for signal, pattern in signals.items():
        if re.search(pattern, text):
            print(signal, path)
    if path.endswith(".html"):
        links = re.findall(r'(?:src|href)="(/[^"]+)"', text)
        print(path, len(links))
        edges.update((path, link[1:]) for link in links)
    if path.endswith(".js"):
        counts["js"] += 1
        for link in re.findall(r'["\x27](\./[^"\x27\s]+\.js)["\x27]', text):
            edges.add((path, posixpath.normpath(posixpath.join(posixpath.dirname(path), link))))
    if "report-BIwPSgMF.js" in text:
        references.append(path)
missing = sorted((a, b) for a, b in edges if b not in files)
print(counts, "edges", len(edges), "missing", missing, "marker hits", hits, "report refs", references)
if hits or missing or counts != {"text": 72, "js": 56} or len(edges) != 279:
    raise ValueError("Unexpected release evidence")
