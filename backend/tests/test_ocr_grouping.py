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



def test_story_continuing_into_next_column_stays_one_story():
    blocks = [
        Block("title", "Headline in the left column only", .02, .02, .36, .07),
        Block("text", "Left column paragraph one describing the main event in detail for its readers across the country and abroad today.", .02, .09, .36, .17),
        Block("text", "Left column paragraph two continuing the narrative with more details and context for its readers this morning.", .02, .18, .36, .26),
        Block("text", "Right column continuation paragraph moving the story across to the second column for its audience today.", .38, .09, .64, .17),
        Block("text", "Right column continuation paragraph adding more detail on the wider implications of the story for readers.", .38, .18, .64, .26),
        Block("title", "Third story", .72, .02, .98, .07),
        Block("text", "Third column body text for its own story, entirely separate from the main narrative for the readership.", .72, .09, .98, .26),
    ]
    rows = group_blocks(blocks, 2, 1000, 1200)
    by_headline = {r["headline"]: r for r in rows}
    assert len(rows) == 2
    main = by_headline["Headline in the left column only"]
    assert "Left column paragraph one" in main["text"]
    assert "Right column continuation paragraph" in main["text"]
    # Reading order: left column before right column.
    assert main["text"].index("Left column paragraph two") < main["text"].index("Right column continuation paragraph moving")
    third = by_headline["Third story"]
    assert "Right column continuation" not in third["text"]


def test_unassigned_text_is_a_single_candidate():
    blocks = [
        Block("title", "Real headline", .02, .02, .98, .08),
        Block("text", "The real story has a substantial body of text describing the main event in real terms for its audience.", .02, .10, .98, .20),
        Block("text", "A long continuation paragraph that appears far below the display ad band with plenty of unrelated text.", .02, .60, .98, .75),
        Block("text", "Another continuation paragraph further down the page, continuing the same style of text and imagery.", .02, .76, .98, .90),
    ]
    rows = group_blocks(blocks, 9, 1000, 1200)
    unassigned = [r for r in rows if r["headline"] == "OCR page 9"]
    assert len(unassigned) == 1
    assert "long continuation paragraph" in unassigned[0]["text"]
    assert "Another continuation paragraph" in unassigned[0]["text"]
