from io import BytesIO

import pytest
from pypdf import PdfWriter
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject

from upsc_platform.articles import separate_pdf, _separate


def make_paper(scale, count):
    writer = PdfWriter()
    page = writer.add_blank_page(width=750 * scale, height=800 * scale)
    font = DictionaryObject({NameObject("/Type"): NameObject("/Font"),
                             NameObject("/Subtype"): NameObject("/Type1"),
                             NameObject("/BaseFont"): NameObject("/Helvetica")})
    page[NameObject("/Resources")] = DictionaryObject({
        NameObject("/Font"): DictionaryObject({NameObject("/F1"): font})})
    commands = []
    # Interleave lines across columns in the PDF stream.
    for row in range(9):
        for col in range(count):
            x = 20 + col * 220
            y = 700 + 24 * col - (30 + 12 * row if row else 0)
            text = f"Regional report number {col}" if not row else f"Column {col} details on line {row}."
            size = 21 if not row else 9
            commands.append(f"BT /F1 {size*scale} Tf {x*scale} {y*scale} Td ({text}) Tj ET")
    stream = DecodedStreamObject()
    stream.set_data(chr(10).join(commands).encode())
    page[NameObject("/Contents")] = writer._add_object(stream)
    data = BytesIO()
    writer.write(data)
    return data.getvalue()


@pytest.mark.parametrize("scale,count", [(0.6, 1), (1, 2), (1.8, 3)])
def test_scaled_and_interleaved_newspaper_pages(scale, count):
    articles = separate_pdf(make_paper(scale, count))
    assert len(articles) == count
    for article in articles:
        col = int(article["headline"][-1])
        assert article["bbox_hint"][0] == pytest.approx((20 + col * 220) * scale)
        assert article["text"] == " ".join(f"Column {col} details on line {i}." for i in range(1, 9))


def test_single_story_reads_down_columns_and_flags_detached_footer():
    lines = [dict(text="Regional council announces local development plan", x=20, y=700, size=24)]
    for row in range(6):
        for x in (20, 160):
            lines.append(dict(text=f"Report column {x} row {row}.", x=x, y=660-12*row, size=9))
    lines.append(dict(text="Small print advertisement footer", x=160, y=420, size=5))
    story, = _separate(lines, 1)
    assert story["text"] == " ".join(l["text"] for l in sorted(lines[1:-1], key=lambda l: l["x"]))
    assert "large_vertical_gap" in story["review_reasons"]


def test_centered_headline_with_indented_first_line_and_wider_body():
    lines = [dict(text=f"Local report includes detail {i}.", x=55 if i == 0 else 30,
                  y=600-12*i, size=9) for i in range(9)]
    lines.extend([dict(text="Council announces city plans", x=50, y=730, size=30),
                  dict(text="for transport", x=158, y=698, size=30),
                  dict(text="Local reporter", x=30, y=625, size=9)])
    article, = _separate(lines, 1)
    assert article["headline"] == "Council announces city plans for transport"
    assert article["text"] == "Local reporter " + " ".join(l["text"] for l in lines[:9])
