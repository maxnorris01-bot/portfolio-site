"""SatPOV v2 PR 5b J5 (amendment 1): brightness step across latitude joins of a shipped texture.

    python3 -I scripts/satpov-v2-gate/seams.py <texture.bmp> <lat> [<lat> ...]

Step = |mean luma of the 4 rows above the join row - mean luma of the 4 rows below|, over the full row. Natural = the same measure
5 deg above and 5 deg below the join, averaged. Pass: step - natural <= 1.6 (the limit set from PR 5's Venus join).
"""
import struct, sys

fn, lats = sys.argv[1], [float(v) for v in sys.argv[2:]]
b = open(fn, 'rb').read()
off = struct.unpack_from('<I', b, 10)[0]
W, H = struct.unpack_from('<ii', b, 18)
bp = struct.unpack_from('<H', b, 28)[0] // 8
up = H > 0
H = abs(H)
rb = ((W * bp) + 3) // 4 * 4


def rowluma(j):
    o = off + ((H - 1 - j) if up else j) * rb
    return sum(0.0722 * b[o + x * bp] + 0.7152 * b[o + x * bp + 1] + 0.2126 * b[o + x * bp + 2] for x in range(W)) / W


def step(j):
    return abs(sum(rowluma(j - 1 - i) for i in range(4)) / 4 - sum(rowluma(j + i) for i in range(4)) / 4)


ok = True
for lat in lats:
    j = int(round((90 - lat) / 180 * H))
    d = int(round(5 / 180 * H))
    s, nat = step(j), (step(j - d) + step(j + d)) / 2
    p = s - nat <= 1.6
    ok &= p
    print(f'{fn.split("/")[-1]} join {lat:+.2f} deg: step {s:.2f}, natural {nat:.2f}, excess {s - nat:.2f} (limit 1.6)  {"pass" if p else "FAIL"}')
print('J5', 'PASS' if ok else 'FAIL')
