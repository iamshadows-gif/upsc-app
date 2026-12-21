from upsc_platform import articles


def test_multiline_headlines_and_independent_stories(monkeypatch):
    lines = [
        {"text": "First important", "x": 20, "y": 700, "size": 24},
        {"text": "headline today", "x": 20, "y": 675, "size": 24},
        {"text": "Second separate story", "x": 300, "y": 700, "size": 22},
        {"text": "First story starts here and describes a development in substantial detail.", "x": 20, "y": 640, "size": 9},
        {"text": "More information belongs to the first story and its readers.", "x": 20, "y": 625, "size": 9},
        {"text": "Second article starts here and covers an entirely different development.", "x": 300, "y": 640, "size": 9},
        {"text": "More information belongs to the second story and its readers.", "x": 300, "y": 625, "size": 9},
    ]
    monkeypatch.setattr(articles, "_extract_lines", lambda page: lines)
    results = articles.separate_page(None, 3)
    assert len(results) == 2
    first = next(r for r in results if r["headline"] == "First important headline today")
    second = next(r for r in results if r["headline"] == "Second separate story")
    assert "First story" in first["text"] and "Second article" not in first["text"]
    assert "Second article" in second["text"] and "First story" not in second["text"]
    assert all(r["page"] == 3 and r["review_required"] for r in results)


def test_no_headline_or_no_body_yields_no_candidate(monkeypatch):
    monkeypatch.setattr(articles, "_extract_lines", lambda page: [
        {"text": "A headline without an article", "x": 20, "y": 700, "size": 24},
        {"text": "short caption", "x": 20, "y": 650, "size": 9},
    ])
    assert articles.separate_page(None, 1) == []

def test_headline_without_body_does_not_take_nearby_story(monkeypatch):
    story = "The nearby story has a substantial body with details for its readers. " * 2
    story = story.strip()
    lines = []
    lines.append({"text": "Headline without any body", "x": 20, "y": 700, "size": 24})
    lines.append({"text": "Nearby story with body", "x": 20, "y": 640, "size": 24})
    lines.append({"text": story, "x": 20, "y": 620, "size": 9})
    monkeypatch.setattr(articles, "_extract_lines", lambda page: lines)
    results = articles.separate_page(None, 2)
    assert len(results) == 1
    assert results[0]["headline"] == "Nearby story with body"
    assert results[0]["text"] == story.strip()

def test_close_side_by_side_articles_keep_separate_bodies(monkeypatch):
    first = "First article provides details of a nearby local development."
    second = "Second article reports a separate event for its readers."
    lines = []
    lines.append({"text": "First local report", "x": 20, "y": 700, "size": 24})
    lines.append({"text": "Second local report", "x": 140, "y": 700, "size": 24})
    lines.append({"text": first, "x": 20, "y": 675, "size": 9})
    lines.append({"text": first, "x": 20, "y": 650, "size": 9})
    lines.append({"text": second, "x": 140, "y": 675, "size": 9})
    lines.append({"text": second, "x": 140, "y": 650, "size": 9})
    monkeypatch.setattr(articles, "_extract_lines", lambda page: lines)
    results = articles.separate_page(None, 4)
    by_headline = {r["headline"]: r for r in results}
    assert set(by_headline) == {"First local report", "Second local report"}
    assert by_headline["First local report"]["text"] == f"{first} {first}"
    assert by_headline["Second local report"]["text"] == f"{second} {second}"
    assert len(results) == 2


def test_glyph_ligatures_are_cleaned():
    assert articles._clean("The /f_irst /f_ile /f_lows o\ufb00") == "The first file flows off"
    assert articles._clean("सरकार की नीति") == "सरकार की नीति"


def test_drop_cap_is_joined_without_altering_other_lines():
    lines = [
        {"text": "T", "x": 100, "y": 180, "size": 37},
        {"text": "he first line of a story", "x": 130, "y": 200, "size": 9},
        {"text": "continues on another line", "x": 130, "y": 190, "size": 9},
        {"text": "Another line nearby", "x": 100, "y": 170, "size": 9},
        {"text": "I", "x": 500, "y": 200, "size": 24},
    ]
    cleaned = articles._restore_drop_caps(lines)
    assert cleaned[0]["text"] == "The first line of a story"
    assert cleaned[1]["text"] == "continues on another line"
    assert cleaned[2]["text"] == "Another line nearby"
    assert lines[1]["text"] == "he first line of a story"


def test_drop_cap_without_nearby_lowercase_line_is_ignored():
    lines = [
        {"text": "T", "x": 100, "y": 100, "size": 30},
        {"text": "unrelated line", "x": 500, "y": 120, "size": 9},
    ]
    assert articles._restore_drop_caps(lines) == [lines[1]]


def test_staggered_neighbour_and_split_jump_notice():
    def line(text, x, y, size=9):
        return dict(text=text, x=x, y=y, size=size)

    left = "Left report covers the city budget and investments. " * 3
    right = "Right report covers the election and its results. " * 3
    stories = articles._separate([
        line("Council approves local investment plan", 20, 700, 24),
        line("New election results announced", 140, 710, 24),
        line(left.strip(), 20, 660), line(right.strip(), 140, 660),
        line("2027.", 140, 645), line("CONTINUED ON", 140, 630),
        line("PAGE 11", 140, 620),
    ], 3)
    by_x = {s["bbox_hint"][0]: s for s in stories}
    assert by_x[20]["text"] == left.strip()
    assert by_x[20]["continued_on"] is None
    assert by_x[140]["text"] == right + "2027."
    assert by_x[140]["continued_on"] == 11


def test_printed_page_jump_with_shorter_headline():
    start = dict(page=3, headline="All stakeholders consulted on draft digital safety guidelines",
                 text="Opening", continued_on=11)
    end = dict(page=13, headline="Stakeholders consulted on draft digital norms", text="Ending")
    joined = articles._join_stories([start, end], {11: [13]})
    assert len(joined) == 1
    assert joined[0]["source_pages"] == [3, 13]
    assert joined[0]["text"] == "Opening\n\nEnding"
    assert joined[0]["continued_on"] is None


def test_uncertain_continuations_stay_separate():
    start = dict(page=3, headline="Council approves new housing plan", text="Opening", continued_on=11)
    end = dict(page=13, headline=start["headline"], text="Ending")
    for stories, labels in [
        ([start, end], {11: [13, 14]}),
        ([start, end, end.copy()], {11: [13]}),
        ([start, start.copy(), end], {11: [13]}),
        ([start, dict(end, headline="Council discusses new budget")], {11: [13]}),
    ]:
        result = articles._join_stories(stories, labels)
        assert len(result) == len(stories)
        assert result[0]["continued_on"] == 11


def test_unrelated_block_before_article_in_pdf_stream_is_not_included():
    def line(text, y, size=9):
        return {"text": text, "x": 20, "y": y, "size": size}

    raw = [line("DISCLAIMER: An unrelated notice about advertisements.", 450),
           line("The disclaimer continues with further unrelated details.", 440)]
    raw += [line("News body line number " + str(i) + " gives important details.", 690 - i * 12)
            for i in range(7)]
    raw += [line("Local council announces public plan", 740, 24),
            line("Reporter name", 710)]
    article, = articles._separate(raw, 1)
    assert "News body line number 0" in article["text"]
    assert "News body line number 6" in article["text"]
    assert "DISCLAIMER" not in article["text"]
    assert "unrelated" not in article["text"]
