from copy import deepcopy
from pathlib import Path

from pypdf import PdfReader, PdfWriter, Transformation
from pypdf.generic import RectangleObject


INPUT = Path("/Users/songyao01/Downloads/打印/G1 有声PDF/001 Waking Up.pdf")
OUT_DIR = Path("output/pdf")
OUT_DIR.mkdir(parents=True, exist_ok=True)

BOOKLET_SAFE = OUT_DIR / "001 Waking Up - single pages booklet-safe.pdf"
NO_BLANK = OUT_DIR / "001 Waking Up - single pages no blank.pdf"
A4_NO_BLANK = OUT_DIR / "001 Waking Up - A4 centered no blank.pdf"
A4_CLEAN_NO_BLANK = OUT_DIR / "001 Waking Up - A4 centered clean no blank.pdf"
INNER_TRIM = 12


def crop_page(page, left, bottom, right, top):
    cropped = deepcopy(page)
    box = RectangleObject([left, bottom, right, top])
    cropped.mediabox = box
    cropped.cropbox = box
    cropped.trimbox = box
    cropped.artbox = box
    cropped.bleedbox = box
    return cropped


def normalize_page(page):
    normalized = deepcopy(page)
    left = float(normalized.mediabox.left)
    bottom = float(normalized.mediabox.bottom)
    if left or bottom:
        normalized.add_transformation(Transformation().translate(tx=-left, ty=-bottom))
    width = float(normalized.mediabox.width)
    height = float(normalized.mediabox.height)
    box = RectangleObject([0, 0, width, height])
    normalized.mediabox = box
    normalized.cropbox = box
    normalized.trimbox = box
    normalized.artbox = box
    normalized.bleedbox = box
    return normalized


def trim_page(page, points=INNER_TRIM):
    trimmed = deepcopy(page)
    box = trimmed.cropbox
    left = float(box.left) + points
    bottom = float(box.bottom) + points
    right = float(box.right) - points
    top = float(box.top) - points
    return crop_page(trimmed, left, bottom, right, top)


def split_halves(page):
    box = page.cropbox
    left = float(box.left)
    right = float(box.right)
    bottom = float(box.bottom)
    top = float(box.top)
    mid = left + (right - left) / 2
    return (
        crop_page(page, left, bottom, mid, top),
        crop_page(page, mid, bottom, right, top),
    )


def whole_page(page):
    box = page.cropbox
    return crop_page(page, float(box.left), float(box.bottom), float(box.right), float(box.top))


reader = PdfReader(str(INPUT))
safe_pages = []
no_blank_pages = []
back_cover = None

for index, page in enumerate(reader.pages, start=1):
    width = float(page.cropbox.width)
    height = float(page.cropbox.height)
    is_spread = width > height * 1.35

    if not is_spread:
        single = whole_page(page)
        safe_pages.append(single)
        no_blank_pages.append(deepcopy(single))
        continue

    left_page, right_page = split_halves(page)

    if index == 1:
        # Source page 1 is back cover on the left and front cover on the right.
        safe_pages.append(right_page)
        no_blank_pages.append(deepcopy(right_page))
        back_cover = left_page
    elif index == 2:
        # Right half is intentionally blank; preserve it only for booklet-safe pagination.
        safe_pages.extend([left_page, right_page])
        no_blank_pages.append(deepcopy(left_page))
    else:
        safe_pages.extend([left_page, right_page])
        no_blank_pages.extend([deepcopy(left_page), deepcopy(right_page)])

if back_cover is not None:
    safe_pages.append(back_cover)
    no_blank_pages.append(deepcopy(back_cover))

for output, pages in ((BOOKLET_SAFE, safe_pages), (NO_BLANK, no_blank_pages)):
    writer = PdfWriter()
    for page in pages:
        writer.add_page(page)
    with output.open("wb") as handle:
        writer.write(handle)

def write_a4_centered(output, pages):
    writer = PdfWriter()
    a4_width = 595.2756
    a4_height = 841.8898
    for source_page in pages:
        normalized_source = normalize_page(source_page)
        source_width = float(normalized_source.mediabox.width)
        source_height = float(normalized_source.mediabox.height)
        scale = min((a4_width - 72) / source_width, (a4_height - 72) / source_height)
        x = (a4_width - source_width * scale) / 2
        y = (a4_height - source_height * scale) / 2
        page = writer.add_blank_page(width=a4_width, height=a4_height)
        page.merge_transformed_page(
            normalized_source,
            Transformation().scale(scale).translate(tx=x, ty=y),
        )
    with output.open("wb") as handle:
        writer.write(handle)


write_a4_centered(A4_NO_BLANK, no_blank_pages)
write_a4_centered(A4_CLEAN_NO_BLANK, [trim_page(page) for page in no_blank_pages])

print(f"Wrote {BOOKLET_SAFE} ({len(safe_pages)} pages)")
print(f"Wrote {NO_BLANK} ({len(no_blank_pages)} pages)")
print(f"Wrote {A4_NO_BLANK} ({len(no_blank_pages)} pages)")
print(f"Wrote {A4_CLEAN_NO_BLANK} ({len(no_blank_pages)} pages)")
