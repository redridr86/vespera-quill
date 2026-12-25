#!/usr/bin/env python3
"""Extract structured SRD 5.2.1 datasets from the official PDF."""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_PDF = Path(
    "/home/ubuntu/.cursor/projects/agent-repos-vespera-quill/uploads/"
    "4515928fa06cea6cb8c551e621cd048fcc2a8ddbdd1c198c3b9b3df569050795_55c7.pdf"
)
OUT = ROOT / "src" / "data" / "srd-5.2.1"


def slug(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")


def clean(text: str) -> str:
    text = text.replace("\u00ad", "")
    text = re.sub(r"(\w)-\n(\w)", r"\1\2", text)
    text = re.sub(r"[ \t]+\n", "\n", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def page_text(doc: pymupdf.Document, start: int, end: int) -> str:
    chunks = []
    for index in range(start - 1, min(end, doc.page_count)):
        chunks.append(doc[index].get_text())
    return clean("\n".join(chunks))


def slice_between(text: str, start: str, end: str | None) -> str:
    lower = text.lower()
    i = lower.find(start.lower())
    if i < 0:
        return ""
    i += len(start)
    if not end:
        return text[i:].strip()
    j = lower.find(end.lower(), i)
    return text[i:j].strip() if j >= 0 else text[i:].strip()


def parse_monsters(doc: pymupdf.Document, toc: list) -> list[dict]:
    entries = [item for item in toc if item[0] == 3 and item[2] >= 258]
    monsters = []
    for idx, item in enumerate(entries):
        name = item[1]
        start = item[2]
        end = entries[idx + 1][2] if idx + 1 < len(entries) else doc.page_count + 1
        text = page_text(doc, start, end)
        # Keep from the monster name onward.
        pos = text.lower().find(name.lower())
        body = text[pos:] if pos >= 0 else text
        if idx + 1 < len(entries):
            nxt = entries[idx + 1][1]
            cut = body.lower().find("\n" + nxt.lower() + "\n")
            if cut > 0:
                body = body[:cut]
        body = clean(body)
        ac = re.search(r"\bAC\s+(\d+)", body)
        hp = re.search(r"\bHP\s+(\d+)", body)
        hp_roll = re.search(r"HP\s+\d+\s+\(([^)]+)\)", body)
        cr = re.search(r"\bCR\s+([0-9/]+)", body)
        speed = re.search(r"Speed\s+([^\n]+)", body)
        size_line = re.search(r"\n([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s+([^,\n]+),\s+([^\n]+)", body)
        abilities = {}
        for key, label in [("str", "Str"), ("dex", "Dex"), ("con", "Con"), ("int", "Int"), ("wis", "Wis"), ("cha", "Cha")]:
            match = re.search(rf"{label}\s+(\d+)\s+([+\-−]?\d+)", body)
            if match:
                abilities[key] = {
                    "score": int(match.group(1)),
                    "modifier": int(match.group(2).replace("−", "-").replace("+", "")),
                }
        def section(title: str) -> str:
            return slice_between(body, title, None).split("\nLegendary Actions")[0].split("\nBonus Actions")[0]

        monsters.append({
            "id": slug(name),
            "name": name,
            "size": size_line.group(1) if size_line else "",
            "type": size_line.group(2).strip() if size_line else "",
            "alignment": size_line.group(3).strip() if size_line else "",
            "ac": int(ac.group(1)) if ac else 10,
            "hp": int(hp.group(1)) if hp else 1,
            "hpRoll": hp_roll.group(1) if hp_roll else "",
            "speed": speed.group(1).strip() if speed else "",
            "cr": cr.group(1) if cr else "0",
            "abilities": abilities,
            "skills": (re.search(r"Skills\s+([^\n]+)", body) or re.search(r"$^", "")).group(1) if re.search(r"Skills\s+([^\n]+)", body) else "",
            "senses": (re.search(r"Senses\s+([^\n]+)", body).group(1) if re.search(r"Senses\s+([^\n]+)", body) else ""),
            "languages": (re.search(r"Languages\s+([^\n]+)", body).group(1) if re.search(r"Languages\s+([^\n]+)", body) else ""),
            "traits": slice_between(body, "Traits", "Actions"),
            "actions": slice_between(body, "Actions", "Bonus Actions") or slice_between(body, "Actions", "Reactions") or slice_between(body, "Actions", "Legendary Actions"),
            "bonusActions": slice_between(body, "Bonus Actions", "Reactions") or slice_between(body, "Bonus Actions", "Legendary Actions"),
            "reactions": slice_between(body, "Reactions", "Legendary Actions"),
            "legendaryActions": slice_between(body, "Legendary Actions", None),
            "description": body,
        })
    return monsters


def parse_magic_items(doc: pymupdf.Document) -> list[dict]:
    text = page_text(doc, 209, 254)
    raw_lines = text.splitlines()
    lines = []
    i = 0
    while i < len(raw_lines):
        line = raw_lines[i].rstrip()
        nxt = raw_lines[i + 1].strip() if i + 1 < len(raw_lines) else ""
        if line.strip().endswith(",") and nxt and nxt[0].isupper() and len(nxt) < 40:
            lines.append(line.strip() + " " + nxt)
            i += 2
            continue
        lines.append(line)
        i += 1
    items: list[dict] = []
    current = None
    rarity_re = re.compile(
        r"^(Armor|Weapon|Potion|Ring|Rod|Staff|Wand|Wondrous Item|Scroll)s?(?:\s*\([^)]+\))?,\s+(.+)$",
        re.I,
    )
    skip = {"magic items a–z", "magic items a-z", "system reference document 5.2.1"}
    for i, raw in enumerate(lines):
        line = raw.strip()
        if not line or line.isdigit() or line.lower() in skip:
            continue
        nxt = lines[i + 1].strip() if i + 1 < len(lines) else ""
        if current is None or rarity_re.match(nxt):
            if rarity_re.match(nxt) and line[0].isupper() and len(line) < 60 and not rarity_re.match(line) and not line.endswith(".") and " includes " not in line:
                if current:
                    items.append(current)
                meta = rarity_re.match(nxt)
                current = {
                    "id": slug(line),
                    "name": line,
                    "category": meta.group(1),
                    "rarity": meta.group(2),
                    "attunement": "Requires Attunement" in meta.group(2),
                    "description": "",
                }
                continue
        if current:
            if rarity_re.match(line):
                continue
            current["description"] = clean(current["description"] + "\n" + line)
    if current:
        items.append(current)
    # Deduplicate by id, keep longest description.
    best: dict[str, dict] = {}
    for item in items:
        prev = best.get(item["id"])
        if not prev or len(item["description"]) > len(prev["description"]):
            best[item["id"]] = item
    return sorted(best.values(), key=lambda item: item["name"].lower())


def parse_glossary(doc: pymupdf.Document) -> list[dict]:
    text = page_text(doc, 176, 192)
    lines = [line.strip() for line in text.splitlines()]
    entries = []
    current = None
    skip = {"rules glossary", "system reference document 5.2.1", "glossary conventions"}
    for i, line in enumerate(lines):
        if not line or line.isdigit() or line.lower() in skip:
            continue
        nxt = lines[i + 1] if i + 1 < len(lines) else ""
        looks_heading = (
            line[0].isupper()
            and 2 < len(line) < 48
            and not line.endswith(".")
            and " " not in line[:1]
            and not line.endswith(".”")
            and nxt
            and len(nxt) > 24
            and not nxt[0].isdigit()
        )
        if looks_heading and (current is None or len(current["description"]) > 40):
            if current and current["name"].lower() not in skip:
                entries.append(current)
            tag = ""
            name = line
            tagged = re.match(r"(.+?)\s+\[(.+)\]$", line)
            if tagged:
                name, tag = tagged.group(1), tagged.group(2)
            current = {"id": slug(name), "name": name, "tag": tag, "description": ""}
            continue
        if current:
            current["description"] = clean(current["description"] + "\n" + line)
    if current:
        entries.append(current)
    best = {}
    for entry in entries:
        if len(entry["description"]) < 40 or len(entry["name"].split()) > 6:
            continue
        prev = best.get(entry["id"])
        if not prev or len(entry["description"]) > len(prev["description"]):
            best[entry["id"]] = entry
    return sorted(best.values(), key=lambda item: item["name"].lower())


def parse_rules(doc: pymupdf.Document, toc: list) -> list[dict]:
    wanted = [item for item in toc if item[2] >= 5 and item[2] < 28 and item[0] >= 2]
    rules = []
    for idx, item in enumerate(wanted):
        start = item[2]
        end = wanted[idx + 1][2] if idx + 1 < len(wanted) else 28
        body = page_text(doc, start, end)
        rules.append({
            "id": slug(item[1]),
            "name": item[1],
            "level": item[0],
            "page": start,
            "description": body,
            "newbie": newbie_callout(item[1], body),
        })
    return rules


def newbie_callout(title: str, body: str) -> str:
    tips = {
        "Playing the Game": "Start here. The table describes what happens, then dice settle anything uncertain.",
        "D20 Tests": "When success is uncertain, roll 1d20, add modifiers, and compare to a target number.",
        "Advantage/Disadvantage": "Advantage rolls two d20s and keeps the higher. Disadvantage keeps the lower.",
        "Combat": "Combat is a cycle of turns. Roll initiative, take a turn, then the next creature acts.",
        "Damage and Healing": "Damage lowers Hit Points. Healing restores them, but never above the maximum.",
    }
    return tips.get(title, f"A friendly overview of {title.lower()} sits beside the exact SRD wording.")


def main() -> None:
    pdf = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_PDF
    doc = pymupdf.open(pdf)
    toc = doc.get_toc()
    OUT.mkdir(parents=True, exist_ok=True)

    monsters = parse_monsters(doc, toc)
    magic_items = parse_magic_items(doc)
    glossary = parse_glossary(doc)
    rules = parse_rules(doc, toc)

    (OUT / "monsters.json").write_text(json.dumps(monsters, indent=2, ensure_ascii=False) + "\n")
    (OUT / "magic-items.json").write_text(json.dumps(magic_items, indent=2, ensure_ascii=False) + "\n")
    (OUT / "glossary.json").write_text(json.dumps(glossary, indent=2, ensure_ascii=False) + "\n")
    (OUT / "rules.json").write_text(json.dumps(rules, indent=2, ensure_ascii=False) + "\n")

    meta_path = OUT / "meta.json"
    meta = json.loads(meta_path.read_text())
    meta["counts"]["monsters"] = len(monsters)
    meta["counts"]["magicItems"] = len(magic_items)
    meta["counts"]["glossary"] = len(glossary)
    meta["counts"]["rules"] = len(rules)
    meta["pdf"] = "SRD_CC_v5.2.1.pdf"
    meta_path.write_text(json.dumps(meta, indent=2) + "\n")

    print(json.dumps({
        "monsters": len(monsters),
        "magicItems": len(magic_items),
        "glossary": len(glossary),
        "rules": len(rules),
        "sampleMonster": monsters[0]["name"] if monsters else None,
        "sampleItem": magic_items[0]["name"] if magic_items else None,
    }, indent=2))


if __name__ == "__main__":
    main()
