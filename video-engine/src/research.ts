import { profile, Profile } from "./profile.js";
import { Category, coreTopic, decideCategory, hintFrom } from "./category.js";
import { getJson, getText, decodeEntities, stripTags, log, py } from "./util.js";

export interface Article {
  title: string;
  source: string;
  url: string;
  published: string; // ISO
  desc?: string;
  origin: "gnews" | "bing" | "yahoo" | "ddg";
  image?: string;
  lead?: string; // first sentences of the article itself
}

export interface PricePoint {
  t: number; // unix seconds
  c: number;
}

export interface Quote {
  symbol: string;
  name: string;
  exchange: string;
  currency: string;
  type: string;
  price: number;
  prevClose: number;
  change: number;
  changePct: number;
  dayHigh: number;
  dayLow: number;
  volume: number;
  avgVolume: number;
  high52: number;
  low52: number;
  marketTime: number;
  series: PricePoint[];
  intraday?: boolean;
}

export interface IndexMove {
  symbol: string;
  name: string;
  changePct: number;
}

export interface Quarter {
  date: string;
  revenue?: number;
  netIncome?: number;
}

export interface Research {
  topic: string;
  fetchedAt: string;
  articles: Article[];
  searches: string[];
  quote?: Quote;
  indices: IndexMove[];
  quarters: Quarter[];
  profile?: Profile;
  category?: Category;
}

const NEWS_WINDOW_HOURS = 72;

function tag(xml: string, name: string): string {
  const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i"));
  return m ? decodeEntities(m[1]).trim() : "";
}

function cleanSource(s: string): string {
  return s.replace(/\s+on MSN$/i, "").replace(/\.com$/i, "").trim();
}

async function googleNews(topic: string): Promise<Article[]> {
  const q = encodeURIComponent(`${topic} when:3d`);
  const xml = await getText(`https://news.google.com/rss/search?q=${q}&hl=en-US&gl=US&ceid=US:en`);
  const out: Article[] = [];
  for (const block of xml.split(/<item>/).slice(1)) {
    const rawTitle = tag(block, "title");
    const source = cleanSource(stripTags(tag(block, "source")));
    let title = rawTitle;
    if (source && title.endsWith(` - ${source}`)) title = title.slice(0, -(source.length + 3));
    else title = title.replace(/\s+-\s+[^-]+$/, "");
    const pub = tag(block, "pubDate");
    out.push({
      title: title.trim(),
      source: source || "News",
      url: tag(block, "link"),
      published: pub ? new Date(pub).toISOString() : new Date().toISOString(),
      origin: "gnews",
    });
  }
  return out;
}

async function ddgNews(topic: string): Promise<Article[]> {
  const res = py<Array<{ title: string; body: string; url: string; source: string; date: string; image?: string; lead?: string }>>(
    "ingest.py",
    { cmd: "news", query: topic, max: 40, extract: 12 },
    240000
  );
  return res.map((r) => ({
    title: stripTags(r.title || ""),
    source: cleanSource(r.source || "News"),
    url: r.url,
    published: (() => {
      const d = new Date(r.date || Date.now());
      return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
    })(),
    desc: stripTags(r.body || ""),
    lead: r.lead || undefined,
    image: r.image || undefined,
    origin: "ddg" as const,
  }));
}

async function bingNews(topic: string): Promise<Article[]> {
  const q = encodeURIComponent(topic);
  const xml = await getText(`https://www.bing.com/news/search?q=${q}&format=rss&qft=sortbydate%3d%221%22`);
  const out: Article[] = [];
  for (const block of xml.split(/<item>/).slice(1)) {
    const pub = tag(block, "pubDate");
    out.push({
      title: stripTags(tag(block, "title")),
      source: cleanSource(stripTags(tag(block, "News:Source"))) || "News",
      url: tag(block, "link"),
      published: pub ? new Date(pub).toISOString() : new Date().toISOString(),
      desc: stripTags(tag(block, "description")),
      origin: "bing",
    });
  }
  return out;
}

interface YahooSearch {
  quotes?: Array<{ symbol: string; quoteType: string; shortname?: string; longname?: string; score?: number; exchDisp?: string }>;
  news?: Array<{ title: string; publisher: string; link: string; providerPublishTime: number }>;
}

