"""Import curated PYQ records from a JSON array as pending review."""
import argparse
import json
from uuid import uuid4

from .main import connect


def import_records(records):
    if not isinstance(records, list):
        raise ValueError("Input must be a JSON array")
    with connect() as db:
        for item in records:
            required = ("year", "exam_type", "paper", "question_number", "language", "question_text", "source_title", "source_url", "source_page")
            if not isinstance(item, dict) or any(key not in item for key in required):
                raise ValueError("Each record must contain all required fields")
            for key in ("paper", "question_number", "question_text", "source_title", "source_url"):
                if not isinstance(item[key], str) or not item[key].strip():
                    raise ValueError(f"{key} must be a non-empty string")
            if type(item["year"]) is not int or type(item["source_page"]) is not int:
                raise ValueError("year and source_page must be integers")
            options = item.get("options")
            if options is not None and (not isinstance(options, list) or not all(isinstance(x, str) and x.strip() for x in options)):
                raise ValueError("options must be a list of non-empty strings")
            db.execute("""INSERT INTO pyq_questions
                (id, year, exam_type, paper, question_number, language, question_text, options_json,
                 source_title, source_url, source_page, review_status)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')""",
                (str(uuid4()), item["year"], item["exam_type"], item["paper"], item["question_number"],
                 item["language"], item["question_text"], json.dumps(options, ensure_ascii=False) if options is not None else None,
                 item["source_title"], item["source_url"], item["source_page"]))
    return len(records)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("json_file", help="UTF-8 JSON file containing PYQ records")
    args = parser.parse_args()
    with open(args.json_file, encoding="utf-8") as f:
        records = json.load(f)
    print(f"Imported {import_records(records)} questions as pending review.")


if __name__ == "__main__":
    main()
