"""Hinglish text front-end for the Hindi voice (Veena).

display text (what is on screen) -> list of chunks {"say": spoken text, "pause": seconds of silence after}.
Handles: numbers/money/percent/dates -> spoken Hindi words, acronyms, hyphen/colon splitting, English words either kept
in Latin (script="latin") or re-spelled in Devanagari (script="deva": lexicon -> pronounce overrides -> Google
transliteration, cached), and sentence chunking with pause lengths taken from punctuation.
"""
import json, os, re, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
LEX_FILE = os.path.join(HERE, "hinglish_lexicon.json")
CACHE_FILE = os.environ.get("HINGLISH_TRANSLIT_CACHE", os.path.expanduser("~/.local/share/daily-brief/translit-cache.json"))

ONES = ("शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस "
        "इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस "
        "सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास "
        "इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ "
        "अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्यासी अस्सी इक्यासी "
        "बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पंचानवे छियानवे "
        "सत्तानवे अट्ठानवे निन्यानवे").split()
assert len(ONES) == 100


# Numbers are spoken in English, the way Hinglish creators say them ("seventeen point six one crore"), spelled in
# Devanagari so the voice reads them cleanly. NUMBERS="hi" switches back to Hindi number words.
EN_ONES = ("ज़ीरो वन टू थ्री फ़ोर फ़ाइव सिक्स सेवन एट नाइन टेन इलेवन ट्वेल्व थर्टीन फ़ोर्टीन फ़िफ़्टीन सिक्सटीन "
           "सेवनटीन एटीन नाइनटीन").split()
EN_TENS = "_ _ ट्वेंटी थर्टी फ़ोर्टी फ़िफ़्टी सिक्सटी सेवनटी एटी नाइनटी".split()
NUMBERS = os.environ.get("HINGLISH_NUMBERS", "en")

