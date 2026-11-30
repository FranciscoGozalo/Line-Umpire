"""Shared pieces of the evaluation: preprocessing as WASB trained, the heatmap to ball positions, the online
tracker, and WASB's scoring (TP, FP1, FP2, FN, TN at a distance threshold)."""
import numpy as np
import cv2
import onnxruntime as ort

THRESH = 0.5


def session(path, threads=4):
    so = ort.SessionOptions()
    so.intra_op_num_threads = threads
    so.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
    return ort.InferenceSession(path, so, providers=["CPUExecutionProvider"])


def resize_like_wasb(rgb, out_w, out_h):
    """WASB's own resize: an affine scale with bilinear sampling and no anti-aliasing (x' = x * out_w / w)."""
    h, w = rgb.shape[:2]
    k = out_w / w
    M = np.array([[k, 0, 0], [0, k, 0]], dtype=np.float32)
    return cv2.warpAffine(rgb, M, (out_w, out_h), flags=cv2.INTER_LINEAR), k


def stack(frames_rgb01):
    """three HxWx3 float32 [0,1] RGB frames -> 1x9xHxW"""
    return np.concatenate([f.transpose(2, 0, 1) for f in frames_rgb01], axis=0)[None].astype(np.float32)


def blobs(hm, thresh=THRESH):
    """connected components above the threshold; each: (x, y, score) with x, y the heatmap-weighted centre and score
    the sum of the heatmap over the blob (WASB's 'concomp' with use_hm_weight)."""
    out = []
    if hm.max() <= thresh:
        return out
    mask = (hm > thresh).astype(np.uint8)
    n, labels = cv2.connectedComponents(mask)
    for m in range(1, n):
        ys, xs = np.where(labels == m)
        ws = hm[ys, xs].astype(np.float64)
        out.append((float((xs * ws).sum() / ws.sum()), float((ys * ws).sum() / ws.sum()), float(ws.sum()), float(ws.max())))
    return out


class OnlineTracker:
    """WASB's online tracker: drop candidates further than max_disp from the last position, then the best score,
    less the distance from where constant acceleration says the ball should be."""

    def __init__(self, max_disp=300.0):
        self.max_disp = max_disp
        self.hist = []  # (x, y) or None

    def update(self, dets):
        last = self.hist[-1] if self.hist else None
        if last is not None:
            dets = [d for d in dets if np.hypot(d[0] - last[0], d[1] - last[1]) < self.max_disp]
        pred = None
        if len(self.hist) >= 3 and all(h is not None for h in self.hist[-3:]):
            p1, p2, p3 = (np.array(h) for h in self.hist[-1:-4:-1])
            acc = (p1 - p2) - (p2 - p3)
            vel = (p1 - p2) + acc
            pred = p1 + vel + acc / 2
        best, bs = None, -np.inf
        for d in dets:
            s = d[2]
            if pred is not None:
                s -= float(np.hypot(pred[0] - d[0], pred[1] - d[1]))
            if s > bs:
                bs, best = s, d
        self.hist.append((best[0], best[1]) if best is not None else None)
        return best


class Score:
    def __init__(self, tau):
        self.tau = tau
        self.tp = self.fp1 = self.fp2 = self.fn = self.tn = 0
        self.err = []

    def add(self, pred, gts):
        """pred: (x, y) or None; gts: list of (x, y) (empty: no ball)."""
        if gts:
            if pred is None:
                self.fn += 1
            else:
                d = min(np.hypot(pred[0] - g[0], pred[1] - g[1]) for g in gts)
                if d < self.tau:
                    self.tp += 1
                    self.err.append(d)
                else:
                    self.fp1 += 1
        else:
            if pred is None:
                self.tn += 1
            else:
                self.fp2 += 1

    def summary(self):
        fp = self.fp1 + self.fp2
        n = self.tp + fp + self.fn + self.tn
        prec = self.tp / (self.tp + fp) if self.tp + fp else 0.0
        rec = self.tp / (self.tp + self.fn) if self.tp + self.fn else 0.0
        f1 = 2 * prec * rec / (prec + rec) if prec + rec else 0.0
        acc = (self.tp + self.tn) / n if n else 0.0
        return dict(frames=n, tp=self.tp, fp1=self.fp1, fp2=self.fp2, fn=self.fn, tn=self.tn,
                    precision=round(100 * prec, 1), recall=round(100 * rec, 1), f1=round(100 * f1, 1),
                    accuracy=round(100 * acc, 1),
                    median_err_px=round(float(np.median(self.err)), 2) if self.err else None)
