import { makeStyle, varyOrder, LABELS } from "./style.js";
import type { Article, Quote, Research } from "./research.js";
import type { Brief, ImageSlot, Line, Section } from "./brief.js";
import { Profile, ProfileType, bigCount } from "./profile.js";

/**
 * Category editions (movie or series, stock, company, person): punchier narration, more sections,
 * more pictures. Everything said still comes from the collected news, the market data or Wikidata.
 */

export type Category = "movie" | "stock" | "company" | "person" | "general";
export const CATEGORIES: Category[] = ["movie", "stock", "company", "person"];

/** Templates built for each category (the picker rotates through them). */
export const CATEGORY_TEMPLATES: Record<string, string[]> = {
  movie: ["premiere", "streamer", "comic"],
  stock: ["broadcast", "trader", "arena"],
  company: ["dossier", "expo"],
  person: ["cover", "social"],
};

const STOCK_WORDS = /\b(stocks?|shares?|share price|price|crypto|coin|token|etf|index|futures?)\b/i;

/** Strip "stock", "shares"… so Wikidata finds the thing itself. */
export function coreTopic(topic: string): string {
  return topic.replace(STOCK_WORDS, " ").replace(/\s+/g, " ").trim() || topic;
}

export function hintFrom(override?: string): ProfileType | undefined {
  const o = (override || "").toLowerCase();
  return o === "movie" || o === "film" ? "film" : o === "series" || o === "show" ? "series" : o === "company" || o === "stock" ? "company" : o === "person" ? "person" : undefined;
}

export function decideCategory(topic: string, prof: Profile | undefined, override?: string, symbolGiven?: boolean): Category {
  const o = (override || "").toLowerCase();
  if (["movie", "film", "series", "show"].includes(o)) return "movie";
  if (o === "stock" || o === "company" || o === "person" || o === "general") return o as Category;
  if (symbolGiven || STOCK_WORDS.test(topic)) return "stock";
  if (prof?.type === "film" || prof?.type === "series") return "movie";
  if (prof?.type === "person") return "person";
  if (prof?.type === "company") return "company";
  return "general";
}

type Cl = { items: Article[]; sources: Set<string>; rep: Article; category: { key: string; label: string; lead: string }; tone: string };

export interface HypeCtx {
  cat: Category;
  r: Research;
  name: string;
  q?: Quote;
  top: Cl;
  rest: Cl[]; // clusters not used for the drivers section
  articles: Article[];
  outlets: string[];
  th: Array<{ term: string; count: number }>;
  searches: string[];
  topTitle: string;
  topDesc: string;
  now: number;
  symShow: string;
  imageCtx: string[];
  variant?: string;
  f: {
    clean: (t: string) => string;
    sentence: (t: string) => string;
    shorten: (t: string, n?: number) => string;
    asSentence: (t: string) => string;
    ago: (iso: string, now: number) => string;
    money: (n: number, cur?: string) => string;
    pct: (n: number, d?: number) => string;
    listJoin: (a: string[]) => string;
  };
}

const COLORS: Record<string, string> = { profile: "#6b4fd8", people: "#d86105", numbers: "#1f9d57", gallery: "#d03275" };
const NUM = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

/** "Next: …" teaser and board phrase for a section (used again when a variant reorders sections). */
export function teaseFor(s: Section, cat: string, name: string): string {
  const first = name.split(/\s+/)[0];
  switch (s.kind) {
    case "profile": return cat === "person" ? `Next: who ${first} really is.` : "Next: the essentials.";
    case "people": return cat === "movie" ? "Next: the faces behind it." : "Next: who's really in charge.";
    case "numbers": return "Next: the numbers. Watch the last one.";
    case "market": return "Next: what the market did.";
    case "trends": return "Next: what everyone is searching.";
    case "gallery": return "Next: rapid fire.";
    case "drivers": return "Next: the other stories making noise.";
    case "twist": return "Stay with me. There's a twist coming.";
    case "watch": return "And finally: what happens next.";
    case "story": return "Next: the headline.";
    default: return `Next: ${s.label.toLowerCase()}.`;
  }
}
export function phraseFor(s: Section, cat: string, name: string): string {
  const first = name.split(/\s+/)[0];
  const m: Record<string, string> = {
    story: "the headline",
    profile: cat === "person" ? `who ${first} is` : cat === "movie" ? "the lowdown" : "the company snapshot",
    people: cat === "movie" ? "the cast" : "the people in charge",
    market: "the market move",
    numbers: "the numbers",
    trends: "the buzz",
    gallery: "rapid fire",
    drivers: cat === "stock" ? "what's moving it" : "what else is making noise",
    watch: "what's next",
    twist: "one twist you won't see coming",
  };
  return m[s.kind] || s.label.toLowerCase();
}

/** Give a brief its per-video look and order (also used by --variant on an existing brief). */
export function restyle(b: Brief, seedText: string): void {
  const cat = b.theme?.category || "general";
  const name = b.vars?.name || b.topic;
  b.style = makeStyle(seedText, b.theme?.accent || "#2258e5");
  const r = (k: string) => (b.style!.seed >>> (k.length % 13)) + k.length;
  for (const s of b.sections) {
    const pool = LABELS[s.kind];
    // keep personal labels ("Who is Taylor?") — they are better than any synonym
    if (pool && !/^Who is /.test(s.label) && !(s.kind === "drivers" && cat === "stock")) s.label = pool[r(s.id) % pool.length];
  }
  varyOrder(b, b.style, (s) => teaseFor(s, cat, name), (s) => phraseFor(s, cat, name));
}

