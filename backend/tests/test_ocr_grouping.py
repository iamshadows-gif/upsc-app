from upsc_platform.ocr_grouping import Block, group_blocks


def test_interleaved_columns_and_byline():
    blocks = [
        Block("section_header", "Council votes on transit", .05, .1, .46, .15),
        Block("section_header", "Storms reach coast", .54, .1, .94, .15),
        Block("section_header", "Alex Doe", .05, .17, .12, .18),
        Block("text", "Town, January 12", .05, .182, .23, .19),
        Block("text", "Rain arrived along the entire shoreline this morning.", .54, .2, .94, .38),
        Block("text", "Members backed a new bus network for the whole city.", .05, .2, .46, .37),
        Block("text", "Continued on page 8", .18, .38, .46, .39),
    ]
    rows = group_blocks(blocks[::-1], 4, 600, 800)
    assert rows == group_blocks(blocks, 4, 600, 800)
    left, right = rows
    assert left["text"].startswith("Alex Doe Town, January 12 Members")
    assert left["continued_on"] == 8 and left["bbox_hint"] == [30, 720]
    assert "Rain" not in left["text"] and "Members" not in right["text"]


def test_multicolumn_order_with_stacked_story_and_detached_ad():
    blocks = [
        Block("title", "New policy", .02, .02, .95, .09),
        Block("text", "First paragraph describing changes.", .02, .10, .45, .17),
        Block("text", "Second paragraph", .02, .18, .45, .25),
        Block("text", "Third paragraph", .52, .10, .95, .25),
        Block("title", "Another story", .02, .27, .45, .32),
        Block("text", "A separate report about the recent election results.", .02, .34, .45, .44),
        Block("text", "SHOP TODAY", .03, .82, .42, .88),
    ]
    one, two = group_blocks(blocks, 1, 1000, 1200)
    assert one["text"].endswith("Second paragraph Third paragraph")
    assert two["text"] == blocks[5].text


def test_inset_and_embedded_jump():
    rows = [
        Block("title", "New proposals", .02, .01, .89, .06),
        Block("text", "A report examined the cost of providing more", .02, .07, .24, .35),
        Block("section_header", "Details", .26, .07, .41, .078),
        Block("text", "Overview", .26, .08, .72, .09),
        Block("list_item", "Proposals", .26, .10, .45, .13),
        Block("text", "Source", .26, .14, .72, .15),
        Block("text", "public services. »CONTINUED ON PAGE 9", .26, .16, .48, .35),
    ]
    story, = group_blocks(rows, 1, 900, 1300)
    assert "more public services.\n\nDetails" in story["text"]
    assert story["continued_on"] == 9
    assert "inset_text" in story["review_reasons"]

