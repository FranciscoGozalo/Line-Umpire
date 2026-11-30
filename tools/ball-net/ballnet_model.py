"""The network that ships as BallNet: WASB's HRNet (hrnet_wasb.py, wasb.yaml) with its tennis weights, wrapped so the
phone hands it plain pixels.

In:  frames, 1 x 9 x H x W: three frames oldest first, each red, green, blue from 0 to 1.
Out: heatmaps, 1 x 3 x H x W: for each frame, the chance (0 to 1) that the ball's centre is at each pixel.
WASB normalises its input with ImageNet's mean and spread and ends in a logit; both are folded in here, so the
phone does neither. Fully convolutional: H and W any multiple of 8 (the shipped sizes are listed in convert.py).
"""
import os
import importlib.util
import hashlib
import urllib.request

import torch
import torch.nn as nn
from omegaconf import OmegaConf

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("hrnet_wasb", os.path.join(HERE, "hrnet_wasb.py"))
hrnet_wasb = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(hrnet_wasb)

MEAN = [0.485, 0.456, 0.406]
STD = [0.229, 0.224, 0.225]

# The published tennis weights (WASB-SBDT MODEL_ZOO.md, "WASB (Ours)", Tennis), MIT licence.
WEIGHTS_ID = "14AeyIOCQ2UaQmbZLNQJa1H_eSwxUXk7z"
WEIGHTS_SHA256 = "9d391239ab10c733f8e5bfadf16ab72838e7a8ebc88e8ae2038501c03d42b4bb"


def fetch_weights(path):
    """Downloads wasb_tennis_best.pth.tar from the authors' Google Drive link, and checks it is the file used here."""
    if not os.path.exists(path):
        url = f"https://drive.usercontent.google.com/download?id={WEIGHTS_ID}&export=download&confirm=t"
        urllib.request.urlretrieve(url, path)
    digest = hashlib.sha256(open(path, "rb").read()).hexdigest()
    if digest != WEIGHTS_SHA256:
        raise SystemExit(f"{path} is not the file this was made from (sha256 {digest})")
    return path


def build_wasb(weights_path):
    cfg = OmegaConf.load(os.path.join(HERE, "wasb.yaml"))
    model = hrnet_wasb.HRNet(cfg)
    # weights_only: the file is read as plain tensors, never as code
    ck = torch.load(weights_path, map_location="cpu", weights_only=True)
    sd = ck["model_state_dict"] if "model_state_dict" in ck else ck
    sd = {k[len("module."):] if k.startswith("module.") else k: v for k, v in sd.items()}
    model.load_state_dict(sd, strict=True)
    return model.eval()


class BallNet(nn.Module):
    def __init__(self, hrnet):
        super().__init__()
        self.net = hrnet
        mean = torch.tensor(MEAN * 3).view(1, 9, 1, 1)
        std = torch.tensor(STD * 3).view(1, 9, 1, 1)
        self.register_buffer("scale", 1.0 / std)
        self.register_buffer("shift", -mean / std)

    def forward(self, frames):
        return torch.sigmoid(self.net(frames * self.scale + self.shift)[0])
