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
    # Headline in the left column only; the story's body continues in the
    # right column. The right-column blocks must stay with the same story and
    # be read after the left column, not scattered as separate candidates.
    rows = group_blocks([
        Block("title", "Headline in the left column only", .02, .02, .36, .07),
        Block("text", "Left column paragraph one describing the main event in detail for its readers across the country and abroad today.", .02, .09, .36, .17),
        Block("text", "Left column paragraph two continuing the narrative with more details and context for its readers this morning.", .02, .18, .36, .26),
        Block("text", "Right column continuation paragraph moving the story across to the second column for its audience today.", .38, .09, .64, .17),
        Block("text", "Right column continuation paragraph adding more detail on the wider implications of the story for readers.", .38, .18, .64, .26),
        Block("title", "Third story", .72, .02, .98, .07),
        Block("text", "Third column body text for its own story, entirely separate from the main narrative for the readership.", .72, .09, .98, .26),
    ], 2, 1000, 1200)
    by_headline = {r["headline"]: r for r in rows}
    assert set(by_headline) == {"Headline in the left column only", "Third story"}
    main = by_headline["Headline in the left column only"]
    assert "Left column paragraph one" in main["text"]
    assert "Right column continuation paragraph moving" in main["text"]
    # Reading order: left column before right column.
    assert main["text"].index("Left column paragraph two") < main["text"].index("Right column continuation paragraph moving")
    third = by_headline["Third story"]
    assert "Right column continuation" not in third["text"]


def test_display_ad_text_is_never_absorbed_by_a_story():
    rows = group_blocks([
        Block("title", "Narrow headline in left column", .02, .02, .36, .07),
        Block("text", "Left column paragraph one describing the main event in detail for its readers.", .02, .09, .36, .17),
        Block("text", "Left column paragraph two continuing the story with more details and context.", .02, .18, .36, .26),
        Block("text", "SHOP TODAY AT THE BIG MARKET", .38, .09, .64, .14),
        Block("text", "Right column continuation paragraph moving the story across to the second column for its audience today.", .38, .20, .64, .30),
    ], 2, 1000, 1200)
    by_headline = {r["headline"]: r for r in rows}
    assert set(by_headline) == {"Narrow headline in left column"}
    text = by_headline["Narrow headline in left column"]["text"]
    assert "SHOP TODAY" not in text
    assert "Right column continuation paragraph moving" in text


def test_large_vertical_gap_keeps_story_separate():
    rows = group_blocks([
        Block("title", "Story headline", .02, .02, .36, .07),
        Block("text", "Left column first paragraph describing the main event in detail.", .02, .09, .36, .17),
        Block("text", "Left column second paragraph continuing with details.", .02, .18, .36, .26),
        Block("text", "Continuation text that appears far below the large ad band with plenty of unrelated text around it.", .38, .42, .64, .58),
    ], 2, 1000, 1200)
    assert set(r["headline"] for r in rows) == {"Story headline", "OCR page 2"}
    story = next(r for r in rows if r["headline"] == "Story headline")
    assert "far below" not in story["text"]


def test_continuation_without_story_evidence_stays_unassigned():
    # The headline's story starts in its own column -> only then may blocks in
    # the adjacent column be treated as continuation; with no evidence, no merge.
    rows = group_blocks([
        Block("title", "Headline with no story in its column", .02, .02, .36, .07),
        Block("text", "Right column continuation with no headline of its own, no story in the left column and long enough prose to be kept.", .38, .09, .64, .17),
    ], 2, 1000, 1200)
    assert [r["headline"] for r in rows] == ["OCR page 2"]
    assert "unassigned_text" in rows[0]["review_reasons"]
