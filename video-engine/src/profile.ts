import { getText, log } from "./util.js";

/**
 * Who / what the topic is, from Wikidata (free, no key). Gives the category (film, series, company, person),
 * key facts for the "lowdown" section, the people around it (cast, leaders) and Commons pictures, which are
 * all openly licensed.
 */

export type ProfileType = "film" | "series" | "company" | "person" | "other";

export interface ProfilePerson {
  name: string;
  role: string; // "Director", "as Doctor Doom", "CEO"
  file?: string; // Commons file name (P18)
  qid: string;
}

export interface Profile {
  qid: string;
  label: string;
  description: string;
  type: ProfileType;
  facts: Array<{ key: string; label: string; value: string }>;
  numbers: Array<{ key: string; big: string; small: string }>;
  people: ProfilePerson[];
  works: string[]; // notable works / products / genres to name-drop
  image?: string; // Commons file of the topic itself
  logo?: string;
  category?: string; // Commons category
  pictures: string[]; // Commons files of products / works around the topic
  date?: { kind: "release" | "born" | "founded" | "aired"; iso: string; precision: number };
  url: string;
}

const WD = "https://www.wikidata.org/w/api.php?format=json&origin=*&";
const HEAD = { "User-Agent": "TheDailyBriefBot/1.0 (https://github.com/dev1505/thedailybrief)", Accept: "application/json" };

async function wd<T = any>(params: Record<string, string>): Promise<T> {
  const url = WD + new URLSearchParams(params).toString();
  return JSON.parse(await getText(url, 20000, HEAD));
}

const FILM = /\b(film|movie)\b/i;
const SERIES = /\b(television series|tv series|web series|miniseries|anime|streaming series|sitcom|drama series|television program|reality show|animated series|soap opera)\b/i;
const COMPANY = /\b(company|corporation|conglomerate|manufacturer|retailer|bank|airline|automaker|business|enterprise|developer|publisher|firm|brand|group|startup|subsidiary|chain|operator|provider|holding|platform|maker|carrier|studio|streaming service|service|website|social network|marketplace)\b/i;
const NOT_ITEM = /disambiguation|wikimedia|list of|category|family name|given name|surname/i;

type Claim = { mainsnak: { datavalue?: { value: any; type: string } }; rank: string; qualifiers?: Record<string, Claim["mainsnak"][]> };
type Entity = { id: string; labels?: any; descriptions?: any; claims?: Record<string, Claim[]>; sitelinks?: Record<string, any> };

const claims = (e: Entity, p: string): Claim[] => {
  const all = (e.claims?.[p] || []).filter((c) => c.rank !== "deprecated" && c.mainsnak.datavalue);
  const pref = all.filter((c) => c.rank === "preferred");
  return pref.length ? [...pref, ...all.filter((c) => c.rank !== "preferred")] : all;
};
const ids = (e: Entity, p: string, n = 99) => claims(e, p).map((c) => c.mainsnak.datavalue!.value?.id).filter(Boolean).slice(0, n) as string[];
const str = (e: Entity, p: string) => claims(e, p).map((c) => c.mainsnak.datavalue!.value).find((v) => typeof v === "string") as string | undefined;
const label = (e: Entity | undefined) => e?.labels?.en?.value || e?.labels?.mul?.value || "";

function time(e: Entity, p: string, pick: "first" | "earliest" | "latest" = "first") {
  const vals = claims(e, p)
    .map((c) => c.mainsnak.datavalue!.value)
    .filter((v) => v?.time)
    .map((v) => ({ iso: String(v.time).replace(/^\+/, "").replace(/T.*$/, "").replace(/-00/g, "-01"), precision: v.precision as number }));
  if (!vals.length) return undefined;
  if (pick === "first") return vals[0];
  return vals.sort((a, b) => (pick === "earliest" ? a.iso.localeCompare(b.iso) : b.iso.localeCompare(a.iso)))[0];
}

const UNITS: Record<string, string> = { Q4917: "$", Q4916: "€", Q25224: "£", Q80524: "₹", Q8146: "¥", Q1104069: "C$", Q259502: "A$" };
function qty(e: Entity, p: string): { amount: number; unit: string } | undefined {
  const vals = claims(e, p).map((c) => {
    const v = c.mainsnak.datavalue!.value;
    const when = c.qualifiers?.P585?.[0]?.datavalue?.value?.time || "";
    return { amount: Math.abs(parseFloat(v.amount)), unit: String(v.unit || "").split("/").pop() || "", when };
  });
  if (!vals.length) return undefined;
  // latest dated value, else the largest (box office lists regions; worldwide is the largest)
  const dated = vals.filter((v) => v.when).sort((a, b) => b.when.localeCompare(a.when));
  return dated[0] || vals.sort((a, b) => b.amount - a.amount)[0];
}

