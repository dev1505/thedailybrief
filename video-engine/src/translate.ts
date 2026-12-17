import * as fs from "fs";
import { Brief, Line } from "./brief.js";
import { log } from "./util.js";

/* Hindi edition: host lines are written by hand; news text is machine-translated and cached. */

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
export const REACTIONS_HI: Record<string, string> = {
  "Ouch.": "उफ़्फ़, ये तो लगी।",
  "That stings.": "ये चुभेगा।",
  "Not the headline they wanted.": "ये वो हेडलाइन नहीं थी, जो वो चाहते थे।",
  "Big win.": "बड़ी जीत।",
  "That's a statement.": "ये तो सीधा स्टेटमेंट है।",
  "Momentum is real.": "मोमेंटम एकदम रियल है।",
  "Everyone's watching.": "सबकी नज़रें यहीं हैं।",
  "This one is moving fast.": "ये खबर बहुत तेज़ी से भाग रही है।",
  "Let that sink in.": "एक सेकंड, ज़रा सोचिए।",
  "Read that again.": "एक बार फिर पढ़िए।",
  "Green on the screen.": "स्क्रीन पूरी हरी।",
  "Red on the screen.": "स्क्रीन पूरी लाल।",
  "But here's the twist.": "लेकिन, असली ट्विस्ट यहाँ है।",
  "Wait, what?": "रुको, क्या?",
  "Think about that.": "ज़रा सोचिए।",
  "Two giants. One weekend.": "दो दिग्गज। एक वीकेंड।",
  "Critics shrug. Fans don't.": "क्रिटिक्स नाखुश, फैंस दीवाने।",
  "What a lineup.": "क्या लाइनअप है, यार।",
  "The internet has spoken.": "इंटरनेट ने फैसला सुना दिया।",
  "Plot twist, indeed.": "सच में, प्लॉट ट्विस्ट।",
};

