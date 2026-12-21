"""Estimate page typography and reading order from native PDF lines."""
from collections import Counter
from statistics import median


def normalize(raw):
    # Use substantial lines so page numbers and labels do not set the scale.
    sizes = Counter(round(l["size"], 1) for l in raw if len(l["text"]) >= 12 and l["size"] > 0)
    size, count = sizes.most_common(1)[0] if sizes else (9, 0)
    scale = 9 / size if count >= 3 and size else 1
    lines = [dict(l, x=l["x"] * scale, y=l["y"] * scale, size=l["size"] * scale)
             for l in raw]
    return lines, scale


def measure(lines):
    """Find repeated left margins and the typical baseline distance."""
    clusters = []
    for line in sorted((l for l in lines if 7 <= l["size"] <= 11 and len(l["text"]) >= 8),
                       key=lambda l: l["x"]):
        if not clusters or line["x"] - clusters[-1][0]["x"] > 16:
            clusters.append([])
        clusters[-1].append(line)
    margins, gaps = [], []
    for cluster in clusters:
        ys = sorted({l["y"] for l in cluster})
        distances = [b - a for a, b in zip(ys, ys[1:]) if 7 <= b - a <= 20]
        if len(distances) >= 2:
            margins.append(cluster[0]["x"])
            gaps.extend(distances)
    return margins, median(gaps) if gaps else 11


def reading_order(lines, margins, spacing):
    """Read down each column and isolate detached small-print blocks."""
    columns = []
    for line in sorted(lines, key=lambda l: l["x"]):
        if not columns or line["x"] - columns[-1][0]["x"] >= 3 * spacing or any(
                columns[-1][0]["x"] + 16 < x <= line["x"] for x in margins):
            columns.append([])
        columns[-1].append(line)
    body, reasons = [], set()
    for column in columns:
        previous = None
        for line in sorted(column, key=lambda l: (-l["y"], l["x"])):
            if previous and previous["y"] - line["y"] > 5 * spacing:
                reasons.add("large_vertical_gap")
                if line["size"] < 6.75:
                    break
            body.append(line)
            previous = line
    return body, reasons
