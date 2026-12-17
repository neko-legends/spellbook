import * as THREE from "three";
import { createSpellbook, INSCRIPTIONS } from "../src/index.js";
import { glyphs } from "../src/codex-ink.js";
import { paintSky } from "./sky.js";

const $ = <T extends HTMLElement = HTMLButtonElement>(selector: string) =>
  document.querySelector<T>(selector)!;
const canvas = $<HTMLCanvasElement>("#stage");
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
const camera = new THREE.PerspectiveCamera(33, 1, 0.1, 20);
let storage: Storage | null = null;
try {
  storage = window.localStorage;
} catch {
  /* allow sandboxed embeds */
}
const model = createSpellbook({ storage });
const { group, scene, book } = model;
const nav = $<HTMLElement>("nav"),
  guide = $<HTMLDialogElement>("dialog"),
  bind = $<HTMLSelectElement>("#bind");
let overlay = false,
  queued = false,
  binding = false;
let width = 0,
  height = 0;
function resize() {
  paintSky($<HTMLCanvasElement>("#sky"));
  width = canvas.clientWidth;
  height = Math.max(1, canvas.clientHeight);
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  // Reserve horizontal room for the arrow buttons on large screens and
  // vertical room for the ribbon and forward-curling tips on every screen.
  const available = innerWidth > 850 || innerHeight <= 560 ? 0.72 : 0.93;
  const framing = Math.max(2.15, 2.37 / (camera.aspect * available));
  camera.position.z = framing / (2 * Math.tan((camera.fov * Math.PI) / 360)) + 0.27;
}
new ResizeObserver(resize).observe(canvas);
resize();

// Optional paper rustle and pentatonic chime. No media files or autoplay.
let audio: AudioContext | undefined,
  sound = false;
$("#sound").onclick = () => {
  audio ??= new AudioContext();
  void audio.resume();
  sound = !sound;
  $("#sound").setAttribute("aria-pressed", String(sound));
  if (sound) chime();
};
function chime() {
  if (!audio || !sound) return;
  const t = audio.currentTime,
    root = [293.66, 329.63, 369.99, 440, 493.88][book.page - 1]!;
  for (const multiple of [1, 1.5, 2, 3]) {
    const wave = audio.createOscillator(),
      gain = audio.createGain();
    wave.frequency.value = root * multiple;
    wave.connect(gain).connect(audio.destination);
    const start = t + 0.043 * multiple;
    gain.gain
      .setValueAtTime(0, start)
      .linearRampToValueAtTime(0.06 / multiple, start + 0.01)
      .exponentialRampToValueAtTime(0.0001, start + 0.95);
    wave.start(start);
    wave.stop(start + 1);
  }
}
function rustle() {
  if (!audio || !sound) return;
  const noise = audio.createBuffer(1, Math.floor(audio.sampleRate * 0.095), audio.sampleRate),
    samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++)
    samples[i] = (Math.random() - 0.5) * Math.sin((Math.PI * i) / samples.length) ** 2 * 0.085;
  const source = audio.createBufferSource(),
    filter = audio.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 1600 + Math.random() * 1200;
  source.buffer = noise;
  source.connect(filter).connect(audio.destination);
  source.start();
}

