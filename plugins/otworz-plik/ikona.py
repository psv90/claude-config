"""Rysuje ikonę moda otworz-plik: ciemna płyta, biała kartka z zagiętym rogiem
i pomarańczowy znaczek ze strzałką „otwórz” w prawym dolnym rogu.

Uruchomienie: python ikona.py  (zapisuje .claude-plugin/icon.png i ikona-podglad.png obok)
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

TU = Path(__file__).parent
S = 1024

PLYTA = (27, 29, 34)
PLYTA_JASNA = (48, 51, 60)
KARTKA = (240, 238, 232)
ROG = (196, 192, 182)
LINIE = (150, 146, 138)
POMARANCZ = (217, 119, 87)  # pomarańcz Claude'a


def rysuj(detale: bool) -> Image.Image:
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((40, 40, S - 40, S - 40), radius=200, fill=PLYTA, outline=PLYTA_JASNA, width=14)

    # cień i kartka z zagiętym prawym górnym rogiem
    x0, y0, x1, y1, zag = 230, 150, 700, 830, 150
    cien = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(cien).rounded_rectangle((x0 + 10, y0 + 30, x1 + 10, y1 + 30), 40, fill=(0, 0, 0, 160))
    im.alpha_composite(cien.filter(ImageFilter.GaussianBlur(26)))
    d = ImageDraw.Draw(im)
    d.polygon([(x0, y0), (x1 - zag, y0), (x1, y0 + zag), (x1, y1), (x0, y1)], fill=KARTKA)
    d.polygon([(x1 - zag, y0), (x1 - zag, y0 + zag), (x1, y0 + zag)], fill=ROG)

    if detale:  # linie tekstu na kartce
        for i, dl in enumerate([300, 380, 340, 260]):
            y = 380 + i * 90
            d.rounded_rectangle((x0 + 70, y, x0 + 70 + dl, y + 34), 17, fill=LINIE)

    # pomarańczowe kółko ze strzałką ↗
    cx, cy, r = 700, 720, 210 if detale else 250
    blask = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(blask).ellipse((cx - r - 30, cy - r - 30, cx + r + 30, cy + r + 30), fill=(0, 0, 0, 150))
    im.alpha_composite(blask.filter(ImageFilter.GaussianBlur(20)))
    d = ImageDraw.Draw(im)
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=POMARANCZ)
    k = r * 0.42
    w = int(r * 0.2)
    d.line((cx - k, cy + k, cx + k, cy - k), fill="white", width=w)
    d.line((cx - k * 0.15, cy - k, cx + k + w * 0.35, cy - k), fill="white", width=w)
    d.line((cx + k, cy - k - w * 0.35, cx + k, cy + k * 0.15), fill="white", width=w)
    return im


def main():
    duza = rysuj(detale=True)
    mala = rysuj(detale=False)
    (TU / ".claude-plugin").mkdir(exist_ok=True)
    duza.save(TU / ".claude-plugin" / "icon.png")
    # podgląd: 256, 64, 32, 16 px (małe bez linii tekstu)
    rozm = [256, 64, 32, 16]
    pod = Image.new("RGBA", (sum(rozm) + 20 * len(rozm), 256 + 20), (60, 60, 60, 255))
    x = 10
    for r in rozm:
        src = duza if r >= 64 else mala
        pod.alpha_composite(src.resize((r, r), Image.LANCZOS), (x, 10))
        x += r + 20
    pod.save(TU / "ikona-podglad.png")


if __name__ == "__main__":
    main()
