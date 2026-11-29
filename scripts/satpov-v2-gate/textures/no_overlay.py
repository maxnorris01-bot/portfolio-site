"""SatPOV v2 PR 5f gate (amendment 1): no diagnostic overlay colour in shipped textures or docs images.

    python3 -I scripts/satpov-v2-gate/textures/no_overlay.py <scratch dir> <image> [<image> ...]

Each image (JPEG or PNG) is decoded with sips to BMP; overlay-coloured pixels are R >= 200, G <= 60, B >= 200 (the pure-magenta diagnostic
overlay, allowing for JPEG drift). Exit 0 when every image has 0 such pixels.
"""
import importlib.util, os, subprocess, sys
s = importlib.util.spec_from_file_location('e13lib', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'e13lib.py')); L = importlib.util.module_from_spec(s); s.loader.exec_module(L)
d, imgs = sys.argv[1], sys.argv[2:]
bad = 0
for i, fn in enumerate(imgs):
    out = os.path.join(d, f'no_overlay_{i}.bmp')
    subprocess.run(['sips', '-s', 'format', 'bmp', fn, '--out', out], check=True, capture_output=True)
    W, H, R = L.load(out)
    n = sum(1 for r in R for c in r if c[0] >= 200 and c[1] <= 60 and c[2] >= 200)
    bad += n > 0
    print(f'{os.path.basename(fn)}: {W}x{H}, overlay-coloured pixels {n}  {"PASS" if n == 0 else "FAIL"}')
sys.exit(1 if bad else 0)
