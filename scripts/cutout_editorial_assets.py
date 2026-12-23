"""Cut out pure-white backgrounds (including trapped interior pockets between
arms/hair/fingers) from the 3 editorial illustrations with zero white halo on dark mode."""

import os
from collections import deque
import numpy as np
from PIL import Image

BRAIN_DIR = r'C:\Users\ACER NİTRO\.gemini\antigravity\brain\26cb3b0e-d8ac-4b6f-9771-a727ddb325b3'
ASSETS_DIR = os.path.join(os.path.dirname(__file__), '..', 'assets', 'onboarding')
PREVIEW_PATH = os.path.join(BRAIN_DIR, 'scratch', 'cutout_dark_verify.png')

SOURCES = [
    ('editorial_slide_1.png', 'focal_editorial_character_1798042178164.jpg'),
    ('editorial_slide_2.png', 'focal_hero_editorial_illustration_1798042179680.jpg'),
    ('editorial_slide_3.png', 'focal_editorial_character_1798042182776.jpg'),
]

TARGET_MAX_HEIGHT = 1040


def dilate_mask(mask: np.ndarray, iterations: int = 1) -> np.ndarray:
    out = mask.copy()
    for _ in range(iterations):
        nxt = out.copy()
        nxt[1:, :] |= out[:-1, :]
        nxt[:-1, :] |= out[1:, :]
        nxt[:, 1:] |= out[:, :-1]
        nxt[:, :-1] |= out[:, 1:]
        out = nxt
    return out


def find_pure_white_pockets(pure_white: np.ndarray, min_area: int = 28) -> np.ndarray:
    """Find all connected components of pure white (#F8F8F8+) with area >= min_area."""
    h, w = pure_white.shape
    seen = np.zeros((h, w), dtype=bool)
    pockets = np.zeros((h, w), dtype=bool)

    ys, xs = np.where(pure_white)
    for sy, sx in zip(ys.tolist(), xs.tolist()):
        if seen[sy, sx]:
            continue
        comp: list[tuple[int, int]] = []
        q: deque[tuple[int, int]] = deque([(sy, sx)])
        seen[sy, sx] = True
        while q:
            cy, cx = q.popleft()
            comp.append((cy, cx))
            for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                if 0 <= ny < h and 0 <= nx < w and not seen[ny, nx] and pure_white[ny, nx]:
                    seen[ny, nx] = True
                    q.append((ny, nx))
        if len(comp) >= min_area:
            for cy, cx in comp:
                pockets[cy, cx] = True
    return pockets


