"""python3 tools/sheet.py <folder> <prefix> <columns> <out.jpg> [height]: joins previews into one labelled sheet."""
import sys, glob, os; from PIL import Image, ImageDraw, ImageFont
d, pre, cols, out = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]; h = int(sys.argv[5]) if len(sys.argv) > 5 else 900
fs = sorted(glob.glob(f'{d}/{pre}*.png')); w = round(h * 1179 / 2556); pad = h // 40; lab = h // 16
rows = -(-len(fs) // cols); S = Image.new('RGB', (cols * (w + pad) + pad, rows * (h + pad + lab) + pad), '#f4f1ea'); D = ImageDraw.Draw(S)
try: F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', lab // 2)
except OSError: F = ImageFont.load_default(lab // 2)
for i, f in enumerate(fs):
    x, y = pad + (i % cols) * (w + pad), pad + (i // cols) * (h + pad + lab)
    S.paste(Image.open(f).convert('RGB').resize((w, h), Image.LANCZOS), (x, y))
    D.text((x + w / 2, y + h + lab / 2), ' '.join(os.path.basename(f)[:-4].split('-')[2:]).capitalize(), fill='#3a3a3a', font=F, anchor='mm')
S.save(out, quality=92)
