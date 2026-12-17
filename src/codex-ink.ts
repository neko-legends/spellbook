import * as THREE from "three";
import { INSCRIPTIONS } from "./codex.js";
import type { ElementId } from "./codex.js";

// All artwork in page space, 512 × 704. Keep the plate separate from the spell
// diagram: the two belong to different sides of different leaves.
type Ink = CanvasRenderingContext2D;
const night = "#221939",
  gilt = "#d09136",
  bone = "#fff0b0";
const tau = Math.PI * 2;
function path(c: Ink, d: string, fill: string | CanvasGradient, edge?: string, width = 3): void {
  const p = new Path2D(d);
  c.fillStyle = fill;
  c.fill(p);
  if (edge) {
    c.lineWidth = width;
    c.strokeStyle = edge;
    c.stroke(p);
  }
}
function circle(c: Ink, r: number, color: string, weight = 0): void {
  c.beginPath();
  c.arc(0, 0, r, 0, tau);
  if (weight) {
    c.strokeStyle = color;
    c.lineWidth = weight;
    c.stroke();
  } else {
    c.fillStyle = color;
    c.fill();
  }
}
function star(c: Ink, x: number, y: number, r: number, color: string): void {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  path(c, "M0 -1 Q.09 -.13 .8 0 Q.09 .13 0 1 Q-.09 .13 -.8 0 Q-.09 -.13 0 -1", color);
  c.restore();
}
function text(c: Ink, value: string, y: number, size: number, color = night, style = "bold"): void {
  c.textAlign = "center";
  c.fillStyle = color;
  c.font = `${style} ${String(size)}px Georgia, serif`;
  c.fillText(value, 0, y, 408);
}
function wheel(c: Ink, color: string, light: string): void {
  c.save();
  for (const r of [106, 112, 160, 180, 190]) circle(c, r, color, r === 160 ? 5 : 2);
  for (let i = 0; i < 12; i++) {
    c.rotate(tau / 12);
    if (i % 2 === 0) {
      path(c, "M0 -180L155 90H-155Z", "transparent", color, 2);
      path(c, "M0 -204L11 -180L0 -153L-11 -180Z", color, light, 2);
    }
    for (let k = -2; k <= 2; k++) {
      c.save();
      c.rotate((k * tau) / 60);
      c.fillStyle = color;
      c.fillRect(-1.5, -177, 3, k === 0 ? 13 : 7);
      c.restore();
    }
    star(c, 0, -133, 10, light);
  }
  c.restore();
}
export const glyphs = {
  fire: "M-8 -85C-3 -39 -65 -31 -58 23Q-55 60 -17 71Q-39 42 -10 21L4 -6Q4 24 20 30Q32 48 8 73Q77 49 49 -29L31 -6Q36 -47 -8 -85Z",
  water: "M0 -83Q-74 -4 -52 42C-23 102 68 66 53 5Q49 -17 0 -83ZM-20 6C-53 60 29 74 31 21Q6 46 -20 6Z",
  earth: "M0 -80L47 0L0 76L-47 0ZM0 -49L-22 0L0 46ZM-49 -53L-82 0L-29 60L-59 0ZM49 -53L82 0L29 60L59 0Z",
  wind: "M-80 -27Q-4 -16 19 -37C48 -65 4 -76 6 -43C-24 -83 72 -99 46 -37Q33 -2 -80 -27ZM-81 -3Q-4 5 48 -17C89 -33 89 15 60 16Q76 -6 42 6Q-21 27 -81 -3ZM-49 20C110 5 37 111 7 55Q40 74 32 48Q28 32 -49 20Z",
  lightning: "M-7 -78H54L6 -14H55L-49 89L-14 12H-57Z",
};

/** Heraldic woodcuts. The two winged spirits share plume construction, and
 * the three beasts share the silhouette of a cheek, eye and swept mane. */