def process_illustration(src_path: str, dst_path: str) -> Image.Image:
    img = Image.open(src_path).convert('RGB')
    arr = np.array(img, dtype=np.float32)
    h, w, _ = arr.shape

    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    min_c = np.minimum(np.minimum(r, g), b)
    max_c = np.maximum(np.maximum(r, g), b)
    sat = max_c - min_c
    luma = 0.299 * r + 0.587 * g + 0.114 * b

    # 1. Seed exterior white background + any trapped pure-white background pockets (>= 28px)
    is_white_bg = (min_c > 234.0) & (sat < 18.0)
    pure_white_seed = (min_c > 246.0) & (sat < 8.0)
    pocket_seeds = find_pure_white_pockets(pure_white_seed, min_area=28)

    visited = np.zeros((h, w), dtype=bool)
    queue: deque[tuple[int, int]] = deque()

    # Border seeds
    for x in range(w):
        if is_white_bg[0, x] and not visited[0, x]:
            visited[0, x] = True
            queue.append((0, x))
        if is_white_bg[h - 1, x] and not visited[h - 1, x]:
            visited[h - 1, x] = True
            queue.append((h - 1, x))
    for y in range(h):
        if is_white_bg[y, 0] and not visited[y, 0]:
            visited[y, 0] = True
            queue.append((y, 0))
        if is_white_bg[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True
            queue.append((y, w - 1))

    # Trapped interior pure-white pocket seeds (arm gaps, hair gaps, finger gaps)
    py, px = np.where(pocket_seeds & ~visited)
    for y, x in zip(py.tolist(), px.tolist()):
        visited[y, x] = True
        queue.append((y, x))

    # Flood fill slightly softer anti-aliased white pixels connected to background/pockets
    while queue:
        cy, cx = queue.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_white_bg[ny, nx]:
                visited[ny, nx] = True
                queue.append((ny, nx))

    # 2. Clean 2px anti-aliased edge defringing (eliminates all white halo on dark #111215)
    ring1 = dilate_mask(visited, 1) & ~visited
    ring2 = dilate_mask(visited, 2) & ~visited

    alpha = np.where(visited, 0.0, 1.0).astype(np.float32)

    # Soft alpha on bright neutral fringe pixels next to ink outlines
    white_blend_alpha = np.clip((242.0 - luma) / 145.0, 0.0, 1.0)
    is_fringe_bright = (luma > 150.0) & (sat < 36.0)
    alpha = np.where(ring1 & is_fringe_bright, white_blend_alpha * 0.45, alpha)
    alpha = np.where(ring2 & ~ring1 & (luma > 195.0) & (sat < 28.0), white_blend_alpha * 0.8, alpha)

    # Un-premultiply RGB against white (255) on semi-transparent edge pixels
    edge_semi = (alpha > 0.02) & (alpha < 0.99)
    safe_a = np.where(edge_semi, np.maximum(alpha, 0.14), 1.0)
    out_r = np.where(edge_semi, np.clip((r - 255.0 * (1.0 - safe_a)) / safe_a, 0.0, 255.0), r)
    out_g = np.where(edge_semi, np.clip((g - 255.0 * (1.0 - safe_a)) / safe_a, 0.0, 255.0), g)
    out_b = np.where(edge_semi, np.clip((b - 255.0 * (1.0 - safe_a)) / safe_a, 0.0, 255.0), b)

    alpha_u8 = np.where(alpha > 0.06, np.clip(alpha * 255.0, 0, 255), 0).astype(np.uint8)
    rgba = np.dstack([
        out_r.astype(np.uint8),
        out_g.astype(np.uint8),
        out_b.astype(np.uint8),
        alpha_u8,
    ])

    result = Image.fromarray(rgba, 'RGBA')
    bbox = result.getbbox()
    if bbox is not None:
        result = result.crop(bbox)

    rw, rh = result.size
    if rh > TARGET_MAX_HEIGHT:
        scale = TARGET_MAX_HEIGHT / float(rh)
        result = result.resize((max(1, int(round(rw * scale))), TARGET_MAX_HEIGHT), Image.Resampling.LANCZOS)

    result.save(dst_path, format='PNG', optimize=True)
    print(f'{os.path.basename(dst_path)}: {result.size[0]}x{result.size[1]} ({os.path.getsize(dst_path)/1024:.1f} KB)')
    return result


def main() -> None:
    os.makedirs(ASSETS_DIR, exist_ok=True)
    os.makedirs(os.path.dirname(PREVIEW_PATH), exist_ok=True)

    cutouts: list[Image.Image] = []
    for out_name, raw_name in SOURCES:
        src = os.path.join(BRAIN_DIR, raw_name)
        dst = os.path.join(ASSETS_DIR, out_name)
        cutouts.append(process_illustration(src, dst))

    canvas_w = sum(im.size[0] for im in cutouts) + 120
    canvas_h = max(im.size[1] for im in cutouts) + 60
    preview = Image.new('RGBA', (canvas_w, canvas_h), (17, 18, 21, 255))
    x = 30
    for im in cutouts:
        preview.alpha_composite(im, (x, canvas_h - im.size[1]))
        x += im.size[0] + 30
    preview.convert('RGB').save(PREVIEW_PATH, quality=92)
    print(f'Dark preview saved: {PREVIEW_PATH}')


if __name__ == '__main__':
    main()
