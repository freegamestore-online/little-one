"""Works out how the lines are spoken. Called by make-voices.mjs: python3 -I say-it.py texts.json lexicon-us-en.txt jobs.json

texts.json is [[clip name, text], ...], and the word list comes with the Kokoro voice model. Words that aren't in the list, or that sound wrong, are spelled out in OWN below.
"""
import json
import re
import sys

OWN = {
    "a": "ə", "an": "ən", "the": "ðə", "to": "tə", "cm": "sˈɛntəmˌiɾəɹz", "close": "klˈOs", "live": "lˈɪv", "lives": "lˈɪvz", "used": "jˈust", "mhm": "əmhˈʌm", "tears": "tˈɪɹz", "read": "ɹˈid", "minute": "mˈɪnət",
}
# The word list is American.
ALSO = {"centimetres": "centimeters", "colours": "colors", "cosy": "cozy", "counsellor": "counselor", "honour": "honor", "practise": "practice"}
ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()
VOWELS = set("AIOQWYaeiouæɑɐɔəɚɛɜɪʊʌᵻ")


def number(n):
    if n < 20:
        return ONES[n]
    if n < 100:
        return TENS[n // 10] + (" " + ONES[n % 10] if n % 10 else "")
    if n < 1000:
        return ONES[n // 100] + " hundred" + (" and " + number(n % 100) if n % 100 else "")
    return number(n // 1000) + " thousand" + (" " + number(n % 1000) if n % 1000 else "")


def words(text):
    """Figures and signs as words: 38.5 is thirty eight point five."""
    text = text.replace("’", "'")
    text = re.sub(r"(?<=\d),(?=\d{3})", "", text)
    text = re.sub(r"(\d+):(\d\d)", lambda m: number(int(m[1])) + (" " + number(int(m[2])) if int(m[2]) else " o'clock"), text)
    text = re.sub(r"(\d+)\.(\d+)", lambda m: number(int(m[1])) + " point " + " ".join(ONES[int(c)] for c in m[2]), text)
    text = re.sub(r"\d+", lambda m: f" {number(int(m[0]))} ", text)
    for sign, word in (("+", "plus"), ("×", "times"), ("÷", "divided by"), ("=", "equals"), ("%", "percent"), ("&", "and")):
        text = text.replace(sign, f" {word} ")
    return re.sub(r"\s+([.,!?:;])", r"\1", text)


def lexicon(path):
    out = {}
    for line in open(path, encoding="utf-8"):
        word, *ph = line.split()
        out.setdefault(word, "".join(ph))
    return out


def plural(ph):
    return ph + ("ᵻz" if ph[-1] in "szʃʒʧʤ" else "s" if ph[-1] in "ptkfθ" else "z")


def known(w, lex):
    """The word itself, or its shorter form with an ending added."""
    w = ALSO.get(w, w)
    ph = OWN.get(w) or lex.get(w)
    if ph:
        return ph
    get = lambda s: OWN.get(s) or lex.get(s)
    for end, stems in (("'s", [w[:-2]]), ("ies", [w[:-3] + "y"]), ("es", [w[:-2]]), ("s", [w[:-1]])):
        for stem in stems if w.endswith(end) else []:
            if stem and get(stem):
                return plural(get(stem))
    if w.endswith("ed"):
        for stem in (w[:-2], w[:-1], w[:-3] if w[-3:-2] == w[-4:-3] else ""):
            if stem and get(stem):
                ph = get(stem)
                return ph + ("ᵻd" if ph[-1] in "td" else "t" if ph[-1] in "pkfθsʃʧ" else "d")
    if w.endswith("ing"):
        for stem in (w[:-3], w[:-3] + "e", w[:-4] if w[-4:-3] == w[-5:-4] else ""):
            if stem and get(stem):
                return get(stem) + "ɪŋ"
    if w.endswith("ly") and get(w[:-2]):
        return get(w[:-2]) + "li"
    return None


def say(text, lex, missing):
    parts = re.findall(r"[A-Za-zé]+(?:[-'][A-Za-zé]+)*'?|[.,!?:;]", words(text))
    out = []
    for i, p in enumerate(parts):
        if re.match(r"[.,!?:;]", p):
            if out and out[-1][-1:] not in ".,!?:;":
                out[-1] += p
            continue
        w = p.lower().strip("'")
        ph = known(w, lex)
        if not ph and "-" in w:
            bits = [known(b, lex) for b in w.split("-")]
            ph = " ".join(bits) if all(bits) else None
        if not ph:
            missing.add(w)
            ph = ""
        if w == "close" and i + 1 < len(parts) and parts[i + 1].lower() == "the":
            ph = "klˈOz"
        out.append(ph)
        if w in ("the", "to") and i + 1 < len(parts):
            nx = (known(parts[i + 1].lower(), lex) or "x").lstrip("ˈˌ")
            if nx[0] in VOWELS:
                out[-1] = "ði" if w == "the" else "tʊ"
    return " ".join(out)


if __name__ == "__main__":
    lines, source, target = sys.argv[1:4]
    lex, made, lost = lexicon(source), [], set()
    for clip, text in json.load(open(lines, encoding="utf-8")):
        missing = set()
        spoken = say(text, lex, missing)
        lost |= missing
        if not missing and len(spoken) < 500:
            made.append({"id": clip, "say": spoken})
        elif not missing:
            print("Too long to read in one go:", text, file=sys.stderr)
    if lost:
        print("No sound known for:", ", ".join(sorted(lost)), file=sys.stderr)
    json.dump(made, open(target, "w", encoding="utf-8"), ensure_ascii=False)
    print(len(made), "lines to read")
