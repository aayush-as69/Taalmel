"""Write a blank, bilingual review sheet to stdout, without any answer key."""

import csv
import json
import sys
from pathlib import Path

source = Path(__file__).resolve().parents[1] / "src"


def load(key):
    return json.loads((source / (key + ".json")).read_text(encoding="utf-8"))


def safe(text):
    if text.lstrip().startswith(("=", "-", "+", "@")):
        return "'" + text
    return text


def rows():
    en, hi, variants = load("questions"), load("hi"), load("cases")
    for topic, prompts in en.items():
        for label, (english, hindi) in zip(
            ("k4", "m7"), ((prompts, hi[topic]), variants[topic]), strict=True
        ):
            for i, (a, b) in enumerate(zip(english[:-1], hindi, strict=True)):
                yield f"{topic}/{label}/{i}", a, b
    for i, (a, b) in enumerate(load("messages").items(), 1):
        yield f"interface/{i}", a, b


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8-sig", newline="")
    out = csv.writer(sys.stdout)
    out.writerow(
        ["Reference", "English", "हिन्दी", "Decision", "Proposed correction", "Reason"]
    )
    for ref, english, hindi in rows():
        out.writerow([ref, safe(english), safe(hindi), "", "", ""])
