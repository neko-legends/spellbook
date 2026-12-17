import * as THREE from "three";
import type { ElementId, LoadoutStorage } from "./codex.js";
import { AstralCodex, INSCRIPTIONS } from "./codex.js";
import { codexMap, sealMap } from "./codex-ink.js";

export interface SpellbookOptions {
  storage?: LoadoutStorage | null;
  /** Supply a fresh texture for each face. Ownership transfers to the book. */
  pageTexture?: (id: ElementId | null, left: boolean, page: number) => THREE.Texture;
}

export interface PalmPin {
  u: number;
  v: number;
  x: number;
  y: number;
  weight: number;
}

const U = 32,
  V = 10,
  height = 704 / 512;
const spine = new THREE.Vector3(0, -0.725, 0.101); // bottom jewel / palm contact
/** Integrate a travelling tangent along each row instead of rotating or scaling
 * the leaf. Each segment keeps its length; the head leads the foot around the
 * spine. At the ends the page settles into the same crowned cross-section. */
export function bendLeaf(geometry: THREE.PlaneGeometry, progress: number, depth: number): void {
  const p = geometry.getAttribute("position"),
    wave = Math.sin(progress * Math.PI);
  for (let j = 0; j <= V; j++) {
    const y = 0.5 - j / V;
    let x = 0,
      z = depth;
    for (let i = 0; i <= U; i++) {
      p.setXYZ(j * (U + 1) + i, x, height * y, z);
      const u = (i + 0.5) / U;
      const crown = 0.075 + 0.6 * Math.exp(-u * 9) + 0.075 * Math.cos(u * Math.PI);
      const curl = 0.85 * Math.cos(u * Math.PI) + 0.38 * y * u;
      const angle = crown + (Math.PI - 2 * crown) * progress + wave * curl;
      x += Math.cos(angle) / U;
      z += Math.sin(angle) / U;
    }
  }
  p.needsUpdate = true;
  geometry.computeVertexNormals();
}

const basic = (color: string): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({ color, toneMapped: false });
const enamel = (color: string): THREE.MeshPhongMaterial =>
  new THREE.MeshPhongMaterial({ color, shininess: 36, flatShading: true, toneMapped: false });
