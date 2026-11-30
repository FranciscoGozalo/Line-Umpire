"""Downloads the clips of yonggest/tennis-track-26 (Hugging Face) that docs/ball-net.md's numbers came from: amateur
doubles filmed by phones on the back fence, 4K or 1080p at 60 frames a second, with the ball boxed in each frame.
Its licence is not stated, so it is only measured on, never kept in the repository.

python fetch_track26.py out_dir [SW_01,HL_01,CB_01,HL_02]
Then: python prep_track26.py out_dir prepared_dir SW_01  (and the others), and eval_track26.py on prepared_dir."""
import os
import sys
import json
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

CLIPS = {
    "SW_01": "SW/01_20260411_张芸发球",       # a rally, 761 frames
    "HL_01": "HL/01_20260317_张芸发球",       # serves from the far end, 476
    "CB_01": "CB/01_20260328_阿甘发球",       # serves, 240
    "HL_02": "HL/02_20260317_三光发球",       # serves, 224
    "HL_06": "HL/06_20260113_HL_M01_S01_G02",  # a game: mostly balls held between points
    "CB_02": "CB/02_20260328_CB_M01_S01_G01",
    "XX_01": "XX/01_20260314_XX_M01_S01_G01",
    "HL_04": "HL/04_20260317_球场围栏",
    "HL_05": "HL/05_20260317_球场围栏",
}
BASE = "https://huggingface.co/datasets/yonggest/tennis-track-26/resolve/main/"
UA = {"User-Agent": "line-umpire-tools/1.0"}


def get(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA)) as r, open(path, "wb") as f:
        f.write(r.read())


def main():
    out = sys.argv[1]
    wanted = sys.argv[2].split(",") if len(sys.argv) > 2 else ["SW_01", "HL_01", "CB_01", "HL_02"]
    for name in wanted:
        folder = urllib.parse.quote(CLIPS[name])
        d = os.path.join(out, name)
        os.makedirs(os.path.join(d, "frames"), exist_ok=True)
        get(BASE + folder + "/_annotations.coco.json", os.path.join(d, "ann.json"))
        images = json.load(open(os.path.join(d, "ann.json")))["images"]
        with ThreadPoolExecutor(8) as pool:
            list(pool.map(lambda im: get(BASE + folder + "/" + urllib.parse.quote(im["file_name"]),
                                         os.path.join(d, "frames", im["file_name"])), images))
        print(name, len(images), "frames")


if __name__ == "__main__":
    main()
