"""SatPOV v2 PR 5d (amendment 4): the shared 24-bit BMP writer, every row padded to a multiple of 4 bytes."""
import struct


def write_bmp(path, W, H, pix):
    """pix(x, j) -> (r, g, b) for column x and row j counted from the top."""
    rb = ((W * 3) + 3) // 4 * 4
    buf = bytearray(rb * H)
    for j in range(H):
        base = (H - 1 - j) * rb
        for x in range(W):
            r, g, b = pix(x, j)
            buf[base + 3 * x:base + 3 * x + 3] = bytes((b, g, r))
    open(path, 'wb').write(b'BM' + struct.pack('<IHHI', 54 + len(buf), 0, 0, 54) + struct.pack('<IiiHHIIiiII', 40, W, H, 1, 24, 0, len(buf), 2835, 2835, 0, 0) + buf)