function rig(book: AstralCodex, pageTexture: NonNullable<SpellbookOptions["pageTexture"]>) {
  const scene = new THREE.Scene(),
    group = new THREE.Group();
  group.name = "Astral Codex";
  const key = new THREE.DirectionalLight(0xfff7e7, 1.95);
  key.position.set(-2, 4, 4);
  scene.add(group, key, new THREE.HemisphereLight(0xffffff, 0xecd8ff, 1.85));
  const leather = enamel("#14223c"),
    rim = enamel("#d8953c"),
    silk = enamel("#ae2149"),
    foil = basic("#ffe091"),
    gem = enamel("#23dfcd");
  const unit = new THREE.BoxGeometry(),
    cut = new THREE.OctahedronGeometry(1);
  function part(
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    geo: THREE.BufferGeometry = unit,
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    group.add(mesh);
    return mesh;
  }
  for (const side of [-1, 1]) {
    // Graduated fore-edge, raised brass corner guards and inset stones.
    part(leather, side * 0.533, 0, -0.086, 1.066, 1.56, 0.075).rotation.y = -side * 0.115;
    part(rim, side * 0.525, 0, -0.043, 1.05, 1.52, 0.027).rotation.y = -side * 0.115;
    part(leather, side * 0.521, 0, -0.021, 1.042, 1.482, 0.023).rotation.y = -side * 0.115;
    part(foil, side * 0.508, 0, 0.04, 1.016, 1.407, 0.096).rotation.y = -side * 0.115;
    for (let band = 0; band < 4; band++) {
      part(rim, side * 0.505, -0.705, 0.005 + band * 0.023, 1.01, 0.004, 0.006).rotation.y =
        -side * 0.115;
    }
    for (const sign of [-1, 1]) {
      part(rim, side * 1.024, sign * 0.686, 0.057, 0.063, 0.19, 0.081);
      part(rim, side * 0.95, sign * 0.748, 0.055, 0.216, 0.064, 0.075);
      part(foil, side * 1.018, sign * 0.711, 0.103, 0.084, 0.08, 0.047, cut);
      part(gem, side * 1.018, sign * 0.711, 0.13, 0.055, 0.051, 0.043, cut);
    }
  }
  part(leather, 0, 0, -0.068, 0.126, 1.566, 0.119);
  part(silk, -0.42, -0.8, 0.035, 0.106, 0.38, 0.021).rotation.z = -0.09;
  part(foil, -0.431, -0.981, 0.042, 0.085, 0.087, 0.035, cut);
  part(gem, -0.431, -0.981, 0.068, 0.051, 0.054, 0.033, cut);
  const jewel = part(gem, spine.x, spine.y, spine.z, 0.082, 0.119, 0.086, cut);
  part(rim, 0, -0.729, 0.068, 0.124, 0.162, 0.096, cut);
  // Small hanging astrolabe at the outer corner.
  const charm = new THREE.Group();
  group.add(charm);
  charm.position.set(-0.945, -0.725, 0.076);
  charm.add(part(rim, 0, -0.122, 0, 0.012, 0.246, 0.012));
  charm.add(part(foil, 0, -0.273, 0, 0.063, 0.106, 0.033, cut));
  charm.add(part(gem, 0, -0.273, 0.023, 0.045, 0.074, 0.035, cut));
  const sheets = Array.from({ length: book.leaves.length + 2 }, (_, index) => {
    const geo = new THREE.PlaneGeometry(1, height, U, V);
    function face(side: THREE.Side) {
      const mat = new THREE.MeshLambertMaterial({ side, toneMapped: false });
      const m = new THREE.Mesh(geo, mat);
      m.frustumCulled = false;
      group.add(m);
      return m;
    }
    return { geo, front: face(THREE.FrontSide), back: face(THREE.BackSide), index, last: -1 };
  });
  const painted = new Map<THREE.Material, string>();
  let edition = -1;
  const seal = sealMap();
  function aura() {
    const mat = new THREE.MeshBasicMaterial({
      map: seal,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      blending: THREE.AdditiveBlending,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(), mat);
    group.add(m);
    return m;
  }
  const orbit = aura(),
    cast = aura();
  cast.position.set(0.49, -0.059, 0.31);
  const sparks = new THREE.InstancedMesh(cut, foil, 32),
    matrix = new THREE.Object3D();
  sparks.frustumCulled = false;
  group.add(sparks);
  function update(t: number): void {
    if (edition !== book.edition) {
      const spreads = [...book.pages.slice(0, 3), null, ...book.pages.slice(3)];
      spreads.forEach((id, n) => {
        const page = id ? book.pages.indexOf(id) + 1 : 0;
        for (const left of [true, false]) {
          const mat = left ? sheets[n]?.back.material : sheets[n + 1]?.front.material;
          if (!mat || painted.get(mat) === (id ?? "chapter")) continue;
          const texture = pageTexture(id, left, page);
          mat.map?.dispose();
          mat.map = texture;
          mat.needsUpdate = true;
          painted.set(mat, id ?? "chapter");
        }
      });
      edition = book.edition;
    }
    const count = sheets.length - 1;
    for (const sheet of sheets) {
      const { index, front, back, geo } = sheet;
      const turn = index === 0 ? 1 : index === count ? 0 : (book.leaves[index - 1] ?? 0);
      front.visible = index > 0 && turn !== 1;
      back.visible = index < count && turn !== 0;
      if (turn === sheet.last) continue;
      const stack = THREE.MathUtils.lerp(count - index, index, turn);
      bendLeaf(geo, turn, 0.067 + stack * 0.004);
      sheet.last = turn;
    }
    const energy = book.pulse,
      color = INSCRIPTIONS[book.selected].color;
    gem.color.set(color);
    jewel.rotation.y = t;
    charm.rotation.z = -group.rotation.z + Math.sin(t * 3.2) * 0.12;
    charm.rotation.x = -group.rotation.x + 0.08 * Math.cos(t * 4);
    orbit.visible = !book.turning;
    orbit.position.set(0.493, -0.059, 0.26 + 0.023 * Math.sin(t * 2.4));
    orbit.scale.setScalar(0.93);
    orbit.rotation.z = t * 0.58;
    orbit.material.opacity = 0.64 + 0.36 * energy;
    orbit.material.color.set(color);
    cast.visible = energy > 0;
    cast.rotation.z = t * -1.5 + energy;
    cast.material.opacity = Math.min(1, energy * 2);
    cast.material.color.set(color).multiplyScalar(2.8);
    cast.scale.setScalar(3 * (0.17 + (1 - energy) * 0.38));
    for (let i = 0; i < sparks.count; i++) {
      const phase = (i * 0.461 + t * (0.22 + (i % 5) * 0.03)) % 1;
      const a = i * 13.47 + t,
        s = (0.006 + energy * 0.012) * Math.sin(phase * Math.PI);
      matrix.position.set(
        0.48 + Math.cos(a) * (0.3 + phase * 0.54),
        phase * 1.08 - 0.41,
        0.27 + phase * 0.19 + 0.12 * Math.sin(a),
      );
      matrix.scale.set(s, s * 3.6, s);
      matrix.rotation.y = a;
      matrix.updateMatrix();
      sparks.setMatrixAt(i, matrix.matrix);
    }
    sparks.instanceMatrix.needsUpdate = true;
  }
  // Record what we own before callers can reparent the book or add their own props.
  const geometry = new Set<THREE.BufferGeometry>(),
    materials = new Set<THREE.Material>();
  scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      geometry.add(obj.geometry);
      materials.add(obj.material);
    }
  });
  function dispose(): void {
    group.removeFromParent();
    cast.removeFromParent();
    for (const { front, back } of sheets) {
      front.material.map?.dispose();
      back.material.map?.dispose();
    }
    seal.dispose();
    sparks.dispose();
    for (const asset of [...geometry, ...materials]) asset.dispose();
  }
  return { scene, group, cast, update, dispose };
}

