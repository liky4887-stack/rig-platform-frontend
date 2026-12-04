const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const P = require(path.join(__dirname, "..", "..", "apps", "rig_platform", "rig_platform", "public", "js", "photos.js"));

test("fitSize scales the long side to 1280 and never enlarges", () => {
  assert.deepStrictEqual(P.fitSize(4000, 3000), { w: 1280, h: 960 });
  assert.deepStrictEqual(P.fitSize(3000, 4000), { w: 960, h: 1280 });
  assert.deepStrictEqual(P.fitSize(800, 600), { w: 800, h: 600 });
  assert.deepStrictEqual(P.fitSize(10000, 1), { w: 1280, h: 1 });
  assert.throws(() => P.fitSize(0, 5));
});
test("canAdd caps the report at 5 photos", () => {
  assert.strictEqual(P.canAdd(0, 3), 3);
  assert.strictEqual(P.canAdd(4, 3), 1);
  assert.strictEqual(P.canAdd(5, 1), 0);
});
