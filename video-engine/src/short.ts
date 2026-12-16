import type { Brief, Line, Section } from "./brief.js";

/**
 * Vertical editions (9:16): a YouTube Short or an Instagram/Facebook Reel cut from the same brief.
 *
 * Structure built for retention:
 *   hook (0–3 s, the most surprising fact) → 2–6 fast beats, each one fact with a picture or a number
 *   → "what's next" payoff → call to action (Short: like, share, subscribe · Reel: follow, then go to the
 *   channel and subscribe).
 * The target length is 30, 45, 60 or 90 seconds; never more than 90.
 */

export type Format = "long" | "short" | "reel";
export const SHORT_LENGTHS = [30, 45, 60, 90];
export const MAX_SHORT = 90;
const WPS = 2.75; // spoken words per second at the shorts voice rate
const BEAT_OVERHEAD = 1.15; // seconds of lead-in, pauses and exit per beat

const ORDER: Record<string, string[]> = {
  movie: ["story", "people", "numbers", "trends", "gallery", "profile", "twist", "watch"],
  stock: ["story", "market", "numbers", "drivers", "trends", "twist", "watch"],
  company: ["story", "numbers", "people", "market", "trends", "profile", "twist", "watch"],
  person: ["story", "profile", "numbers", "gallery", "trends", "twist", "watch"],
  general: ["story", "market", "trends", "drivers", "watch"],
};

const words = (s: string) => s.replace(/\*\*/g, "").split(/\s+/).filter(Boolean).length;

export function snapLength(n: number | undefined): number {
  const v = Number(n) || 45;
  return SHORT_LENGTHS.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a), 45);
}

function kicker(s: Section, cat: string, name: string): string {
  const first = name.split(/\s+/)[0];
  switch (s.kind) {
    case "story":
      return "Here's what happened.";
    case "profile":
      return cat === "person" ? `Who is ${first}?` : cat === "movie" ? "The lowdown." : "Quick snapshot.";
    case "people":
      return cat === "movie" ? "The cast." : "Who runs it.";
    case "numbers":
      return "By the numbers.";
    case "market":
      return s.title.text.replace(/\*\*/g, "") + ".";
    case "trends":
      return "The buzz.";
    case "gallery":
      return "Rapid fire.";
    case "drivers":
      return cat === "stock" ? "What's moving it." : "And there's more.";
    case "watch":
      return "What's next?";
    case "twist":
      return "But here's the twist.";
    default:
      return s.label + ".";
  }
}

const MAX_LINES: Record<string, number> = { story: 2, profile: 2, people: 3, numbers: 3, market: 2, trends: 2, gallery: 2, drivers: 2, watch: 2, twist: 2 };

/** One beat per section: a spoken kicker title plus its 1–3 strongest lines. */
function beat(s: Section, cat: string, name: string, n?: number): Section {
  const keep = n ?? MAX_LINES[s.kind] ?? 2;
  // teasers point at the next long-video section; a short has its own rhythm
  let lines = s.lines.filter((l) => l.cue !== "next");
  if (s.kind === "market") lines = lines.filter((l) => l.id === "market-2" || l.id === "market-3" || l.cue === "punch").slice(0, 2);
  if (s.kind === "story") lines = lines.filter((l) => l.cue === "lead" || l.cue === "punch").concat(lines.filter((l) => l.cue !== "lead" && l.cue !== "punch"));
  return {
    ...s,
    title: { id: `${s.id}-t`, text: kicker(s, cat, name) },
    lines: (lines.length ? lines : s.lines.filter((l) => l.cue !== "next")).slice(0, keep),
  };
}

