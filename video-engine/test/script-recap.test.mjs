import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadScript, bareDraft, applyScript } from "../dist/script.js";

test("script: a recap of up to five lines is spoken in full (takeaways keep all five)", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "recap-"));
  const f = path.join(dir, "script.md");
  fs.writeFileSync(
    f,
    `---
topic: Test topic
research: off
---

# HOOK
1. One hook line.
2. Another hook line.

# SECTION a | numbers | The money
title: The money
> 5 | things | up
- It made five things.

# RECAP
- First takeaway.
- Second takeaway.
- Third takeaway.
- Fourth takeaway.
- Fifth takeaway.
- Sixth takeaway is dropped.

# OUTRO
- Comment below.
- Subscribe.
`
  );
  const { doc } = loadScript(f);
  const b = applyScript(doc, bareDraft(doc, "Channel", "Host"), "long");
  assert.equal(b.takeaways.length, 5);
  assert.equal(b.takeaways[4].text, "Fifth takeaway.");
});
