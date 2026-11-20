// The site is private: only requests with the right password get through (proxy.ts uses this check).
import { test } from "node:test";
import assert from "node:assert/strict";
import { allowed } from "../lib/auth.ts";

const basic = (user, pass) => "Basic " + Buffer.from(`${user}:${pass}`).toString("base64");

test("only the right password gets in", () => {
  const pw = "s3cret:with-colon";
  assert.equal(allowed(null, pw), false);
  assert.equal(allowed(basic("me", "wrong"), pw), false);
  assert.equal(allowed(basic("me", ""), pw), false);
  assert.equal(allowed("Bearer s3cret:with-colon", pw), false);
  assert.equal(allowed(basic("anyone", pw), pw), true);
});

test("no password set: nobody gets in", () => {
  assert.equal(allowed(basic("me", ""), undefined), false);
  assert.equal(allowed(basic("me", "undefined"), undefined), false);
  assert.equal(allowed(basic("me", ""), ""), false);
});