def en_num(n: int) -> str:
    if n < 20:
        return EN_ONES[n]
    if n < 100:
        return EN_TENS[n // 10] + ("" if n % 10 == 0 else " " + EN_ONES[n % 10])
    out = []
    for size, name in ((10**7, "करोड़"), (10**5, "लाख"), (1000, "थाउज़ेंड"), (100, "हंड्रेड")):
        if n >= size:
            out.append(f"{en_num(n // size)} {name}")
            n %= size
    if n:
        out.append(en_num(n))
    return " ".join(out)

def num(n: int) -> str:
    """Integer -> spoken words, Indian grouping (English words by default, Hindi with HINGLISH_NUMBERS=hi)."""
    if NUMBERS == "en":
        return en_num(n)
    if n < 100:
        return ONES[n]
    out = []
    for size, name in ((10**7, "करोड़"), (10**5, "लाख"), (1000, "हज़ार"), (100, "सौ")):
        if n >= size:
            out.append(f"{num(n // size)} {name}")
            n %= size
    if n:
        out.append(ONES[n])
    return " ".join(out)

def digits(s: str) -> str:
    return " ".join((EN_ONES if NUMBERS == "en" else ONES)[int(c)] for c in s)

def decimal(s: str) -> str:
    whole, _, frac = s.partition(".")
    w = num(int(whole or 0))
    return f"{w} पॉइंट {digits(frac)}" if frac else w

UNIT = {"करोड़": 10**7, "cr": 10**7, "crore": 10**7, "लाख": 10**5, "lakh": 10**5, "lac": 10**5,
        "हज़ार": 1000, "thousand": 1000}

def scaled(value: str, unit: str) -> str:
    """17.61 करोड़ -> सत्रह करोड़ इकसठ लाख; 3.42 lakh -> तीन लाख बयालीस हज़ार (how people say it)."""
    u = UNIT[unit.lower()]
    total = round(float(value) * u)
    if NUMBERS == "en" or u == 1000:
        return decimal(value) + " " + {10**7: "करोड़", 10**5: "लाख", 1000: "थाउज़ेंड"}[u]
    if total % (u // 100 or 1) == 0:
        return num(total)
    return decimal(value) + " " + {10**7: "करोड़", 10**5: "लाख"}[u]

MONTHS = "January February March April May June July August September October November December".split()

def numbers(t: str) -> str:
    unit_rx = r"(करोड़|लाख|हज़ार|crore|cr|lakh|lac|thousand)(?![\w\u0900-\u0963\u0966-\u097F])\.?"
    # ₹ amounts, with or without a unit; "रुपये" goes after the number
    t = re.sub(r"₹\s?(\d+(?:,\d+)*(?:\.\d+)?)\s*" + unit_rx,
               lambda m: scaled(m[1].replace(",", ""), m[2]) + " रुपये", t, flags=re.I)
    t = re.sub(r"₹\s?(\d+(?:,\d+)*(?:\.\d+)?)", lambda m: decimal(m[1].replace(",", "")) + " रुपये", t)
    t = re.sub(r"\$\s?(\d+(?:,\d+)*(?:\.\d+)?)\s*(billion|million)?",
               lambda m: decimal(m[1].replace(",", "")) + (f" {m[2]}" if m[2] else "") + " डॉलर", t, flags=re.I)
    t = re.sub(r"(\d+(?:,\d+)*(?:\.\d+)?)\s*" + unit_rx, lambda m: scaled(m[1].replace(",", ""), m[2]), t, flags=re.I)
    t = re.sub(r"(\d+(?:\.\d+)?)\s*%", lambda m: decimal(m[1]) + " परसेंट", t)
    t = re.sub(r"\b(\d{1,2})(st|nd|rd|th)?\s+(" + "|".join(MONTHS) + r")\b", lambda m: f"{num(int(m[1]))} {m[3]}", t)
    t = re.sub(r"\b(19|20)(\d\d)\b", lambda m: f"{num(int(m[1]))} {num(int(m[2]))}" if m[2] != "00" else num(int(m[0])), t)  # years: twenty twenty-six
    t = re.sub(r"\d+(?:,\d+)*(?:\.\d+)?", lambda m: decimal(m[0].replace(",", "")), t)
    return t

# ---- English words ------------------------------------------------------------------------------------------------
LETTERS = dict(zip("ABCDEFGHIJKLMNOPQRSTUVWXYZ",
                   "ए बी सी डी ई एफ जी एच आई जे के एल एम एन ओ पी क्यू आर एस टी यू वी डब्ल्यू एक्स वाई ज़ेड".split()))
LATIN_LETTERS = dict(zip("ABCDEFGHIJKLMNOPQRSTUVWXYZ",
                         "ay bee see dee ee eff jee aitch eye jay kay ell em en oh pee queue are ess tee you vee double-you ex why zed".split()))
SAY_AS_WORD = {"imax": "आई-मैक्स", "nasa": "नासा", "isro": "इसरो"}  # acronyms read as one word

_lex, _cache = None, None

def lexicon(extra=None):
    global _lex
    if _lex is None:
        _lex = {k.lower(): v for k, v in json.load(open(LEX_FILE, encoding="utf-8")).items() if not k.startswith("_")}
    return {**_lex, **{k.lower(): v for k, v in (extra or {}).items()}}

def translit(word):
    global _cache
    if _cache is None:
        _cache = json.load(open(CACHE_FILE, encoding="utf-8")) if os.path.exists(CACHE_FILE) else {}
    k = word.lower()
    if k not in _cache:
        try:
            url = "https://inputtools.google.com/request?itc=hi-t-i0-und&num=1&text=" + urllib.parse.quote(k)
            with urllib.request.urlopen(url, timeout=8) as r:
                d = json.load(r)
            if d[0] == "SUCCESS":
                _cache[k] = d[1][0][1][0]
                json.dump(_cache, open(CACHE_FILE, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
        except Exception:
            return None
    return _cache.get(k)

def english(t: str, script: str, extra=None) -> str:
    lex = lexicon(extra)
    if script == "deva":
        for k in sorted((k for k in lex if " " in k), key=len, reverse=True):  # phrases first ("box office")
            t = re.sub(r"(?i)(?<![A-Za-z])" + re.escape(k) + r"(?![A-Za-z])", lex[k], t)

    def word(m):
        w = m[0]
        lw = w.lower()
        if lw in SAY_AS_WORD:
            return SAY_AS_WORD[lw] if script == "deva" else w
        if w.isupper() and 1 < len(w) <= 5 and lw not in lex:  # acronym: letter by letter
            return " ".join(LETTERS[c] for c in w) if script == "deva" else " ".join(w)
        if script == "latin":
            return w
        return lex.get(lw) or translit(lw) or w

    return re.sub(r"[A-Za-z][A-Za-z']*", word, t)

# ---- clean-up, joining and splitting ---------------------------------------------------------------------------------
def tidy(t: str) -> str:
    t = t.replace("**", "")
    t = re.sub(r"(?<=[A-Za-z]):\s", " ", t)                      # "Dune: Part Three" -> "Dune Part Three"
    t = re.sub(r"(?<=[A-Za-z])-(?=[A-Za-z])", " ", t)            # "post-credits" -> "post credits"
    t = re.sub(r"\b([a-zA-Z]+)-\1\b", r"\1 \1", t)                 # "fast-fast" -> "fast fast"
    t = re.sub(r"[’‘]", "'", t)
    t = re.sub(r"(?<=[A-Za-z])'s\b", "s", t)                      # Marvel's -> Marvels (read naturally)
    t = re.sub(r"[\"“”()\[\]]", "", t)
    t = t.replace("…", "...").replace("—", ", ").replace(" - ", ", ")
    return re.sub(r"\s{2,}", " ", t).strip()

PAUSE = {"...": 0.38, "?": 0.32, "!": 0.26, "।": 0.24, ".": 0.24, ",": 0.12}

def chunks(display: str, script: str = "latin", max_len: int = 110, extra=None):
    """Display Hinglish -> [{"say", "deva", "pause"}] sentence-sized pieces for a TTS model.
    Sentences are split on the display form (same chunks for every script); "deva" is the Devanagari form,
    used to measure pace the same way for every model."""
    t = numbers(tidy(display))
    parts = re.findall(r".+?(?:\.\.\.|[।?!.](?!\d)|$)", t)
    out = []
    for p in (x.strip() for x in parts):
        if not p:
            continue
        end = next((k for k in ("...", "?", "!", "।", ".") if p.endswith(k)), "")
        pieces = [p]
        if len(p) > max_len:                                       # long sentence: split at a comma near the middle
            commas = [m.end() for m in re.finditer(r",\s", p)]
            if commas:
                cut = min(commas, key=lambda c: abs(c - len(p) / 2))
                pieces = [p[:cut].strip(), p[cut:].strip()]
        for i, s in enumerate(pieces):
            last = i == len(pieces) - 1
            out.append({"say": english(s, script, extra), "deva": english(s, "deva", extra),
                        "pause": PAUSE.get(end, 0.2) if last else PAUSE[","]})
    return out

if __name__ == "__main__":
    import sys
    for s in sys.argv[1:] or ["Release से एक दिन पहले advance booking ₹17.61 करोड़ पार, 3.42 lakh tickets... 96% English से! Dune: Part Three, 150 minutes, IMAX, NCR, 18 December 2026."]:
        for sc in ("latin", "deva"):
            print(sc, json.dumps(chunks(s, sc), ensure_ascii=False))
