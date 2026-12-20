import * as fs from "fs";
import { Brief, Line } from "./brief.js";
import { log } from "./util.js";
import { rewriteHinglish, HItem, polish } from "./hinglish.js";

/* Hindi edition (Hinglish): host lines are written by hand; news text is rewritten as spoken Hinglish by the
 * Hinglish writer (src/hinglish.ts, a local or cloud LLM). Lines it cannot do safely fall back to machine
 * translation + the word list below. Both are cached. */

const LABELS: Record<string, string> = {
  "Top story": "बड़ी खबर",
  "What's trending": "क्या ट्रेंड में है",
  "Market move": "मार्केट का हाल",
  "What's moving it": "कीमत को क्या हिला रहा है",
  "What's driving it": "इसके पीछे क्या है",
  "What to watch": "आगे क्या देखें",
};
const CATEGORY: Record<string, string> = {
  Policy: "नीति", Results: "नतीजे", Deals: "डील्स", Rivals: "प्रतिद्वंद्वी", Product: "प्रोडक्ट", People: "लीडरशिप", Market: "मार्केट",
};
const PART_HI: Record<string, string> = {
  story: "बड़ी खबर",
  trends: "क्या ट्रेंड में है",
  market: "मार्केट का हाल",
  drivers: "कीमत को क्या हिला रहा है",
  drivers_nomkt: "इसके पीछे क्या है",
  watch: "आगे क्या देखना है",
  profile: "एक नज़र में",
  people: "कौन-कौन है",
  numbers: "आंकड़े",
  gallery: "रैपिड फायर",
  twist: "असली ट्विस्ट",
  coverage: "कवरेज",
};

/* Reactions and beats written for a young Hindi audience (exact English line → Hinglish), instead of a literal
 * machine translation ("Ouch." → "आउच।"). Add more here; the audio skill explains the tone. */
const REACTIONS_HI: Record<string, string> = {
  "Ouch.": "उफ़्फ़... ये तो लगी।",
  "That stings.": "ये चुभेगा।",
  "Not the headline they wanted.": "ये वो headline नहीं थी, जो वो चाहते थे।",
  "Big win.": "बड़ी जीत है ये।",
  "That's a statement.": "ये तो सीधा statement है।",
  "Momentum is real.": "Momentum एकदम real है।",
  "Everyone's watching.": "सबकी नज़र यहीं है।",
  "This one is moving fast.": "ये news बहुत तेज़ी से फैल रही है।",
  "Let that sink in.": "एक second... ज़रा सोचो।",
  "Read that again.": "एक बार फिर पढ़ो।",
  "Green on the screen.": "Screen पूरी green।",
  "Red on the screen.": "Screen पूरी red।",
  "But here's the twist.": "लेकिन... असली twist यहाँ है।",
  "Wait, what?": "रुको, क्या?",
  "Think about that.": "सोचो ज़रा।",
  "Two giants. One weekend.": "दो giants. एक weekend।",
  "Critics shrug. Fans don't.": "Critics को फर्क नहीं पड़ा, fans को पड़ा।",
  "What a lineup.": "क्या lineup है, यार!",
  "The internet has spoken.": "Internet ने फैसला सुना दिया।",
  "Plot twist, indeed.": "सच में, plot twist।",
  "Didn't see that coming.": "ये तो किसी ने सोचा भी नहीं था।",
  "Stay with me. There's a twist coming.": "रुको, अभी जाना मत। Twist आने वाला है।",
};

/* Fallback only (when the Hinglish writer is not available): formal machine Hindi → the words people actually say,
 * English ones in Latin script. Whole words only. */
