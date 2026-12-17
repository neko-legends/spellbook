// Static chart behind the transparent WebGL canvas. Seed the stars so they don't
// jump when mobile browser chrome changes the viewport height.
export function paintSky(canvas: HTMLCanvasElement) {
  const { clientWidth: w, clientHeight: h } = canvas;
  const ratio = Math.min(2, devicePixelRatio);
  canvas.width = w * ratio;
  canvas.height = h * ratio;
  const c = canvas.getContext("2d")!;
  c.scale(ratio, ratio);
  let seed = 67;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tau = 2 * Math.PI;
  for (let i = 0; i < 1000; i++) {
    const x = rnd() * w,
      y = rnd() * h,
      size = rnd() ** 3 * 1.5 + 0.4;
    c.fillStyle = i % 2 ? "#b4e9ff" : "#ffdfa2";
    c.globalAlpha = 0.15 + 0.67 * rnd();
    c.fillRect(x, y, size, size);
    if (i % 21 === 0) {
      c.save();
      c.translate(x, y);
      c.scale(size, size);
      c.beginPath();
      c.moveTo(0, -6);
      c.lineTo(0.9, -0.7);
      c.lineTo(4, 0);
      c.lineTo(0.9, 0.7);
      c.lineTo(0, 6);
      c.lineTo(-0.9, 0.7);
      c.lineTo(-4, 0);
      c.lineTo(-0.9, -0.7);
      c.fill();
      c.restore();
    }
  }
  c.translate(w / 2, h * 0.455);
  const radius = Math.min(w * 0.396, h * 0.54);
  c.strokeStyle = "#ebb76e";
  c.fillStyle = "#ffe8a5";
  c.globalAlpha = 0.25;
  for (const r of [0.82, 0.89, 0.985, 1, 1.24]) {
    c.beginPath();
    c.arc(0, 0, radius * r, 0, tau);
    c.stroke();
  }
  for (let i = 0; i < 180; i++) {
    c.rotate(tau / 180);
    c.globalAlpha = i % 5 ? 0.22 : 0.48;
    c.fillRect(-0.5, radius * 1.005, 1, radius * (i % 5 ? 0.012 : 0.04));
    if (i % 15 === 0) {
      c.beginPath();
      c.arc(0, radius * 0.89, 4, 0, tau);
      c.fill();
      c.beginPath();
      c.moveTo(0, radius * 0.89);
      c.lineTo(radius * 0.89 * Math.sin(tau / 3), radius * 0.89 * Math.cos(tau / 3));
      c.stroke();
    }
  }
}