async function yahooSearch(topic: string): Promise<YahooSearch> {
  const q = encodeURIComponent(topic);
  return getJson<YahooSearch>(`https://query1.finance.yahoo.com/v1/finance/search?q=${q}&quotesCount=5&newsCount=10`);
}

async function chart(symbol: string, range: string, interval: string): Promise<any> {
  const sym = encodeURIComponent(symbol);
  const urls = [
    `https://query1.finance.yahoo.com/v8/finance/chart/${sym}?range=${range}&interval=${interval}`,
    `https://query2.finance.yahoo.com/v8/finance/chart/${sym}?range=${range}&interval=${interval}`,
    `https://query1.finance.yahoo.com/v7/finance/spark?symbols=${sym}&range=${range}&interval=${interval}`,
  ];
  let last: unknown;
  for (const u of urls) {
    try {
      const j = await getJson<any>(u);
      const r = j?.chart?.result?.[0] || j?.spark?.result?.[0]?.response?.[0];
      if (r?.meta) return r;
    } catch (e) {
      last = e;
    }
  }
  throw last || new Error(`no chart for ${symbol}`);
}

async function quoteFor(symbol: string): Promise<Quote> {
  const r = await chart(symbol, "3mo", "1d");
  const m = r.meta;
  const ts: number[] = r.timestamp || [];
  const closes: Array<number | null> = r.indicators?.quote?.[0]?.close || [];
  const vols: Array<number | null> = r.indicators?.quote?.[0]?.volume || [];
  const series: PricePoint[] = [];
  ts.forEach((t, i) => {
    const c = closes[i];
    if (typeof c === "number") series.push({ t, c: Number(c.toFixed(2)) });
  });
  const price = Number(m.regularMarketPrice ?? series[series.length - 1]?.c ?? 0);
  const prevClose = series.length >= 2 ? series[series.length - 2].c : Number(m.chartPreviousClose || price);
  const v = vols.filter((x): x is number => typeof x === "number");
  const last30 = v.slice(-31, -1);
  const avgVolume = last30.length ? last30.reduce((a, b) => a + b, 0) / last30.length : 0;
  return {
    symbol: m.symbol,
    name: m.longName || m.shortName || symbol,
    exchange: m.fullExchangeName || m.exchangeName || "",
    currency: m.currency || "USD",
    type: m.instrumentType || "EQUITY",
    price,
    prevClose,
    change: price - prevClose,
    changePct: prevClose ? ((price - prevClose) / prevClose) * 100 : 0,
    dayHigh: Number(m.regularMarketDayHigh || price),
    dayLow: Number(m.regularMarketDayLow || price),
    volume: Number(m.regularMarketVolume || v[v.length - 1] || 0),
    avgVolume,
    high52: Number(m.fiftyTwoWeekHigh || 0),
    low52: Number(m.fiftyTwoWeekLow || 0),
    marketTime: Number(m.regularMarketTime || 0),
    series,
  };
}

/* ---------- Fallback market source: public quote page (used when the chart API is throttled) ---------- */

const GF_EXCHANGES = ["NASDAQ", "NYSE", "NYSEARCA", "NYSEAMERICAN", "NSE", "BOM"];
const GF_INDEX: Record<string, string> = { "^IXIC": ".IXIC:INDEXNASDAQ", "^GSPC": ".INX:INDEXSP", "^NSEI": "NIFTY_50:INDEXNSE", "^BSESN": "SENSEX:INDEXBOM" };

function gfBlock(html: string, key: string): string {
  const m = html.match(new RegExp(`AF_initDataCallback\\(\\{key: '${key}'[\\s\\S]*?data:([\\s\\S]*?), sideChannel`));
  return m ? m[1] : "";
}

async function gfPage(gfSymbol: string): Promise<string> {
  const html = await getText(`https://www.google.com/finance/quote/${gfSymbol}?hl=en`);
  if (!html.includes("AF_initDataCallback")) throw new Error("quote page unavailable");
  return html;
}

