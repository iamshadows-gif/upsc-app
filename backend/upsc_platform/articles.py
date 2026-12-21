"""Experimental, newspaper article candidates from PDF text positions.

These heuristics do not understand photographs or adverts.
Results require human review and must not be represented as verified articles.
"""

from collections import Counter
from io import BytesIO
import re
import unicodedata

from pypdf import PdfReader

from .layout import normalize, measure, reading_order


def _clean(text):
    text = unicodedata.normalize("NFC", text.replace("\x00", ""))
    # Some embedded newspaper fonts expose ligatures as glyph names rather
    # than their characters. Restrict replacement to the observed encodings.
    for source, target in (("/f_i", "fi"), ("/f_l", "fl"),
                           ("\ufb00", "ff"), ("\ufb01", "fi"), ("\ufb02", "fl"),
                           ("\ufb03", "ffi"), ("\ufb04", "ffl")):
        text = text.replace(source, target)
    return " ".join(text.split())


def _extract_lines(page):
    lines = []

    def visit(text, cm, tm, font, size):
        text = _clean(text)
        if not text or not any(c.isalnum() for c in text):
            return
        # Keep oversized single capital letters for possible drop caps only.
        if len(text) == 1 and not text.isdigit() and not (text.isupper() and size >= 18):
            return
        # Apply the PDF graphics transform to the text origin. Complex rotated
        # or transformed text is intentionally left for a future layout engine.
        x = tm[4] * cm[0] + tm[5] * cm[2] + cm[4]
        y = tm[4] * cm[1] + tm[5] * cm[3] + cm[5]
        scale = (abs(cm[0]) + abs(cm[3])) / 2
        effective_size = size * scale
        if 4 <= effective_size <= 100 and 0 <= x <= float(page.mediabox.width) and 0 <= y <= float(page.mediabox.height):
            lines.append({"text": text, "x": x, "y": y, "size": effective_size})

    page.extract_text(visitor_text=visit)
    return lines


def _restore_drop_caps(lines):
    """Join oversized initial capitals to a neighbouring body line."""
    lines = [dict(line) for line in lines]
    caps = [line for line in lines if len(line["text"]) == 1
            and line["text"].isupper() and line["size"] >= 18]
    used = set()
    for cap in caps:
        options = [
            line for line in lines
            if len(line["text"]) > 1 and line["size"] <= cap["size"] * .5
            and 0 <= line["x"] - cap["x"] <= cap["size"] * 1.5
            and 0 <= line["y"] - cap["y"] <= cap["size"] * 1.1
            and line["text"][0].islower()
            and id(line) not in used
        ]
        if options:
            target = min(options, key=lambda line: (-line["y"], line["x"] - cap["x"]))
            target["text"] = cap["text"] + target["text"]
            used.add(id(target))
    # A disconnected capital is not meaningful as article body text.
    return [line for line in lines if len(line["text"]) > 1 or line["text"].isdigit()]


def _headline_groups(lines):
    if not lines:
        return []
    sizes = Counter(round(line["size"]) for line in lines if 6 <= line["size"] <= 14)
    body_size = sizes.most_common(1)[0][0] if sizes else 9
    minimum = max(13, body_size * 1.6)
    headings = [line for line in lines if line["size"] >= minimum and len(line["text"]) >= 5
                and not re.fullmatch(r"[A-Z\W\d]+", line["text"])]
    headings.sort(key=lambda line: (-line["y"], line["x"]))
    groups = []
    for line in headings:
        match = next((g for g in groups if (abs(g["x"] - line["x"]) < 12
                      or abs(g["x"] + g["width"] / 2 - line["x"]
                             - len(line["text"]) * line["size"] * .24) < max(12, line["size"] * .55))
                      and abs(g["size"] - line["size"]) < 2
                      and 0 < g["bottom"] - line["y"] <= line["size"] * 1.5), None)
        if match:
            if abs(match["x"] - line["x"]) >= 12:
                match["centered"] = True
            match["lines"].append(line["text"])
            match["bottom"] = line["y"]
            match["width"] = max(match["width"], len(line["text"]) * line["size"] * .48)
        else:
            groups.append({"x": line["x"], "top": line["y"], "bottom": line["y"],
                           "size": line["size"], "lines": [line["text"]],
                           "width": len(line["text"]) * line["size"] * .48})
    return [g for g in groups if len(" ".join(g["lines"]).split()) >= 3]


def separate_page(page, page_number):
    return _separate(_extract_lines(page), page_number)


