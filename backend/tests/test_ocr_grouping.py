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


def test_spanning_lines_do_not_dominate_column_estimate():
    # Page with a few page-spanning kicker lines (len >= 85 chars, wide) and
    # two real narrow body columns. The spanning lines must not dominate the
    # column estimate -- otherwise the headline-owned columns merge and the
    # stories cross-absorb each other.
    blocks = [
        Block("text", "A long spanning kicker line with plenty of words and wide coverage about news in this country today", .02, .02, .98, .04),
        Block("text", "Another page-spanning kicker line, similarly long and wide, setting the scene for what follows here", .02, .05, .98, .07),
        Block("text", "A third page-spanning kicker with plenty of words to keep the estimate anchored on the page width", .02, .08, .98, .10),
        Block("title", "Headline in the left column only", .02, .12, .34, .17),
        Block("text", "Left column A with a fair amount of prose in it to be kept and attributed to its headline.", .02, .19, .34, .24),
        Block("text", "Left column B continuing the story inside the same column with a fair amount of prose remaining", .02, .25, .34, .30),
        Block("text", "Right column A in the separate column with a fair amount of prose for the second story", .38, .19, .70, .24),
        Block("text", "Right column B continuing with more prose so the columns are internally consistent", .38, .25, .70, .30),
    ]
    rows = group_blocks(blocks, 1, 1000, 1200)
    by_headline = {r["headline"]: r for r in rows}
    assert "Headline in the left column only" in by_headline
    story = by_headline["Headline in the left column only"]
    assert "Left column A" in story["text"]
    assert "Right column A" not in story["text"]
    assert "Left column B" in story["text"]


def test_index_sidebar_does_not_absorb_far_column_body():
    # An index sidebar box (INSIDE / PAGES 11, 20 / KOPARDI RAPE / EISENKOT SET)
    # sits to the LEFT of a story whose headline spans the page, at the SAME
    # vertical band as the story's left column (real Indian Express page geometry).
    # The sidebar must not own the story's body text.
    blocks = [
        Block("text", "A page-spanning kicker line with plenty of words and wide coverage about news in this country today", .02, .02, .98, .04),
        Block("text", "Another page-spanning kicker line, similarly long and wide, setting the scene for what follows here", .02, .05, .98, .07),
        Block("text", "A third page-spanning kicker with plenty of words to keep the estimate anchored on the page width", .02, .08, .98, .10),
        Block("title", "Spanning headline about the city's railway station", .254, .170, .744, .190),
        Block("section_header", "INSIDE", .000, .193, .050, .208),
        Block("section_header", "PAGES 11, 20", .189, .196, .244, .203),
        Block("section_header", "KOPARDI RAPE,", .000, .205, .092, .214),
        Block("section_header", "EISENKOT SET", .126, .205, .212, .213),
        Block("text", "Left column body first paragraph in the story's column with enough words to be kept and attributed.", .252, .193, .369, .205),
        Block("text", "Left column body second paragraph continuing the story within the same column region here.", .252, .206, .370, .215),
        Block("text", "Right column body text in the story's second column area continuing the same story for the reader.", .628, .193, .741, .205),
    ]
    rows = group_blocks(blocks, 1, 2250, 3576)
    by_headline = {r["headline"]: r for r in rows}
    assert "Spanning headline about the city's railway station" in by_headline
    story = by_headline["Spanning headline about the city's railway station"]
    assert "Left column body first" in story["text"]
    assert "Left column body second" in story["text"]
    assert "KOPARDI" not in story["text"]
    assert "PAGES 11, 20" not in story["text"]
    assert "Right column body text" in story["text"]


def test_multi_line_headline_merges_into_one_anchor():
    # Real Indian Express geometry: the headline is two stacked title blocks
    # with a hair of overlap. The story headline must keep every line; only
    # the last line must not be chosen.
    blocks = [
        Block("text", "A page-spanning kicker line with plenty of words and wide coverage about news in this country today", .02, .02, .98, .04),
        Block("title", "'Like an airport system': In New Delhi station", .25, .14, .74, .175),
        Block("title", "revamp, concourse over track, elevated entry", .25, .172, .74, .187),
        Block("text", "Byline New Delhi, December 22 Body paragraph with enough words to be kept in the story body.", .25, .20, .48, .245),
        Block("text", "Right column body with the same story continuing in its second column and many more words.", .50, .20, .74, .245),
    ]
    rows = group_blocks(blocks, 1, 2250, 3576)
    headline_story = [r for r in rows if "revamp" in r["headline"]]
    assert len(headline_story) == 1
    headline = headline_story[0]["headline"]
    assert "'Like an airport system': In New Delhi station" in headline
    assert "revamp, concourse over track, elevated entry" in headline
    assert "Byline New Delhi" in headline_story[0]["text"]


def test_kicker_is_not_merged_with_headline():
    # The kicker line sits directly above a multi-line headline; kickers must
    # stay their own anchor, not become part of the story headline.
    blocks = [
        Block("text", "A page-spanning kicker line with plenty of words and wide coverage about news in this country today", .02, .02, .98, .04),
        Block("section_header", "TO EASE CONGESTION AROUND AJMERI GATE, PAHARGANJ", .25, .13, .59, .143),
        Block("title", "'Like an airport system': In New Delhi station", .25, .145, .74, .16),
        Block("title", "revamp, concourse over track, elevated entry", .25, .160, .74, .175),
        Block("text", "Byline New Delhi, December 22 Body paragraph with enough words to be kept in the story body.", .25, .185, .48, .245),
        Block("text", "Right column body with the same story continuing in its second column and many more words.", .50, .185, .74, .245),
    ]
    rows = group_blocks(blocks, 1, 2250, 3576)
    headline_story = [r for r in rows if "revamp" in r["headline"]]
    assert len(headline_story) == 1
    headline = headline_story[0]["headline"]
    assert "TO EASE CONGESTION" not in headline
    assert "'Like an airport system': In New Delhi station" in headline