const HINGLISH: Array<[string, string]> = [
  ["प्रौद्योगिकी", "technology"], ["बाज़ार", "market"], ["बाजार", "market"], ["निवेशकों", "investors"], ["निवेशक", "investor"],
  ["निवेश", "investment"], ["राजस्व", "revenue"], ["शुद्ध लाभ", "net profit"], ["लाभ", "profit"], ["घोषणा की", "announce किया"],
  ["घोषणा", "announcement"], ["मुख्य कार्यकारी अधिकारी", "CEO"], ["विश्लेषकों", "analysts"], ["विश्लेषक", "analyst"],
  ["समीक्षाएँ", "reviews"], ["समीक्षाएं", "reviews"], ["समीक्षाओं", "reviews"], ["समीक्षा", "review"], ["चलचित्र", "film"],
  ["अभिनेत्री", "actress"], ["अभिनेता", "actor"], ["प्रशंसकों", "fans"], ["प्रशंसक", "fans"], ["उपभोक्ताओं", "customers"],
  ["उपभोक्ता", "customer"], ["उत्पादों", "products"], ["उत्पाद", "product"], ["मुद्रास्फीति", "महंगाई"], ["ब्याज दरों", "interest rates"],
  ["ब्याज दर", "interest rate"], ["प्रतिशत", "percent"], ["तिमाही", "quarter"], ["कृत्रिम बुद्धिमत्ता", "AI"], ["आलोचकों", "critics"],
  ["आलोचक", "critics"], ["अनुबंध", "deal"], ["सौदे", "deal"], ["सौदा", "deal"], ["विलय", "merger"], ["अधिग्रहण", "acquisition"],
  ["शेयरधारकों", "shareholders"], ["मूल्यांकन", "valuation"], ["बिक्री", "sales"], ["दर्शकों", "audience"], ["प्रदर्शन", "performance"],
  ["नकारात्मक", "negative"], ["सकारात्मक", "positive"], ["सुर्खियाँ", "headlines"], ["सुर्खियां", "headlines"], ["सुर्खियों", "headlines"],
  ["साहसिक कार्य", "adventure"], ["आधिकारिक तौर पर", "officially"], ["आधिकारिक", "official"], ["दृश्य", "scene"], ["आवश्यक", "ज़रूरी"],
  ["सराहना", "तारीफ़"], ["सफलताएँ", "hits"], ["सफलताएं", "hits"], ["प्रदान की हैं", "दी हैं"], ["प्रदान की है", "दी है"], ["प्रदान किया", "दिया"],
  ["प्रदान करता", "देता"], ["ब्रह्मांड", "universe"], ["खलनायक", "villain"], ["नायक", "hero"], ["पात्रों", "characters"], ["पात्र", "character"],
  ["कलाकारों", "cast"], ["प्रतिक्रिया", "reaction"], ["प्रतिक्रियाएँ", "reactions"], ["अत्यधिक", "बहुत ज़्यादा"], ["वर्तमान में", "अभी"],
  ["उपलब्ध", "available"], ["अग्रिम", "advance"], ["सिनेमाघरों", "theatres"], ["सिनेमाघर", "theatre"], ["टिप्पणियों", "comments"], ["टिप्पणी", "comment"], ["लगभग", "करीब"], ["उद्योग", "industry"], ["प्रतिद्वंद्वियों", "rivals"], ["प्रतिद्वंद्वी", "rival"], ["अद्यतन", "update"], ["संस्करण", "version"],
];
const DEV_EDGE_L = "(^|[\\s,।?!\"'“”‘’(:—*-])";
const DEV_EDGE_R = "(?=$|[\\s,।?!\"'“”‘’):—*-])";
export function hinglish(t: string): string {
  for (const [a, b] of HINGLISH) t = t.replace(new RegExp(DEV_EDGE_L + a + DEV_EDGE_R, "g"), `$1${b}`);
  return polish(t);
}

