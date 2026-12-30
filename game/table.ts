// Project a stack of bevelled rings onto the fixed camera plane.
// Only rebuild on resize. The DOM above it stays in screen coordinates.
export function mountTable(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const c = ctx;
  new ResizeObserver(() => {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    c.scale(dpr, dpr);
    const unit = Math.min(w, h, 800) / 500;
    const segments = 40;
    const bend = (n: number) => Math.sign(n) * Math.pow(Math.abs(n), 0.64);
    const ring = (inset: number, z: number) =>
      Array.from({ length: segments }, (_, i) => {
        const angle = (i * Math.PI * 2) / segments;
        const x = bend(Math.cos(angle)) * (w * 0.477 - inset * unit);
        const y = bend(Math.sin(angle)) * (h * 0.433 - inset * unit);
        const perspective = 1 / (1 - (y / h) * 0.2);
        return [
          w / 2 + x * perspective,
          h * 0.46 + (y - z * unit) * perspective,
        ] as const;
      });
    type Point = ReturnType<typeof ring>[number];
    function path(points: Point[]) {
      c.beginPath();
      for (const [x, y] of points) c.lineTo(x, y);
      c.closePath();
    }
    let edge = ring(4, -23);
    path(edge);
    c.shadowColor = "#030611";
    c.shadowBlur = 30 * dpr;
    c.shadowOffsetY = 14 * dpr;
    c.fillStyle = "#180f1a";
    c.fill();
    c.shadowBlur = c.shadowOffsetY = 0;
    function bevel(
      inset: number,
      z: number,
      hue: number,
      sat: number,
      light: number,
    ) {
      const next = ring(inset, z);
      edge.forEach((a, i) => {
        const j = (i + 1) % segments,
          b = edge[j]!;
        const dx = b[0] - a[0],
          dy = b[1] - a[1];
        const lit = (0.8 * dx - 0.6 * dy) / Math.hypot(dx, dy);
        path([a, b, next[j]!, next[i]!]);
        c.fillStyle =
          c.strokeStyle = `hsl(${hue} ${sat}% ${light * (1 + 0.36 * lit)}%)`;
        c.lineWidth = 0.8;
        c.stroke();
        c.fill();
      });
      edge = next;
    }
    bevel(0, -18, 16, 42, 15);
    bevel(0, -8, 13, 52, 24);
    bevel(1, -6, 39, 71, 55);
    bevel(3, -2, 18, 54, 37);
    bevel(8, 1, 21, 51, 45);
    bevel(10, 2, 41, 77, 66);
    bevel(14, 6, 221, 26, 25);
    bevel(23, 6, 218, 27, 20);
    bevel(28, 2, 224, 32, 13);
    bevel(29, 0, 39, 68, 52);
    bevel(30, -5, 175, 54, 12);
    path(edge);
    c.save();
    c.clip();
    c.translate(w / 2, h * 0.44);
    c.scale(w, h);
    const felt = c.createRadialGradient(-0.08, -0.09, 0, 0, 0, 0.52);
    felt.addColorStop(0, "#248777");
    felt.addColorStop(0.68, "#106256");
    felt.addColorStop(1, "#063338");
    c.fillStyle = felt;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
    for (const inset of [43, 47]) {
      path(ring(inset, -5));
      c.strokeStyle = "#ffe4a052";
      c.stroke();
    }
    // Brass diamond sights set into the padded rail.
    const rail = ring(18, 6);
    for (let i = 0; i < segments; i += 2) {
      const [x, y] = rail[i]!;
      c.save();
      c.translate(x, y);
      c.scale(unit, unit * 0.76);
      path([
        [0, -5],
        [3, 0],
        [0, 5],
        [-3, 0],
      ]);
      c.fillStyle = "#efc582";
      c.fill();
      path([
        [0, -5],
        [3, 0],
        [0, 5],
      ]);
      c.fillStyle = "#ac713e";
      c.fill();
      c.restore();
    }
  }).observe(canvas);
}