_NOTICE_START = re.compile(r"^[ (»►→…]*(?:CONTINUED ON|शेष|आगे|जारी|पृष्ठ|पेज|पृ)", re.I)
_PAGE = r"(?:पृष्ठ|पेज|पृ[.॰]?)\s*(?:संख्या|सं[.॰]?)?\s*[-:–]?\s*([0-9०-९]{1,3})"
_JUMP = re.compile(
    rf"(?:CONTINUED ON\s+(?:PAGE\s*)?([0-9०-९]{{1,3}})"
    rf"|(?:शेष(?:\s+भाग)?|आगे|जारी)\s*{_PAGE}(?:\s*पर)?"
    rf"|{_PAGE}\s*पर\s*(?:शेष|जारी))", re.I
)


def _continuation_target(text):
    match = _JUMP.fullmatch(text.strip(" ()»►→….।"))
    if match:
        return int(next(value for value in match.groups() if value))
    return None


def _headline_terms(text):
    # Python's \w splits Hindi words at vowel signs and the virama.
    text = _clean(text).casefold().replace("\u200c", "").replace("\u200d", "")
    words = re.findall(r"[\w\u0900-\u0963\u0970-\u097f]{3,}", text)
    return set(words) - {"में", "लिए", "नहीं", "हैं", "और", "साथ", "हुआ", "होगा", "किया"}


def _separate(raw, page_number):
    normalized, scale = normalize(raw)
    lines = _restore_drop_caps(normalized)
    margins, spacing = measure(lines)
    jumps = []
    notices = set()
    for i, line in enumerate(lines):
        if i in notices or not _NOTICE_START.match(line["text"]):
            continue
        for count in range(1, min(3, len(lines) - i) + 1):
            part = lines[i + count - 1]
            if abs(part["y"] - line["y"]) > 35 or abs(part["x"] - line["x"]) > 95:
                break
            notice = " ".join(item["text"] for item in lines[i:i+count])
            target = _continuation_target(notice)
            if target:
                if i + count < len(lines):
                    suffix = lines[i + count]
                    if (suffix["text"].strip("।.)") == "पर"
                            and abs(suffix["x"] - line["x"]) <= 95
                            and abs(suffix["y"] - line["y"]) <= 35
                            and _continuation_target(notice + " पर") == target):
                        notices.add(i + count)
                jumps.append((line, target))
                notices.update(range(i, i + count))
                break
    groups = _headline_groups([line for i, line in enumerate(lines) if i not in notices])
    heading_positions = {(g["x"], g["top"]) for g in groups}
    # Headlines sharing a horizontal band define separate column ranges.
    for g in groups:
        g["left"] = g["x"] - 12
        if g.get("centered"):
            # A centred deck may extend left of the first headline line.
            g["left"] = min([g["left"]] + [m - 2 for m in margins
                                           if 0 < g["x"] - m <= 3 * spacing])
        neighbours = [h["x"] for h in groups if h["x"] > g["x"] + 40
                      and h["top"] >= g["bottom"] - 12 and h["bottom"] <= g["top"] + 12]
        g["right"] = min(neighbours, default=float("inf")) - 12
        g["body"] = []
        g["reasons"] = set()
        g["index"] = next(i for i, l in enumerate(lines)
                          if l["x"] == g["x"] and l["y"] == g["top"])
    # Some publishers emit a complete story in reading order immediately
    # before its heading. Only trust contiguous runs that fit its region.
    claimed = set()
    for g in groups:
        run = []
        for i in range(g["index"] - 1, -1, -1):
            line = lines[i]
            # A large backward jump in the same column marks an unrelated
            # block preceding the article in the PDF content stream.
            if (run and abs(line["x"] - lines[run[-1]]["x"]) < 36
                    and lines[run[-1]]["y"] - line["y"] > 9 * spacing):
                break
            if (i in notices or i in claimed or line["size"] >= g["size"] * .8
                    or not g["left"] <= line["x"] < min(g["right"], g["x"] + max(110, g["width"] * 1.15))
                    or not 0 < g["bottom"] - line["y"] <= 100 * spacing
                    or re.search(r"PAGE\s+\d+|CONTINUED ON", line["text"])):
                break
            run.append(i)
        if len(run) >= 5 and abs(lines[run[-1]]["x"] - g["x"]) < 45 and g["bottom"] - lines[run[-1]]["y"] < 20 * spacing:
            claimed.update(run)
            g["run"] = [lines[i] for i in reversed(run)]
    for i, line in enumerate(lines):
        if (line["x"], line["y"]) in heading_positions:
            continue
        if i in notices or i in claimed or re.fullmatch(r"[0-9a-fA-F-]{36}|/L\d+", line["text"]):
            continue
        options = [g for g in groups if line["size"] < g["size"] * .8
                   and 0 < g["bottom"] - line["y"] <= 100 * spacing
                   and g["left"] <= line["x"] < min(g["right"], g["x"] + max(g["width"], 95) + 12)]
        if options:
            # A nearby aligned headline owns its column, even if the
            # neighbouring headline extends across it and sits slightly lower.
            aligned = [g for g in options if abs(g["x"] - line["x"]) <= 16]
            nearest = min(options, key=lambda g: (g["bottom"], abs(g["x"] - line["x"])))
            owner = min(aligned, key=lambda g: g["bottom"]) if aligned else nearest
            if owner["bottom"] > nearest["bottom"] + 4 * spacing:
                owner = nearest
            if owner is not nearest:
                owner["reasons"].add("competing_headlines")
            owner["body"].append(line)

    candidates = []
    for g in groups:
        if "run" in g:
            # Preserve the deck and byline above the opening paragraph.
            prefix = [l for l in g["body"] if l["y"] > g["run"][0]["y"]
                      and g["left"] <= l["x"] < g["x"] + 16]
            body = sorted(prefix, key=lambda l: -l["y"]) + g["run"]
        else:
            body, flags = reading_order(g["body"], margins, spacing)
            g["reasons"].update(flags)
        text = " ".join(l["text"] for l in body)
        if len(text) < 100 or (len(text) < 300 and
                (len(re.findall(r"\bPAGE\s+\d+", text)) >= 2 or
                 (len(body) <= 4 and g["bottom"] - body[0]["y"] > 160))):
            continue
        # Locate an explicit jump in the same column, even below long stories.
        markers = {
            target for line, target in jumps
            if g["left"] <= line["x"] < min(g["right"], g["x"] + max(g["width"], 95) + 12)
            and -5 <= body[-1]["y"] - line["y"] <= 65
        }
        text = re.sub(r"(?<=[a-z])-\s+(?=[a-z])", "", text)
        if len(markers) > 1:
            g["reasons"].add("conflicting_continuations")
        if len(text) < 200:
            g["reasons"].add("short_body")
        candidates.append({"review_reasons": sorted(g["reasons"]), "page": page_number, "headline": " ".join(g["lines"]),
                           "text": text, "review_required": True,
                           "method": "pdf_layout_heuristic", "bbox_hint": [round(g["x"]/scale,1), round(g["top"]/scale,1)],
                           "continued_on": next(iter(markers)) if len(markers)==1 else None})
    return candidates


