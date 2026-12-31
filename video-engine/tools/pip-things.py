#!/usr/bin/env python3
"""pip-things.py [SHEET.png]   or   --own RUN name act x,y,w,h PICTURE ["words"]: bakes everything Pip can turn into (template/classic/core/pip-things.js).

Pip (the owl of K.mascot) turns into the thing the narrator talks about. Each thing is a picture of 24 x 24 round dots, made here from
Noto Color Emoji (Google, SIL OFL 1.1), so all of them look like Pip: made of dots. A line below is
    name  emoji  what it does  | words that call it (a regular expression, whole words, any case; empty = only by [pip name @word] or a button)
What it does (core/pip.js ACTS): press ring tap swing flip sway glow open clap spin stamp wobble drop drive fly sweep beat float shake grow pop
--own makes a thing for one film out of a part of one of its pictures (a mask, a logo shape, a car) in RUN/images/pip.json. Cut out, with a clear background.
Words that mean several things ("like", "back", "light") stay out: a wrong picture is worse than none.
"""
import json, os, sys
from PIL import Image, ImageDraw, ImageEnhance, ImageFont

G = 24
THINGS = r"""
like 👍 press | like button|hit like|like this (?:video|film)|thumbs up
bell 🔔 ring | subscribe\w*|notifications?
play ▶️ beat | full video|full film
mic 🎤 sway | voices?|accents?|singers?|sang|sings?|singing|speech|interviews?|microphones?|narrat\w+
key 🔑 swing | hotels?|keys?|unlock\w*
bellhop 🛎️ tap | management|managers?|reception|waiters?|butlers?|room service|at your service
bulb 💡 glow | that's it|ideas?|realis\w+|realiz\w+|invent\w*|thought of|figured out|genius
gift 🎁 open | gifts?|presents?|surprise[ds]?|rewards?
crown 👑 drop | kings?|queens?|rulers?|throne|crown\w*|prince|princess|emperor|royal\w*
phone 📞 shake | calls?|called up|phoned|rang|telephone
clapper 🎬 clap | films?|movies?|shoot|shooting|directors?|filmed|filming|scenes?|sequel
again 🔁 spin | again|repeat\w*|once more|over and over|re-?record\w*|redo|redid
coin 🪙 flip | dollars?|rupees?|crores?|lakhs?|euros?|cents?|coins?|prices?|paid|costs?|salary|budget
moneybag 💰 tap | money|rich\w*|fortune|profits?|millionaires?|billionaires?|earn\w*|cash|treasure
search 🔍 sweep | find|finding|search\w*|look for|looking for|clues?|credits|detectives?|evidence|hunt\w*|discover\w*|hidden
cross ❌ stamp | absolutely not|refus\w+|banned|rejected|cancel\w+|wrong|fake|denied
check ✅ stamp | confirmed|correct|true|agreed|approved|proved
question ❓ wobble | why
pin 📍 drop | lives? in|town|village|address|located|landed in|place called|right here
globe 🌍 spin | world\w*|country|countries|planet|global\w*|earth|international
plane ✈️ fly | flights?|flew|flying|planes?|airports?|pilots?|airlines?|aircraft|jets?
hockey 🏒 swing | hockey
headphones 🎧 sway | listen\w*|heard|hears?|sounds?|audio|podcast
eyes 👀 pop | watch(?:ed|ing)|look at|saw|stared?|staring|seen
suitcase 🧳 tap | travel\w*|trips?|packed|staying|guests?|tourists?|luggage|suitcase|holiday
bolt ⚡ stamp | power\w*|shock\w*|electric\w*|energy|lightning|suddenly|instantly
heart ❤️ beat | love[ds]?|loving|fans|heart
brokenheart 💔 wobble | heartbr\w+|lost|miss(?:ed|es)?|grief|sad\w*|tears|cried|crying
star ⭐ spin | stars?|famous|superstars?|celebrit\w+|icon
trophy 🏆 pop | wins?|won|winners?|winning|champions?|awards?|trophy|oscars?|record-breaking
clock ⏰ shake | hours?|minutes?|o'clock|deadline|halfway|midnight|on time
hourglass ⏳ spin | wait\w*|years later|decades?|centur\w+|slowly
rocket 🚀 fly | rockets?|launch\w*|space\w*|nasa|astronauts?|liftoff
satellite 🛰️ float | satellites?|probes?|voyager|orbit\w*|signals?
moon 🌙 float | moon|nights?|sleep\w*|asleep|dreams?|dreaming
sun ☀️ spin | sun|sunny|summer|morning|sunrise|heat
snow ❄️ float | snow\w*|winter|freez\w+|frozen|cold|icy?|ice
rain 🌧️ float | rain\w*|storms?|flood\w*|cyclone|hurricane|monsoon
fire 🔥 beat | fire|burn\w*|flames?|went viral|on fire|explod\w+
robot 🤖 tap | a\.?i\.?|robots?|artificial|machines?|chatbots?|algorithm
brain 🧠 beat | brains?|minds?|memory|memories|remember\w*|forget|forgot
camera 📷 tap | photos?|photograph\w*|cameras?|selfies?|paparazzi
tv 📺 shake | tv|television|shows?|episodes?|series|streaming|netflix|channel
book 📖 open | books?|novels?|chapters?|stories|story|diary|pages?|wrote|written|writers?
letter ✉️ fly | letters?|mail|message[ds]?|postcard|sent
mobile 📱 shake | instagram|apps?|reels?|posted|scroll\w*|text(?:ed)?|online|internet|tweets?|comments?
laptop 💻 tap | computers?|code|coding|software|laptops?|hack\w*|websites?|digital
lock 🔒 stamp | locked|passwords?|secrets?|secretly|vault|prison|jail
house 🏠 drop | home|houses?|apartment|balcony|mansion
baby 👶 wobble | baby|babies|born|newborn|birth
child 🧒 pop | child|children|kids?|son|daughter|little (?:boy|girl)
parents 💞 beat | parents|family|families|mother|father|mom|dad|mum
deal 🤝 tap | deals?|agree|together|partners?|friends?|friendship|handshake|teamed up
wave 👋 swing | goodbye|hello|bye|farewell|welcome|good night
pray 🙏 tap | thank\w*|please|pray\w*|sorry|bless\w*|gratitude|grateful
applause 👏 clap | applause|applaud\w*|cheer\w*|standing ovation|bravo|audience|crowds?
muscle 💪 beat | strong\w*|strength|muscles?|gym|brave|courage
fist 👊 stamp | fights?|fought|fighting|beat|beats|punch\w*|battles?|versus|thanos|defeat\w*|attack\w*
mask 🎭 swing | masks?|roles?|theatre|pretend\w*|played by|acting|actors?|actress|character
ghost 👻 float | ghosts?|disappear\w*|vanish\w*|invisible|haunted|gone
car 🚗 drive | cars?|drive|driver|driving|drove|taxi|roads?|traffic
train 🚆 drive | trains?|railway|metro|station|tracks?
ship 🚢 drive | ships?|boats?|sail\w*|harbou?r|cruise|sank|titanic
bus 🚌 drive | bus|buses
bike 🏍️ drive | motorbikes?|motorcycles?|bikes?
ambulance 🚑 drive | ambulance|accident|injured|emergency|crash\w*|rushed
police 🚓 drive | police|arrest\w*|crimes?|criminals?|thief|thieves|stole|stolen|robb\w+
dog 🐶 wobble | dogs?|pupp(?:y|ies)
cat 🐱 wobble | cats?|kittens?
monkey 🐵 wobble | monkeys?|macaques?|apes?|chimp\w*
lion 🦁 pop | lions?|roar\w*
tiger 🐯 pop | tigers?
elephant 🐘 wobble | elephants?
bird 🐦 fly | birds?|parrots?|sparrow|wings
fish 🐟 sway | fish\w*|aquarium
shark 🦈 sway | sharks?
turtle 🐢 drive | turtles?|tortoises?
bear 🐻 wobble | bears?
snake 🐍 sway | snakes?
dino 🦖 tap | dinosaurs?|extinct
dragon 🐉 fly | dragons?
tree 🌳 grow | trees?|forests?|jungle|wood
flower 🌸 grow | flowers?|bloom\w*|garden
leaf 🍃 float | wind|breeze|leaves
ocean 🌊 sway | oceans?|seas?|waves|beach\w*|tsunami|river
island 🏝️ drop | islands?|samoa|paradise|vacation
mountain 🏔️ grow | mountains?|peaks?|everest|climb\w*|summit
volcano 🌋 shake | volcano\w*|erupt\w*|lava
food 🍽️ tap | food|dinner|lunch|restaurants?|eat|ate|eating|hungry|kitchen|chef
grapes 🍇 drop | grapes?
cake 🎂 pop | birthdays?|cake|turned \d+|anniversary
coffee ☕ sway | coffee|tea|cafe
popcorn 🍿 shake | popcorn|box office|cinemas?|theaters?|theatres|screening|premiere
ticket 🎟️ flip | tickets?|sold out|seats?|booking
football ⚽ flip | football|soccer|goals?|fifa|messi|ronaldo
cricket 🏏 swing | cricket\w*|wickets?|batsman|ipl
basketball 🏀 flip | basketball|nba
tennis 🎾 flip | tennis|wimbledon
medal 🏅 swing | medals?|olympi\w+|gold medal
boxing 🥊 stamp | box(?:er|ing)|knock\w* out|knockout
music 🎵 sway | songs?|music\w*|melody|tunes?|albums?|concerts?|dance\w*|dancing
guitar 🎸 swing | guitars?|rock band|bands?
chartup 📈 grow | rise[ns]?|rising|grew|growing|increas\w+|highest|shares|stocks?|market|growth
chartdown 📉 shake | fell|falling|dropp\w+|loss|losses|declin\w+|lowest|collaps\w+
shirt 👕 swing | shirts?|jerseys?|t-shirts?|clothes|uniform
hat 🎩 pop | hats?|magic\w*|tricks?|gentleman
glasses 👓 pop | glasses|glimpse|closely|vision
diamondring 💍 flip | married|marry|wedding|marriage|engaged|diamonds?|jewel\w*
hospital 🏥 drop | hospitals?|doctors? said|surgery|patients?|clinic
pill 💊 wobble | medicine|pills?|drugs?|cure[ds]?|vaccine|disease|virus
scales ⚖️ swing | court|laws?|judges?|sued|lawsuits?|legal\w*|justice|trial|copyright
flag 🚩 swing | flags?|border|territory|claimed
map 🗺️ open | maps?|made-up country|routes?|journey|explor\w+|borders
compass 🧭 spin | compass|lost at sea|direction|navigat\w+
city 🏙️ grow | city|cities|new york|mumbai|london|skyline|skyscrapers?
factory 🏭 grow | factory|factories|pollution|industry|production
bank 🏦 drop | banks?|loans?|debt
gradcap 🎓 flip | school|college|university|studied|student\w*|degree|taught|teachers?|learn\w*
magnet 🧲 sway | attract\w*|magnet\w*
wrench 🔧 swing | fix(?:ed|ing)?|repair\w*|engineers?|mechanic\w*|broken
hammer 🔨 stamp | built|build\w*|construct\w*|hammer|destroy\w*|smash\w*
gear ⚙️ spin | engines?|mechanism|gears?
battery 🔋 glow | batter(?:y|ies)|charg\w+|recharge
plug 🔌 swing | plugged|unplugged|electricity|power cut|blackout|switched off
telescope 🔭 sweep | telescopes?|galax\w+|astronom\w+|universe|hubble
microscope 🔬 sweep | microscop\w*|scientists?|laborator\w+|lab|research\w*|tiny
testtube 🧪 shake | experiments?|chemical\w*|formula|tested|tests
atom ⚛️ spin | atoms?|nuclear|quantum|physics|particles?
dice 🎲 flip | luck\w*|chance|gambl\w+|risk\w*|odds|random\w*
gamepad 🎮 shake | games?|gamers?|gaming|playstation|console
puzzle 🧩 stamp | puzzles?|myster\w+|pieces?|missing|unsolved
target 🎯 stamp | exactly|target\w*|accurate|precise\w*|aim\w*|goal is
umbrella ☂️ open | umbrellas?|protect\w*|shelter
door 🚪 swing | doors?|knock\w*|entrance|opened up
bed 🛏️ drop | beds?|bedroom|woke|awake|tired|insomnia
candle 🕯️ float | candles?|prayers|memorial|in memory
hundred 💯 stamp | hundred percent|perfect\w*|percent
warning ⚠️ stamp | danger\w*|warn\w*|careful|beware|threat\w*
stop 🛑 stamp | stop\w*|halt\w*|strike|strikes|blocked|shut down
ear 👂 beat | ears?|overheard|whisper\w*|deaf
alien 👽 float | aliens?|extraterrestrial
ufo 🛸 fly | ufos?|flying saucer|abduct\w*
christmas 🎄 grow | christmas|santa
balloon 🎈 float | balloons?|party|celebrat\w+|festival
sparkhat 🧢 pop | caps?
shoe 👟 drive | shoes?|sneakers?|walk\w*|running|marathon
hand ✋ pop | volunteer\w*|high five|hands up
talk 💬 pop | says?|said|told|answer(?:ed|s)?|replied|quotes?|asked
news 📰 open | news\w*|headlines?|reported|reports?|journalist\w*|press
document 📄 drop | contract|documents?|signed|papers?|report card|script
bomb 💣 beat | bombs?|bombshell|twist|shocking
magicwand 🪄 swing | magical\w*|wizard|harry potter|hogwarts|spell|wand|snape
shield 🛡️ stamp | shield\w*|avengers?|heroes|superhero\w*|marvel|defen[cs]e|protects
sword ⚔️ stamp | swords?|war|wars|warriors?|enem(?:y|ies)|samurai|demon slayer
rec 🔴 beat | recorded|recording
tape 📼 shake | tapes?|cassettes?|footage
skull 💀 wobble | dead|deadly|death|died|skeleton|poison
"""
F = ImageFont.truetype("/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf", 109)


