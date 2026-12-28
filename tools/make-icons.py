"""Render Range Ready's original hat icon using only Python's standard library."""
from pathlib import Path
import struct
import zlib

ROOT = Path(__file__).resolve().parents[1] / "icons"
ROOT.mkdir(exist_ok=True)


def inside(x, y, points):
    result = False
    last_x, last_y = points[-1]
    for next_x, next_y in points:
        if (next_y > y) != (last_y > y):
            crossing = (last_x - next_x) * (y - next_y) / (last_y - next_y) + next_x
            if x < crossing:
                result = not result
        last_x, last_y = next_x, next_y
    return result


def pixel(x, y):
    background = (57, 69, 49)
    if 0.365 < ((x - 0.5) ** 2 + (y - 0.5) ** 2) ** 0.5 < 0.375:
        return (198, 154, 84)
    crown = [(0.32, 0.52), (0.36, 0.29), (0.43, 0.25), (0.5, 0.32),
             (0.57, 0.25), (0.64, 0.29), (0.68, 0.52)]
    if inside(x, y, crown):
        return (168, 88, 55) if y > 0.455 else (243, 239, 229)
    if ((x - 0.5) / 0.31) ** 2 + ((y - 0.55) / 0.075) ** 2 < 1:
        return (243, 239, 229)
    # Two small R monograms below the hat.
    for offset in (0.365, 0.525):
        dx = x - offset
        if 0.65 < y < 0.76 and 0 < dx < 0.025:
            return (198, 154, 84)
        if 0.65 < y < 0.675 and 0 < dx < 0.085:
            return (198, 154, 84)
        if 0.675 < y < 0.7 and 0.06 < dx < 0.085:
            return (198, 154, 84)
        if 0.695 < y < 0.715 and 0 < dx < 0.085:
            return (198, 154, 84)
        if 0.71 < y < 0.76 and abs(dx - (y - 0.71) - 0.035) < 0.015:
            return (198, 154, 84)
    return background


def png(size, name):
    rows = bytearray()
    for y in range(size):
        rows.append(0)
        for x in range(size):
            samples = [pixel((x + dx) / size, (y + dy) / size) for dx in (0.25, 0.75) for dy in (0.25, 0.75)]
            rows.extend(round(sum(sample[channel] for sample in samples) / 4) for channel in range(3))

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    header = struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)
    data = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(bytes(rows))) + chunk(b"IEND", b"")
    (ROOT / name).write_bytes(data)


for dimension, filename in [(180, "apple-touch-icon.png"), (192, "icon-192.png"),
                            (512, "icon-512.png"), (512, "icon-maskable-512.png")]:
    png(dimension, filename)
