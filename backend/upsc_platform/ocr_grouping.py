"""Group English newspaper OCR regions using page-relative geometry."""
from dataclasses import dataclass
import re
from statistics import median

from .articles import _continuation_target

HEADINGS = {"title", "section_header"}
DATELINE = re.compile(r"^[\w .'-]{2,35},\s*(?:[a-z]{3,10}\s+)?\d{1,2}\b", re.I)
PAGE_LINK = re.compile(r"^[\w ,&-]{0,32}\b(?:page|pg\.?)\s*\d{1,3}$", re.I)


@dataclass(frozen=True)
class Block:
    label: str
    text: str
    left: float
    top: float
    right: float
    bottom: float

    @property
    def width(self):
        return self.right - self.left

    def covers(self, other):
        overlap = min(self.right, other.right) - max(self.left, other.left)
        return overlap / other.width


def _byline(block, blocks):
    words = block.text.split()
    if len(words) > 6 or block.bottom - block.top > .023:
        return False
    if re.match(r"^by\s+\w", block.text, re.I):
        return True
    return all(w[0].isupper() or w in ("&", "and") for w in words) and any(
        0 <= other.top - block.bottom < .014
        and abs(other.left - block.left) < .025
        and DATELINE.match(other.text) for other in blocks
    )


def _reading_order(body, column):
    # Read each column downward. A spanning block divides the columns into bands.
    if not body:
        return []
    span = next((b for b in sorted(body, key=lambda b: b.top)
                 if b.width > column * 1.5 and all(
                     b.covers(other) > .5 for other in body)), None)
    if span:
        above = [b for b in body if b.top < span.top]
        below = [b for b in body if b != span and b.top >= span.top]
        return _reading_order(above, column) + [span] + _reading_order(below, column)
    columns = []
    for b in sorted(body, key=lambda b: b.left):
        if not columns or b.left - columns[-1][0].left > .55 * column:
            columns.append([])
        columns[-1].append(b)
    return [b for col in columns for b in sorted(col, key=lambda b: (b.top, b.left))]


def _anchors(blocks, column):
    headings = []
    for b in blocks:
        if b.label not in HEADINGS or _byline(b, blocks):
            continue
        # Small inset headings inside a wider story should not steal its columns.
        if not PAGE_LINK.fullmatch(b.text) and any(
            h.covers(b) > .9 and h.width >= max(2 * column, 2.2 * b.width)
            and 0 <= b.top - h.bottom < .16
            and b.bottom - b.top < min(.012, .55 * (h.bottom - h.top))
            for h in headings
        ):
            continue
        headings.append(b)
    return headings


def _owner(block, anchors, column):
    above = [h for h in anchors if h.bottom <= block.top + .003 and h.top < block.top]
    # A spanning headline that geometrically contains the block is the strongest
    # evidence of ownership and must dominate, regardless of the anchor's bottom
    # edge or the distance of its left edge. Weak left-match fallbacks (narrow
    # sidebars, kickers) may not outrank it.
    strong = [h for h in above if h.covers(block) >= .48]
    if strong:
        return max(strong, key=lambda h: (h.bottom, h.covers(block), -abs(h.left - block.left)))
    weak = [h for h in above
            if abs(h.left - block.left) < .18 * column and block.width <= 1.4 * column]
    if weak:
        return max(weak, key=lambda h: (h.bottom, h.covers(block), -abs(h.left - block.left)))
    # A short headline can have another column before the next headline in its row.
    for h in reversed(above):
        if h.width >= column or not 0 < block.left - h.left < 1.35 * column:
            continue
        peers = [p for p in anchors if p.left > h.right and abs(p.top - h.top) < .035]
        if peers and abs(min(p.left for p in peers) - block.right) < .25 * column:
            return h
    return None


def _story_order(body, column):
    """Read the main story before boxed notes bounded by two spanning lines."""
    notes = []
    for heading in body:
        if heading.label not in HEADINGS or heading in notes or _byline(heading, body):
            continue
        spans = sorted((b for b in body if b.width > column * 1.45
                        and abs(b.left - heading.left) < column * .15
                        and b.top >= heading.bottom), key=lambda b: b.top)
        if len(spans) < 2 or spans[0].top - heading.bottom > .012:
            continue
        start = spans[0]
        end = next((b for b in spans[1:] if abs(b.width - start.width) < .2 * column
                    and .015 < b.top - start.bottom < .12), None)
        if not end:
            continue
        inset = [b for b in body if heading.top <= b.top and b.bottom <= end.bottom
                 and start.covers(b) > .85 and b not in notes]
        if any(b.label == "list_item" for b in inset):
            notes.extend(_reading_order(inset, column))
    return _reading_order([b for b in body if b not in notes], column), notes


