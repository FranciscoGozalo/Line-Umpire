"""Prints what macOS wrote about the latest crashes (~/Library/Logs/DiagnosticReports/*.ips): which program, the
signal, the reason, any message the crashing code left, and the crashing thread's frames. Used by
.github/workflows/ball-net.yml after its checks, so a trap inside Core ML says where it was.

python3 crash_report.py [how many, newest first; 3] [part of the program's name ...]"""
import glob
import json
import os
import sys

n = int(sys.argv[1]) if len(sys.argv) > 1 else 3
names = [a.lower() for a in sys.argv[2:]]
folder = os.path.expanduser("~/Library/Logs/DiagnosticReports")
reports = sorted(glob.glob(os.path.join(folder, "*.ips")), key=os.path.getmtime, reverse=True)
if names:
    reports = [r for r in reports if any(x in os.path.basename(r).lower() for x in names)]
reports = reports[:n]
if not reports:
    print("no crash reports")
for path in reports:
    print(f"\n== {os.path.basename(path)}")
    text = open(path, errors="replace").read()
    try:
        first, rest = text.split("\n", 1)
        head = json.loads(first)
        body = json.loads(rest)
    except Exception as e:  # an older or different format: show its start
        print(f"(not the JSON crash format: {e})")
        print(text[:6000])
        continue
    print(f"program: {head.get('app_name') or body.get('procName')}  os: {head.get('os_version')}")
    exc = body.get("exception", {})
    print(f"exception: {exc.get('type')} {exc.get('signal')} {exc.get('subtype', '')}")
    term = body.get("termination", {})
    if term:
        print(f"termination: {term.get('namespace')} {term.get('indicator')} {term.get('reasons', '')}")
    asi = body.get("asi")
    if asi:
        print(f"message left by the crashing code: {json.dumps(asi)[:2000]}")
    images = body.get("usedImages", [])
    threads = body.get("threads", [])
    crashed = next((t for t in threads if t.get("triggered")), None)
    if crashed is None and isinstance(body.get("faultingThread"), int) and body["faultingThread"] < len(threads):
        crashed = threads[body["faultingThread"]]
    for label, frames in (("last exception backtrace", body.get("lastExceptionBacktrace") or []),
                          ("crashing thread", (crashed or {}).get("frames", []))):
        if not frames:
            continue
        print(f"{label}:")
        for i, f in enumerate(frames[:45]):
            img = images[f["imageIndex"]] if "imageIndex" in f and f["imageIndex"] < len(images) else {}
            name = img.get("name") or os.path.basename(img.get("path", "")) or "?"
            print(f"  {i:2d} {name:32s} {f.get('symbol', hex(f.get('imageOffset', 0)))}")