/* Formal (machine) Hindi → the Hinglish people actually speak. Whole words only. */
const HINGLISH: Array<[string, string]> = [
  ["प्रौद्योगिकी", "टेक्नोलॉजी"], ["बाज़ार", "मार्केट"], ["बाजार", "मार्केट"], ["निवेशकों", "इन्वेस्टर्स"], ["निवेशक", "इन्वेस्टर"],
  ["निवेश", "इन्वेस्टमेंट"], ["राजस्व", "रेवेन्यू"], ["शुद्ध लाभ", "नेट प्रॉफ़िट"], ["लाभ", "प्रॉफ़िट"], ["घोषणा की", "अनाउंस किया"],
  ["घोषणा", "अनाउंसमेंट"], ["मुख्य कार्यकारी अधिकारी", "सीईओ"], ["विश्लेषकों", "एनालिस्ट्स"], ["विश्लेषक", "एनालिस्ट"],
  ["समीक्षाएँ", "रिव्यूज़"], ["समीक्षाएं", "रिव्यूज़"], ["समीक्षाओं", "रिव्यूज़"], ["समीक्षा", "रिव्यू"], ["चलचित्र", "फिल्म"],
  ["अभिनेत्री", "एक्ट्रेस"], ["अभिनेता", "एक्टर"], ["प्रशंसकों", "फैंस"], ["प्रशंसक", "फैंस"], ["उपभोक्ताओं", "कस्टमर्स"],
  ["उपभोक्ता", "कस्टमर"], ["उत्पादों", "प्रोडक्ट्स"], ["उत्पाद", "प्रोडक्ट"], ["मुद्रास्फीति", "महंगाई"], ["ब्याज दरों", "इंटरेस्ट रेट्स"],
  ["ब्याज दर", "इंटरेस्ट रेट"], ["प्रतिशत", "परसेंट"], ["तिमाही", "क्वार्टर"], ["कृत्रिम बुद्धिमत्ता", "एआई"], ["आलोचकों", "क्रिटिक्स"],
  ["आलोचक", "क्रिटिक्स"], ["अनुबंध", "डील"], ["सौदे", "डील"], ["सौदा", "डील"], ["विलय", "मर्जर"], ["अधिग्रहण", "एक्विज़िशन"],
  ["शेयरधारकों", "शेयरहोल्डर्स"], ["मूल्यांकन", "वैल्यूएशन"], ["बिक्री", "सेल्स"], ["दर्शकों", "ऑडियंस"], ["प्रदर्शन", "परफॉर्मेंस"],
  ["नकारात्मक", "नेगेटिव"], ["सकारात्मक", "पॉज़िटिव"], ["सुर्खियाँ", "हेडलाइंस"], ["सुर्खियां", "हेडलाइंस"], ["सुर्खियों", "हेडलाइंस"],
  ["साहसिक कार्य", "एडवेंचर"], ["आधिकारिक तौर पर", "ऑफिशियली"], ["आधिकारिक", "ऑफिशियल"], ["दृश्य", "सीन"], ["आवश्यक", "ज़रूरी"],
  ["सराहना", "तारीफ़"], ["सफलताएँ", "हिट्स"], ["सफलताएं", "हिट्स"], ["प्रदान की हैं", "दी हैं"], ["प्रदान की है", "दी है"], ["प्रदान किया", "दिया"],
  ["प्रदान करता", "देता"], ["ब्रह्मांड", "यूनिवर्स"], ["खलनायक", "विलेन"], ["नायक", "हीरो"], ["पात्रों", "कैरेक्टर्स"], ["पात्र", "कैरेक्टर"],
  ["कलाकारों", "कास्ट"], ["प्रतिक्रिया", "रिएक्शन"], ["प्रतिक्रियाएँ", "रिएक्शंस"], ["अत्यधिक", "बहुत ज़्यादा"], ["वर्तमान में", "अभी"],
  ["उपलब्ध", "अवेलेबल"], ["अग्रिम", "एडवांस"], ["सिनेमाघरों", "थिएटर्स"], ["सिनेमाघर", "थिएटर"], ["टिप्पणियों", "कमेंट्स"], ["टिप्पणी", "कमेंट"], ["लगभग", "करीब"], ["उद्योग", "इंडस्ट्री"], ["प्रतिद्वंद्वियों", "राइवल्स"], ["प्रतिद्वंद्वी", "राइवल"], ["अद्यतन", "अपडेट"], ["संस्करण", "वर्ज़न"],
];
const DEV_EDGE_L = "(^|[\\s,।?!\"'“”‘’(:—*-])";
const DEV_EDGE_R = "(?=$|[\\s,।?!\"'“”‘’):—*-])";
export function hinglish(t: string): string {
  for (const [a, b] of HINGLISH) t = t.replace(new RegExp(DEV_EDGE_L + a + DEV_EDGE_R, "g"), `$1${b}`);
  return t;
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
  const queue = new Map<string, Array<(s: string) => void>>();
  const T = (text: string, assign: (s: string) => void) => {
    if (!text || !/[A-Za-z]/.test(text)) return;
    if (!queue.has(text)) queue.set(text, []);
    queue.get(text)!.push(assign);
  };
  const v = b.vars;
  const name = v.name;

  // hand-written host lines
  const hostLines: Record<string, string> = {
    "intro-1": `नमस्ते, ${b.channel} में आपका स्वागत है।`,
    "intro-2": `हर दिन मैं एक नाम चुनता हूँ और उसकी खबरें, ट्रेंड्स और पैसे का पूरा हिसाब आपके लिए समझाता हूँ।`,
    "intro-3": `आज की पूरी कहानी है **${name}** की।`,
    "ws-1": `पिछले तीन दिनों में जो कुछ भी छपा है, वो सब निकालते हैं।`,
    "prep-1": `**${v.headlines} हेडलाइंस**, **${v.outlets} आउटलेट्स** से।`,
    "prep-2": `मैं इन्हें स्टोरी के हिसाब से ग्रुप कर रहा हूँ, देख रहा हूँ कि लोग क्या सर्च कर रहे हैं${v.hasMarket ? ", और मार्केट के आंकड़े निकाल रहा हूँ" : ""}।`,
    "board-2": `चलिए, सबसे बड़ी खबर से शुरू करते हैं।`,
    "outro-1": `आज की ब्रीफ बस इतनी ही।`,
    "outro-2": `अच्छी लगी हो तो सब्सक्राइब कीजिए, कल फिर मिलते हैं।`,
    "hook-3": `**${v.storyOutlets} आउटलेट्स** इस खबर पर हैं। चलिए समझते हैं असल में क्या चल रहा है।`,
  };
  // Shorts / Reels: their own call to action (line ids mean different things there), with the words the buttons
  // are pressed on: कमेंट, लाइक, शेयर, सब्सक्राइब, फॉलो, चैनल
  if (b.format === "short" || b.format === "reel") {
    for (const k of Object.keys(hostLines)) if (/^(outro|hook|intro)-/.test(k)) delete hostLines[k];
    const last = b.outro.length - 1;
    b.outro.forEach((l, i) => {
      if (b.format === "short" && i === last) hostLines[l.id] = "अच्छा लगा? तो लाइक करो, शेयर करो, और सब्सक्राइब कर लो।";
      if (b.format === "reel" && /follow/i.test(l.text)) hostLines[l.id] = "ऐसी और खबरों के लिए फॉलो करो।";
      if (b.format === "reel" && /subscri/i.test(l.text)) hostLines[l.id] = "और हमारे यूट्यूब चैनल पर जाकर सब्सक्राइब करो।";
    });
  }
  const phrases = v.parts.map((k) => (k === "drivers" && !v.hasMarket ? PART_HI.drivers_nomkt : PART_HI[k] || PART_HI[b.sections.find((s) => s.id === k)?.kind || ""] || k));
  const boardText = `पूरी तस्वीर ${phrases.length} हिस्सों में: ${phrases.slice(0, -1).join(", ")}, और ${phrases[phrases.length - 1]}।`;

  const lineSets: Line[][] = [b.hook, b.intro, b.workspace, b.prep, b.board, b.takeaways, b.outro, ...b.sections.map((s) => [s.title, ...s.lines])];
  for (const set of lineSets) {
    for (const l of set) {
      if (hostLines[l.id]) l.text = hostLines[l.id];
      else if (REACTIONS_HI[l.text.replace(/\*\*/g, "").trim()]) l.text = REACTIONS_HI[l.text.replace(/\*\*/g, "").trim()];
      else if (l.id === "board-1") {
        l.text = boardText;
        l.marks = v.parts.map((k, i) => ({ key: k, phrase: phrases[i] }));
      } else T(l.text, (s) => (l.text = s));
    }
  }
  for (const s of b.sections) {
    s.label = LABELS[s.label] || s.label;
    T(s.summary, (x) => (s.summary = x));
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
      T(vis.lead.title, (x) => (vis.lead.title = x));
      vis.related.forEach((r: any) => T(r.title, (x) => (r.title = x)));
      vis.category = CATEGORY[vis.category] || vis.category;
    } else if (s.kind === "drivers") {
      vis.drivers.forEach((d: any) => {
        T(d.title, (x) => (d.title = x));
        d.category = CATEGORY[d.category] || d.category;
      });
    } else if (s.kind === "watch") {
      vis.items.forEach((it: any) => {
        T(it.title, (x) => (it.title = x));
        T(it.body, (x) => (it.body = x));
      });
    }
  }
  b.prepFeed = b.prepFeed.slice(0, 12);
  b.prepFeed.forEach((f) => T(f.title, (x) => (f.title = x)));
  T(b.facts[0].big, (x) => (b.facts[0].big = x));
  T(b.title, (x) => (b.title = x));
  T(en.description, (x) => (b.description = x));
  b.prompt = `${name}: ताज़ा खबरें, ट्रेंड्स और मार्केट पर असर`;
  const d = new Date();
  b.date = d.toLocaleDateString("hi-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  b.dateShort = d.toLocaleDateString("hi-IN", { weekday: "short", day: "numeric", month: "short" });
  b.lang = "hi";

  // translate everything queued, a few at a time
  const todo = [...queue.keys()].filter((k) => !cache[k]);
  log("HINDI", `${queue.size} strings (${todo.length} new)`);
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
  return b;
}