def _merge_headline_lines(blocks):
    """Join stacked title lines that form one multi-line headline into a single
    title block. Only large title labels are merged -- kickers, section labels
    and sidebar index entries are left as their own anchors."""
    consumed = set()
    out, others = [], []
    titles = [b for b in blocks if b.label == "title"]
    others = [b for b in blocks if b.label != "title"]
    for b in sorted(titles, key=lambda b: (b.top, b.left)):
        if id(b) in consumed:
            continue
        chain = [b]
        consumed.add(id(b))
        while True:
            nxt = min((c for c in titles if id(c) not in consumed
                       and -0.01 <= c.top - chain[-1].bottom < .012
                       and abs(c.left - chain[-1].left) < .03),
                      key=lambda c: c.top, default=None)
            if nxt is None:
                break
            chain.append(nxt)
            consumed.add(id(nxt))
        if len(chain) == 1:
            out.append(b)
        else:
            out.append(Block("title", " ".join(c.text for c in chain),
                             min(c.left for c in chain), min(c.top for c in chain),
                             max(c.right for c in chain), max(c.bottom for c in chain)))
    return out + others


def group_blocks(blocks, page, width, height):
    blocks = sorted({b for b in blocks if b.width > 0 and b.bottom > b.top
                     and b.text.strip() and b.label in HEADINGS | {"text", "list_item"}},
                    key=lambda b: (b.top, b.left, b.text, b.label, b.right, b.bottom))
    blocks = _merge_headline_lines(blocks)
    # Estimate a normal body-column width from the text blocks. A few
    # page-width spanning lines (kickers, captions) must not dominate the
    # median -- only then fall back to the narrower body estimate.
    widths = [b.width for b in blocks if b.label == "text" and len(b.text) >= 85]
    column = median(widths) if widths else .15
    if column > .45:
        narrow = [b.width for b in blocks
                  if b.label == "text" and b.width <= .45 and b.width > 0]
        if len(narrow) >= 5:
            column = median(narrow)
    anchors = _anchors(blocks, column)
    groups = {h: [] for h in anchors}
    orphan = []
    for b in blocks:
        if b in groups or (PAGE_LINK.fullmatch(b.text) and not _continuation_target(b.text)):
            continue
        if len(b.text) <= 2 and not b.text.isalnum():
            continue
        # A small strapline directly above an aligned headline introduces that story.
        strap = next((h for h in anchors if 0 <= h.top - b.bottom < .01
                      and h.covers(b) > .8 and h.width >= b.width * .9
                      and abs(h.left - b.left) < .025), None)
        if strap and b.bottom - b.top < .014 and sum(c.isupper() for c in b.text) > 4 * sum(c.islower() for c in b.text):
            owner = strap
        else:
            owner = _owner(b, anchors, column)
        if owner and b.top - owner.bottom > .14:
            # A large empty band often separates a display ad from the article above.
            last = max((item.bottom for item in groups[owner]), default=owner.bottom)
            if b.top - last > .14:
                owner = None
        if owner is None:
            if (not anchors or len(b.text) >= 85) and not b.text.isupper():
                orphan.append(b)
            continue
        # Section labels form boundaries but must not become stories.
        if PAGE_LINK.fullmatch(owner.text):
            continue
        groups[owner].append(b)

    results = []
    if orphan:
        # Keep unassigned material separate from named articles.
        for b in orphan:
            groups[Block("unknown", f"OCR page {page}", b.left, b.top, b.right, b.bottom)] = [b]
    for h, body in groups.items():
        intro = [b for b in body if b.bottom <= h.top]
        story, notes = _story_order([b for b in body if b not in intro], column)
        ordered = intro + story
        jumps, parts = set(), []
        for b in ordered:
            value = b.text
            jump = re.search(r"(?:[»►→]\s*)?continued on\s+(?:page\s*)?\d{1,3}\s*$", value, re.I)
            if jump and (target := _continuation_target(jump.group())):
                jumps.add(target)
                value = value[:jump.start()].rstrip()
            if value:
                parts.append(value)
        text = " ".join(parts)
        if notes:
            text += "\n\n" + " ".join(b.text for b in notes)
        if not text or (len(text) < 20 and not jumps and len(text.split()) < 4):
            continue
        reasons = ["docling_ocr", "heuristic_grouping"]
        if notes:
            reasons.append("inset_text")
        if h.label == "unknown":
            reasons.append("unassigned_text")
        if jumps:
            reasons.append("unresolved_continuation")
        results.append(dict(page=page, headline=h.text, text=text, method="docling_ocr",
                            review_required=True, review_reasons=reasons,
                            bbox_hint=[round(h.left * width, 1), round((1-h.top) * height, 1)],
                            continued_on=next(iter(jumps)) if len(jumps) == 1 else None))
    return results