function familiar(c: Ink, id: ElementId, color: string): void {
  const gradient = c.createLinearGradient(-130, -180, 90, 124);
  gradient.addColorStop(0, bone);
  gradient.addColorStop(0.35, color);
  gradient.addColorStop(0.85, night);
  gradient.addColorStop(1, color);
  c.save();
  c.scale(1.06, 1.1);
  if (id === "fire" || id === "wind") {
    const butterfly = id === "wind";
    for (const sign of [1, -1]) {
      c.save();
      c.scale(sign, 1);
      for (let k = 0; k < 6; k++) {
        c.save();
        c.rotate(k * (butterfly ? 0.39 : 0.24));
        c.scale(1 - k * 0.042, 1 - k * 0.077);
        path(
          c,
          butterfly
            ? "M0 12Q22 -147 160 -161Q210 -18 0 12Z"
            : "M0 12C12 -78 113 -89 144 -197Q171 -47 0 12Z",
          gradient,
          night,
          4,
        );
        path(c, "M16 -8Q112 -68 135 -138Q112 -49 16 -8", bone);
        star(c, 109, -74, 9, bone);
        c.restore();
      }
      path(c, "M0 -4Q80 31 103 157Q70 83 10 79Q42 136 6 198Q26 105 -8 63Z", gradient, night, 4);
      c.restore();
    }
    path(
      c,
      "M0 152C24 10 -79 14 -24 -76L-52 -128L-1 -84L22 -92L52 -70L16 -62C-21 -3 84 19 0 152Z",
      gradient,
      bone,
      4,
    );
    star(c, 0, -71, 8, bone);
  } else {
    const stag = id === "earth",
      dragon = id === "water";
    for (const sign of [1, -1]) {
      c.save();
      c.scale(sign, 1);
      if (stag)
        path(
          c,
          "M12 -20C116 -103 140 -70 152 -201Q128 -131 90 -119L99 -192L60 -107L56 -175L37 -86L-8 -40Z",
          gradient,
          night,
          4,
        );
      else path(c, "M12 -26L50 -143L60 -89L153 -187L97 -70Z", gradient, night, 4);
      c.restore();
    }
    for (let k = 0; k < 7; k++) {
      c.save();
      c.rotate(-0.3 * k);
      path(c, "M21 -43Q-95 -58 -192 -123Q-135 -6 -39 4L-103 33L77 61Z", gradient, night, 4);
      path(c, "M-148 -80Q-81 -42 -32 -42Q-79 -30 -148 -80", bone);
      c.restore();
    }
    path(
      c,
      "M-57 145Q32 102 -18 21Q-74 -54 -108 -96L-11 -64L33 -80L73 -58L83 -25L157 15L148 47L88 60L59 42Q36 112 105 153L13 122L28 191Z",
      gradient,
      night,
      6,
    );
    path(c, "M-18 -46L58 -31L35 -8L1 -26L19 3Z M110 23L141 19L128 32Z", night);
    path(c, "M4 -29L44 -28L31 -18Z M-7 18Q41 97 -32 144L-9 106Z", bone);
    if (!stag && !dragon) path(c, "M43 -39L172 -178L77 -36Z", bone, night, 4);
    if (dragon)
      path(c, "M132 30Q232 10 166 -97Q250 8 138 42Q138 131 39 182Q125 111 132 30", bone, night, 2);
  }
  c.restore();
}
function paper(c: Ink, left: boolean, color: string): void {
  const g = c.createLinearGradient(left ? 512 : 0, 0, left ? 0 : 512, 0);
  for (const [p, v] of [
    [0, "#85542e"],
    [0.04, "#e4b871"],
    [0.18, "#ffe6aa"],
    [0.45, "#fff2cc"],
    [0.94, "#ffe6af"],
    [1, "#d9a269"],
  ] as const)
    g.addColorStop(p, v);
  c.fillStyle = g;
  c.fillRect(0, 0, 512, 704);
  c.fillStyle = "#82402c17";
  for (let i = 0; i < 4900; i++) c.fillRect((i * 107.031) % 512, (i * i * 41.17) % 704, (i % 5) + 1, 1);
  c.translate(256, 352);
  for (const offset of [0, 9, 17]) {
    c.strokeStyle = offset === 9 ? gilt : night;
    c.lineWidth = offset === 9 ? 6 : 2;
    c.strokeRect(-235 + offset, -330 + offset, 470 - offset * 2, 660 - offset * 2);
  }
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      c.save();
      c.scale(sx, sy);
      c.translate(234, 330);
      path(c, "M0 0H-135Q-68 -4 -68 -29Q-50 -21 -41 -41Q-21 -50 -29 -68Q-4 -68 0 -135Z", night, gilt);
      star(c, -23, -23, 20, bone);
      star(c, -23, -23, 12, color);
      c.restore();
    }
}
export function codexMap(id: ElementId | null, left: boolean, page: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 704;
  const c = canvas.getContext("2d"),
    entry = id ? INSCRIPTIONS[id] : null;
  if (!c) throw new Error("Codex requires a 2D canvas");
  const color = entry?.color ?? "#75caff";
  paper(c, left, color);
  const numeral = ["I", "II", "III", "IV", "V"][page - 1];
  text(c, left ? "A S T R A L   •   C O D E X" : `◆   ${numeral ?? "✧"}   ◆`, -252, left ? 24 : 31);
  if (left && id && entry) {
    circle(c, 182, night);
    circle(c, 177, gilt, 3);
    circle(c, 165, color);
    circle(c, 144, bone);
    for (let i = 0; i < 40; i++) {
      c.rotate(tau / 40);
      star(c, 0, -154, 11, bone);
    }
    familiar(c, id, color);
    for (let i = 0; i < 17; i++)
      star(c, 184 * Math.cos(i * 1.18), 178 * Math.sin(i * 1.18), i % 2 ? 10 : 20, i % 2 ? night : gilt);
    text(c, entry.familiar, 278, 53);
  } else if (id && entry) {
    text(c, entry.title, -187, 57);
    c.translate(0, 30);
    c.scale(0.94, 0.94);
    wheel(c, night, gilt);
    circle(c, 112, night);
    circle(c, 103, color, 7);
    circle(c, 92, bone, 2);
    c.shadowColor = color;
    c.shadowBlur = 16;
    path(c, glyphs[id], color, bone, 4);
    c.shadowBlur = 0;
    text(c, entry.verse, 263, 30, night, "italic");
  } else {
    circle(c, 207, night);
    wheel(c, gilt, bone);
    path(c, "M30 -83A90 90 0 1 0 89 28A78 78 0 0 1 30 -83", bone);
    star(c, 49, -41, 52, color);
    text(c, left ? "Moonrise" : "Chapter II", 270, 40);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  if (left) {
    texture.repeat.x = -1;
    texture.offset.x = 1;
  }
  return texture;
}
export function sealMap(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const c = canvas.getContext("2d");
  if (!c) throw new Error("Codex seal requires a 2D canvas");
  c.translate(256, 256);
  c.shadowBlur = 9;
  c.shadowColor = "white";
  wheel(c, "white", bone);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