async function quoteFromPage(symbol: string): Promise<Quote> {
  let html = "";
  let gfSym = "";
  const base = symbol.replace(/\.(NS|BO)$/, "");
  const exs = /\.NS$/.test(symbol) ? ["NSE"] : /\.BO$/.test(symbol) ? ["BOM"] : GF_EXCHANGES;
  for (const ex of exs) {
    try {
      const candidate = `${base}:${ex}`;
      const h = await gfPage(candidate);
      if (h.includes(`["${base}","${ex}"]`)) {
        html = h;
        gfSym = candidate;
        break;
      }
    } catch {
      /* try next exchange */
    }
  }
  if (!html) throw new Error(`no quote page for ${symbol}`);
  const [sym, ex] = gfSym.split(":");
  const head = new RegExp(
    `\\["${sym}","${ex}"\\],"([^"]+)",\\d+,"([A-Z]{3})",\\[(-?[\\d.]+),(-?[\\d.eE-]+),(-?[\\d.eE-]+)[^\\]]*\\],null,(-?[\\d.]+)`
  ).exec(html);
  if (!head) throw new Error("quote layout changed");
  const price = Number(head[3]);
  const prevClose = Number(head[6]);
  const ds10 = gfBlock(html, "ds:10");
  const hl = new RegExp(`\\["${sym}","${ex}"\\]\\],null,(-?[\\d.]+),"[^"]*",(-?[\\d.]+),(-?[\\d.]+)`).exec(ds10);
  const series: PricePoint[] = [];
  const ds11 = gfBlock(html, "ds:11");
  const re = /\[\[(\d{4}),(\d+),(\d+),(\d+),(\d+|null)[^\]]*\]\],\[(-?[\d.]+),/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(ds11))) {
    const t = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] + 5, m[5] === "null" ? 0 : +m[5]) / 1000;
    series.push({ t, c: Number(m[6]) });
  }
  return {
    symbol: sym,
    name: head[1],
    exchange: ex,
    currency: head[2],
    type: "EQUITY",
    price,
    prevClose,
    change: price - prevClose,
    changePct: prevClose ? ((price - prevClose) / prevClose) * 100 : 0,
    dayLow: hl ? Number(hl[2]) : Math.min(price, ...series.map((p) => p.c)),
    dayHigh: hl ? Number(hl[3]) : Math.max(price, ...series.map((p) => p.c)),
    volume: 0,
    avgVolume: 0,
    high52: 0,
    low52: 0,
    marketTime: series.length ? series[series.length - 1].t : Date.now() / 1000,
    series: series.filter((_, i) => i % 5 === 0 || i === series.length - 1),
    intraday: true,
  } as Quote;
}

async function indexFromPage(symbol: string, name: string): Promise<IndexMove> {
  const gf = GF_INDEX[symbol];
  const html = await gfPage(gf);
  const [s, ex] = gf.split(":");
  const m = new RegExp(`\\["${s.replace(".", "\\.")}","${ex}"\\],"[^"]+",\\d+,(?:"[A-Z]{3}"|null),\\[(-?[\\d.]+),(-?[\\d.eE-]+),(-?[\\d.eE-]+)`).exec(html);
  if (!m) throw new Error("index layout changed");
  return { symbol, name, changePct: Number(m[3]) };
}

const KNOWN_SYMBOLS: Record<string, string> = {
  nvidia: "NVDA", apple: "AAPL", tesla: "TSLA", microsoft: "MSFT", amazon: "AMZN", google: "GOOGL",
  alphabet: "GOOGL", meta: "META", facebook: "META", netflix: "NFLX", amd: "AMD", intel: "INTC",
  broadcom: "AVGO", oracle: "ORCL", palantir: "PLTR", tsmc: "TSM", salesforce: "CRM", adobe: "ADBE",
  qualcomm: "QCOM", micron: "MU", coinbase: "COIN", uber: "UBER", disney: "DIS", boeing: "BA",
  "jpmorgan": "JPM", walmart: "WMT", "berkshire hathaway": "BRK-B", bitcoin: "BTC-USD", ethereum: "ETH-USD",
  gold: "GC=F", oil: "CL=F", "s&p 500": "^GSPC", nasdaq: "^IXIC",
  reliance: "RELIANCE.NS", "reliance industries": "RELIANCE.NS", tcs: "TCS.NS", infosys: "INFY", "hdfc bank": "HDB", "tata motors": "TATAMOTORS.NS",
  adani: "ADANIENT.NS", "adani enterprises": "ADANIENT.NS", wipro: "WIT", zomato: "ZOMATO.NS", "bharti airtel": "BHARTIARTL.NS",
};

