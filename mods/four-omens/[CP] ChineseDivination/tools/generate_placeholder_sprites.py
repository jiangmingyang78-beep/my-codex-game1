"""Rebuild the twelve instrument sprites and the shared weather/calendar icon. Requires Pillow."""
from pathlib import Path
from PIL import Image, ImageDraw

OUTPUT = Path(__file__).resolve().parents[1] / "assets"
PALETTES = [
    ("#43302d", "#92604c", "#cf9160", "#f4c484"),
    ("#243e43", "#4d7774", "#9fbfb1", "#eff7db"),
    ("#503a49", "#a75b44", "#e6a34e", "#ffe0a0"),
    ("#292a47", "#565278", "#9a94cb", "#f7d8a3"),
]


def draw_instrument(kind, level):
    image = Image.new("RGBA", (32, 48))
    pen = ImageDraw.Draw(image)
    ink, shade, metal, shine = PALETTES[kind]
    pen.polygon([(2, 39), (16, 34), (29, 39), (29, 43), (16, 47), (2, 43)], fill=ink)
    pen.polygon([(2, 39), (16, 34), (29, 39), (16, 44)], fill=shade)
    pen.line([(4, 39), (16, 43), (26, 40)], fill=metal)
    if kind == 0:
        pen.rectangle((9, 32, 22, 38), fill=ink)
        pen.ellipse((3, 16, 28, 36), fill=shade, outline=ink)
        pen.ellipse((4, 13, 27, 23), fill=metal, outline=ink)
        pen.ellipse((10, 11, 21, 15), fill=shine, outline=ink)
        for x in range(7, 27, 5):
            pen.line((x, 23, x-2, 29), fill=metal, width=2)
            pen.point((x-2, 30), fill=shine)
    elif kind == 1:
        pen.rectangle((14, 12, 17, 38), fill=metal, outline=ink)
        pen.polygon([(4, 12), (11, 13), (15, 7), (20, 8), (23, 6),
                     (25, 8), (29, 9), (24, 10), (21, 14), (12, 16)], fill=shade, outline=ink)
        pen.line([(9, 13), (16, 12), (19, 9)], fill=shine)
        pen.point((23, 8), fill=shine)
    elif kind == 2:
        pen.polygon([(4, 33), (23, 22), (29, 27), (10, 39)], fill=metal, outline=ink)
        for x in range(0, 13, 3):
            pen.line((10+x, 34-x//2, 11+x, 35-x//2), fill=ink)
        pen.polygon([(10, 33), (12, 8), (15, 31)], fill=shine, outline=ink)
        pen.line((13, 31, 23, 27), fill=shade)
    else:
        pen.polygon([(10, 38), (15, 26), (21, 38)], fill=shade, outline=ink)
        pen.ellipse((3, 7, 28, 31), outline=metal, width=2)
        pen.ellipse((10, 7, 22, 31), outline=shine)
        pen.ellipse((3, 15, 28, 23), outline=metal)
        pen.line((4, 30, 27, 7), fill=shine)
        pen.ellipse((14, 17, 18, 21), fill=shade, outline=shine)
    if level >= 2:
        for x in (5, 25):
            pen.rectangle((x, 29, x+1, 39), fill=metal)
            pen.ellipse((x-1, 26, x+2, 29), fill=shine, outline=ink)
    if level == 3:
        pen.line([(2, 28), (2, 11), (7, 7)], fill=metal)
        pen.line([(29, 28), (29, 11), (24, 7)], fill=metal)
        pen.polygon([(11, 5), (16, 1), (21, 5), (16, 7)], fill=shine, outline=ink)
    return image


def draw_icon():
    # Cloudy Skies samples the top-left 12 x 8, Almanac displays all 16 x 16.
    image = Image.new("RGBA", (16, 16))
    pen = ImageDraw.Draw(image)
    pen.ellipse((3, 0, 8, 5), fill="#e4b766", outline="#765033")
    for y, start, end in ((4, 1, 9), (6, 3, 11), (7, 0, 6)):
        pen.line((start, y, end, y), fill="#94bfc4")
    pen.arc((1, 2, 14, 14), 15, 160, fill="#9a7450")
    pen.polygon([(7, 10), (9, 12), (7, 14), (5, 12)], fill="#f3d295")
    return image


if __name__ == "__main__":
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for index, name in enumerate(("Seismoscope", "WindCrow", "Sundial", "Armillary")):
        for tier in (1, 2, 3):
            draw_instrument(index, tier).save(OUTPUT / f"{name}{tier}.png")
    draw_icon().save(OUTPUT / "OmenIcon.png")