/** One unit at z = -1.5 spans the view height. Crop the outer binding, not
 * the spell seal. Keep recoil and hand tremor out of the reading pose too. */
export function poseCodex(
  group: THREE.Group,
  aspect: number,
  zoom: number,
  lift: number,
  t: number,
): void {
  const carry = Math.min(0.19, aspect * 0.15);
  // Read over the left palm, facing the eye rather than sliding across the reticle.
  const read = Math.min(0.344, aspect * 0.182);
  const readX = -0.24 * aspect;
  const tucked = 1 - zoom;
  group.position.set(
    THREE.MathUtils.lerp(-aspect / 2 + carry * 0.88, readX, zoom),
    (-0.5 + carry * 0.51 + 0.003 * Math.sin(t * 1.3)) * tucked + 0.005 * zoom - 0.46 * (1 - lift) ** 2,
    -1.5,
  );
  group.rotation.set(
    -0.23 - 1.03 * tucked,
    THREE.MathUtils.lerp(0.27, Math.atan2(-readX, 1.5), zoom),
    0.065 - 0.085 * zoom,
  );
  group.scale.setScalar(THREE.MathUtils.lerp(carry, read, zoom));
}

/** Project the jewel at the current lift angle into view-height units. Use the
 * steady pose, not the equip animation or idle breath, to guide the glove. */
export function createCodexGrip(): (aspect: number, zoom: number) => PalmPin {
  const pose = new THREE.Group(),
    target = new THREE.Vector3();
  // The open glove's palm is just above its painted rune.
  const free = { u: 0.266, v: 0.695, x: 0, y: 0, weight: 0 };
  return (aspect, zoom) => {
    if (zoom < 0.001) return free;
    poseCodex(pose, aspect, zoom, 1, 0);
    pose.localToWorld(target.copy(spine));
    target.multiplyScalar(-1.5 / target.z);
    return { ...free, x: target.x, y: target.y, weight: THREE.MathUtils.smoothstep(zoom, 0, 0.4) };
  };
}

/** A self-lit preview scene, or reparent group to use your world's lighting. */
export function createSpellbook(options: SpellbookOptions = {}) {
  const book = new AstralCodex(options.storage);
  book.setEquipped(true);
  const model = rig(book, options.pageTexture ?? codexMap);
  const { group, scene, cast } = model;
  const camera = new THREE.PerspectiveCamera((2 * Math.atan(1 / 3) * 180) / Math.PI, 1, 0.1, 4);
  let time = 0,
    lift = 0,
    disposed = false;
  function update(seconds: number): number {
    if (disposed) throw new Error("Spellbook has been disposed");
    const crossings = book.step(seconds);
    time += seconds;
    group.visible = book.equipped;
    lift = book.equipped ? Math.min(1, lift + seconds * 4.5) : 0;
    model.update(time);
    return crossings;
  }
  /** Optional first-person pass after rendering a world. Clears depth, not color.
   * Spell seal x/y are relative to the center, in units of viewport height. */
  function renderOverlay(renderer: THREE.WebGLRenderer, aspect: number, x = 0.31 * aspect, y = -0.23) {
    if (disposed || !book.equipped) return;
    if (aspect !== camera.aspect) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
    poseCodex(group, aspect, book.zoom, lift, time);
    const auto = renderer.autoClear;
    if (cast.visible) {
      scene.add(cast);
      cast.scale.multiplyScalar(1 / 3);
      cast.position.set(x, y, -1.5);
    }
    try {
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(scene, camera);
    } finally {
      renderer.autoClear = auto;
      if (cast.parent === scene) {
        group.add(cast);
        cast.scale.multiplyScalar(3);
        cast.position.set(0.49, -0.059, 0.31);
      }
    }
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    model.dispose();
  }
  try {
    update(0);
  } catch (error) {
    dispose();
    throw error;
  }
  return { book, scene, group, castSeal: cast, update, renderOverlay, dispose };
}