export function bigMoney(n: number, sym = "$"): string {
  if (n >= 1e12) return `${sym}${(n / 1e12).toFixed(n >= 1e13 ? 0 : 1)} trillion`;
  if (n >= 1e9) return `${sym}${(n / 1e9).toFixed(n >= 1e10 ? 0 : 1)} billion`;
  if (n >= 1e6) return `${sym}${Math.round(n / 1e6)} million`;
  return `${sym}${Math.round(n).toLocaleString("en-US")}`;
}
export function bigCount(n: number): string {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1).replace(/\.0$/, "")} million`;
  return Math.round(n).toLocaleString("en-US");
}
export function fmtDate(iso: string, precision = 11): string {
  const d = new Date(iso + "T12:00:00Z");
  if (isNaN(d.getTime())) return iso.slice(0, 4);
  if (precision <= 9) return String(d.getUTCFullYear());
  if (precision === 10) return d.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}

function classify(e: Entity, p31Labels: string[]): ProfileType {
  if (ids(e, "P31").includes("Q5")) return "person";
  for (const text of [e.descriptions?.en?.value || "", p31Labels.join(" ")]) {
    if (/\bcompany\b/i.test(text)) return "company";
    if (SERIES.test(text)) return "series";
    if (FILM.test(text)) return "film";
    if (COMPANY.test(text)) return "company";
  }
  if (claims(e, "P2437").length || claims(e, "P1113").length) return "series";
  if (claims(e, "P57").length) return "film";
  if (claims(e, "P169").length || claims(e, "P414").length || claims(e, "P1128").length) return "company";
  if (claims(e, "P112").length && (claims(e, "P159").length || claims(e, "P452").length)) return "company";
  return "other";
}

/** Best Wikidata item for the topic, preferring the sense the news is about. */
async function findEntity(topic: string, newsText: string, hint?: ProfileType): Promise<Entity | undefined> {
  const s = await wd<{ search: Array<{ id: string; label: string; description?: string }> }>({
    action: "wbsearchentities", search: topic, language: "en", type: "item", limit: "8",
  });
  const cands = (s.search || []).filter((c) => !NOT_ITEM.test(c.description || ""));
  if (!cands.length) return undefined;
  const got = await wd<{ entities: Record<string, Entity> }>({
    action: "wbgetentities", ids: cands.map((c) => c.id).join("|"), props: "labels|descriptions|claims|sitelinks", languages: "en|mul",
  });
  const news = newsText.toLowerCase();
  const tl = topic.toLowerCase().trim();
  let best: { e: Entity; score: number } | undefined;
  for (const c of cands) {
    const e = got.entities[c.id];
    if (!e) continue;
    const desc = (e.descriptions?.en?.value || "").toLowerCase();
    const lab = label(e).toLowerCase();
    let score = Math.log2(1 + Object.keys(e.sitelinks || {}).length) * 2;
    if (lab === tl) score += 4;
    else if (lab.startsWith(tl) || tl.startsWith(lab)) score += 2;
    // description words that also show up in the news ("film", "company", "singer"...)
    for (const w of new Set<string>(desc.split(/[^a-z]+/).filter((w: string) => w.length > 3))) if (news.includes(w)) score += 1.5;
    const t = classify(e, []);
    if (hint && t === hint) score += 6;
    if (t === "film" && /\b(movie|film|trailer|box office|cast|director|premiere|theaters|cinema)\b/.test(news)) score += 4;
    if (t === "series" && /\b(season|episode|series|show|streaming|finale|renewed)\b/.test(news)) score += 4;
    if (t === "company" && /\b(shares|stock|ceo|company|earnings|revenue|investors)\b/.test(news)) score += 3;
    if (t === "person" && /\b(he|she|his|her)\b/.test(news)) score += 1;
    if (!best || score > best.score) best = { e, score };
  }
  return best?.e;
}

export async function profile(topic: string, newsText: string, hint?: ProfileType): Promise<Profile | undefined> {
  let e = await findEntity(topic, newsText, hint);
  if (!e) return undefined;
  const firstCategory = str(e, "P373");
  // a product or service item ("Netflix", the service) → the company behind it ("Netflix, Inc.") when that has the data
  const owners = ["P137", "P127", "P112", "P749", "P176"].flatMap((p) => ids(e!, p, 2)).filter((id) => id !== e!.id);
  if (owners.length && !claims(e, "P169").length && !ids(e, "P31").includes("Q5")) {
    const r = await wd<{ entities: Record<string, Entity> }>({ action: "wbgetentities", ids: [...new Set(owners)].join("|"), props: "labels|descriptions|claims|sitelinks", languages: "en|mul" });
    const me = label(e).toLowerCase();
    const parent = Object.values(r.entities || {}).find(
      (o) => label(o).toLowerCase().startsWith(me) && (claims(o, "P169").length || claims(o, "P1128").length || claims(o, "P2139").length)
    );
    if (parent) e = parent;
  }
  const P = (p: string, n = 99) => ids(e, p, n);
  const castClaims = claims(e, "P161").slice(0, 8);
  const want = new Set<string>([
    ...P("P31", 4), ...P("P57", 3), ...castClaims.map((c) => c.mainsnak.datavalue!.value.id), ...P("P136", 3), ...P("P272", 2), ...P("P750", 1),
    ...P("P170", 3), ...P("P449", 1), ...P("P169", 2), ...P("P112", 4), ...P("P488", 1), ...P("P159", 1), ...P("P452", 2), ...P("P1056", 5),
    ...P("P19", 1), ...P("P27", 1), ...P("P106", 4), ...P("P800", 5), ...P("P39", 3), ...P("P108", 3), ...P("P144", 1), ...P("P179", 1),
    ...castClaims.flatMap((c) => (c.qualifiers?.P453 || []).map((q) => q.datavalue?.value?.id).filter(Boolean)),
  ]);
  want.delete(e.id);
  const linked: Record<string, Entity> = {};
  const list = [...want];
  for (let i = 0; i < list.length; i += 45) {
    const r = await wd<{ entities: Record<string, Entity> }>({ action: "wbgetentities", ids: list.slice(i, i + 45).join("|"), props: "labels|claims", languages: "en" });
    Object.assign(linked, r.entities || {});
  }
  const L = (id: string) => label(linked[id]);
  const names = (p: string, n: number) => P(p, n).map(L).filter(Boolean);
  const type = classify(e, P("P31", 4).map(L));
  const facts: Profile["facts"] = [];
  const numbers: Profile["numbers"] = [];
  const people: ProfilePerson[] = [];
  const add = (key: string, lab: string, v: string | undefined) => v && facts.push({ key, label: lab, value: v });
  const join = (a: string[]) => (a.length <= 1 ? a[0] || "" : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);
  const person = (id: string, role: string) => {
    const pe = linked[id];
    if (!pe || !label(pe) || people.some((x) => x.qid === id)) return;
    people.push({ name: label(pe), role, qid: id, file: str(pe, "P18") });
  };
  let date: Profile["date"];
  const now = new Date().toISOString().slice(0, 10);

  if (type === "film" || type === "series") {
    const dirs = names(type === "film" ? "P57" : "P170", 3);
    add("director", type === "film" ? "Directed by" : "Created by", join(dirs));
    const cast = castClaims.map((c) => L(c.mainsnak.datavalue!.value.id)).filter(Boolean);
    add("cast", "Starring", join(cast.slice(0, 3)));
    add("genre", "Genre", names("P136", 2).map((g) => g.replace(/ (television series|television program|film|series)$/i, "")).join(" · "));
    const rel = type === "film" ? time(e, "P577", "earliest") : time(e, "P580", "earliest") || time(e, "P577", "earliest");
    if (rel) {
      date = { kind: type === "film" ? "release" : "aired", iso: rel.iso, precision: rel.precision };
      add("release", type === "film" ? (rel.iso > now ? "In theaters" : "Released") : rel.iso > now ? "Premieres" : "First aired", fmtDate(rel.iso, rel.precision));
    }
    add("studio", type === "film" ? "Studio" : "Network", (type === "film" ? names("P272", 2) : names("P449", 1)).join(" · "));
    add("basedOn", "Based on", names("P144", 1)[0]);
    add("franchise", "Part of", names("P179", 1)[0]);
    const run = qty(e, "P2047");
    if (run && type === "film") {
      const m = Math.round(run.amount);
      add("runtime", "Runtime", `${Math.floor(m / 60)}h ${m % 60}m`);
      numbers.push({ key: "runtime", big: `${Math.floor(m / 60)}h ${m % 60}m`, small: "runtime" });
    }
    const box = qty(e, "P2142");
    if (box) numbers.push({ key: "boxoffice", big: bigMoney(box.amount, UNITS[box.unit] || "$"), small: "box office" });
    const budget = qty(e, "P2130");
    if (budget) numbers.push({ key: "budget", big: bigMoney(budget.amount, UNITS[budget.unit] || "$"), small: "budget" });
    const seasons = qty(e, "P2437");
    if (seasons) numbers.push({ key: "seasons", big: String(Math.round(seasons.amount)), small: seasons.amount === 1 ? "season" : "seasons" });
    const eps = qty(e, "P1113");
    if (eps) numbers.push({ key: "episodes", big: String(Math.round(eps.amount)), small: "episodes" });
    if (rel && rel.iso > now && rel.precision >= 11) {
      const days = Math.round((new Date(rel.iso).getTime() - Date.now()) / 86400000);
      if (days > 0 && days < 400) numbers.push({ key: "countdown", big: String(days), small: days === 1 ? "day to go" : "days to go" });
    }
    P(type === "film" ? "P57" : "P170", 2).forEach((id) => person(id, type === "film" ? "Director" : "Creator"));
    castClaims.forEach((c) => {
      const role = (c.qualifiers?.P453 || []).map((q) => L(q.datavalue?.value?.id)).find(Boolean);
      person(c.mainsnak.datavalue!.value.id, role ? `as ${role}` : "Cast");
    });
  } else if (type === "company") {
    const inc = time(e, "P571", "earliest");
    if (inc) {
      date = { kind: "founded", iso: inc.iso, precision: inc.precision };
      add("founded", "Founded", inc.iso.slice(0, 4));
      const yrs = new Date().getFullYear() - parseInt(inc.iso.slice(0, 4));
      if (yrs > 0) numbers.push({ key: "age", big: String(yrs), small: "years in business" });
    }
    add("founders", "Founded by", join(names("P112", 3)));
    add("ceo", "CEO", names("P169", 1)[0]);
    add("hq", "Headquarters", names("P159", 1)[0]);
    add("industry", "Industry", names("P452", 2).join(" · "));
    const emp = qty(e, "P1128");
    if (emp) {
      add("employees", "Employees", bigCount(emp.amount));
      numbers.push({ key: "employees", big: bigCount(emp.amount), small: "employees" });
    }
    const rev = qty(e, "P2139");
    if (rev) {
      add("revenue", "Revenue", bigMoney(rev.amount, UNITS[rev.unit] || "$"));
      numbers.push({ key: "revenue", big: bigMoney(rev.amount, UNITS[rev.unit] || "$"), small: "annual revenue" });
    }
    const ni = qty(e, "P2295");
    if (ni) numbers.push({ key: "income", big: bigMoney(ni.amount, UNITS[ni.unit] || "$"), small: "net income" });
    add("products", "Known for", join(names("P1056", 3)));
    P("P169", 1).forEach((id) => person(id, "CEO"));
    P("P488", 1).forEach((id) => person(id, "Chair"));
    P("P112", 4).forEach((id) => person(id, "Founder"));
  } else if (type === "person") {
    const born = time(e, "P569");
    if (born) {
      date = { kind: "born", iso: born.iso, precision: born.precision };
      add("born", "Born", fmtDate(born.iso, born.precision));
      if (!claims(e, "P570").length) {
        const age = Math.floor((Date.now() - new Date(born.iso).getTime()) / (365.25 * 86400000));
        if (age > 0 && age < 120) numbers.push({ key: "age", big: String(age), small: "years old" });
      }
    }
    const bp = names("P19", 1)[0];
    add("from", "From", bp && !/hospital|clinic|medical|infirmary/i.test(bp) ? bp : names("P27", 1)[0]);
    add("occupation", "Occupation", names("P106", 3).join(" · "));
    add("knownFor", "Known for", join(names("P800", 3)));
    add("role", "Role", names("P39", 1)[0] || names("P108", 1)[0]);
    const awards = claims(e, "P166").length;
    if (awards >= 2) numbers.push({ key: "awards", big: String(awards), small: "awards and honours" });
    const worth = qty(e, "P2218");
    if (worth) numbers.push({ key: "networth", big: bigMoney(worth.amount, UNITS[worth.unit] || "$"), small: "estimated net worth" });
    const works = claims(e, "P800").length;
    if (works >= 3) numbers.push({ key: "works", big: String(works), small: "notable works" });
  }
  const works = type === "company" ? names("P1056", 5) : type === "person" ? names("P800", 5) : names("P136", 3).map((g) => g.replace(/ (television series|television program|film|series)$/i, ""));
  const out: Profile = {
    qid: e.id,
    label: label(e),
    description: e.descriptions?.en?.value || "",
    type,
    facts: facts.filter((f) => f.value),
    numbers,
    people: people.slice(0, 6),
    works,
    image: str(e, "P18"),
    logo: str(e, "P154"),
    category: str(e, "P373") || firstCategory,
    pictures: (type === "company" ? P("P1056", 6) : type === "person" ? P("P800", 6) : []).map((id) => linked[id] && str(linked[id], "P18")).filter((x): x is string => !!x),
    date,
    url: `https://www.wikidata.org/wiki/${e.id}`,
  };
  log("PROFILE", `${out.label} (${out.description || out.type}) · ${out.facts.length} facts, ${out.people.length} people`);
  return out;
}
