import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { AstralCodex, INSCRIPTIONS, CODEX_KEY, poseCodex, createCodexGrip } from "../dist/index.js";
import { bendLeaf } from "../dist/codex-view.js";

const ordered = (b) =>
  assert.deepEqual(
    b.leaves,
    [...b.leaves].sort((x, y) => y - x),
  );

test("I to V crosses five physical leaves in order, and back in 410 ms", () => {
  const b = new AstralCodex();
  for (const page of [5, 1]) {
    assert.ok(b.go(page));
    const crossed = new Set();
    let sounds = 0;
    for (let i = 0; i < 409; i++) {
      sounds += b.step(0.001);
      ordered(b);
      b.leaves.forEach((p, j) => {
        if (page === 5 ? p >= 0.5 : p < 0.5) crossed.add(j);
      });
      if (i === 199) assert.equal(b.leaves.filter((p) => p > 0 && p < 1).length, 5);
    }
    assert.equal(sounds, 5);
    assert.deepEqual([...crossed], page === 5 ? [0, 1, 2, 3, 4] : [4, 3, 2, 1, 0]);
    assert.ok(b.turning);
    b.step(0.002);
    assert.equal(b.turning, false);
  }
  b.go(5);
  assert.equal(b.step(0.41), 5);
  assert.equal(b.turning, false);
  b.go(1);
  b.step(1);
  b.go(3);
  assert.equal(b.step(1), 2);
  b.go(4);
  assert.equal(b.step(1), 2); // chapter plate
  b.go(5);
  assert.equal(b.step(1), 1);
});

test("retargeting does not skip, pop or invert a sheet", () => {
  const b = new AstralCodex();
  for (const page of [5, 1, 4, 2, 3, 5, 1, 3]) {
    const before = [...b.leaves];
    b.go(page);
    b.step(0);
    assert.deepEqual(b.leaves, before);
    for (let i = 0; i < 7; i++) {
      b.step(1 / 60);
      ordered(b);
    }
  }
  b.step(1);
  assert.deepEqual(b.leaves, [1, 1, 0, 0, 0]);
});

test("rapid retargets remain monotonic even for nearly coincident leaves", () => {
  let seed = 1;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const b = new AstralCodex();
  for (let i = 0; i < 40000; i++) {
    if (random() < 0.25) b.go(Math.ceil(random() * 5));
    b.step(random() * 0.04);
    for (let j = 1; j < 5; j++) assert.ok(b.leaves[j - 1] >= b.leaves[j], `order at frame ${i}`);
  }
});

test("bookmarks follow skills and survive storage; occupied keys swap", () => {
  const data = new Map();
  const storage = { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) };
  const b = new AstralCodex(storage);
  assert.ok(!b.move(-1) && !b.move(3) && !b.go(1.5) && !b.bind(0));
  b.move(1);
  b.bind(5);
  assert.equal(b.key("lightning"), 1);
  b.bind(8);
  const loaded = new AstralCodex(storage);
  assert.deepEqual(loaded.pages, ["water", "fire", "earth", "wind", "lightning"]);
  assert.equal(loaded.pageFor(1), 5);
  assert.equal(loaded.pageFor(8), 2);
  assert.equal(loaded.pageFor(5), 0);
  for (const value of ["{", JSON.stringify({ order: loaded.pages, keys: [1, 1, 2, 3, 4] })]) {
    data.set(CODEX_KEY, value);
    assert.equal(new AstralCodex(storage).selected, "fire");
  }
  const deny = () => {
    throw Error("storage denied");
  };
  assert.ok(new AstralCodex({ getItem: deny, setItem: deny }).bind(9));
});

test("cast snapshots a settled, equipped spell only", () => {
  const b = new AstralCodex();
  assert.equal(b.cast(), null);
  b.setEquipped(true);
  const fire = b.cast();
  b.go(5);
  assert.equal(b.cast(), null);
  assert.equal(b.move(-1), false);
  b.step(1);
  assert.deepEqual(b.cast(), {
    element: "lightning",
    ...INSCRIPTIONS.lightning,
    power: 1.75,
    hand: "right",
  });
  assert.equal(fire.element, "fire");
  assert.equal(b.pulse, 1);
  b.step(0.52);
  assert.equal(b.pulse, 0);
  b.go(2);
  b.setEquipped(false);
  assert.equal(b.turning, false);
  assert.equal(b.cast(), null);
  assert.throws(() => b.step(-1), RangeError);
  assert.throws(() => b.step(NaN), RangeError);
});

test("bending preserves the sewn edge and every horizontal segment", () => {
  const g = new THREE.PlaneGeometry(1, 704 / 512, 32, 10),
    p = g.attributes.position;
  for (const t of [0, 0.1, 0.5, 0.8, 1]) {
    bendLeaf(g, t, 0);
    for (let row = 0; row <= 10; row++) {
      const j = row * 33;
      assert.equal(p.getX(j), 0);
      assert.equal(p.getZ(j), 0);
      for (let i = j + 1; i <= j + 32; i++)
        assert.ok(
          Math.abs(Math.hypot(p.getX(i) - p.getX(i - 1), p.getZ(i) - p.getZ(i - 1)) - 1 / 32) < 1e-6,
        );
    }
    if (t === 0.5) assert.ok(Math.abs(p.getX(16)) > 0.2 && Math.abs(p.getX(32) - p.getX(362)) > 0.1);
  }
});

for (const aspect of [4 / 3, 16 / 9, 21 / 9])
  test(`overlay clears center and pins palm at aspect ${aspect}`, () => {
    const group = new THREE.Group(),
      lens = new THREE.PerspectiveCamera((2 * Math.atan(1 / 3) * 180) / Math.PI, aspect),
      grip = createCodexGrip();
    const project = (x, y, z = 0.16) => group.localToWorld(new THREE.Vector3(x, y, z)).project(lens);
    for (const zoom of [0, 0.25, 0.5, 0.75, 1]) {
      poseCodex(group, aspect, zoom, 1, 0);
      for (const x of [-1.09, 1.09])
        for (const y of [-0.78, 0.78]) {
          const p = project(x, y);
          assert.ok(p.x < -0.05);
          if (zoom === 1) assert.ok(p.x > -1 && Math.abs(p.y) < 1 && p.y * Math.sign(y) > 0.27);
        }
      const palm = grip(aspect, zoom);
      if (zoom === 0) {
        assert.equal(palm.weight, 0);
        assert.ok(project(0.5, 0).y > -1);
      }
      if (zoom >= 0.4) {
        const jewel = project(0, -0.725, 0.101);
        assert.equal(palm.weight, 1);
        assert.ok(
          Math.abs((jewel.x * aspect) / 2 - palm.x) < 1e-6 && Math.abs(jewel.y / 2 - palm.y) < 1e-6,
        );
      }
    }
  });
