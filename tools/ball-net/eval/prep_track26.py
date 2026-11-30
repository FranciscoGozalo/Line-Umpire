"""The amateur behind-the-baseline frames (yonggest/tennis-track-26, phones on the back fence, 60 fps), brought to
the app's own picture size (1920x1080) and cut into runs of consecutive frames, with the balls' centres.

python prep_track26.py track26_root out_dir [clip,clip,...]   (track26_root as fetch_track26.py leaves it)"""
import sys, os, json, re, collections
import numpy as np
import cv2

root, out = sys.argv[1], sys.argv[2]
clips = sys.argv[3].split(",") if len(sys.argv) > 3 else ["HL_06", "CB_02", "XX_01", "HL_04", "HL_05"]
os.makedirs(out, exist_ok=True)
index = []
for clip in clips:
    a = json.load(open(os.path.join(root, clip, "ann.json")))
    ims = {im["id"]: im for im in a["images"]}
    balls = collections.defaultdict(list)
    for x in a["annotations"]:
        if x["category_id"] == 3:
            balls[x["image_id"]].append(x["bbox"])
    items = []
    for i, im in ims.items():
        m = re.findall(r"(\d+)\.jpg$", im["file_name"])
        items.append((int(m[0]), im, balls.get(i, [])))
    items.sort(key=lambda t: t[0])
    runs, cur = [], []
    for it in items:
        if cur and it[0] != cur[-1][0] + 1:
            runs.append(cur)
            cur = []
        cur.append(it)
    if cur:
        runs.append(cur)
    for r, run in enumerate(runs):
        if len(run) < 5:
            continue
        frames, gts = [], []
        for num, im, bs in run:
            bgr = cv2.imread(os.path.join(root, clip, "frames", im["file_name"]))
            k = 1920.0 / bgr.shape[1]
            if bgr.shape[1] != 1920:
                bgr = cv2.resize(bgr, (1920, 1080), interpolation=cv2.INTER_AREA)
            frames.append(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))
            gts.append([[(b[0] + b[2] / 2) * k, (b[1] + b[3] / 2) * k, b[2] * k] for b in bs])
        name = f"{clip}_run{r:03d}"
        np.save(os.path.join(out, name + ".npy"), np.stack(frames))
        index.append(dict(name=name, clip=clip, first=run[0][0], n=len(run), gts=gts))
        print(name, len(run), flush=True)
json.dump(index, open(os.path.join(out, "index.json"), "w"))
print("runs", len(index), "frames", sum(x["n"] for x in index))
