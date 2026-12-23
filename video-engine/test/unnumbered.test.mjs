import { test } from "node:test";
import assert from "node:assert/strict";
import { unnumbered } from "../dist/script.js";

test("a chapter title is spoken without its number", () => {
  assert.equal(unnumbered("One: the crossover"), "The crossover");
  assert.equal(unnumbered("2. The toy he held on to"), "The toy he held on to");
  assert.equal(unnumbered("Part three: the money"), "The money");
  assert.equal(unnumbered("One whole day"), "One whole day");
  assert.equal(unnumbered("24 hours without a body"), "24 hours without a body");
});