async function gtx(text: string): Promise<string> {
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=hi&dt=t&q=${encodeURIComponent(text)}`;
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = (await r.json()) as any;
      return (j[0] as any[]).map((seg) => seg[0]).join("").trim();
    } catch (e) {
      await new Promise((res) => setTimeout(res, 800 * (i + 1)));
      if (i === 3) throw e;
    }
  }
  return text;
}

export async function toHindi(en: Brief, cacheFile: string): Promise<Brief> {
  const b: Brief = JSON.parse(JSON.stringify(en));
  const cache: Record<string, string> = fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, "utf-8")) : {};
  // every string to localise; `llm` = also offered to the Hinglish writer (grouped per scene)
  const regs: Array<{ text: string; assign: (s: string) => void; llm?: { id: string; kind: "say" | "screen"; scene: string } }> = [];
  const T = (text: string, assign: (s: string) => void, llm?: { id: string; kind: "say" | "screen"; scene: string }) => {
    if (!text || !/[A-Za-z]/.test(text)) return;
    regs.push({ text, assign, llm });
  };
  const v = b.vars;
  const name = v.name;

  // hand-written host lines
  const hostLines: Record<string, string> = {
    "intro-1": `Hello दोस्तों, ${b.channel} में आपका welcome है।`,
    "intro-2": `हर दिन मैं एक topic उठाता हूँ, और उसकी news, trends और पैसों का पूरा हिसाब, आपको simple भाषा में समझाता हूँ।`,
    "intro-3": `और आज की पूरी कहानी है... **${name}** की।`,
    "ws-1": `पिछले तीन दिन में जो कुछ भी छपा है, चलो सब निकालते हैं।`,
    "prep-1": `**${v.headlines} headlines**, **${v.outlets} outlets** से।`,
    "prep-2": `मैं इन्हें story के हिसाब से group कर रहा हूँ, देख रहा हूँ कि लोग क्या search कर रहे हैं${v.hasMarket ? ", और market के numbers भी निकाल रहा हूँ" : ""}।`,
    "board-2": `तो चलो, सबसे बड़ी news से शुरू करते हैं।`,
    "outro-1": `तो आज के लिए बस इतना ही।`,
    "outro-2": `Video अच्छा लगा हो तो subscribe कर लो, कल फिर मिलते हैं।`,
    "hook-3": `**${v.storyOutlets} outlets** इस news के पीछे पड़े हैं। तो चलो समझते हैं, असल में चल क्या रहा है।`,
  };
  // Shorts / Reels: their own call to action (line ids mean different things there), with the words the buttons
  // are pressed on: comment, like, share, subscribe, follow, channel (the templates match both scripts)
  if (b.format === "short" || b.format === "reel") {
    for (const k of Object.keys(hostLines)) if (/^(outro|hook|intro)-/.test(k)) delete hostLines[k];
    const last = b.outro.length - 1;
    b.outro.forEach((l, i) => {
      if (b.format === "short" && i === last) hostLines[l.id] = "अच्छा लगा? तो like करो, share करो, और subscribe कर लो।";
      if (b.format === "reel" && /follow/i.test(l.text)) hostLines[l.id] = "ऐसी और news के लिए follow करो।";
      if (b.format === "reel" && /subscri/i.test(l.text)) hostLines[l.id] = "और हमारे YouTube channel पर जाकर subscribe करो।";
    });
  }
  const phrases = v.parts.map((k) => (k === "drivers" && !v.hasMarket ? PART_HI.drivers_nomkt : PART_HI[k] || PART_HI[b.sections.find((s) => s.id === k)?.kind || ""] || k));
  const boardText = `पूरी तस्वीर ${phrases.length} हिस्सों में: ${phrases.slice(0, -1).join(", ")}, और ${phrases[phrases.length - 1]}।`;

  const lineSets: Array<[string, Line[]]> = [
    ["cold open (hook): grab attention", b.hook],
    ["intro", b.intro],
    ["workspace", b.workspace],
    ["prep", b.prep],
    ["board", b.board],
    ["recap", b.takeaways],
    ["outro / call to action", b.outro],
    ...b.sections.map((s): [string, Line[]] => [`${s.kind}: ${s.title.text.replace(/\*\*/g, "")}`, [s.title, ...s.lines]]),
  ];
  // a master script wrote its own hook/intro/board/outro: the stock host lines and the generated board line are
  // for researched briefs only, so a scripted line is adapted like any other (owner's words, own call to action)
  if (b.scripted) for (const k of Object.keys(hostLines)) delete hostLines[k];
  for (const [scene, set] of lineSets) {
    for (const l of set) {
      // `say` is the English spoken form: the Hindi voice must read the Hindi text, never the English sentence
      delete (l as any).say;
      if (hostLines[l.id]) l.text = hostLines[l.id];
      else if (REACTIONS_HI[l.text.replace(/\*\*/g, "").trim()]) l.text = REACTIONS_HI[l.text.replace(/\*\*/g, "").trim()];
      else if (l.id === "board-1" && !b.scripted) {
        l.text = boardText;
        l.marks = v.parts.map((k, i) => ({ key: k, phrase: phrases[i] }));
      } else T(l.text, (s) => (l.text = s), { id: l.id, kind: "say", scene });
    }
  }
  for (const s of b.sections) {
    s.label = LABELS[s.label] || s.label;
    const scene = `${s.kind}: ${s.title.text.replace(/\*\*/g, "")}`;
    const scr = (id: string) => ({ id: `v:${s.id}:${id}`, kind: "screen" as const, scene });
    T(s.summary, (x) => (s.summary = x), scr("summary"));
    s.meta = s.meta
      .replace(/(\d+) outlets/g, "$1 आउटलेट्स")
      .replace(/(\d+) headlines/g, "$1 हेडलाइंस")
      .replace(/(\d+) drivers/g, "$1 कारण")
      .replace(/leans negative/g, "रुख नेगेटिव")
      .replace(/leans positive/g, "रुख पॉज़िटिव")
      .replace(/leans mixed/g, "रुख मिला-जुला")
      .replace(/(\d+) things to track/g, "$1 बातें")
      .replace(/\btoday\b/g, "आज")
      .replace(/last close/g, "पिछला क्लोज़");
    const vis = s.visual as any;
    if (s.kind === "story") {
      T(vis.lead.title, (x) => (vis.lead.title = x), scr("lead"));
      vis.related.forEach((r: any, i: number) => T(r.title, (x) => (r.title = x), scr(`rel${i}`)));
      vis.category = CATEGORY[vis.category] || vis.category;
    } else if (s.kind === "drivers") {
      vis.drivers.forEach((d: any) => {
        T(d.title, (x) => (d.title = x), scr(`drv${vis.drivers.indexOf(d)}`));
        d.category = CATEGORY[d.category] || d.category;
      });
    } else if (s.kind === "watch") {
      vis.items.forEach((it: any, i: number) => {
        T(it.title, (x) => (it.title = x), scr(`w${i}t`));
        T(it.body, (x) => (it.body = x), scr(`w${i}b`));
      });
    }
  }
  b.prepFeed = b.prepFeed.slice(0, 12);
  b.prepFeed.forEach((f) => T(f.title, (x) => (f.title = x)));
  T(b.facts[0].big, (x) => (b.facts[0].big = x));
  T(b.title, (x) => (b.title = x), { id: "v:title", kind: "say", scene: "YouTube video title: short, catchy Hinglish (Hindi words + English), keep names in Latin script" });
  T(en.description, (x) => (b.description = x));
  b.prompt = `${name}: ताज़ा खबरें, ट्रेंड्स और मार्केट पर असर`;
  const d = new Date();
  b.date = d.toLocaleDateString("hi-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  b.dateShort = d.toLocaleDateString("hi-IN", { weekday: "short", day: "numeric", month: "short" });
  b.lang = "hi";

  // 1. Hinglish writer (LLM) for narration and on-screen text, one batch per scene
  const writer = process.env.BRIEF_HINGLISH !== "off";
  const done = new Map<string, string>();
  if (writer) {
    const scenes = new Map<string, HItem[]>();
    for (const r of regs) {
      if (!r.llm) continue;
      if (!scenes.has(r.llm.scene)) scenes.set(r.llm.scene, []);
      scenes.get(r.llm.scene)!.push({ id: r.llm.id, en: r.text, kind: r.llm.kind });
    }
    const res = await rewriteHinglish(
      [...scenes].map(([context, items]) => ({ context: `${name} — ${context}`, items })),
      cacheFile.replace(/\.json$/, "") + ".hinglish.json"
    );
    res.forEach((v, k) => done.set(k, v));
  }
  const rest = regs.filter((r) => !(r.llm && done.has(r.llm.id)));

  // 2. everything else: machine translation + word list, a few at a time
  const queue = new Map<string, Array<(s: string) => void>>();
  for (const r of rest) {
    if (!queue.has(r.text)) queue.set(r.text, []);
    queue.get(r.text)!.push(r.assign);
  }
  const todo = [...queue.keys()].filter((k) => !cache[k]);
  log("HINDI", `${regs.length} strings: ${regs.length - rest.length} Hinglish (writer), ${queue.size} by translation (${todo.length} new)`);
  for (let i = 0; i < todo.length; i += 6) {
    await Promise.all(
      todo.slice(i, i + 6).map(async (src) => {
        let out = await gtx(src);
        if ((out.match(/\*\*/g) || []).length % 2 === 1) out = out.replace(/\*\*/g, "");
        cache[src] = out;
      })
    );
  }
  fs.writeFileSync(cacheFile, JSON.stringify(cache, null, 1));
  for (const [src, assigns] of queue) assigns.forEach((a) => a(hinglish(cache[src] || src)));
  for (const r of regs) if (r.llm && done.has(r.llm.id)) r.assign(done.get(r.llm.id)!);
  return b;
}
