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

def render_icon(width, height, scale_factor=0.44, transparent_bg=False, circular_mask=False):
    buf = bytearray(width * height * 4)
    cx = width / 2.0
    cy = height / 2.0
    min_dim = min(width, height)
    scale = min_dim * scale_factor
    circle_r = min_dim * 0.48

    for y in range(height):
        ny = y / height
        bg_r = int(11 + 10 * (1.0 - ny))
        bg_g = int(18 + 14 * (1.0 - ny))
        bg_b = int(34 + 22 * (1.0 - ny))

        for x in range(width):
            px_dist = math.hypot(x - cx, y - cy)
            if circular_mask and px_dist > circle_r:
                continue

            dx = (x - cx) / scale
            dy = (y - cy) / scale
            r = math.hypot(dx, dy)

            if transparent_bg:
                pr, pg, pb, pa = 0, 0, 0, 0
            else:
                pr, pg, pb, pa = bg_r, bg_g, bg_b, 255
                if r < 1.35:
                    glow = max(0.0, 1.0 - r / 1.35) ** 2.4 * 0.22
                    pr = min(255, int(pr + 245 * glow))
                    pg = min(255, int(pg + 158 * glow))
                    pb = min(255, int(pb + 11 * glow))

            d_sq1 = max(abs(dx), abs(dy))
            rx = (dx + dy) * 0.70710678
            ry = (dx - dy) * 0.70710678
            d_sq2 = max(abs(rx), abs(ry))
            oct_dist = min(d_sq1, d_sq2)

            if 0.80 <= oct_dist <= 0.90:
                t = (dx + dy + 2.0) / 4.0
                pr = int(217 + 35 * t)
                pg = int(140 + 62 * t)
                pb = int(12 + 48 * t)
                pa = 255
            elif oct_dist < 0.80:
                pr, pg, pb, pa = 15, 23, 42, 255
                if 0.70 <= oct_dist <= 0.735:
                    pr, pg, pb = 245, 180, 45

                bar_hit = False
                if -0.40 <= dx <= -0.22 and -0.05 <= dy <= 0.38:
                    pr, pg, pb = 16, 185, 129
                    bar_hit = True
                elif -0.09 <= dx <= 0.09 and -0.34 <= dy <= 0.38:
                    pr, pg, pb = 251, 191, 36
                    bar_hit = True
                elif 0.22 <= dx <= 0.40 and -0.18 <= dy <= 0.38:
                    pr, pg, pb = 56, 189, 248
                    bar_hit = True

                if not bar_hit and -0.46 <= dx <= 0.46 and 0.42 <= dy <= 0.49:
                    pr, pg, pb = 245, 158, 11

                if abs(dx) + abs(dy + 0.50) <= 0.11:
                    pr, pg, pb = 253, 224, 71

            idx = (y * width + x) * 4
            buf[idx] = pr
            buf[idx + 1] = pg
            buf[idx + 2] = pb
            buf[idx + 3] = pa

    return make_png(width, height, buf)

def write_png(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as f:
        f.write(data)

def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    res = os.path.join(root, 'android', 'app', 'src', 'main', 'res')

    # Android mipmaps
    mipmaps = [
        ('mipmap-mdpi', 48, 108),
        ('mipmap-hdpi', 72, 162),
        ('mipmap-xhdpi', 96, 216),
        ('mipmap-xxhdpi', 144, 324),
        ('mipmap-xxxhdpi', 192, 432),
    ]
    for folder, ic_sz, fg_sz in mipmaps:
        base = os.path.join(res, folder)
        write_png(os.path.join(base, 'ic_launcher.png'), render_icon(ic_sz, ic_sz, 0.44))
        write_png(os.path.join(base, 'ic_launcher_round.png'), render_icon(ic_sz, ic_sz, 0.42, circular_mask=True))
        write_png(os.path.join(base, 'ic_launcher_foreground.png'), render_icon(fg_sz, fg_sz, 0.31, transparent_bg=True))
        print(f'Updated {folder}')

    # Splash screens (reuse compact high-res renders cleanly)
    splash_port = render_icon(480, 800, 0.34)
    splash_land = render_icon(800, 480, 0.34)
    splash_sq = render_icon(640, 640, 0.32)

    write_png(os.path.join(res, 'drawable', 'splash.png'), splash_sq)
    for d in ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']:
        write_png(os.path.join(res, f'drawable-port-{d}', 'splash.png'), splash_port)
        write_png(os.path.join(res, f'drawable-land-{d}', 'splash.png'), splash_land)
    print('Updated all Android splash screens!')

if __name__ == '__main__':
    main()
