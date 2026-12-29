import { redact } from "./config.js";
import { AbortRun, Deps, withRetry } from "./http.js";
import type { PublishJson } from "./build.js";
import { appendReceipt, latest, loadReceipt } from "./receipt.js";
import { YouTubeClient, fillPlaceholders } from "./youtube.js";

/**
 * The comment to pin: posted from the channel once its video is public (YouTube refuses comments on private videos).
 * YouTube has no API for pinning, so the pin itself is one click for the owner. Kept in the receipt as
 * "comment:<video>"; the video's comments are read first, so it is never posted twice. A problem here never touches
 * the video.
 */
const API = "https://www.googleapis.com/youtube/v3";

export async function postComments(runDir: string, pj: PublishJson, client: YouTubeClient, deps: Deps): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const [k, o] of Object.entries(pj.outputs)) {
    const text = fillPlaceholders(o?.youtube.pinnedComment || "", runDir).trim();
    const v = latest(loadReceipt(runDir), `youtube:${k}`);
    const dest = `comment:${k}`;
    const before = latest(loadReceipt(runDir), dest);
    if (!text || v?.status !== "done" || !v.platformId || before?.status === "done") continue;
    const id = v.platformId;
    const at = deps.now().toISOString();
    const mark = (status: "done" | "skipped" | "failed", error: string | null, commentId: string | null = null) => {
      out[k] = status;
      if (status !== "done" && before?.status === status && before.error === error) return;
      appendReceipt(runDir, { destination: dest, status, step: status === "done" ? "posted" : undefined, platformId: commentId, url: commentId ? `https://www.youtube.com/watch?v=${id}&lc=${commentId}` : null, started: at, ended: deps.now().toISOString(), error });
    };
    try {
      if (o!.youtube.selfDeclaredMadeForKids) {
        mark("skipped", "made for kids: YouTube has no comments there");
        continue;
      }
      const get = (url: string, what: string) => withRetry(deps, what, async () => (await client.call("GET", url, { what })).json() as Promise<any>);
      const st = (await get(`${API}/videos?part=status&id=${id}`, "video status")).items?.[0]?.status?.privacyStatus;
      if (st === "private") {
        mark("skipped", "the video is not public yet: when it is, run the same command again");
        continue;
      }
      const post = () =>
        withRetry(deps, `comment ${k}`, async () => {
          const j = (await (await client.call("GET", `${API}/commentThreads?part=snippet&videoId=${id}&maxResults=100&order=time&textFormat=plainText`, { what: "commentThreads.list" })).json()) as any;
          const mine = (j.items || []).find((x: any) => String(x.snippet?.topLevelComment?.snippet?.textDisplay || "").trim() === text);
          if (mine) return mine;
          return (await client.call("POST", `${API}/commentThreads?part=snippet`, { json: { snippet: { videoId: id, topLevelComment: { snippet: { textOriginal: text } } } }, what: "commentThreads.insert" })).json();
        });
      const c: any = await post();
      mark("done", null, String(c.id));
      deps.log(`  comment on ${k}: posted; pin it with one click: https://www.youtube.com/watch?v=${id}&lc=${c.id}`);
    } catch (e) {
      if (e instanceof AbortRun) throw e;
      mark("failed", redact(e instanceof Error ? e.message : e).slice(0, 300));
      deps.log(`  comment on ${k}: not posted (${redact(e instanceof Error ? e.message : e).slice(0, 160)}); the video itself is fine`);
    }
  }
  return out;
}
