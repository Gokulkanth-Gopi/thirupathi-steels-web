"""Cuts the shop's real boards out of its photos, flattened, for the 3D yard.
python scripts/yard/boards.py <folder with IMG_7148 and IMG_7153> <out folder>"""
import sys
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps
SRC, OUT = sys.argv[1:3]
photo = lambda n: np.asarray(ImageOps.exif_transpose(Image.open(f'{SRC}/IMG_{n}.JPG')).convert('RGB'))
gate, shed = photo(7153), photo(7148)


def flat(img, quad, w, h):
    """quad: corners tl tr br bl, measured on a 2000 px wide copy of the photo."""
    q = np.float32(quad) * (img.shape[1] / 2000)
    big = cv2.warpPerspective(img, cv2.getPerspectiveTransform(q, np.float32([[0, 0], [w * 2, 0], [w * 2, h * 2], [0, h * 2]])), (w * 2, h * 2), flags=cv2.INTER_CUBIC)
    return Image.fromarray(cv2.resize(big, (w, h), interpolation=cv2.INTER_AREA))


def cover(im, box, like):
    """Paints over box with the colour the board has at like, soft at the edge."""
    a = np.asarray(im).astype(float); x0, y0, x1, y1 = like; col = np.median(a[y0:y1, x0:x1], (0, 1)); k = np.zeros(a.shape[:2], 'f4'); x0, y0, x1, y1 = box; k[y0:y1, x0:x1] = 1
    k = np.maximum(cv2.GaussianBlur(k, (0, 0), 9), k * .0)[..., None]; return Image.fromarray((a * (1 - k) + col * k).astype('u1'))


def save(im, name, q=84): im.save(f'{OUT}/{name}.webp', quality=q, method=6); print(name, im.size)


font = lambda f, s: ImageFont.truetype(f'C:/Windows/Fonts/{f}', s)
# the shop's Tamil name as painted on its own sign: Pillow cannot join Tamil letters, so it is never typed here
NAME = flat(gate, [(869, 648), (1141, 645), (1143, 753), (870, 758)], 2176, 768).crop((36, 580, 960, 676))


def name_on(im, x, y, w):
    n = NAME.convert('L').resize((w, NAME.height * w // NAME.width)); k = np.clip((np.asarray(n).astype(float) - 70) / 110, 0, 1)[..., None]
    at = np.asarray(im).astype(float); h = n.height; at[y:y + h, x:x + w] = at[y:y + h, x:x + w] * k + np.array([28, 28, 34]) * (1 - k); return Image.fromarray(at.astype('u1'))



save(flat(gate, [(82, 86), (1895, 216), (1917, 449), (42, 345)], 2048, 302), 'arch', 86)
save(flat(gate, [(869, 648), (1141, 645), (1143, 753), (870, 758)], 1088, 384), 'sign', 86)
save(flat(shed, [(380, 408), (1258, 408), (1250, 640), (378, 640)], 1024, 280), 'back')
a, b = flat(gate, [(453, 904), (664, 894), (655, 1147), (437, 1154)], 512, 512), flat(gate, [(666, 894), (741, 894), (735, 1084), (658, 1146)], 256, 512)
im = Image.new('RGB', (768, 512)); im.paste(a, (0, 0)); im.paste(b, (512, 0)); save(im, 'counter')

# the gate post hides part of these boards; only the hidden letters are drawn again
s = flat(gate, [(88, 446), (505, 626), (503, 786), (62, 747)], 1024, 440); s = cover(s, (0, 0, 425, 320), (640, 20, 940, 60)); d = ImageDraw.Draw(s)
d.rectangle((0, 339, 640, 440), fill=(206, 208, 208)); save(name_on(s, 24, 358, 590), 'suryadev')

t = flat(gate, [(177, 760), (427, 791), (431, 890), (188, 902)], 640, 260); y = Image.new('RGB', (640, 440)); y.paste(t, (0, 0))
y.paste(t.crop((0, 6, 640, 40)).resize((640, 184)), (0, 256))
low = np.asarray(y).astype(float); m = np.clip((np.arange(440) - 350) / 6, 0, 1)[:, None, None]; low = low * (1 - m) + low.mean(2, keepdims=True) * np.array([.16, .24, .5]) * m
save(Image.fromarray(low.astype('u1')), 'tisconwall')

# office street wall: Tata board, the real window, teal plaster
W, H = 1024, 1152; f = Image.new('RGB', (W, H), (203, 140, 26)); d = ImageDraw.Draw(f); d.rectangle((150, 560, W, H), fill=(28, 74, 84))
rng = np.random.default_rng(2); n = sum(cv2.resize(rng.normal(size=(k, k)), (W, H), interpolation=cv2.INTER_CUBIC) * q for k, q in ((7, 9), (26, 7), (110, 4)))
f = Image.fromarray(np.clip(np.asarray(f) + n[..., None], 0, 255).astype('u1'))
c = flat(gate, [(1279, 610), (1741, 608), (1745, 793), (1281, 791)], 960, 390); arr = np.asarray(c).copy()
mask = np.zeros(arr.shape[:2], 'u1'); mask[:, 60:112] = 255; mask[:, 922:] = 255; c = Image.fromarray(cv2.inpaint(arr, mask, 5, cv2.INPAINT_TELEA)); d = ImageDraw.Draw(c)
c = cover(cover(cover(c, (0, 0, 432, 390), (435, 20, 470, 120)), (590, 250, 960, 390), (640, 120, 780, 220)), (770, 0, 960, 110), (640, 120, 780, 220)); d = ImageDraw.Draw(c); bf = font('ARIBLK.TTF', 62); d.text((44, 108), 'TATA', font=bf, fill='white'); d.text((44, 178), 'TISCON', font=bf, fill='white'); d.text((332, 178), 'SD', font=bf, fill=(240, 214, 30))
c = name_on(c, 610, 300, 330); f.paste(c, (40, 130)); f.paste(flat(gate, [(1364, 797), (1630, 797), (1632, 888), (1366, 889)], 620, 230), (240, 575)); save(f, 'front')

g = flat(gate, [(1536, 881), (1869, 879), (1888, 1108), (1561, 1110)], 800, 540); d = ImageDraw.Draw(g)
d.rectangle((0, 0, 268, 330), fill=(232, 214, 24)); fb = font('impact.ttf', 84); d.text((36, 40), 'AGNI', font=fb, fill=(205, 28, 34)); d.text((36, 140), '550D', font=font('impact.ttf', 104), fill=(205, 28, 34))
d.rectangle((0, 330, 150, 540), fill=(170, 40, 38)); d.rectangle((0, 452, 196, 540), fill=(170, 40, 38)); save(g, 'agniboard')
