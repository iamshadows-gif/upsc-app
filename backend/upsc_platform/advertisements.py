"""Conservative, explainable advertisement signals for candidate review.

This text-only filter cannot identify image-only advertisements. It deliberately
requires more than one promotional signal unless the headline is an ad label.
"""

import re
import unicodedata


AD_LABEL = re.compile(r"^\s*(?:advertisement|advertorial|विज्ञापन|प्रायोजित)\s*[:.\-–—]*\s*$", re.IGNORECASE)
SIGNALS = {
    "purchase_prompt": re.compile(r"\b(?:buy now|shop now|order now|pre[ -]?book now|book your (?:copy|seat) today|enrol(?:l)? now|register now|apply now)\b|(?:अभी खरीदें|अभी बुक करें|अभी पंजीकरण करें)", re.IGNORECASE),
    "sales_promotion": re.compile(r"\b(?:limited time offer|special offer|discount|flat\s+\d+\s*%\s*off|\d+\s*%\s*off|sale ends|admissions open|admission open)\b|(?:सीमित समय का ऑफर|प्रवेश प्रारंभ|प्रवेश खुले हैं)", re.IGNORECASE),
    "commercial_contact": re.compile(r"\b(?:call now|call us|contact us|visit our (?:website|store)|scan (?:the |this )?qr code|for bookings? (?:call|contact))\b|(?:अभी कॉल करें|संपर्क करें|क्यूआर कोड स्कैन करें)", re.IGNORECASE),
    "commercial_terms": re.compile(r"\b(?:terms and conditions apply|t\s*&\s*c apply|offer valid (?:until|till)|while stocks last)\b|(?:नियम एवं शर्तें लागू)", re.IGNORECASE),
}


def classify_advertisement(headline: str, text: str) -> dict:
    headline = unicodedata.normalize("NFKC", headline or "")
    text = unicodedata.normalize("NFKC", text or "")
    if AD_LABEL.fullmatch(headline):
        return {"is_advertisement": True, "reasons": ["advertisement_label"]}
    combined = headline + "\n" + text
    reasons = [name for name, pattern in SIGNALS.items() if pattern.search(combined)]
    return {"is_advertisement": len(reasons) >= 2, "reasons": reasons}