function symbolFromHeadlines(articles: Article[]): string {
  const counts = new Map<string, number>();
  for (const a of articles) {
    const re = /\((?:NASDAQ|NYSE)\s*:\s*([A-Z.]{1,6})\)|\(([A-Z.]{1,6}):(?:NASDAQ|NYSE)\)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(a.title))) {
      const s = m[1] || m[2];
      counts.set(s, (counts.get(s) || 0) + 1);
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "";
}

async function indexMove(symbol: string, name: string): Promise<IndexMove> {
  const r = await chart(symbol, "5d", "1d");
  const closes: number[] = (r.indicators?.quote?.[0]?.close || []).filter((x: any) => typeof x === "number");
  const last = Number(r.meta.regularMarketPrice ?? closes[closes.length - 1]);
  const prev = closes.length >= 2 ? closes[closes.length - 2] : last;
  return { symbol, name, changePct: prev ? ((last - prev) / prev) * 100 : 0 };
}

async function quarters(symbol: string): Promise<Quarter[]> {
  const p2 = Math.floor(Date.now() / 1000);
  const p1 = p2 - 86400 * 800;
  const j = await getJson<any>(
    `https://query2.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/${encodeURIComponent(symbol)}` +
      `?type=quarterlyTotalRevenue,quarterlyNetIncome&period1=${p1}&period2=${p2}`
  );
  const byDate = new Map<string, Quarter>();
  for (const r of j?.timeseries?.result || []) {
    const t = r.meta?.type?.[0];
    for (const x of r[t] || []) {
      if (!x) continue;
      const q: Quarter = byDate.get(x.asOfDate) || { date: x.asOfDate };
      if (t === "quarterlyTotalRevenue") q.revenue = x.reportedValue?.raw;
      if (t === "quarterlyNetIncome") q.netIncome = x.reportedValue?.raw;
      byDate.set(x.asOfDate, q);
    }
  }
  return [...byDate.values()].filter((q) => q.revenue).sort((a, b) => a.date.localeCompare(b.date)).slice(-5);
}

async function suggestions(topic: string): Promise<string[]> {
  const j = await getJson<any>(
    `https://suggestqueries.google.com/complete/search?client=firefox&hl=en&q=${encodeURIComponent(topic)}`
  );
  const base = topic.toLowerCase().trim();
  return ((j?.[1] || []) as string[]).filter((s) => s.toLowerCase().trim() !== base).slice(0, 8);
}

function normTitle(t: string): string {
  return t.toLowerCase().replace(/^(exclusive|breaking|update \d+|analysis)[:\s-]+/i, "").replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
}

async function settle<T>(label: string, p: Promise<T>, fallback: T): Promise<T> {
  try {
    return await p;
  } catch (e) {
    log("RESEARCH", `${label} unavailable (${e instanceof Error ? e.message.slice(0, 80) : e})`);
    return fallback;
  }
}

