import { loadConfig } from "./config.js";

/**
 * The posting time in description.txt ("PUBLISH AT  30 Dec 2026, 4:30 AM IST") → an exact moment.
 * Strict on purpose: a time that cannot be read with certainty (no year, wrong weekday, unknown zone) is reported,
 * never guessed, because a wrong guess would put a video online at the wrong moment.
 */

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const ZONES: Record<string, string> = { IST: "Asia/Kolkata", UTC: "UTC", GMT: "UTC", Z: "UTC", ET: "America/New_York", EST: "America/New_York", EDT: "America/New_York", PT: "America/Los_Angeles", PST: "America/Los_Angeles", PDT: "America/Los_Angeles", UK: "Europe/London" };
export const homeZone = (): string => loadConfig().config.timezone || "Asia/Kolkata";

/** minutes a zone is ahead of UTC at a moment */
function ahead(zone: string, at: number): number {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(new Date(at)).map((x) => [x.type, Number(x.value)]));
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - at) / 60000);
}

export interface When { iso: string | null; problem: string | null }

export function parseWhen(text: string): When {
  const raw = text.split("\n").map((l) => l.trim()).find(Boolean) || "";
  const s = raw.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
  const no = (why: string): When => ({ iso: null, problem: `the posting time "${raw}" ${why}. Write it like: 30 Dec 2026, 4:30 AM IST (or NOW)` });
  if (!s || /^(now|at once|right away|as soon as approved)\b/i.test(s)) return { iso: null, problem: null };
  let rest = s;
  const take = (re: RegExp) => {
    const m = re.exec(rest);
    if (m) rest = rest.replace(m[0], " ");
    return m;
  };
  let y = 0, mo = -1, d = 0;
  let m = take(/\b(\d{4})-(\d{1,2})-(\d{1,2})(?=T|\b)/);
  if (m) [y, mo, d] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
  else if ((m = take(/\b(\d{1,2})(?:st|nd|rd|th)? ([a-z]{3,9})\.?,? (\d{4})\b/i))) [d, mo, y] = [Number(m[1]), MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()), Number(m[3])];
  else if ((m = take(/\b([a-z]{3,9})\.? (\d{1,2})(?:st|nd|rd|th)?,? (\d{4})\b/i))) [mo, d, y] = [MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()), Number(m[2]), Number(m[3])];
  if (!m || mo < 0 || mo > 11) return no("has no full date (day, month and year)");
  const day = new Date(Date.UTC(y, mo, d));
  if (day.getUTCMonth() !== mo || day.getUTCDate() !== d) return no("is not a real date");
  const t = take(/(?:^|[T\s])(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?\s*(am|pm)?/i) || take(/(?:^|\s)(\d{1,2})()\s*(am|pm)\b/i);
  if (!t) return no("has no time of day");
  let h = Number(t[1]);
  const min = Number(t[2] || 0);
  if (t[3] ? h < 1 || h > 12 : h > 23) return no("has an impossible hour");
  if (min > 59) return no("has impossible minutes");
  if (t[3]) h = (h % 12) + (/pm/i.test(t[3]) ? 12 : 0);
  const wall = Date.UTC(y, mo, d, h, min);
  const off = take(/(?:UTC|GMT)?\s*([+-])(\d{1,2}):?(\d{2})?(?=\s|$)/i);
  const words = rest.match(/[a-z]+/gi) || [];
  let zone = "";
  for (const w of words) {
    if (/^(at|on)$/i.test(w)) continue;
    const wd = DAYS.indexOf(w.slice(0, 3).toLowerCase());
    if (ZONES[w.toUpperCase()] && !zone && !off) zone = ZONES[w.toUpperCase()];
    else if (wd >= 0 && /^(sun|mon|tues?|wed(nes)?|thu(rs?)?|fri|sat(ur)?)(day)?$/i.test(w)) {
      if (wd !== day.getUTCDay()) return no(`names the wrong weekday (that date is a ${day.toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" })})`);
    } else return no(`has a word I don't know: "${w}"`);
  }
  if (/\d/.test(rest)) return no("has a number too many");
  if (off) return { iso: new Date(wall - (off[1] === "-" ? -1 : 1) * (Number(off[2]) * 60 + Number(off[3] || 0)) * 60000).toISOString(), problem: null };
  zone ||= homeZone();
  let at = wall - ahead(zone, wall) * 60000;
  at = wall - ahead(zone, at) * 60000; // once more, for the hours around a clock change
  return { iso: new Date(at).toISOString(), problem: null };
}

/** "Wed 30 Dec 2026, 4:30 am IST" in the owner's own zone */
export function sayWhen(iso: string): string {
  const at = new Date(iso);
  if (isNaN(at.getTime())) return iso;
  const zone = homeZone();
  const s = new Intl.DateTimeFormat("en-GB", { timeZone: zone, weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true }).format(at);
  return `${s.replace(/^(\w+),/, "$1")} ${zone === "Asia/Kolkata" ? "IST" : zone}`;
}