function countdownOf(prof?: Profile) {
  return prof?.numbers.find((n) => n.key === "countdown");
}

/** First sentence, at most ~26 words: hype lines stay short. */
function punchy(t: string, maxWords = 26): string {
  const first = t.split(/(?<=[.!?])\s+(?=[A-Z])/)[0] || t;
  const w = first.split(/\s+/);
  if (w.length <= maxWords) return first.replace(/[,;:]\s*$/, "").replace(/([^.!?])$/, "$1.");
  return w.slice(0, maxWords).join(" ").replace(/[,;:]$/, "").replace(/\s+(and|or|but|the|a|an|of|to|in|on|for|with|as|at|by|from|that|which)$/i, "") + "…";
}

export function applyHype(b: Brief, c: HypeCtx): void {
  const { cat, name, q, top, f } = c;
  // theme terms like "52-Week", "37th", "Street" are noise, not topics
  c.th = c.th.filter((t) => !/^\d|week|^street$|^shares?$|^stocks?$|^price$/i.test(t.term));
  const prof = c.r.profile;
  const isFilm = prof?.type === "film";
  const isSeries = prof?.type === "series";
  const firstName = cat === "person" ? name.split(/\s+/)[0] : name;
  const em = (s: string) => `**${s}**`;
  const byId = (id: string) => b.sections.find((s) => s.id === id);
  const images: Record<string, ImageSlot> = { ...b.images };
  const must = [name, name.split(/\s+/)[0]];
  const longName = prof?.label || name;

  /* ---------- existing sections, shortened ---------- */
  const story = byId("story")!;
  story.label = "The headline";
  const lead = c.topDesc ? punchy(c.topDesc) : "";
  story.lines = [
    ...(lead ? [{ id: "story-1", text: lead, cue: "lead" }] : []),
    top.sources.size >= 2
      ? { id: "story-2", text: `${em(`${top.sources.size} outlets`)} jumped on it within hours.`, cue: "coverage" }
      : { id: "story-2", text: `First reported by ${em(top.rep.source)}.`, cue: "coverage" },
  ];
  if (cat === "stock" || cat === "company") {
    const why = b.sections.find((s) => s.id === "story")?.visual;
    if (why) story.lines.push({ id: "story-3", text: cat === "stock" ? `And traders are watching every word.` : `And it puts ${name} right in the spotlight.`, cue: "why" });
  }

  const trends = byId("trends");
  if (trends) {
    trends.label = "The buzz";
    const t3 = c.th.slice(0, 3);
    const tl: Line[] = [];
    if (t3[0]) tl.push({ id: "trends-1", text: `${em(t3[0].term)} is all over the coverage: ${t3[0].count} headlines.`, cue: "bars" });
    if (t3[1]) tl.push({ id: "trends-2", text: `Then ${em(t3[1].term)}${t3[2] ? ` and ${em(t3[2].term)}` : ""}.`, cue: "bar-0" });
    if (c.searches.length >= 2) tl.push({ id: "trends-3", text: `People are searching ${em(`"${c.searches[0]}"`)} and ${em(`"${c.searches[1]}"`)}.`, cue: "search" });
    if (!tl.length) tl.push({ id: "trends-1", text: `${em(`${c.articles.length} headlines`)} in three days.`, cue: "bars" });
    trends.lines = tl;
    trends.title = { id: "trends-t", text: t3.length >= 2 ? `${t3[0].term} and ${t3[1].term} are everywhere` : `Where the buzz is` };
  }

  const drivers = byId("drivers");
  if (drivers) {
    if (cat !== "stock") drivers.label = "Also making noise";
    const keep: Line[] = [];
    drivers.lines.forEach((l) => {
      if (/^drivers-\da$/.test(l.id)) keep.push({ ...l, text: punchy(l.text.replace(/^[^:]+:\s*/, ""), 22) });
      if (l.id === "drivers-sum" && cat === "stock") keep.push(l);
    });
    drivers.lines = keep.length ? keep : drivers.lines;
    if (cat !== "stock") drivers.title = { id: "drivers-t", text: `More ${name} stories making noise` };
  }

  const watch = byId("watch");
  if (watch) {
    watch.label = "What's next";
    watch.title = { id: "watch-t", text: "What's next" };
    const items: Array<{ title: string; body: string; icon: string }> = [];
    const wl: Line[] = [];
    const push = (title: string, body: string, icon: string, text: string) => {
      wl.push({ id: `watch-${wl.length + 1}`, text, cue: `watch-${items.length}` });
      items.push({ title, body, icon });
    };
    const t0 = c.th[0]?.term;
    if (t0) push(`More on ${t0}`, c.topTitle, "check", `Next: more on ${em(t0)}. That's where the coverage is.`);
    const rel = prof?.date;
    const today = new Date(c.now).toISOString().slice(0, 10);
    const relFact = prof?.facts.find((x) => x.key === "release");
    if ((isFilm || isSeries) && rel && rel.iso > today && relFact) push(isFilm ? "Release day" : "Premiere", relFact.value, "clock", `Mark your calendar: ${em(relFact.value)}.`);
    const old = watch.lines.find((l) => l.id === "watch-2");
    if (old && q) push((watch.visual.items as any[])[1]?.title || "Key level", (watch.visual.items as any[])[1]?.body || "", "chart", old.text.replace(/^Second, the price\. /, "On the chart: "));
    const t1 = c.th[1]?.term;
    if (t1 && items.length < 3) push(`The ${t1} buzz`, `${c.th[1].count} headlines`, "bolt", `And keep an eye on the ${em(t1)} buzz.`);
    if (wl.length) {
      watch.lines = wl;
      watch.visual = { items };
      watch.summary = items.map((i) => i.title).join(" · ");
      watch.meta = `${items.length} things to track`;
    }
  }

  /* ---------- new: profile ---------- */
  const extra: Section[] = [];
  let profileSec: Section | null = null;
  if (prof && prof.facts.length >= 2) {
    const F = (k: string) => prof.facts.find((x) => x.key === k);
    const lines: Line[] = [];
    const facts: Array<{ label: string; value: string }> = [];
    const say = (text: string, ...keys: string[]) => {
      const got = keys.map(F).filter(Boolean) as Profile["facts"];
      if (!got.length) return;
      got.forEach((g) => facts.push({ label: g.label, value: g.value }));
      lines.push({ id: `profile-${lines.length + 1}`, text, cue: `fact-${facts.length - got.length}` });
    };
    const v = (k: string) => F(k)?.value || "";
    if (isFilm || isSeries) {
      if (v("director")) say(`${isFilm ? "Directed" : "Created"} by ${em(v("director"))}.`, "director");
      if (v("cast")) say(`Starring ${v("cast").split(/, | and /).map(em).join(", ").replace(/, ([^,]*)$/, " and $1")}.`, "cast");
      if (v("genre")) say(`Genre: ${em(v("genre").replace(/ · /g, " meets "))}.`, "genre");
      if (v("release")) say(`${F("release")!.label}: ${em(v("release"))}.`, "release");
      if (v("studio")) say(isSeries ? `Streaming on ${em(v("studio"))}.` : `From ${em(v("studio"))}.`, "studio");
      else if (v("franchise")) say(`Part of the ${em(v("franchise"))}.`, "franchise");
    } else if (cat === "company" || cat === "stock") {
      if (v("founded")) say(`Founded in ${em(v("founded"))}${v("founders") ? ` by ${em(v("founders"))}` : ""}.`, "founded", ...(v("founders") ? ["founders"] : []));
      if (v("hq")) say(`Based in ${em(v("hq"))}.`, "hq");
      if (v("ceo")) say(`Run by CEO ${em(v("ceo"))}.`, "ceo");
      if (v("employees")) say(`${em(v("employees"))} employees.`, "employees");
      if (v("products")) say(`Known for ${em(v("products"))}.`, "products");
      else if (v("industry")) say(`Industry: ${em(v("industry").replace(/ · /g, " and "))}.`, "industry");
    } else if (cat === "person") {
      if (v("born")) say(`Born ${em(v("born"))}${v("from") ? ` in ${em(v("from"))}` : ""}.`, "born", ...(v("from") ? ["from"] : []));
      else if (v("from")) say(`From ${em(v("from"))}.`, "from");
      if (v("occupation")) say(`${v("occupation").split(" · ").map((x, i) => (i ? x : x[0].toUpperCase() + x.slice(1))).join(", ")}.`, "occupation");
      if (v("knownFor")) say(`Best known for ${em(v("knownFor"))}.`, "knownFor");
      if (v("role")) say(`Role: ${em(v("role"))}.`, "role");
    }
    if (lines.length >= 2) {
      const label = isFilm || isSeries ? "The lowdown" : cat === "person" ? `Who is ${firstName}?` : "Company snapshot";
      const desc = prof.description ? prof.description[0].toUpperCase() + prof.description.slice(1) : "";
      profileSec = {
        id: "profile",
        kind: "profile",
        label,
        color: COLORS.profile,
        title: { id: "profile-t", text: cat === "person" ? `${longName}, in ${NUM[lines.length] || lines.length} quick facts` : `${longName} in ${NUM[lines.length] || lines.length} quick facts` },
        summary: desc || `${longName} at a glance`,
        meta: `${facts.length} facts`,
        lines: lines.slice(0, 5),
        visual: { facts, description: desc, image: cat === "person" ? "portrait" : cat === "company" || cat === "stock" ? "hq" : "topic" },
      };
    }
  }

  /* ---------- new: people (cast / leaders) ---------- */
  let peopleSec: Section | null = null;
  const crew = (prof?.people || []).slice(0, 6);
  if ((cat === "movie" || cat === "company") && crew.length >= 2) {
    const lines: Line[] = [];
    const dirs = crew.filter((p) => /Director|Creator/.test(p.role));
    if (dirs.length) lines.push({ id: "people-1", text: `${dirs.map((d) => em(d.name)).join(" and ")} ${dirs.length > 1 ? (isFilm ? "direct" : "created it") : isFilm ? "directs" : "created it"}.`, cue: `person-${crew.indexOf(dirs[0])}` });
    crew.forEach((p, k) => {
      if (dirs.includes(p) || lines.length >= 5) return;
      const text = p.role.startsWith("as ") ? `${em(p.name)} ${p.role.replace(/^as /, "as ")}.` : p.role === "Cast" ? `${em(p.name)}.` : p.role === "Founder" ? `Co-founder ${em(p.name)}.` : `${p.role} ${em(p.name)}.`;
      lines.push({ id: `people-${lines.length + 1}`, text, cue: `person-${k}` });
    });
    if (lines.length >= 2) {
      peopleSec = {
        id: "people",
        kind: "people",
        label: cat === "movie" ? "Meet the cast" : "Who's in charge",
        color: COLORS.people,
        title: { id: "people-t", text: cat === "movie" ? `The faces of ${longName}` : `The people behind ${name}` },
        summary: crew.slice(0, 3).map((p) => p.name).join(" · "),
        meta: `${crew.length} people`,
        lines,
        visual: { people: crew.map((p, k) => ({ name: p.name, role: p.role.replace(/^as /, "as "), slot: `person-${k}` })) },
      };
      crew.forEach((p, k) => {
        images[`person-${k}`] = { label: `${cat === "movie" ? "Cast" : "People"} card ${k + 1}: ${p.name}`, queries: [p.name], must: [p.name.split(/\s+/).pop()!], files: p.file ? [p.file] : [], prefer: "tall" };
      });
    }
  }

  /* ---------- new: numbers ---------- */
  const stats: Array<{ big: string; small: string; tone: string; say: string }> = [];
  if (q && (cat === "stock" || cat === "company")) {
    const up = q.changePct >= 0;
    stats.push({ big: `${up ? "+" : "−"}${f.pct(q.changePct)}`, small: "today", tone: up ? "up" : "down", say: `${em(`${up ? "Up" : "Down"} ${f.pct(q.changePct)}`)} ${q.intraday ? "today" : "at the last close"}.` });
    stats.push({ big: f.money(q.price, q.currency), small: "share price", tone: "flat", say: `Trading at ${em(f.money(q.price, q.currency))}.` });
    if (q.volume && q.avgVolume && q.type === "EQUITY") {
      const ratio = q.volume / q.avgVolume;
      stats.push({ big: `${ratio.toFixed(1)}×`, small: "normal volume", tone: ratio >= 1 ? "up" : "flat", say: `Volume: ${em(`${ratio.toFixed(1)} times`)} the usual.` });
    }
    if (q.high52 && q.price) {
      const off = ((q.high52 - q.price) / q.high52) * 100;
      if (off > 0.5) stats.push({ big: `−${off.toFixed(0)}%`, small: "from 52-week high", tone: "down", say: `${em(`${off.toFixed(0)}%`)} below its 52-week high.` });
      else stats.push({ big: f.money(q.high52, q.currency), small: "52-week high", tone: "up", say: `Right at its ${em("52-week high")}.` });
    }
  }
  (prof?.numbers || []).forEach((n) => {
    if (stats.length >= 6) return;
    const say: Record<string, string> = {
      boxoffice: `${em(n.big)} at the box office.`,
      budget: `A ${em(n.big)} budget.`,
      runtime: `Runtime: ${em(n.big)}.`,
      seasons: `${em(`${n.big} ${n.small}`)} so far.`,
      episodes: `${em(`${n.big} episodes`)}.`,
      countdown: `Just ${em(`${n.big} ${n.small.replace(/ to go$/, "")}`)} to go.`,
      age: cat === "person" ? `${em(n.big)} years old.` : `${em(`${n.big} years`)} in business.`,
      employees: `${em(n.big)} employees.`,
      revenue: `${em(n.big)} in annual revenue.`,
      income: `${em(n.big)} in net income.`,
      awards: `${em(`${n.big} awards`)} and honours.`,
      networth: `An estimated net worth of ${em(n.big)}.`,
      works: `${em(n.big)} notable works.`,
    };
    if (profileSec && n.key === "employees" && profileSec.lines.some((l) => l.text.includes("employees"))) return;
    stats.push({ big: n.big, small: n.small, tone: "flat", say: say[n.key] || `${em(n.big)} ${n.small}.` });
  });
  if (stats.length < 4) stats.push({ big: String(c.articles.length), small: "headlines in 72 hours", tone: "flat", say: `${em(`${c.articles.length} headlines`)} in 72 hours.` });
  if (stats.length < 4) stats.push({ big: String(c.outlets.length), small: "outlets covering it", tone: "flat", say: `From ${em(`${c.outlets.length} outlets`)}.` });
  let numbersSec: Section | null = null;
  if (stats.length >= 3) {
    const st = stats.slice(0, 6);
    numbersSec = {
      id: "numbers",
      kind: "numbers",
      label: "By the numbers",
      color: COLORS.numbers,
      title: { id: "numbers-t", text: `${name}, by the numbers` },
      summary: st.slice(0, 3).map((s) => s.big).join(" · "),
      meta: `${st.length} numbers`,
      lines: st.slice(0, 5).map((s, k) => ({ id: `numbers-${k + 1}`, text: s.say, cue: `stat-${k}` })),
      visual: { stats: st.map(({ big, small, tone }) => ({ big, small, tone })) },
    };
  }

  /* ---------- new: rapid fire (more headlines, each with a picture) ---------- */
  let gallerySec: Section | null = null;
  const rapid = c.rest.filter((x) => x.rep && !/\?/.test(x.rep.title)).slice(0, 4);
  if (rapid.length >= 2) {
    gallerySec = {
      id: "gallery",
      kind: "gallery",
      label: "Rapid fire",
      color: COLORS.gallery,
      title: { id: "gallery-t", text: `Rapid fire: ${NUM[rapid.length]} more headlines` },
      summary: rapid.map((x) => f.shorten(f.clean(x.rep.title), 40)).slice(0, 2).join(" · "),
      meta: `${rapid.length} headlines`,
      lines: rapid.map((x, k) => ({ id: `gallery-${k + 1}`, text: punchy(f.asSentence(f.sentence(f.clean(x.rep.title))), 20), cue: `pic-${k}` })),
      visual: {
        items: rapid.map((x, k) => ({ title: f.clean(x.rep.title), source: x.rep.source, ago: f.ago(x.rep.published, c.now), slot: `gallery-${k}` })),
      },
    };
  }

  /* ---------- pictures: many, open-licence, from Wikidata / Commons first ---------- */
  const qid = prof?.qid;
  const cats = prof?.category ? [prof.category] : [];
  const peopleIds = (prof?.people || []).map((p) => p.qid);
  const surnames = (prof?.people || []).map((p) => p.name.split(/\s+/).pop()!.toLowerCase());
  const galleryQueries =
    cat === "movie"
      ? [`${longName} premiere`, `${longName} cast`, longName]
      : cat === "person"
        ? [longName, `${longName} speech`, `${longName} portrait`]
        : cat === "general"
          ? [longName, `${name} news`]
          : [`${longName} headquarters`, `${name} office`, ...(prof?.works || []).slice(0, 2).map((w) => `${name} ${w}`)];
  // who a picture may show without naming the topic: the person themself, or a film's cast and crew
  const pool: Partial<ImageSlot> =
    cat === "person"
      ? { depicts: qid ? [qid] : [], categories: cats, trust: qid ? [qid] : [] }
      : cat === "movie"
        ? { depicts: [...(qid ? [qid] : []), ...peopleIds.slice(0, 5)], categories: cats, trust: peopleIds.slice(0, 5) }
        : { depicts: [...(qid ? [qid] : []), ...peopleIds.slice(0, 2)], categories: cats, trust: peopleIds.slice(0, 2) };
  const pics = prof?.pictures || [];
  for (let k = 0; k < 8; k++) {
    images[`gallery-${k}`] = {
      label: k < rapid.length ? `Rapid fire picture ${k + 1}` : `Extra picture ${k + 1} (montage, backgrounds)`,
      queries: galleryQueries,
      must: cat === "movie" ? [...must, ...surnames] : must,
      ctx: cat === "company" || cat === "stock" ? c.imageCtx : [],
      files: pics[k] ? [pics[k]] : [],
      ...pool,
      urls: rapid[k] ? rapid[k].items.map((i) => i.image).filter((x): x is string => !!x).slice(0, 2) : [],
    };
  }
  if (cat === "person") images.portrait = { label: `Portrait of ${longName}`, queries: [longName, `${longName} portrait`], must, files: prof?.image ? [prof.image] : [], ...pool, prefer: "tall" };
  if (cat === "company" || cat === "stock")
    images.hq = { label: `${name} headquarters, office or product`, queries: [`${longName} headquarters`, `${name} campus`, `${name} office building`], must, ctx: c.imageCtx, files: prof?.image ? [prof.image] : [], depicts: qid ? [qid] : [], categories: cats };
  if (prof?.logo) images.logo = { label: `${longName} logo`, queries: [`${longName} logo`], must, files: [prof.logo] };
  for (const k of ["story", "topic", "trends"]) if (images[k]) images[k] = { ...images[k], ...pool, must: cat === "movie" ? [...(images[k].must || []), ...surnames] : images[k].must };
  if (cat === "movie" && prof?.image) images.topic = { ...images.topic, files: [prof.image] };
  if ((cat === "company" || cat === "stock") && images.topic) images.topic = { ...images.topic, files: [prof?.image, prof?.logo].filter((x): x is string => !!x) };
  if (!q) delete images.market;

  /* ---------- the twist: one fact that flips the picture (always true, taken from the data) ---------- */
  const driversLean = (byId("drivers")?.visual?.lean as string) || "";
  let twist: { big: string; small: string; tone: string; text: string } | null = null;
  const up = q ? q.changePct >= 0 : false;
  if (q && (cat === "stock" || cat === "company")) {
    const sym = c.symShow || name;
    const ratio = q.volume && q.avgVolume ? q.volume / q.avgVolume : 0;
    if ((driversLean === "negative" && up) || (driversLean === "positive" && !up))
      twist = { big: `${up ? "+" : "−"}${f.pct(q.changePct)}`, small: `despite ${driversLean} news`, tone: up ? "up" : "down", text: `The news leans ${em(driversLean)}, yet ${sym} ${up ? "rose" : "fell"} ${em(f.pct(q.changePct))}.` };
    else if (q.low52 && (q.price - q.low52) / q.low52 < 0.05)
      twist = { big: `${(((q.price - q.low52) / q.low52) * 100).toFixed(1)}%`, small: "above its 52-week low", tone: "down", text: `${sym} is just ${em(`${(((q.price - q.low52) / q.low52) * 100).toFixed(1)}%`)} above its 52-week low.` };
    else if (q.high52 && (q.high52 - q.price) / q.high52 < 0.03)
      twist = { big: `${(((q.high52 - q.price) / q.high52) * 100).toFixed(1)}%`, small: "from its 52-week high", tone: "up", text: `${sym} is within ${em(`${(((q.high52 - q.price) / q.high52) * 100).toFixed(1)}%`)} of its 52-week high.` };
    else if (ratio >= 1.6) twist = { big: `${ratio.toFixed(1)}×`, small: "normal trading volume", tone: "up", text: `Trading volume hit ${em(`${ratio.toFixed(1)} times`)} its normal level.` };
  }
  if (!twist && countdownOf(prof)) {
    const cd = countdownOf(prof)!;
    twist = { big: cd.big, small: cd.small, tone: "up", text: `It isn't even out yet. ${em(`${cd.big} ${cd.small.replace(/ to go$/, "")}`)} to go.` };
  }
  if (!twist) {
    const flip = [...c.rest, ...((drivers?.visual?.drivers as any[]) ? [] : [])].find((x) => (top.tone === "pressure" && x.tone === "support") || (top.tone === "support" && x.tone === "pressure"));
    if (flip)
      twist = {
        big: top.tone === "pressure" ? "Not all bad" : "Not all good",
        small: `${flip.rep.source} · ${f.ago(flip.rep.published, c.now)}`,
        tone: top.tone === "pressure" ? "up" : "down",
        text: `Not all of it is ${top.tone === "pressure" ? "bad" : "good"} news. ${punchy(f.asSentence(f.sentence(f.clean(flip.rep.title))), 18)}`,
      };
  }
  if (!twist && prof) {
    const n = prof.numbers.find((x) => ["networth", "boxoffice", "revenue", "awards"].includes(x.key));
    if (n) twist = { big: n.big, small: n.small, tone: "up", text: `Remember this number: ${em(n.big)} ${n.small}.` };
  }
  const twistSec: Section | null = twist
    ? {
        id: "twist",
        kind: "twist",
        label: "Plot twist",
        color: "#e11d48",
        title: { id: "twist-t", text: "But here's the twist." },
        summary: twist.text.replace(/\*\*/g, ""),
        meta: twist.small,
        lines: [{ id: "twist-1", text: twist.text, cue: "twist" }],
        visual: { kicker: "Plot twist", big: twist.big, small: twist.small, tone: twist.tone, detail: twist.text.replace(/\*\*/g, ""), slot: "gallery-7" },
      }
    : null;

  /* ---------- section order per category ---------- */
  const has = (s: Section | null | undefined): s is Section => !!s;
  const market = byId("market");
  let order: Array<Section | null | undefined>;
  if (cat === "movie") order = [story, profileSec, peopleSec, numbersSec, trends, gallerySec, drivers, twistSec, watch];
  else if (cat === "person") order = [story, profileSec, numbersSec, trends, gallerySec, drivers, twistSec, watch];
  else if (cat === "company") order = [story, profileSec, peopleSec, market, numbersSec, trends, gallerySec, drivers, twistSec, watch];
  else if (cat === "general") order = [story, trends, market, numbersSec, gallerySec, drivers, twistSec, watch];
  else order = [story, market, numbersSec, trends, drivers, profileSec, gallerySec, twistSec, watch];
  let sections = order.filter(has);
  // keep the video tight: at most 8 sections (drop extra drivers, then rapid fire, then the profile)
  for (const drop of ["drivers", "gallery", "profile"]) if (sections.length > 8) sections = sections.filter((s) => s.id !== drop);

  /* ---------- storytelling: punchlines, the "why you" impact, micro-hooks between sections ---------- */
  const pick = (arr: string[], seed: string) => arr[[...seed].reduce((a, ch) => a + ch.charCodeAt(0), 0) % arr.length];
  const punch = (sec: Section | undefined, text: string, after = 1) => {
    if (!sec || !text) return;
    sec.lines.splice(Math.min(after, sec.lines.length), 0, { id: `${sec.id}-p`, text, cue: "punch" });
  };
  punch(story, top.tone === "pressure" ? pick(["Ouch.", "That stings.", "Not the headline they wanted."], name) : top.tone === "support" ? pick(["Big win.", "That's a statement.", "Momentum is real."], name) : pick(["Everyone's watching.", "This one is moving fast."], name));
  if (numbersSec) punch(numbersSec, pick(["Let that sink in.", "Read that again."], name), cat === "stock" ? 1 : numbersSec.lines.length);
  if (market) punch(market, up ? "Green on the screen." : "Red on the screen.", 1);
  if (trends) punch(trends, "The internet has spoken.", 1);
  if (peopleSec) punch(peopleSec, cat === "movie" ? "What a lineup." : "Big names, big stakes.", peopleSec.lines.length);
  if (twistSec) punch(twistSec, pick(["Didn't see that coming.", "Plot twist, indeed.", "Now that changes things."], name), 1);
  const symName = c.symShow || name;
  const impact: Record<string, string> = {
    stock: q?.type === "CRYPTOCURRENCY" ? `If you hold ${name}, every move like this hits your wallet.` : `If you own ${symName}, or a fund that holds it, this move is already in your portfolio.`,
    company: `If you use ${name}${q ? " or own its shares" : ""}, this story reaches you too.`,
    movie: `If ${name} is on your watchlist, this changes how you plan your ${isSeries ? "binge" : "ticket"}.`,
    person: `Whatever you think of ${name}, this will shape the headlines you see this week.`,
    general: `This story will shape what happens next, and what you hear about all week.`,
  };
  if (watch) watch.lines.unshift({ id: "watch-why", text: `Why should you care? ${impact[cat]}`, cue: "impact" });
  const tease = (s: Section): string => {
    switch (s.kind) {
      case "profile": return cat === "person" ? `Next: who ${firstName} really is.` : "Next: the essentials.";
      case "people": return cat === "movie" ? "Next: the faces behind it." : "Next: who's really in charge.";
      case "numbers": return "Next: the numbers. Watch the last one.";
      case "market": return "Next: what the market did.";
      case "trends": return "Next: what everyone is searching.";
      case "gallery": return "Next: rapid fire.";
      case "drivers": return "Next: the other stories making noise.";
      case "twist": return "Stay with me. There's a twist coming.";
      case "watch": return "And finally: what happens next.";
      default: return `Next: ${s.label.toLowerCase()}.`;
    }
  };
  sections.forEach((s, i) => {
    const nx = sections[i + 1];
    if (nx) s.lines.push({ id: `${s.id}-next`, text: tease(nx), cue: "next" });
  });
  b.sections = sections;
  extra.length = 0;
  if (!sections.some((s) => s.id === "drivers")) for (const k of Object.keys(images)) if (k.startsWith("driver-")) delete images[k];

  /* ---------- host lines in hype voice ---------- */
  const hl = c.articles.length;
  const countdown = prof?.numbers.find((n) => n.key === "countdown");
  const box = prof?.numbers.find((n) => n.key === "boxoffice");
  b.hook = [{ id: "hook-1", text: f.asSentence(f.shorten(c.topTitle, 70)) }];
  b.facts = [b.facts[0]];
  if (q && (cat === "stock" || cat === "company")) {
    b.hook.push({ id: "hook-2", text: `${c.symShow} ${q.changePct >= 0 ? "jumped" : "dropped"} ${em(f.pct(q.changePct))}${Math.abs(q.changePct) >= 2 ? " in a single session" : ""}.` });
    b.facts.push({ big: `${q.changePct >= 0 ? "+" : "−"}${f.pct(q.changePct)}`, small: `${c.symShow} · ${f.money(q.price, q.currency)}`, tone: q.changePct >= 0 ? "up" : "down" });
  } else if (countdown) {
    b.hook.push({ id: "hook-2", text: `Only ${em(`${countdown.big} ${countdown.small.replace(/ to go$/, "")}`)} to go.` });
    b.facts.push({ big: countdown.big, small: countdown.small, tone: "up" });
  } else if (box) {
    b.hook.push({ id: "hook-2", text: `${em(box.big)} at the box office.` });
    b.facts.push({ big: box.big.replace(/ (billion|million)$/, (m) => (m.includes("b") ? "B" : "M")), small: "box office", tone: "up" });
  } else {
    b.hook.push({ id: "hook-2", text: `${em(`${hl} headlines`)} in three days.` });
    b.facts.push({ big: String(hl), small: "headlines in 72 hours", tone: "flat" });
  }
  b.hook.push({ id: "hook-3", text: twistSec ? `${em(`${top.sources.size} outlets`)} are on it. But there's a twist most people missed.` : `${em(`${top.sources.size} outlets`)} are on it. Here's what's really going on.` });
  b.facts.push({ big: `${top.sources.size}`, small: "outlets on one story", tone: "flat" });

  const opener: Record<string, string> = {
    movie: `Today's spotlight: ${em(name)}.`,
    person: `Today, all eyes are on ${em(name)}.`,
    company: `Today: ${em(name)}, and why everyone's talking about it.`,
    stock: `Today's ticker: ${em(c.symShow || name)}.`,
    general: `Today: ${em(name)}, and what's really going on.`,
  };
  b.intro = [
    { id: "intro-1", text: `This is ${b.channel}.` },
    { id: "intro-2", text: opener[cat] },
    { id: "intro-3", text: twistSec ? `Stay to the end for the twist.` : `Let's get into it.` },
  ];
  b.workspace = [{ id: "ws-1", text: `Pulling up everything from the last three days.` }];
  b.prep = [
    { id: "prep-1", text: `${em(`${hl} headlines`)}. ${em(`${c.outlets.length} outlets`)}.` },
    { id: "prep-2", text: `Sorting the stories, the stats${cat === "movie" || cat === "person" ? ", and the pictures" : q ? ", and the market numbers" : ", and the pictures"}.` },
  ];
  const phrase: Record<string, string> = {
    story: "the headline",
    profile: cat === "person" ? `who ${firstName} is` : cat === "movie" ? "the lowdown" : "the company snapshot",
    people: cat === "movie" ? "the cast" : "the people in charge",
    market: "the market move",
    numbers: "the numbers",
    trends: "the buzz",
    gallery: "rapid fire",
    drivers: cat === "stock" ? "what's moving it" : "what else is making noise",
    watch: "what's next",
    twist: "one twist you won't see coming",
  };
  const parts = b.sections.map((s) => ({ phrase: phrase[s.id] || s.label.toLowerCase(), key: s.id }));
  const partText = parts.map((p, i) => (i === parts.length - 1 ? `and ${p.phrase}` : p.phrase)).join(", ");
  b.board = [
    { id: "board-1", text: `${NUM[parts.length] ? NUM[parts.length][0].toUpperCase() + NUM[parts.length].slice(1) : parts.length} parts: ${partText}.`, marks: parts },
    { id: "board-2", text: `Let's go.` },
  ];
  b.vars.parts = parts.map((p) => p.key);
  restyle(b, `${b.topic}|${new Date(c.now).toISOString().slice(0, 10)}|${b.theme?.template}|${c.variant ?? ""}`);

  const tk: Line[] = [{ id: "tk-1", text: f.asSentence(f.shorten(c.topTitle)), cue: "tk-0" }];
  if (q && (cat === "stock" || cat === "company")) tk.push({ id: "tk-2", text: `${c.symShow} ${q.changePct >= 0 ? "up" : "down"} ${f.pct(q.changePct)} at ${f.money(q.price, q.currency)}.`, cue: "tk-1" });
  else if (countdown) tk.push({ id: "tk-2", text: `${countdown.big} ${countdown.small}.`, cue: "tk-1" });
  else if (stats[0]) tk.push({ id: "tk-2", text: stats[0].say.replace(/\*\*/g, ""), cue: "tk-1" });
  if (c.th[0]) tk.push({ id: "tk-3", text: `${c.th[0].term} is the name to know.`, cue: `tk-${tk.length}` });
  b.takeaways = tk;
  const question: Record<string, string> = {
    stock: q?.type === "CRYPTOCURRENCY" ? `Would you buy ${name} here, or wait? Tell me in the comments. Not financial advice.` : `Would you buy ${symName} here, or wait? Tell me in the comments. Not financial advice.`,
    company: `Is ${name} making the right call? Tell me in the comments.`,
    movie: isSeries ? `Are you watching it? Tell me in the comments.` : `Theaters, or wait for streaming? Tell me in the comments.`,
    person: `Is ${name} winning this week, or losing? Tell me in the comments.`,
    general: `What do you make of this? Tell me in the comments.`,
  };
  b.outro = [
    { id: "outro-0", text: question[cat] },
    { id: "outro-1", text: `That's your brief on ${name}.` },
    { id: "outro-2", text: `If this was worth your time, subscribe. A new brief drops every day.` },
  ];
  b.engage = { question: question[cat], impact: impact[cat], twist: twist ? twist.text : "" };

  const prompts: Record<string, string> = {
    movie: `${name}: news, cast & buzz`,
    person: `${name}: news, profile & buzz`,
    company: `${name}: news, people & numbers`,
    stock: `${c.symShow || name} stock: news & what's moving it`,
    general: `${name}: what's really going on`,
  };
  b.prompt = prompts[cat];
  const headline = f.shorten(c.topTitle, 70);
  const titleB = twist && q && (cat === "stock" || cat === "company") && twist.small.startsWith("despite")
    ? `${symName} ${up ? "Rose" : "Fell"} ${f.pct(q.changePct)} Despite ${driversLean[0].toUpperCase() + driversLean.slice(1)} News. Here's Why`
    : `Why Everyone Is Talking About ${name} Right Now`;
  const titleC: Record<string, string> = {
    stock: q ? `${symName} ${up ? "Up" : "Down"} ${f.pct(q.changePct)}: What It Means for Your Money` : `${name}: What It Means for Your Money`,
    company: `${name}: What Just Happened, and Why It Matters to You`,
    movie: isSeries ? `${name}: Cast, Buzz and What's Next, Explained` : `${name}: Reviews, Cast and Release, Explained`,
    person: `${name}: What Just Happened, Explained`,
    general: `${name}: What Just Happened, and Why It Matters`,
  };
  b.titleVariants = [b.title, titleB, titleC[cat]].map((t) => (t.length <= 100 ? t : t.slice(0, 97).replace(/\s+\S*$/, "") + "…"));
  const key = (c.th[0]?.term || "").toUpperCase();
  const stat = b.facts[1]?.big || "";
  const leadBig = q && (cat === "stock" || cat === "company") ? `${up ? "+" : "−"}${f.pct(q.changePct)}` : countdownOf(prof) ? `${countdownOf(prof)!.big} DAYS` : key && key !== name.toUpperCase() ? key : stat;
  b.thumbText = [
    { big: (leadBig || name).toUpperCase().slice(0, 16), small: (cat === "stock" ? symName : name).toUpperCase().slice(0, 24) },
    { big: twist ? twist.big.toUpperCase().slice(0, 14) : "WHAT HAPPENED", small: twist ? twist.small.toUpperCase().slice(0, 26) : name.toUpperCase().slice(0, 26) },
    { big: "WHY NOW?", small: name.toUpperCase().slice(0, 24) },
  ];
  void headline;
  b.images = images;
  b.profile = prof
    ? { type: prof.type, label: prof.label, description: prof.description, facts: prof.facts, numbers: prof.numbers, people: prof.people.map((p, k) => ({ name: p.name, role: p.role, slot: `person-${k}` })), works: prof.works, url: prof.url }
    : undefined;
  b.gallery = Object.keys(images).filter((k) => k.startsWith("gallery-"));
  b.tags = [...new Set([name, ...(cat === "movie" ? [isSeries ? "tv series" : "movie", "movie news", "entertainment"] : cat === "person" ? ["celebrity news", "profile"] : cat === "company" ? ["company news", "business"] : cat === "stock" ? [c.symShow, "stock market", "stocks"] : ["news", "explained"]), ...c.th.slice(0, 3).map((t) => t.term), "daily brief"].filter(Boolean))];
  void bigCount;
}