export async function research(topic: string, symbolOverride?: string, categoryOverride?: string): Promise<Research> {
  const [gn, bn, ys, sugg, dn] = await Promise.all([
    settle("google news", googleNews(topic), [] as Article[]),
    settle("bing news", bingNews(topic), [] as Article[]),
    settle("market search", yahooSearch(topic), {} as YahooSearch),
    settle("search suggestions", suggestions(topic), [] as string[]),
    settle("web news search", Promise.resolve().then(() => ddgNews(topic)), [] as Article[]),
  ]);

  const yn: Article[] = (ys.news || []).map((n) => ({
    title: n.title,
    source: cleanSource(n.publisher || "News"),
    url: n.link,
    published: new Date((n.providerPublishTime || Date.now() / 1000) * 1000).toISOString(),
    origin: "yahoo" as const,
  }));

  // Merge, attach Bing descriptions to matching headlines, drop stale + duplicate items.
  const cutoff = Date.now() - NEWS_WINDOW_HOURS * 3600 * 1000;
  const merged = new Map<string, Article>();
  for (const a of [...dn, ...bn, ...gn, ...yn]) {
    if (!a.title || new Date(a.published).getTime() < cutoff) continue;
    const letters = a.title.replace(/[^\p{L}]/gu, "");
    if (letters.length && letters.replace(/[^A-Za-z]/g, "").length / letters.length < 0.85) continue;
    const key = normTitle(a.title) + "|" + a.source.toLowerCase();
    const prev = merged.get(key);
    if (!prev) merged.set(key, { ...a });
    else {
      if (!prev.desc && a.desc) prev.desc = a.desc;
      if (!prev.image && a.image) prev.image = a.image;
      if (!prev.lead && a.lead) prev.lead = a.lead;
    }
  }
  const articles = [...merged.values()].sort((a, b) => b.published.localeCompare(a.published));

  // Who or what is this? (film, series, company, person) — decides the category edition.
  const prof = await settle("profile", profile(coreTopic(topic), articles.slice(0, 80).map((a) => a.title).join(" "), hintFrom(categoryOverride)), undefined as unknown as Profile);
  const symbolGiven = !!symbolOverride && symbolOverride !== "none";
  let category = decideCategory(topic, prof, categoryOverride, symbolGiven);
  // films, shows and people have no ticker of their own (unless one is asked for)
  if ((category === "movie" || category === "person") && !symbolGiven) symbolOverride = "none";

  // Resolve a tradable symbol for the market sections.
  let symbol = symbolOverride && symbolOverride !== "none" ? symbolOverride.toUpperCase() : "";
  if (!symbol && symbolOverride !== "none") {
    const words = topic.toLowerCase().split(/\s+/);
    const cand = (ys.quotes || []).find(
      (q) =>
        ["EQUITY", "ETF", "CRYPTOCURRENCY", "INDEX", "FUTURE"].includes(q.quoteType) &&
        (q.symbol.toLowerCase() === topic.toLowerCase() ||
          words.some((w) => w.length > 2 && `${q.shortname || ""} ${q.longname || ""}`.toLowerCase().includes(w)))
    );
    symbol = cand?.symbol || KNOWN_SYMBOLS[topic.toLowerCase().trim()] || symbolFromHeadlines(articles);
  }

  let quote: Quote | undefined;
  let indices: IndexMove[] = [];
  let qs: Quarter[] = [];
  if (symbol) {
    quote = await settle("quote", quoteFor(symbol), undefined as unknown as Quote);
    if (!quote && /^[A-Z&.]{1,12}(\.NS|\.BO)?$/.test(symbol)) quote = await settle("quote page", quoteFromPage(symbol), undefined as unknown as Quote);
    if (quote) {
      const idx = async (s: string, n: string) => {
        const a = await settle(n, indexMove(s, n), null as unknown as IndexMove);
        return a || settle(n + " page", indexFromPage(s, n), null as unknown as IndexMove);
      };
      const india = /\.(NS|BO)$/.test(symbol) || quote.currency === "INR";
      indices = (await Promise.all(india ? [idx("^NSEI", "Nifty 50"), idx("^BSESN", "Sensex")] : [idx("^IXIC", "Nasdaq"), idx("^GSPC", "S&P 500")])).filter(Boolean);
      if (quote.type === "EQUITY" && !quote.intraday) qs = await settle("quarterly results", quarters(symbol), [] as Quarter[]);
    }
  }
  if (!categoryOverride && quote && ["CRYPTOCURRENCY", "INDEX", "FUTURE", "ETF"].includes(quote.type)) category = "stock";
  if (category === "stock" && !quote) category = prof?.type === "company" ? "company" : "general";
  log("RESEARCH", `${articles.length} articles, ${sugg.length} searches, market: ${quote ? quote.symbol + " " + quote.price : "none"}, category: ${category}`);

  return {
    topic,
    fetchedAt: new Date().toISOString(),
    articles,
    searches: sugg,
    quote,
    indices,
    quarters: qs,
    profile: prof,
    category,
  };
}
