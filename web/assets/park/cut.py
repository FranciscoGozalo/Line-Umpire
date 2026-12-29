"""The photograph under the first page's opening, cut to the sizes the page asks for (pages/first.html, "The umpire's chair.").

    python3 cut.py        needs Pillow; reads wide.jpg and tall.jpg beside it, writes ../../public/site/park-*.webp

Both were made by Francisco with Gemini on 29 December 2026: a likeness made for the page, not a real court or real people. wide.jpg is for
a computer; tall.jpg, the same match, for a phone. What was put right in them is here already: a maker's mark on the shorts, letters that
meant nothing on the net's tape, and the pale sky behind the words on a phone, which the lime ones could not be read over."""
from pathlib import Path
from PIL import Image

here = Path(__file__).resolve().parent
site = here.parent.parent / 'public' / 'site'
for name, widths in {'wide': (1440, 2576), 'tall': (860, 1290)}.items():
    whole = Image.open(here / f'{name}.jpg').convert('RGB')
    for width in widths:
        cut = whole if width == whole.width else whole.resize((width, round(whole.height * width / whole.width)), Image.LANCZOS)
        cut.save(site / f'park-{name}-{width}.webp', quality=78 if width < 1400 else 72 if width > 2000 else 76, method=6)
        print(name, cut.size, (site / f'park-{name}-{width}.webp').stat().st_size // 1024, 'KB')
