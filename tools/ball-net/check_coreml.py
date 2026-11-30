"""On a Mac: runs the ball network's models (BallNet128, BallNet96, BallNet288x512 .mlpackage) in Apple's own
Core ML, through coremltools, on the test inputs and checks it
gives what the original network (PyTorch, float32) gave on them here (testdata/reference.npz, made by
make_testdata.py). The workflow's main check is the Swift one (swift-check/main.swift), which needs no Python; this
one adds the largest difference anywhere in the heatmaps and, with --plan, which processor Core ML gives each
operation.

  python3 -u tools/ball-net/check_coreml.py models-folder tools/ball-net/testdata [--units all|cpu|cpuAndGPU|cpuAndNeuralEngine] [--plan]

For each processor choice asked for (all four one after another if none) and each test input it prints the largest
difference anywhere in the heatmaps, the spots found and where, and the time a prediction takes. It fails if a clear
spot (peak 0.6 or more) moves by more than a pixel or its peak by more than 0.05, or one appears or goes. It says
what it is about to do before it does it, and a crash (even a trap inside Core ML) prints where Python was.
"""
import os
import sys
import time
import json
import signal
import platform
import faulthandler

# a crash inside Core ML or coremltools' own code shows where Python was (SIGTRAP is Swift's and libc++'s traps)
faulthandler.enable(all_threads=True)
for _sig in ("SIGTRAP",):
    if hasattr(signal, _sig):
        try:
            faulthandler.register(getattr(signal, _sig), all_threads=True, chain=True)
        except (RuntimeError, ValueError, OSError):
            pass


def say(s):
    print(s, flush=True)


say(f"python {platform.python_version()} on macOS {platform.mac_ver()[0]} ({platform.machine()})")
say("importing numpy and pillow")
import numpy as np  # noqa: E402
from PIL import Image  # noqa: E402
say(f"  numpy {np.__version__}")
say("importing coremltools")
import coremltools as ct  # noqa: E402
say(f"  coremltools {ct.__version__}")

THRESH = 0.5


def spots(hm):
    """pixels above the threshold joined (8 neighbours), each at its centre of weight: (x, y, peak, mass)"""
    h, w = hm.shape
    seen = np.zeros_like(hm, dtype=bool)
    out = []
    for y0, x0 in zip(*np.where(hm > THRESH)):
        if seen[y0, x0]:
            continue
        stack = [(y0, x0)]
        seen[y0, x0] = True
        sx = sy = s = 0.0
        top = 0.0
        while stack:
            y, x = stack.pop()
            v = float(hm[y, x])
            s += v; sx += x * v; sy += y * v; top = max(top, v)
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    ny, nx = y + dy, x + dx
                    if 0 <= ny < h and 0 <= nx < w and not seen[ny, nx] and hm[ny, nx] > THRESH:
                        seen[ny, nx] = True
                        stack.append((ny, nx))
        out.append((sx / s, sy / s, top, s))
    return sorted(out, key=lambda t: -t[3])


def load_input(testdata, name):
    frames = [np.asarray(Image.open(os.path.join(testdata, f"{name}-{k}.png")).convert("RGB"), dtype=np.float32) / 255.0
              for k in range(3)]
    return np.concatenate([f.transpose(2, 0, 1) for f in frames], axis=0)[None]


MODEL_FOR = {"whole": "BallNet288x512", "crop128": "BallNet128", "crop96": "BallNet96"}
UNITS = {"cpu": ("CPU only", "CPU_ONLY"), "cpuAndGPU": ("CPU and GPU", "CPU_AND_GPU"),
         "cpuAndNeuralEngine": ("CPU and Neural Engine", "CPU_AND_NE"), "all": ("all", "ALL")}


def main():
    folder, testdata = sys.argv[1], sys.argv[2]
    args = sys.argv[3:]
    names_asked = [args[args.index("--units") + 1]] if "--units" in args else ["cpu", "all", "cpuAndGPU", "cpuAndNeuralEngine"]
    say("reading the reference answers")
    ref = np.load(os.path.join(testdata, "reference.npz"))
    names = json.load(open(os.path.join(testdata, "inputs.json")))
    failed = []
    for key in names_asked:
        label, attr = UNITS[key]
        say(f"\n== {label}")
        models = {}
        for name in sorted(set(MODEL_FOR.values())):
            say(f"loading {name} with compute units {attr} (Core ML compiles the package)")
            t0 = time.time()
            models[name] = ct.models.MLModel(os.path.join(folder, name + ".mlpackage"), compute_units=getattr(ct.ComputeUnit, attr))
            say(f"  loaded and compiled in {time.time() - t0:.1f} s")
            if "--plan" in args:
                say(f"asking Core ML which processor each operation of {name} would get")
                plan(models[name])
        for n in names:
            model = models[MODEL_FOR[n]]
            say(f"reading the {n} input")
            x = load_input(testdata, n)
            want = ref[n].astype(np.float32)
            say(f"predicting on {n} ({x.shape[2]} x {x.shape[3]})")
            got = model.predict({"frames": x})["heatmaps"].astype(np.float32)
            say(f"timing {n}")
            times = []
            for _ in range(3):
                model.predict({"frames": x})
            for _ in range(20):
                t = time.perf_counter()
                model.predict({"frames": x})
                times.append((time.perf_counter() - t) * 1000)
            diff = float(np.abs(got - want).max())
            say(f"{n} {x.shape[2]}x{x.shape[3]}: {np.median(times):.2f} ms a prediction (median of 20), "
                f"largest difference from PyTorch {diff:.4f}")
            for k in range(3):
                a, b = spots(want[0, k]), spots(got[0, k])
                say(f"  frame {k}: PyTorch {fmt(a)}")
                say(f"           Core ML {fmt(b)}")
                # the clear spots (peak 0.6 or more) must match one for one; a faint one at the threshold's edge
                # may come or go with float16's rounding without meaning anything
                ca, cb = [p for p in a if p[2] >= 0.6], [q for q in b if q[2] >= 0.6]
                if len(ca) != len(cb) or any(np.hypot(p[0] - q[0], p[1] - q[1]) > 1.0 or abs(p[2] - q[2]) > 0.05
                                             for p, q in zip(ca, cb)):
                    failed.append(f"{label} {n} frame {k}")
    say("")
    if failed:
        say("DIFFERENT from the original network: " + ", ".join(failed))
        sys.exit(1)
    say("Core ML gives the original network's answers on every test input with " + ", ".join(names_asked) + ".")


def fmt(sp):
    return "; ".join(f"({x:.2f}, {y:.2f}) peak {p:.3f} mass {m:.2f}" for x, y, p, m in sp) or "no spot"


def plan(model):
    """Which processor Core ML would give each operation (macOS 14.4 and later; skipped where unavailable)."""
    try:
        from coremltools.models.compute_plan import MLComputePlan
        path = model.get_compiled_model_path()
        cp = MLComputePlan.load_from_path(path=path, compute_units=ct.ComputeUnit.ALL)
        counts = {}
        prog = cp.model_structure.program
        for fn in prog.functions.values():
            for op in fn.block.operations:
                u = cp.get_compute_device_usage_for_mlprogram_operation(op)
                d = type(u.preferred_compute_device).__name__ if u else "none"
                counts[d] = counts.get(d, 0) + 1
        say(f"  operations by preferred processor: {counts}")
    except Exception as e:  # older macOS or coremltools
        say(f"  (no compute plan here: {e})")


if __name__ == "__main__":
    main()