def _join_stories(stories, printed):
    proposals = {}
    for i, story in enumerate(stories):
        target = story.get("continued_on")
        if not target or len(printed.get(target, [])) != 1:
            continue
        page = printed[target][0]
        if page <= story["page"]:
            continue
        words = _headline_terms(story["headline"])
        matches = []
        for j, other in enumerate(stories):
            if other["page"] != page:
                continue
            terms = _headline_terms(other["headline"])
            shared = len(terms & words)
            if shared >= 3 and (shared / len(terms | words) >= .55 or
                               (shared >= 4 and shared / len(terms | words) >= .5)):
                matches.append(j)
        if len(matches) == 1:
            proposals[i] = matches[0]
    counts = Counter(proposals.values())
    links = {i:j for i,j in proposals.items() if counts[j] == 1}
    tails = set(links.values())
    result = []
    for i, story in enumerate(stories):
        if i in tails:
            continue
        merged = dict(story, source_pages=[story["page"]])
        while i in links:
            i = links[i]
            merged["text"] += "\n\n" + stories[i]["text"]
            merged["review_reasons"] = sorted(set(merged.get("review_reasons", [])) | set(stories[i].get("review_reasons", [])))
            merged["source_pages"].append(stories[i]["page"])
            merged["continued_on"] = stories[i].get("continued_on")
        if merged.get("continued_on"):
            merged["review_reasons"] = [*merged.get("review_reasons", []), "unresolved_continuation"]
        result.append(merged)
    return result


def separate_pdf(data):
    reader = PdfReader(BytesIO(data), strict=False)
    printed, stories = {}, []
    for number, page in enumerate(reader.pages, 1):
        raw = _extract_lines(page)
        w,h = float(page.mediabox.width), float(page.mediabox.height)
        labels = {int(l["text"]) for l in raw if re.fullmatch(r"[0-9०-९]{1,3}",l["text"])
                  and (l["x"] < .1*w or l["x"] > .9*w) and l["y"] > .94*h}
        if len(labels) == 1:
            printed.setdefault(labels.pop(), []).append(number)
        stories.extend(_separate(raw,number))
    return _join_stories(stories,printed)
