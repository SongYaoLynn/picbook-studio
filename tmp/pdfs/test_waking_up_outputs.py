from pathlib import Path

from PIL import Image, ImageChops
from pypdf import PdfReader


OUT_DIR = Path("output/pdf")
RENDER_DIR = Path("tmp/pdfs/waking-up-output-render")


def assert_pdf(path, expected_pages, expected_width, expected_height):
    assert path.exists(), f"Missing {path}"
    reader = PdfReader(str(path))
    assert len(reader.pages) == expected_pages
    page = reader.pages[0]
    assert round(float(page.mediabox.width), 1) == expected_width
    assert round(float(page.mediabox.height), 1) == expected_height


def assert_render_has_content(path):
    assert path.exists(), f"Missing render {path}"
    image = Image.open(path).convert("RGB")
    white = Image.new("RGB", image.size, "white")
    diff = ImageChops.difference(image, white)
    assert diff.getbbox(), f"Render is blank: {path}"


assert_pdf(OUT_DIR / "001 Waking Up - single pages no blank.pdf", 19, 396.8, 469.7)
assert_pdf(OUT_DIR / "001 Waking Up - A4 centered no blank.pdf", 19, 595.3, 841.9)
for name in (
    "final-single-01.png",
    "final-single-05.png",
    "final-a4-01.png",
    "final-a4-05.png",
):
    assert_render_has_content(RENDER_DIR / name)
