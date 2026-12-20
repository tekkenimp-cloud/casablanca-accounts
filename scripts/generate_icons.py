import os
import math
import struct
import zlib

def make_png(width, height, rgba_bytes):
    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)

    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)
        raw.extend(rgba_bytes[y * stride : (y + 1) * stride])

    ihdr = struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0)
    idat = zlib.compress(bytes(raw), 9)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', ihdr) + chunk(b'IDAT', idat) + chunk(b'IEND', b'')

def render_icon(size, is_splash=False):
    # High-craft Casablanca emblem: deep obsidian navy gradient + warm gold geometric arch & ledger bars
    buf = bytearray(size * size * 4)
    cx = size / 2.0
    cy = size / 2.0
    scale = (size * 0.28) if is_splash else (size * 0.44)

    for y in range(size):
        ny = y / size
        # Subtle vertical obsidian gradient
        bg_r = int(11 + 10 * (1.0 - ny))
        bg_g = int(18 + 14 * (1.0 - ny))
        bg_b = int(34 + 22 * (1.0 - ny))

        for x in range(size):
            dx = (x - cx) / scale
            dy = (y - cy) / scale
            r = math.hypot(dx, dy)

            pr, pg, pb, pa = bg_r, bg_g, bg_b, 255

            # Soft radial gold glow behind emblem
            if r < 1.35:
                glow = max(0.0, 1.0 - r / 1.35) ** 2.4 * 0.22
                pr = min(255, int(pr + 245 * glow))
                pg = min(255, int(pg + 158 * glow))
                pb = min(255, int(pb + 11 * glow))

            # Outer Islamic 8-point star / double rotated square frame
            d_sq1 = max(abs(dx), abs(dy))
            rx = (dx + dy) * 0.70710678
            ry = (dx - dy) * 0.70710678
            d_sq2 = max(abs(rx), abs(ry))
            oct_dist = min(d_sq1, d_sq2)

            if 0.80 <= oct_dist <= 0.90:
                # Gold metallic border
                t = (dx + dy + 2.0) / 4.0
                pr = int(217 + 35 * t)
                pg = int(140 + 62 * t)
                pb = int(12 + 48 * t)
            elif oct_dist < 0.80:
                # Rich deep royal navy medallion interior
                pr, pg, pb = 15, 23, 42

                # Inner crisp ring
                if 0.70 <= oct_dist <= 0.735:
                    pr, pg, pb = 245, 180, 45

                # Financial rising bars + crescent/crown dot inside medallion
                # Three balanced upward accounting bars (representing Cash, Card, Presto / Profit)
                bar_hit = False
                # Left bar (emerald)
                if -0.40 <= dx <= -0.22 and -0.05 <= dy <= 0.38:
                    pr, pg, pb = 16, 185, 129
                    bar_hit = True
                # Center bar (gold - tallest)
                elif -0.09 <= dx <= 0.09 and -0.34 <= dy <= 0.38:
                    pr, pg, pb = 251, 191, 36
                    bar_hit = True
                # Right bar (sky/gold)
                elif 0.22 <= dx <= 0.40 and -0.18 <= dy <= 0.38:
                    pr, pg, pb = 56, 189, 248
                    bar_hit = True

                # Gold base line under bars
                if not bar_hit and -0.46 <= dx <= 0.46 and 0.42 <= dy <= 0.49:
                    pr, pg, pb = 245, 158, 11

                # Diamond crown accent at top center
                if abs(dx) + abs(dy + 0.50) <= 0.11:
                    pr, pg, pb = 253, 224, 71

            idx = (y * size + x) * 4
            buf[idx] = pr
            buf[idx + 1] = pg
            buf[idx + 2] = pb
            buf[idx + 3] = pa

    return make_png(size, size, buf)

def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    pub = os.path.join(root, 'public')
    assets = os.path.join(root, 'assets')
    os.makedirs(pub, exist_ok=True)
    os.makedirs(assets, exist_ok=True)

    targets = [
        (os.path.join(pub, 'favicon.png'), 64, False),
        (os.path.join(pub, 'apple-touch-icon.png'), 180, False),
        (os.path.join(pub, 'pwa-192x192.png'), 192, False),
        (os.path.join(pub, 'pwa-512x512.png'), 512, False),
        (os.path.join(assets, 'icon.png'), 512, False),
        (os.path.join(assets, 'splash.png'), 1024, True),
    ]

    for path, sz, is_splash in targets:
        data = render_icon(sz, is_splash=is_splash)
        with open(path, 'wb') as f:
            f.write(data)
        print(f'Generated {path} ({sz}x{sz})')

if __name__ == '__main__':
    main()