function refresh() {
  const entry = INSCRIPTIONS[book.selected];
  document.documentElement.style.setProperty("--accent", entry.color);
  const page = book.page;
  $("#earlier").disabled = $("#prev").disabled = page === 1;
  $("#later").disabled = $("#next").disabled = page === book.pages.length;
  $("#spell").textContent = $("#status").textContent =
    `${entry.title} · Page ${page} of ${book.pages.length}`;
  bind.value = String(book.key(book.selected));
  nav.replaceChildren(
    ...book.pages.map((id, i) => {
      const b = document.createElement("button");
      b.style.setProperty("--tint", INSCRIPTIONS[id].color);
      b.setAttribute("aria-label", INSCRIPTIONS[id].title);
      b.setAttribute("aria-current", String(id === book.selected));
      b.innerHTML = `<kbd>${book.key(id)}</kbd><svg viewBox="-90 -90 180 180" aria-hidden="true"><path d="${glyphs[id]}"/></svg><span>${INSCRIPTIONS[id].title}</span>`;
      b.onclick = () => go(i + 1);
      return b;
    }),
  );
}
function go(page: number) {
  if (book.go(page)) {
    queued = false;
    refresh();
  }
}
function move(dir: -1 | 1) {
  if (book.move(dir)) refresh();
}
function cast() {
  if (book.turning) {
    queued = true;
    return;
  }
  const spell = book.cast();
  if (!spell) return;
  chime();
  const flash = $("#flash");
  flash.textContent = `${spell.title}  ×${spell.power}`;
  flash.getAnimations().forEach((a) => a.cancel());
  flash.animate(
    [{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.65 }, { opacity: 0 }],
    { duration: 900 },
  );
  canvas.dispatchEvent(new CustomEvent("spellcast", { detail: spell, bubbles: true }));
}
function read(value: boolean) {
  book.inspecting = overlay && value;
  $("#read").setAttribute("aria-pressed", String(book.inspecting));
  $("#read").textContent = book.inspecting ? "Lower book" : "Raise book";
}
$("#mode").onclick = () => {
  overlay = !overlay;
  document.body.classList.toggle("overlay", overlay);
  $("#mode").setAttribute("aria-pressed", String(overlay));
  read(false);
  $(".hint span").textContent = overlay ? "Hold middle to read" : "Drag to tilt";
};
$("#read").onclick = () => read(!book.inspecting);
$("#cast").onclick = cast;
$("#prev").onclick = () => go(book.page - 1);
$("#next").onclick = () => go(book.page + 1);
$("#earlier").onclick = () => move(-1);
$("#later").onclick = () => move(1);
for (let i = 1; i <= 9; i++) bind.add(new Option(String(i), String(i)));
bind.onchange = () => {
  book.bind(Number(bind.value));
  refresh();
};
$("#help").onclick = $("#edit").onclick = () => {
  binding = false;
  guide.showModal();
};
refresh();
window.addEventListener("keydown", (e) => {
  if (guide.open || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (e.code === "KeyG") binding = true;
  if (/^Digit[1-9]$/.test(e.code)) {
    const key = Number(e.code.slice(5));
    if (binding) {
      book.bind(key);
      refresh();
    } else go(book.pageFor(key));
  }
  if (e.code === "KeyQ" || e.code === "ArrowLeft") go(book.page - 1);
  if (e.code === "KeyE" || e.code === "ArrowRight") go(book.page + 1);
  if (e.code === "KeyJ") move(-1);
  if (e.code === "KeyL") move(1);
  if (e.code === "Space") {
    e.preventDefault();
    cast();
  }
});
window.addEventListener("keyup", (e) => {
  if (e.code === "KeyG") binding = false;
});
window.addEventListener("blur", () => {
  binding = queued = false;
  read(false);
  drag = null;
});
let lastWheel = -Infinity;
canvas.addEventListener(
  "wheel",
  (e) => {
    if (e.ctrlKey || !e.deltaY) return;
    e.preventDefault();
    if (e.timeStamp - lastWheel > 135) {
      go(book.page + Math.sign(e.deltaY));
      lastWheel = e.timeStamp;
    }
  },
  { passive: false },
);
let drag: { x: number; y: number; id: number } | null = null,
  yaw = 0,
  pitch = 0;
canvas.onpointerdown = (e) => {
  if (e.button === 1) {
    e.preventDefault();
    read(true);
  }
  if (e.button === 0 && !overlay) {
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
    canvas.setPointerCapture(e.pointerId);
  }
};
canvas.onpointermove = (e) => {
  if (e.pointerId !== drag?.id) return;
  yaw = THREE.MathUtils.clamp(((e.clientX - drag.x) / width) * 3, -1.1, 1.1);
  pitch = THREE.MathUtils.clamp(((e.clientY - drag.y) / height) * 2, -0.75, 0.95);
};
window.addEventListener("pointerup", (e) => {
  if (e.button === 1) read(false);
  if (e.pointerId === drag?.id) drag = null;
});
canvas.onpointercancel = () => {
  drag = null;
  read(false);
};

let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  if (queued && !book.turning) {
    queued = false;
    cast();
  }
  const crossings = model.update(dt);
  for (let i = 0; i < crossings; i++) rustle();
  if (overlay) {
    renderer.clear();
    model.renderOverlay(renderer, camera.aspect);
    return;
  }
  if (!drag) {
    yaw *= Math.exp(-dt * 6);
    pitch *= Math.exp(-dt * 6);
  }
  group.scale.setScalar(1);
  group.position.set(0, 0.075, 0);
  group.rotation.set(-0.26 + pitch, 0.16 + yaw, -0.025);
  renderer.render(scene, camera);
});
