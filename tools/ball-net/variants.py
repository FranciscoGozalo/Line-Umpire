"""Which way of converting the network does Core ML run on this Mac? Made to find out why a prediction trapped (the
second Ball net run: a trap inside Core ML's CPU engine, BNNS, on macOS 26.7, at the first prediction). The answer
(third run, 30 November 2026): every model offering several sizes (EnumeratedShapes) traps, at every size, in float16
or float32, for iOS 16 or iOS 18, with float32 or float16 in and out; a model of one fixed size runs. So the app ships
one model a size (convert.py).

  python variants.py make out/variants [--weights wasb_tennis_best.pth.tar]   converts each variant below
  python variants.py try out/variants/<name>.mlpackage H W [units]            loads it, predicts once on H x W
                                                                             (random frames), prints OK and the time
The workflow runs each "try" in a process of its own, so a trap in one doesn't stop the others.

Variants: "enumerated" (float16, sizes 128, 96 and 288 x 512 to choose from, iOS 16, float32 in and out: the first
shipped model), and one change each from it: a single fixed size (128, or 288 x 512: what ships now), float32
throughout, iOS 18 as the target, float16 in and out."""
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))


def say(s):
    print(s, flush=True)


def make(out, weights):
    import numpy as np
    import torch
    import coremltools as ct
    sys.path.insert(0, HERE)
    from ballnet_model import BallNet, build_wasb, fetch_weights

    net = BallNet(build_wasb(fetch_weights(weights))).eval()
    traced = torch.jit.trace(net, torch.rand(1, 9, 128, 128))
    enum = [(128, 128), (96, 96), (288, 512)]
    variants = {
        "enumerated": dict(shapes=enum),
        "fixed128": dict(shapes=[(128, 128)]),
        "fixed288x512": dict(shapes=[(288, 512)]),
        "float32": dict(shapes=enum, precision=ct.precision.FLOAT32),
        "ios18": dict(shapes=enum, target=ct.target.iOS18),
        "float16io": dict(shapes=enum, io=np.float16),
    }
    os.makedirs(out, exist_ok=True)
    for name, v in variants.items():
        shapes = v["shapes"]
        if len(shapes) == 1:
            shape = (1, 9, *shapes[0])
            tr = torch.jit.trace(net, torch.rand(*shape))
        else:
            shape = ct.EnumeratedShapes(shapes=[(1, 9, h, w) for h, w in shapes], default=(1, 9, *shapes[0]))
            tr = traced
        io = v.get("io", np.float32)
        ml = ct.convert(tr, inputs=[ct.TensorType(name="frames", shape=shape, dtype=io)],
                        outputs=[ct.TensorType(name="heatmaps", dtype=io)], convert_to="mlprogram",
                        compute_precision=v.get("precision", ct.precision.FLOAT16),
                        minimum_deployment_target=v.get("target", ct.target.iOS16))
        path = os.path.join(out, name + ".mlpackage")
        ml.save(path)
        say(f"made {path}: sizes {shapes}")


def attempt(pkg, h, w, units):
    import numpy as np
    import coremltools as ct
    cu = {"cpu": ct.ComputeUnit.CPU_ONLY, "all": ct.ComputeUnit.ALL, "cpuAndGPU": ct.ComputeUnit.CPU_AND_GPU,
          "cpuAndNeuralEngine": ct.ComputeUnit.CPU_AND_NE}[units]
    say(f"loading {os.path.basename(pkg)} with {units}")
    model = ct.models.MLModel(pkg, compute_units=cu)
    spec = model.get_spec()
    io = spec.description.input[0].type.multiArrayType.dataType
    dtype = np.float16 if io == 65552 else np.float32  # 65552: FLOAT16 in the spec
    x = np.random.default_rng(0).random((1, 9, h, w)).astype(dtype)
    say(f"predicting on {h} x {w}")
    t = time.perf_counter()
    y = model.predict({"frames": x})["heatmaps"]
    say(f"OK {os.path.basename(pkg)} {h}x{w} {units}: {1000 * (time.perf_counter() - t):.1f} ms, "
        f"output {tuple(y.shape)}, max {float(np.max(y)):.4f}")


if __name__ == "__main__":
    if sys.argv[1] == "make":
        a = sys.argv[2:]
        weights = a[a.index("--weights") + 1] if "--weights" in a else os.path.join(HERE, "wasb_tennis_best.pth.tar")
        make(a[0], weights)
    else:
        import faulthandler
        import signal
        faulthandler.enable(all_threads=True)
        try:
            faulthandler.register(signal.SIGTRAP, all_threads=True, chain=True)
        except (AttributeError, RuntimeError, ValueError, OSError):
            pass
        attempt(sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5] if len(sys.argv) > 5 else "cpu")
