"""The network's size and work at each input size, and an ONNX copy for the evaluation scripts (onnxruntime runs it
on Linux about five times faster than PyTorch; it gives the same answers to 1e-7).

python cost.py wasb_tennis_best.pth.tar out.onnx"""
import os
import sys
import time

import numpy as np
import torch
from torch.utils.flop_counter import FlopCounterMode

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from ballnet_model import BallNet, build_wasb  # noqa: E402

net = BallNet(build_wasb(sys.argv[1])).eval()
n = sum(p.numel() for p in net.parameters())
print(f"{n / 1e6:.3f} M weights ({n * 2 / 1e6:.2f} MB in float16)")
for h, w in [(96, 96), (128, 128), (288, 512), (544, 960), (1088, 1920)]:
    fc = FlopCounterMode(display=False)
    with torch.no_grad(), fc:
        net(torch.rand(1, 9, h, w))
    print(f"{h} x {w}: {fc.get_total_flops() / 2e9:.2f} billion multiply-adds")

x = torch.rand(1, 9, 288, 512)
torch.onnx.export(net, x, sys.argv[2], input_names=["frames"], output_names=["heatmaps"], opset_version=17,
                  dynamic_axes={"frames": {0: "n", 2: "h", 3: "w"}, "heatmaps": {0: "n", 2: "h", 3: "w"}}, dynamo=False)
import onnxruntime as ort  # noqa: E402
s = ort.InferenceSession(sys.argv[2], providers=["CPUExecutionProvider"])
xx = np.random.rand(1, 9, 128, 128).astype(np.float32)
with torch.no_grad():
    ref = net(torch.from_numpy(xx)).numpy()
t = time.time()
y = s.run(None, {"frames": xx})[0]
print(f"onnx: largest difference from PyTorch {np.abs(y - ref).max():.2e}, {1000 * (time.time() - t):.0f} ms here")