def bake(e):
    im = Image.new("RGBA", (170, 160), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((8, 8), e, font=F, embedded_color=True)
    if not im.getbbox():
        raise SystemExit(f"no picture for {e}")
    return dots(im)


def dots(im, colours=20):
    im = im.crop(im.getbbox())
    w, h = im.size
    s = max(w, h)
    sq = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    sq.paste(im, ((s - w) // 2, (s - h) // 2))
    px = sq.load()
    cells = {}
    for r in range(G):
        for c in range(G):
            x0, y0 = int(c * s / G), int(r * s / G)
            x1, y1 = max(x0 + 1, int((c + 1) * s / G)), max(y0 + 1, int((r + 1) * s / G))
            t = [0.0] * 4
            for y in range(y0, y1):
                for x in range(x0, x1):
                    p = px[x, y]
                    a = p[3] / 255
                    t[3] += a
                    for k in range(3):
                        t[k] += p[k] * a
            if t[3] / ((x1 - x0) * (y1 - y0)) > 0.42:
                cells[r, c] = tuple(int(t[k] / t[3]) for k in range(3))
    # few colours each (20): small file, clean areas
    q = Image.new("RGB", (len(cells), 1))
    q.putdata(list(cells.values()))
    q = q.quantize(colours, method=Image.Quantize.MEDIANCUT)
    pal = q.getpalette()
    idx = list(q.tobytes())
    used = sorted(set(idx))
    let = {k: chr(65 + n) if n < 26 else chr(71 + n) for n, k in enumerate(used)}
    grid = [["."] * G for _ in range(G)]
    for (r, c), k in zip(cells, idx):
        grid[r][c] = let[k]
    return ["".join(x) for x in grid], {let[k]: "%02x%02x%02x" % tuple(pal[k * 3:k * 3 + 3]) for k in used}


if len(sys.argv) > 1 and sys.argv[1] == "--own":
    run, name, act, box, pic = sys.argv[2:7]
    x, y, w, h = map(int, box.split(","))
    im = Image.open(pic).convert("RGBA").crop((x, y, x + w, y + h))
    im.thumbnail((480, 480), Image.LANCZOS)
    rows, pal = dots(ImageEnhance.Contrast(im).enhance(1.25), 24)
    f = os.path.join(run, "images/pip.json")
    own = json.load(open(f)) if os.path.exists(f) else {}
    own[name] = {"a": act, "w": sys.argv[7] if len(sys.argv) > 7 else "", "g": "/".join(rows), "p": pal}
    json.dump(own, open(f, "w"))
    raise SystemExit(print(f"{name} in {f}: {sum(c != '.' for c in ''.join(rows))} dots"))

out = {}
for ln in THINGS.strip().splitlines():
    head, words = ln.split(" | ") if " | " in ln else (ln.rstrip(" |"), "")
    name, emoji, act = head.split()
    if name in out:
        raise SystemExit(f"{name} twice")
    rows, pal = bake(emoji)
    out[name] = {"e": emoji, "a": act, "w": words.strip(), "g": "/".join(rows), "p": pal}
here = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../template/classic/core/pip-things.js")
with open(here, "w") as f:
    f.write("/* made by tools/pip-things.py from Noto Color Emoji (Google, SIL OFL 1.1): what Pip can turn into, 24 x 24 dots each. Don't edit by hand. */\nwindow.PIP_THINGS = {\n")
    f.write(",\n".join(f"  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}" for k, v in out.items()) + "\n};\n")
print(len(out), "things,", os.path.getsize(here) // 1024, "KB")
if len(sys.argv) > 1:
    S = 120
    cols = 16
    sh = Image.new("RGB", (S * cols, S * ((len(out) + cols - 1) // cols)), (58, 66, 63))
    d = ImageDraw.Draw(sh)
    for n, (k, v) in enumerate(out.items()):
        ox, oy, cell = (n % cols) * S + 9, (n // cols) * S + 4, 100 / G
        pts = [(r, c, ch) for r, row in enumerate(v["g"].split("/")) for c, ch in enumerate(row) if ch != "."]
        for rad, dark in ((0.95, 1), (0.47, 0)):
            for r, c, ch in pts:
                x, y, R = ox + (c + 0.5) * cell, oy + (r + 0.5) * cell, cell * rad
                d.ellipse((x - R, y - R, x + R, y + R), fill=(6, 14, 11) if dark else tuple(int(v["p"][ch][i:i + 2], 16) for i in (0, 2, 4)))
        d.text((ox, oy + 103), k, fill=(255, 255, 255))
    sh.save(sys.argv[1])
