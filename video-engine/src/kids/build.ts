import * as fs from "fs";
import * as path from "path";
import { Brief, Line, Section } from "../brief.js";
import { writeJsonAtomic, writeTextAtomic } from "../runstate.js";
import { itemIndex, loadBank, loadChannel, loadPhonics, readSvg } from "./bank.js";
import { BankItem, BankTheme, Episode, HistoryEntry, KidsCue, KidsItem, KidsMeta, PhonicsLetter, Series } from "./types.js";

/**
 * episode.json → brief.json / brief.hi.json (16:9) + shorts/sN/brief(.hi).json (9:16) + script/<lang>.md.
 * Every word comes from the curriculum bank or the phrase pools below (no free writing at render time), so the
 * fact check can compare it with the bank. Phrases are picked per episode from pools (seeded by the episode id)
 * so two episodes of a series never read the same (variety QA, YouTube's inauthentic-content rule).
 */

type Lang = "en" | "hi";
const NUM_EN = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen"];
const NUM_HI = ["शून्य", "एक", "दो", "तीन", "चार", "पाँच", "छह", "सात", "आठ", "नौ", "दस", "ग्यारह", "बारह", "तेरह", "चौदह", "पंद्रह"];

function seeded(text: string) {
  let s = 2166136261;
  for (let i = 0; i < text.length; i++) s = Math.imul(s ^ text.charCodeAt(i), 16777619);
  s >>>= 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Running jokes of the side character (episode.story.running_joke picks one by id, or by its words). */
export const JOKES: Record<string, { en: string[]; hi: string[]; end_en: string; end_hi: string; about: string }> = {
  ball: {
    about: "{side} guesses every picture is a ball",
    en: ["{side} thinks it's a ball! No, {side}!", "A ball? Oh {side}, not again!", "{side} says ball! Silly {side}!"],
    hi: ["{side} को लगा यह गेंद है! नहीं {side}!", "गेंद? अरे {side}, फिर से!", "{side} बोला गेंद! अरे {side}!"],
    end_en: "And here's a real ball for you, {side}!",
    end_hi: "यह लो {side}, असली गेंद!",
  },
  sleepy: {
    about: "{side} keeps falling asleep and misses the reveal",
    en: ["Shh! {side} is sleeping. Wake up, {side}!", "{side} yawns. Wake up, {side}, look!", "Oh no, {side} fell asleep again!"],
    hi: ["श्श! {side} सो रहा है। उठो {side}!", "{side} जम्हाई ले रहा है। उठो {side}, देखो!", "अरे, {side} फिर सो गया!"],
    end_en: "{side} is awake now. Good morning, {side}!",
    end_hi: "{side} जाग गया! सुप्रभात {side}!",
  },
  hide: {
    about: "{side} plays hide and seek behind each picture",
    en: ["Where is {side}? There you are!", "Peekaboo! {side} was hiding!", "{side} is hiding again. I see you!"],
    hi: ["{side} कहाँ है? अरे, यह रहा!", "झाँ! {side} छुपा था!", "{side} फिर छुप गया। मैंने देख लिया!"],
    end_en: "Now it's your turn to hide, {side}!",
    end_hi: "अब तुम्हारी बारी, {side}, छुप जाओ!",
  },
  dance: {
    about: "{side} does a happy dance after every answer",
    en: ["{side} does a happy dance! Wiggle, wiggle!", "Look, {side} is dancing again!", "{side} spins around. Hooray!"],
    hi: ["{side} खुशी से नाच रहा है! ठुमक ठुमक!", "देखो, {side} फिर नाच रहा है!", "{side} गोल गोल घूमा। वाह!"],
    end_en: "Let's all dance with {side}!",
    end_hi: "चलो, सब {side} के साथ नाचें!",
  },
  sneeze: {
    about: "{side} sneezes just before every answer",
    en: ["Achoo! {side} sneezed! Bless you, {side}!", "Achoo! Oh, {side}!", "Another sneeze! Bless you, {side}!"],
    hi: ["आक्छीं! {side} को छींक आई!", "आक्छीं! अरे {side}!", "फिर से छींक! अरे {side}!"],
    end_en: "No more sneezes. Well done, {side}!",
    end_hi: "अब छींक नहीं! शाबाश {side}!",
  },
  cookie: {
    about: "{side} hopes every picture is a cookie",
    en: ["{side} hopes it's a cookie! Not a cookie, {side}!", "A cookie? No, {side}!", "{side} still wants a cookie!"],
    hi: ["{side} को लगा यह बिस्कुट है! बिस्कुट नहीं, {side}!", "बिस्कुट? नहीं {side}!", "{side} को अब भी बिस्कुट चाहिए!"],
    end_en: "Okay {side}, one cookie after lunch!",
    end_hi: "ठीक है {side}, खाने के बाद एक बिस्कुट!",
  },
};

const P = {
  en: {
    hello: (m: string) => [`Hi friends! I'm ${m}.`, `Hello, hello! It's me, ${m}!`, `Hi there! ${m} here!`],
    today: {
      "what-is-this": (t: string) => [`Today we're guessing ${t}!`, `Can you guess today's ${t}?`, `Let's play a ${t} guessing game!`],
      "first-words": (t: string) => [`Let's learn ${t} words together!`, `Today's words are all ${t}!`, `Let's say ${t} words!`],
      abc: (L: string) => [`Today's letter is ${L}!`, `Let's meet the letter ${L}!`, `Our letter today is ${L}!`],
    } as Record<Series, (x: string) => string[]>,
    grownups: ["Grown-ups, say the words together!", "Grown-ups, play along with us!", "Shout the answers with a grown-up!"],
    clue: ["Here's a clue.", "Listen to the clue.", "Look closely.", "Here's a hint."],
    sound: (s: string) => [`Listen! ${cap(s)}! ${cap(s)}!`, `Can you hear it? ${cap(s)}!`],
    ask: ["What is this?", "What could it be?", "Can you guess?", "What do you think it is?"],
    reveal: (a: string, w: string) => [`It's ${a}**${w}**!`, `Yes! It's ${a}**${w}**!`, `Hooray, it's ${a}**${w}**!`],
    say: (w: string) => [`Can you say ${w}?`, `Say it with me: ${w}!`, `Your turn! Say ${w}!`],
    show: ["Look at this!", "Ooh, look!", "Here it comes!", "What's next? Look!"],
    color: (cs: string[]) => (cs.length > 1 ? [`It can be ${cs.slice(0, -1).join(", ")} or ${cs[cs.length - 1]}!`] : [`It is ${cs[0]}!`]),
    says: (w: string, s: string, animal: boolean) => [animal ? `The ${w} says ${s}!` : `The ${w} goes ${s}!`],
    recap: (n: number, t: string) => [`We found ${NUM_EN[n] || n} ${t}!`, `Wow, ${NUM_EN[n] || n} ${t}! Well done!`],
    recapWords: (ws: string[], say: string) => [`${ws.map(cap).join(", ")}. They all start with ${say}!`],
    favourite: ["Which one was your favourite?", "Which one did you like best?"],
    next: (t: string) => [`Next time, ${t}!`, `See you next time for ${t}!`],
    bye: ["Bye bye, friends!", "Bye bye! See you soon!", "Goodbye, friends! Wave bye bye!"],
    letter: (L: string) => [`This is the letter ${L}.`, `Look, it's ${L}!`],
    letterSound: (L: string, s: string) => `${L} says ${s}, ${s}, ${s}!`,
    trace: (L: string, l: string) => [`Watch me write a big ${L} and a small ${l}!`, `Big ${L}, small ${l}. Let's draw them!`],
    isFor: (L: string, w: string) => [`${L} is for ${w}!`],
    wordSound: (s: string, w: string) => `${s}, ${s}, ${w}!`,
    storyIntro: ["Now, a little story!", "Story time!"],
    shortHook: { "what-is-this": ["Can you guess these?", "Quick! Guess with me!"], "first-words": ["Say these words with me!", "New words! Ready?"], abc: ["Letter time!", "Learn a letter with me!"] } as Record<Series, string[]>,
    shortGo: ["Let's go!", "Ready? Go!"],
    shortEnd: ["Watch the full video on our channel!", "There's more in the full video!"],
  },
  hi: {
    hello: (m: string) => [`नमस्ते दोस्तों! मैं हूँ ${m}।`, `हेलो हेलो! मैं ${m}!`, `नमस्ते! ${m} आ गया!`],
    today: {
      "what-is-this": (t: string) => [`आज हम ${t} पहचानेंगे!`, `चलो, आज ${t} पहचानें!`, `आज का खेल: ${t} पहचानो!`],
      "first-words": (t: string) => [`चलो, ${t} के नाम सीखें!`, `आज हम ${t} के नाम बोलेंगे!`],
      abc: (L: string) => [`आज का अक्षर है ${L}!`, `चलो, अक्षर ${L} से मिलें!`],
    } as Record<Series, (x: string) => string[]>,
    grownups: ["मम्मी-पापा, आप भी साथ में बोलिए!", "बड़ों के साथ मिलकर जवाब बोलो!"],
    clue: ["एक इशारा सुनो।", "ध्यान से सुनो।", "ध्यान से देखो।"],
    sound: (s: string) => [`सुनो! ${s}! ${s}!`, `यह आवाज़ सुनो! ${s}!`],
    ask: ["यह क्या है?", "बताओ, यह क्या है?", "सोचो, यह क्या हो सकता है?"],
    reveal: (_a: string, w: string) => [`यह है **${w}**!`, `हाँ! यह है **${w}**!`, `वाह, यह है **${w}**!`],
    say: (w: string) => [`बोलो, ${w}!`, `मेरे साथ बोलो: ${w}!`, `अब तुम बोलो: ${w}!`],
    show: ["यह देखो!", "अरे वाह, देखो!", "अब यह देखो!"],
    color: (cs: string[]) => (cs.length > 1 ? [`इसके रंग: ${cs.join(", ")}!`] : [`इसका रंग है ${cs[0]}!`]),
    says: (w: string, s: string, _animal: boolean) => [`${w} की आवाज़: ${s}!`],
    recap: (n: number, t: string) => [`हमने ${NUM_HI[n] || n} ${t} पहचाने!`, `वाह! ${NUM_HI[n] || n} ${t}! शाबाश!`],
    recapWords: (ws: string[], say: string) => [`${ws.map(cap).join(", ")}। सब ${say} से शुरू होते हैं!`],
    favourite: ["तुम्हें कौन-सा सबसे अच्छा लगा?", "तुम्हारा पसंदीदा कौन-सा था?"],
    next: (t: string) => [`अगली बार: ${t}!`, `अगली बार मिलेंगे ${t} के साथ!`],
    bye: ["बाय-बाय दोस्तों!", "बाय-बाय! फिर मिलेंगे!", "टाटा दोस्तों! हाथ हिलाओ!"],
    letter: (L: string) => [`यह है अक्षर ${L}।`, `देखो, यह है ${L}!`],
    letterSound: (L: string, s: string) => `${L} की आवाज़ है ${s}, ${s}, ${s}!`,
    trace: (L: string, l: string) => [`देखो, बड़ा ${L} और छोटा ${l}!`, `बड़ा ${L}, छोटा ${l}। चलो लिखें!`],
    isFor: (L: string, w: string) => [`${L} से ${w}!`, `${L} फ़ॉर ${w}!`],
    wordSound: (s: string, w: string) => `${s}, ${s}, ${w}!`,
    storyIntro: ["अब एक छोटी-सी कहानी!", "कहानी का समय!"],
    shortHook: { "what-is-this": ["क्या तुम पहचान सकते हो?", "जल्दी! मेरे साथ पहचानो!"], "first-words": ["मेरे साथ ये नाम बोलो!", "नए शब्द! तैयार?"], abc: ["अक्षर का समय!", "मेरे साथ अक्षर सीखो!"] } as Record<Series, string[]>,
    shortGo: ["चलो!", "तैयार? चलो!"],
    shortEnd: ["पूरा वीडियो हमारे चैनल पर देखो!", "पूरे वीडियो में और भी है!"],
  },
};

export interface BuildResult {
  files: string[];
  briefs: Array<{ file: string; lang: Lang; format: "long" | "short"; short?: number }>;
  missingArt: string[];
  history: HistoryEntry;
}

export function findBankItem(bank: Record<string, BankTheme>, theme: string, key: string): BankItem {
  const it = bank[theme]?.items.find((i) => i.key === key) || itemIndex(bank)[key];
  if (!it) throw new Error(`"${key}" is not in the curriculum bank (theme ${theme}); add it to video-engine/kids/bank/${theme}.json`);
  return it;
}

/** Build every edition of one episode folder. */
export function buildEpisode(runDir: string): BuildResult {
  const ep: Episode = JSON.parse(fs.readFileSync(path.join(runDir, "episode.json"), "utf-8"));
  const bank = loadBank();
  const phonics = loadPhonics();
  const ch = loadChannel();
  const langs = (ep.languages?.length ? ep.languages : ["en"]).filter((l): l is Lang => l === "en" || l === "hi");
  const res: BuildResult = { files: [], briefs: [], missingArt: [], history: null as any };
  const nextLabel = (lang: Lang) => nextTitle(ep, bank, lang);
  for (const lang of langs) {
    const long = episodeBrief(ep, bank, phonics, ch, lang, nextLabel(lang));
    if (lang === "en") res.missingArt = long.kids!.items.filter((i) => !i.svg).map((i) => i.asset);
    const f = path.join(runDir, lang === "en" ? "brief.json" : `brief.${lang}.json`);
    keepStyle(f, long);
    writeJsonAtomic(f, long);
    res.files.push(f);
    res.briefs.push({ file: f, lang, format: "long" });
    writeScript(runDir, long, lang);
    res.files.push(path.join(runDir, "script", `${lang}.md`));
    const shorts = shortBriefs(long, ep, lang, Math.max(0, ep.formats?.shorts ?? 3));
    shorts.forEach((sb, k) => {
      const sd = path.join(runDir, "shorts", `s${k + 1}`);
      fs.mkdirSync(sd, { recursive: true });
      const sf = path.join(sd, lang === "en" ? "brief.json" : `brief.${lang}.json`);
      keepStyle(sf, sb);
      writeJsonAtomic(sf, sb);
      res.files.push(sf);
      res.briefs.push({ file: sf, lang, format: "short", short: k + 1 });
      writeScript(sd, sb, lang);
    });
  }
  const en = JSON.parse(fs.readFileSync(res.briefs.find((b) => b.format === "long")!.file, "utf-8")) as Brief;
  res.history = historyEntry(ep, en);
  return res;
}

/** The look stays fixed across rebuilds (finished render chunks are reused). */
function keepStyle(file: string, b: Brief) {
  if (!fs.existsSync(file)) return;
  try {
    const old = JSON.parse(fs.readFileSync(file, "utf-8"));
    if (old.style) b.style = old.style;
  } catch {}
}

function nextTitle(ep: Episode, bank: Record<string, BankTheme>, lang: Lang): string | undefined {
  if (!ep.next) return undefined;
  // "wit-animals-01" → the animals guessing game; "abc-b-01" → the letter B
  const m = ep.next.match(/^(wit|fw|abc)-([a-z-]+?)-\d+$/);
  if (!m) return ep.next;
  if (m[1] === "abc") return lang === "en" ? `the letter ${m[2].toUpperCase()}` : `अक्षर ${m[2].toUpperCase()}`;
  const t = bank[m[2]];
  const label = t ? (lang === "en" ? t.label_en.toLowerCase() : t.label_hi) : m[2];
  return lang === "en" ? (m[1] === "wit" ? `we guess ${label}` : `we learn ${label} words`) : m[1] === "wit" ? `${label} पहचानो` : `${label} के नाम`;
}

export function episodeBrief(ep: Episode, bank: Record<string, BankTheme>, phonics: Record<string, PhonicsLetter>, ch: ReturnType<typeof loadChannel>, lang: Lang, next?: string): Brief {
  const r = seeded(`${ep.id}|${lang}`);
  const pick = <T>(a: T[]): T => a[Math.floor(r() * a.length) % a.length];
  const orders = new Map<string, { order: number[]; at: number }>();
  // the n-th use of a pool: walks a shuffled order, so a line repeats only after the whole pool is used
  const rot = <T>(key: string, a: T[]): T => {
    let o = orders.get(key);
    if (!o || o.at >= o.order.length) {
      const order = a.map((_, i) => i).sort(() => r() - 0.5);
      if (o && order[0] === o.order[o.order.length - 1] && order.length > 1) order.push(order.shift()!);
      orders.set(key, (o = { order, at: 0 }));
    }
    return a[o.order[o.at++] % a.length];
  };
  const T = P[lang];
  const side = ch.side.name;
  const joke = JOKES[ep.story?.running_joke] || Object.values(JOKES).find((j) => ep.story?.running_joke && j.about.replace("{side}", "").trim().split(" ")[1] && ep.story.running_joke.toLowerCase().includes(j.about.split(" ").slice(1, 3).join(" ").toLowerCase())) || JOKES.ball;
  const jokeId = Object.entries(JOKES).find(([, j]) => j === joke)![0];
  const fill = (s: string) => s.replace(/\{side\}/g, side);
  let n = 0;
  const L = (text: string, cue: KidsCue, extra: Partial<Line> & { pause?: number } = {}): Line => ({ id: `${cue}-${++n}`, text, cue, ...extra }) as Line;
  const themeT = bank[ep.theme];
  const label = lang === "en" ? (themeT?.label_en || cap(ep.theme)).toLowerCase() : themeT?.label_hi || ep.theme;
  const sections: Section[] = [];
  const items: KidsItem[] = [];
  let letter: KidsMeta["letter"];
  const color = ch.accent[ep.series] || "#ff7a59";
  const sec = (id: string, kind: Section["kind"], lbl: string, summary: string, visual: any, title: Line, lines: Line[]): Section => ({
    id,
    kind,
    label: lbl,
    color,
    title,
    summary,
    meta: "",
    lines,
    visual,
  });
  const toItem = (b: BankItem, reveal: any, fact: string | undefined, highlight?: number[]): KidsItem => {
    const word = lang === "en" ? b.en : b.hi;
    const svg = readSvg(b.asset) || "";
    return {
      key: b.key,
      word,
      wordEn: b.en,
      article: lang === "en" ? b.article_en : undefined,
      reveal,
      colors: (lang === "en" ? b.colors_en : b.colors_hi) || [],
      sound: (lang === "en" ? b.sound_en : b.sound_hi) || undefined,
      fact,
      svg,
      asset: b.asset,
      ...(highlight ? { highlight } : {}),
    };
  };
  const beats = new Set(ep.story?.beats || []);
  const animalTheme = (b: BankItem) => /^animals\//.test(b.asset);

  let hook: Line[];
  if (ep.series === "abc") {
    const Lt = (ep.letter || "A").toUpperCase();
    const ph = phonics[Lt];
    if (!ph) throw new Error(`letter ${Lt} is not in kids/bank/phonics.json`);
    const sayS = lang === "hi" ? ph.sound_say_hi || ph.sound_say_en : ph.sound_say_en;
    letter = { upper: ph.upper, lower: ph.lower, sound: ph.sound_show, say: sayS };
    hook = [L(pick(T.hello(ch.mascot)), "hello"), L(pick(T.today.abc(Lt)), "hello")];
    const soundLine = T.letterSound(Lt, ph.sound_show);
    sections.push(
      sec("s-letter", "letter", lang === "en" ? `Letter ${Lt}` : `अक्षर ${Lt}`, `${Lt} ${ph.lower}`, { letter: true }, L(pick(T.letter(Lt)), "letter"), [
        L(soundLine, "sound", { say: T.letterSound(Lt, sayS) }),
        L(pick(T.trace(Lt, ph.lower)), "trace"),
      ])
    );
    const words = (ep.items.length ? ep.items.map((i) => ph.words.find((w) => w.key === i.key)).filter(Boolean) : ph.words.slice(0, 3)) as PhonicsLetter["words"];
    words.forEach((w, i) => {
      const b = findBankItem(bank, ep.theme, w.key);
      // ABC teaches the English word in both editions ("A से Apple")
      const it = { ...toItem(b, undefined, undefined, w.highlight || [0]), word: w.word, wordEn: w.word };
      items.push(it);
      sections.push(
        sec(`s-${w.key}`, "word", `${Lt} · ${i + 1}`, `${Lt}: ${w.word}`, { item: i, highlight: w.highlight || [0] }, L(rot("isFor", T.isFor(Lt, cap(w.word))), "word"), [
          L(`${cap(w.word)}!`, "name"),
          L(T.wordSound(ph.sound_show, w.word), "sound", { say: T.wordSound(sayS, w.word) }),
          L(rot("say", T.say(w.word)), "say", { pause: 1.4 }),
        ])
      );
    });
    // mini-story using all three words (bank story, or a simple one)
    const ws = words.map((w) => w.word);
    const stories = lang === "en" ? ph.story_en || [] : [];
    const storyText =
      stories.length && lang === "en"
        ? stories[Math.floor(r() * stories.length)]
        : lang === "en"
          ? `The ${ws[0]} saw the ${ws[1]}. Then came the ${ws[2]}!`
          : `देखो: ${ws[0]}, ${ws[1]} और ${ws[2]}! तीनों ${Lt} से शुरू होते हैं!`;
    const parts = storyText.split(/(?<=[.!?।])\s+/).filter(Boolean);
    sections.push(
      sec("s-story", "story", lang === "en" ? "Story" : "कहानी", ws.join(", "), { items: words.map((_, i) => i), story: true }, L(pick(T.storyIntro), "story"),
        parts.map((p) => L(p, "story"))
      )
    );
  } else {
    hook = [L(pick(T.hello(ch.mascot)), "hello"), L(pick(T.today[ep.series](label)), "hello"), L(pick(T.grownups), "hello")];
    ep.items.forEach((ei, i) => {
      const b = findBankItem(bank, ep.theme, ei.key);
      const facts = lang === "en" ? b.facts_en : b.facts_hi;
      const clues = lang === "en" ? b.clues_en : b.clues_hi;
      const fact = facts[(ei.fact ?? 0) % facts.length];
      const it = toItem(b, ei.reveal, fact);
      items.push(it);
      const w = it.word;
      if (ep.series === "what-is-this") {
        const snd = ei.reveal === "sound-clue" && it.sound;
        const title = snd ? L(pick(T.sound(it.sound!)), "clue") : L(`${rot("clue", T.clue)} ${clues[(ei.clue ?? 0) % clues.length]}`, "clue");
        const lines = [
          L(rot("ask", T.ask), "ask", { pause: 3 }),
          L(rot("reveal", T.reveal(it.article ? it.article + " " : "", w)), "reveal"),
          L(`${cap(w)}!`, "name"),
          L(rot("say", T.say(w)), "say", { pause: 1.5 }),
          L(fact, "fact"),
        ];
        if (beats.has(i)) lines.push(L(fill(joke[lang][[...beats].indexOf(i) % joke[lang].length]), "joke"));
        sections.push(sec(`s-${b.key}`, "reveal", `${cap(label)} ${i + 1}`, `${label}: ${w}`, { item: i, reveal: ei.reveal, beat: beats.has(i) }, title, lines));
      } else {
        const extra = it.sound ? L(pick(T.says(w, it.sound, animalTheme(b))), "sound") : it.colors && it.colors.length ? L(pick(T.color(it.colors.slice(0, 3))), "color") : L(fact, "fact");
        const lines = [L(`${cap(w)}.`, "name"), L(`${cap(w)}!`, "name"), extra, L(rot("say", T.say(w)), "say", { pause: 1.5 })];
        if (beats.has(i)) lines.push(L(fill(joke[lang][[...beats].indexOf(i) % joke[lang].length]), "joke"));
        sections.push(sec(`s-${b.key}`, "word", `${cap(label)} ${i + 1}`, `${label}: ${w}`, { item: i, beat: beats.has(i) }, L(rot("show", T.show), "show"), lines));
      }
    });
  }

  const outro: Line[] = [];
  if (ep.series === "abc") outro.push(L(T.recapWords(items.map((i) => i.word), letter!.sound)[0], "recap", { say: T.recapWords(items.map((i) => i.word), letter!.say)[0] }));
  else outro.push(L(pick(T.recap(items.length, label)), "recap"));
  if (ep.series !== "abc" && beats.size) outro.push(L(fill(lang === "en" ? joke.end_en : joke.end_hi), "joke"));
  outro.push(L(pick(T.favourite), "favourite", { pause: 1.5 }));
  if (next) outro.push(L(pick(T.next(next)), "next"));
  outro.push(L(pick(T.bye), "bye"));

  const kids: KidsMeta = {
    series: ep.series,
    episode: ep.id,
    theme: ep.theme,
    themeLabel: lang === "en" ? themeT?.label_en || cap(ep.theme) : themeT?.label_hi || ep.theme,
    ageBand: ep.age_band,
    goal: ep.learning_goal || (lang === "en" ? themeT?.goal_en : themeT?.goal_hi) || "",
    mascot: ch.mascot,
    side: { name: side, kind: ch.side.kind, joke: fill(joke.about) },
    items,
    ...(letter ? { letter } : {}),
    ...(next ? { next } : {}),
  };
  (kids as any).channel = ch.channel;
  (kids as any).jokeId = jokeId;
  const title = episodeTitle(ep, kids, lang, ch.channel);
  const today = new Date();
  return {
    lang,
    vars: { name: ch.mascot, headlines: 0, outlets: 0, storyOutlets: 0, hasMarket: false, parts: [] },
    topic: `${ep.series} ${ep.theme}${ep.letter ? " " + ep.letter : ""}`,
    channel: "The Daily Brief",
    host: ch.mascot,
    date: today.toISOString().slice(0, 10),
    dateShort: today.toISOString().slice(5, 10),
    title,
    prompt: (kids.goal || title).slice(0, 88).padEnd(3, "."),
    stats: { headlines: 0, outlets: 0, searches: 0 },
    hook,
    facts: [],
    theme: { template: "kids", accent: color, accentInk: darken(color), category: "kids" },
    images: {},
    ticker: [],
    topics: [],
    intro: [],
    workspace: [],
    prep: [],
    board: [],
    sections,
    takeaways: [],
    outro,
    prepFeed: [],
    sources: [],
    searches: [],
    suggestions: [],
    description: kids.goal,
    tags: [],
    refs: [],
    format: "long",
    scripted: true,
    director: false,
    kids,
  } as Brief;
}

export function episodeTitle(ep: Episode, k: KidsMeta, lang: Lang, channel: string): string {
  const t = k.themeLabel;
  if (lang === "hi") {
    if (ep.series === "abc") return `ABC Phonics | अक्षर ${k.letter?.upper} | ${k.items.map((i) => cap(i.wordEn)).join(", ")} | ${channel}`;
    return ep.series === "what-is-this" ? `पहचानो तो जानें! ${t} के नाम | बच्चों के लिए | ${channel}` : `${t} के नाम | बच्चों के पहले शब्द | ${channel}`;
  }
  if (ep.series === "abc") return `ABC Phonics | Letter ${k.letter?.upper} Sound with ${k.items.map((i) => cap(i.wordEn)).join(", ")} | ${channel}`;
  return ep.series === "what-is-this" ? `Guess the ${singular(t)}! What Is This? | ${t} Names for Kids | ${channel}` : `First Words: ${t} for Toddlers | ${channel}`;
}
const singular = (t: string) => t.replace(/ies$/, "y").replace(/s$/, "");

function darken(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (sh: number) => Math.round(((n >> sh) & 255) * 0.72).toString(16).padStart(2, "0");
  return "#" + [16, 8, 0].map(f).join("");
}

/** 9:16 Shorts cut from the episode plan: 3 quick reveals (or one letter + one word), 20–45 s each. */
export function shortBriefs(long: Brief, ep: Episode, lang: Lang, count: number): Brief[] {
  const T = P[lang];
  const out: Brief[] = [];
  const secs = long.sections;
  const groups: number[][] = [];
  if (ep.series === "abc") {
    const words = secs.map((s, i) => (s.kind === "word" ? i : -1)).filter((i) => i >= 0);
    for (const w of words) groups.push([0, w]);
  } else {
    const per = 3;
    for (let i = 0; i + per <= secs.length; i += per) groups.push(secs.slice(i, i + per).map((_, k) => i + k));
  }
  groups.slice(0, count).forEach((g, k) => {
    const r = seeded(`${ep.id}|short|${k}|${lang}`);
    const pick = <T>(a: T[]): T => a[Math.floor(r() * a.length) % a.length];
    const pre = `x${k + 1}-`;
    const re = (l: Line, extra: Partial<Line> & { pause?: number } = {}): Line => ({ ...l, id: pre + l.id, ...extra }) as Line;
    const sections = g.map((i) => {
      const s = secs[i];
      // keep the beat's core: clue → ask (a slightly shorter wait) → reveal → name; drop say/fact/joke for pace
      // abc / first-words have no ask: their interaction is the "say it" line, so it stays (with a shorter wait)
      const cues = s.kind === "reveal" ? ["ask", "reveal", "name"] : s.kind === "letter" ? ["sound"] : ["name", "sound", "say"];
      const keep = s.lines
        .filter((l, j) => cues.includes(l.cue || "") && !(l.cue === "name" && s.kind === "word" && s.lines[j + 1]?.cue === "name"))
        .map((l) => (l.cue === "ask" ? re(l, { pause: 2.5 }) : l.cue === "say" ? re(l, { pause: 1.2 }) : re(l)));
      const title = s.title.cue === "show" ? re(s.title, { text: T.show[(g.indexOf(i) + k) % T.show.length] }) : re(s.title);
      return { ...s, id: pre + s.id, title, lines: keep.length ? keep : s.lines.slice(0, 1).map((l) => re(l)) };
    });
    const items = long.kids!.items;
    out.push({
      ...long,
      title: `${long.kids!.themeLabel}: ${sections.map((s) => s.summary.split(": ").pop()).join(", ")} #Shorts`,
      format: "short",
      length: 45,
      hook: [{ id: pre + "h1", text: pick(T.shortHook[ep.series]), cue: "hello" } as Line, { id: pre + "h2", text: pick(T.shortGo), cue: "hello" } as Line],
      sections,
      outro: [{ id: pre + "o1", text: pick(T.shortEnd), cue: "next" } as Line, { id: pre + "o2", text: pick(T.bye), cue: "bye" } as Line],
      kids: { ...long.kids!, items, shortIndex: k + 1 },
      style: undefined,
    } as Brief);
  });
  return out;
}

/** script/<lang>.md: what the owner reads and approves (ASSISTED mode). */
function writeScript(dir: string, b: Brief, lang: Lang) {
  const k = b.kids!;
  const md: string[] = [];
  md.push(`# ${b.title}`, "");
  md.push(`- Episode: \`${k.episode}\`${k.shortIndex ? ` · Short ${k.shortIndex}` : ""} · series ${k.series} · ages ${k.ageBand} · ${lang === "en" ? "English" : "Hindi"}`);
  md.push(`- Learning goal: ${k.goal}`);
  if (k.side) md.push(`- Mini-story: ${k.side.joke}`);
  md.push(`- Pictures: ${k.items.map((i) => `${i.wordEn}${i.svg ? "" : " ❌ (not drawn)"}`).join(", ")}`, "");
  md.push("Lines marked ⏸ are followed by a silence for the child to answer.", "");
  const row = (l: Line) => `- \`${l.cue || ""}\` ${l.text.replace(/\*\*/g, "")}${(l as any).say ? `  _(spoken: ${(l as any).say})_` : ""}${(l as any).pause ? `  ⏸ ${(l as any).pause}s` : ""}`;
  md.push("## Hello", ...b.hook.map(row), "");
  for (const s of b.sections) {
    const v = s.visual || {};
    md.push(`## ${s.label}${v.reveal ? ` · reveal: ${v.reveal}` : ""}`, row(s.title), ...s.lines.map(row), "");
  }
  md.push("## Goodbye", ...b.outro.map(row), "");
  const sd = path.join(dir, "script");
  fs.mkdirSync(sd, { recursive: true });
  writeTextAtomic(path.join(sd, `${lang}.md`), md.join("\n"));
}

export function historyEntry(ep: Episode, en: Brief): HistoryEntry {
  const norm = (s: string) => s.replace(/\*\*/g, "").toLowerCase().replace(/[^\p{L}\p{N} ]/gu, "").replace(/\s+/g, " ").trim();
  const lines = [...en.hook, ...en.sections.flatMap((s) => [s.title, ...s.lines]), ...en.outro].map((l) => norm(l.text));
  return {
    id: ep.id,
    series: ep.series,
    theme: ep.theme,
    items: ep.series === "abc" ? (en.kids?.items || []).map((i) => i.key) : ep.items.map((i) => i.key),
    reveals: ep.items.map((i) => i.reveal || ""),
    joke: ep.story?.running_joke || "",
    lines,
    built: new Date().toISOString(),
  };
}