export function makeShort(long: Brief, format: "short" | "reel", length: number): Brief {
  const b: Brief = JSON.parse(JSON.stringify(long));
  const len = Math.min(MAX_SHORT, snapLength(length));
  const cat = (b.theme?.category && ORDER[b.theme.category] ? b.theme.category : "general") as string;
  const name = b.vars?.name || b.topic;

  // hook: the headline, then the single most striking number
  const hook: Line[] = [{ id: "hook-1", text: long.hook[0].text }];
  if (long.hook[1]) hook.push({ id: "hook-2", text: long.hook[1].text });
  // promise of discovery in the first seconds
  if (long.engage?.twist) hook.push({ id: "hook-3", text: `And there's a twist.` });

  const cta: Line[] =
    format === "short"
      ? [{ id: "outro-1", text: `Like, share, and subscribe for your daily brief.` }]
      : [
          { id: "outro-1", text: `Follow for more.` },
          { id: "outro-2", text: `And go to our YouTube channel to subscribe.` },
        ];
  if (len >= 45) cta.unshift({ id: "outro-0", text: long.engage?.question || `What do you think? Tell me in the comments.` });

  const fixed = [...hook, ...cta].reduce((a, l) => a + words(l.text), 0) / WPS + 0.8 + cta.length * 0.4 + 2.2;
  let budget = (len - fixed) * WPS;
  const byKind = new Map(long.sections.map((s) => [s.id, s]));
  const chosen: Section[] = [];
  // the story, the twist and the payoff come first; the evidence beats fill the remaining time
  const priority = ["story", "twist", "watch", ...ORDER[cat].filter((x) => !["story", "twist", "watch"].includes(x))];
  for (const id of priority) {
    const s = byKind.get(id);
    if (!s) continue;
    let bt = beat(s, cat, name);
    // shrink the beat to fit before giving up on it
    while (bt.lines.length > 1 && words(bt.title.text) + bt.lines.reduce((a, l) => a + words(l.text), 0) + BEAT_OVERHEAD * WPS > budget) bt = beat(s, cat, name, bt.lines.length - 1);
    const cost = words(bt.title.text) + bt.lines.reduce((a, l) => a + words(l.text), 0) + BEAT_OVERHEAD * WPS;
    if (cost > budget && chosen.length >= 2) continue;
    chosen.push(bt);
    budget -= cost;
  }
  // play them in story order: hook → context → evidence → twist → impact/payoff
  chosen.sort((a, b2) => ORDER[cat].indexOf(a.id) - ORDER[cat].indexOf(b2.id));
  // the evidence beats in between change order with the video's variant (story first, twist and payoff last)
  if (long.style) {
    let x = long.style.seed ^ 0x5bd1e995;
    const r = () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296);
    const mid = chosen.filter((s) => !["story", "twist", "watch"].includes(s.kind));
    for (let i = mid.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [mid[i], mid[j]] = [mid[j], mid[i]];
    }
    const head = chosen.filter((s) => s.kind === "story");
    const tail = chosen.filter((s) => s.kind === "twist" || s.kind === "watch");
    chosen.splice(0, chosen.length, ...head, ...mid, ...tail);
  }

  b.format = format;
  b.length = len;
  b.hook = hook;
  b.intro = [];
  b.workspace = [];
  b.prep = [];
  b.board = [];
  b.takeaways = [];
  b.sections = chosen;
  b.outro = cta;
  b.vars = { ...b.vars, parts: chosen.map((s) => s.id) };

  const head = long.hook[0].text.replace(/\*\*/g, "").replace(/[.!]$/, "");
  const tagLine = format === "short" ? " #Shorts" : "";
  b.title = (head.length + tagLine.length <= 100 ? head : head.slice(0, 96 - tagLine.length).replace(/\s+\S*$/, "") + "…") + tagLine;
  const hashtags = [name, ...(b.topics || []).slice(0, 3), format === "short" ? "Shorts" : "Reels", "news"]
    .map((x) => "#" + String(x).replace(/[^\p{L}\p{N}]/gu, ""))
    .filter((x) => x.length > 2);
  b.description = `${head}. ${format === "short" ? "Full daily brief on the channel." : "Follow for more, and find the full brief on our YouTube channel."}\n\n${[...new Set(hashtags)].join(" ")}`;
  return b;
}

/** Drop beats from the end (keeping the payoff) until the edition fits its length. */
export function trimShort(b: Brief): boolean {
  if (b.sections.length <= 2) return false;
  // drop the last evidence beat, never the story, the twist or the payoff
  let idx = -1;
  for (let i = b.sections.length - 1; i > 0; i--) if (!["story", "twist", "watch"].includes(b.sections[i].kind)) { idx = i; break; }
  if (idx < 0) idx = b.sections.length - 1;
  b.sections.splice(idx, 1);
  b.vars = { ...b.vars, parts: b.sections.map((s) => s.id) };
  return true;
}
