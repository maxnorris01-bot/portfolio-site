"""SatPOV v2 PR 5d gate (amendment 4, E7): the shared BMP writer round-trips a 721-pixel-wide image unsheared through the system decoder.

    python3 -I scripts/satpov-v2-gate/textures/bmp_check.py <scratch dir>

Writes a 721 x 7 pattern with bmpio.write_bmp, converts it with sips to PNG, decodes that PNG (zlib, all five filter types) and compares
every pixel. Exit 0 when identical.
"""
import importlib.util, os, struct, subprocess, sys, zlib

here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('bmpio', os.path.join(here, 'bmpio.py')); bmpio = importlib.util.module_from_spec(spec); spec.loader.exec_module(bmpio)
d = sys.argv[1]; W, H = 721, 7
pat = lambda x, j: ((x * 7 + j * 31) % 256, (x * 13 + j * 5) % 256, (x + j * 97) % 256)
bmpio.write_bmp(f'{d}/bmpcheck.bmp', W, H, pat)
subprocess.run(['sips', '-s', 'format', 'png', f'{d}/bmpcheck.bmp', '--out', f'{d}/bmpcheck.png'], check=True, capture_output=True)
b = open(f'{d}/bmpcheck.png', 'rb').read(); p = 8; idat = b''; ihdr = None
while p < len(b):
    n = struct.unpack('>I', b[p:p + 4])[0]; t = b[p + 4:p + 8]; c = b[p + 8:p + 8 + n]
    if t == b'IHDR': ihdr = struct.unpack('>IIBBBBB', c)
    if t == b'IDAT': idat += c
    p += 12 + n
w, h, depth, ctype = ihdr[:4]; bpp = {2: 3, 6: 4}[ctype]; raw = zlib.decompress(idat); stride = w * bpp; rows = []; prev = bytearray(stride)
for j in range(h):
    f = raw[j * (stride + 1)]; line = bytearray(raw[j * (stride + 1) + 1:(j + 1) * (stride + 1)])
    for i in range(stride):
        a = line[i - bpp] if i >= bpp else 0; up = prev[i]; ul = prev[i - bpp] if i >= bpp else 0
        if f == 1: line[i] = (line[i] + a) & 255
        elif f == 2: line[i] = (line[i] + up) & 255
        elif f == 3: line[i] = (line[i] + (a + up) // 2) & 255
        elif f == 4:
            pp = a + up - ul; pa, pb, pc = abs(pp - a), abs(pp - up), abs(pp - ul)
            line[i] = (line[i] + (a if pa <= pb and pa <= pc else up if pb <= pc else ul)) & 255
    rows.append(line); prev = line
bad = sum(1 for j in range(H) for x in range(W) if tuple(rows[j][x * bpp:x * bpp + 3]) != pat(x, j))
print(f'BMP round trip {W}x{H}: decoded {w}x{h}, {bad} pixels differ  {"PASS" if (w, h) == (W, H) and bad == 0 else "FAIL"}')
sys.exit(0 if (w, h) == (W, H) and bad == 0 else 1)
