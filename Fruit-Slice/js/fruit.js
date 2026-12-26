/* ============================================================================
   Fruit Slice — Fruit Definitions & Canvas 2D Vector Renderer
   12 crisp, lightweight, locally rendered fruits + Special Golden Fruit.
   Zero external image dependencies.
   ============================================================================ */
(function (root) {
  "use strict";

  const NS = (root.FruitSlice = root.FruitSlice || {});

  const FRUITS = [
    { id: "apple", name: "Apple", points: 10, sizeMul: 0.96, juice: "#ef4444", pulp: "#fef3c7", rind: "#b91c1c" },
    { id: "banana", name: "Banana", points: 10, sizeMul: 1.02, juice: "#facc15", pulp: "#fef9c3", rind: "#ca8a04" },
    { id: "orange", name: "Orange", points: 10, sizeMul: 0.98, juice: "#fb923c", pulp: "#fdba74", rind: "#ea580c" },
    { id: "watermelon", name: "Watermelon", points: 20, sizeMul: 1.18, juice: "#fb7185", pulp: "#f43f5e", rind: "#15803d" },
    { id: "pineapple", name: "Pineapple", points: 20, sizeMul: 1.12, juice: "#fde047", pulp: "#fef08a", rind: "#b45309" },
    { id: "strawberry", name: "Strawberry", points: 15, sizeMul: 0.9, juice: "#f43f5e", pulp: "#fda4af", rind: "#be123c" },
    { id: "grapes", name: "Grapes", points: 15, sizeMul: 1.0, juice: "#a855f7", pulp: "#d8b4fe", rind: "#6b21a8" },
    { id: "mango", name: "Mango", points: 15, sizeMul: 1.04, juice: "#fbbf24", pulp: "#fcd34d", rind: "#ea580c" },
    { id: "coconut", name: "Coconut", points: 20, sizeMul: 1.06, juice: "#e2e8f0", pulp: "#ffffff", rind: "#78350f" },
    { id: "kiwi", name: "Kiwi", points: 10, sizeMul: 0.92, juice: "#84cc16", pulp: "#a3e635", rind: "#713f12" },
    { id: "lemon", name: "Lemon", points: 10, sizeMul: 0.94, juice: "#fef08a", pulp: "#fef9c3", rind: "#eab308" },
    { id: "peach", name: "Peach", points: 15, sizeMul: 0.98, juice: "#fdba74", pulp: "#fed7aa", rind: "#e11d48" }
  ];

  const GOLDEN_FRUIT = {
    id: "golden",
    name: "Golden Fruit",
    points: 50,
    sizeMul: 1.08,
    juice: "#fde047",
    pulp: "#fef9c3",
    rind: "#d97706",
    isGolden: true
  };

  function drawGloss(ctx, x, y, rx, ry, rot, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    ctx.fillStyle = `rgba(255,255,255,${alpha == null ? 0.36 : alpha})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawLeaf(ctx, x, y, size, angle, colorA, colorB) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    const grad = ctx.createLinearGradient(0, 0, size, -size * 0.4);
    grad.addColorStop(0, colorA || "#22c55e");
    grad.addColorStop(1, colorB || "#15803d");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(size * 0.45, -size * 0.65, size, -size * 0.12);
    ctx.quadraticCurveTo(size * 0.55, size * 0.35, 0, 0);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = Math.max(1, size * 0.06);
    ctx.beginPath();
    ctx.moveTo(size * 0.08, -size * 0.02);
    ctx.lineTo(size * 0.78, -size * 0.12);
    ctx.stroke();
    ctx.restore();
  }

  function drawStem(ctx, x, y, w, h) {
    ctx.save();
    ctx.strokeStyle = "#713f12";
    ctx.lineWidth = w;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + w * 0.6, y - h * 0.55, x + w * 1.4, y - h);
    ctx.stroke();
    ctx.restore();
  }

  function drawAppleShape(ctx, r, isGolden) {
    const grad = ctx.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.12, 0, 0, r * 1.15);
    if (isGolden) {
      grad.addColorStop(0, "#fffbeb");
      grad.addColorStop(0.28, "#fde047");
      grad.addColorStop(0.7, "#f59e0b");
      grad.addColorStop(1, "#b45309");
    } else {
      grad.addColorStop(0, "#ff8787");
      grad.addColorStop(0.35, "#ef4444");
      grad.addColorStop(0.82, "#b91c1c");
      grad.addColorStop(1, "#7f1d1d");
    }

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.68);
    ctx.bezierCurveTo(r * 0.45, -r * 1.05, r * 1.08, -r * 0.55, r * 0.94, r * 0.2);
    ctx.bezierCurveTo(r * 0.84, r * 0.78, r * 0.38, r * 1.02, 0, r * 0.84);
    ctx.bezierCurveTo(-r * 0.38, r * 1.02, -r * 0.84, r * 0.78, -r * 0.94, r * 0.2);
    ctx.bezierCurveTo(-r * 1.08, -r * 0.55, -r * 0.45, -r * 1.05, 0, -r * 0.68);
    ctx.closePath();
    ctx.fill();

    // Subtle rim shine
    ctx.strokeStyle = isGolden ? "rgba(255, 251, 235, 0.7)" : "rgba(255, 200, 200, 0.28)";
    ctx.lineWidth = Math.max(1.5, r * 0.055);
    ctx.stroke();

    // Top dimple shadow
    ctx.fillStyle = "rgba(0,0,0,0.16)";
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.64, r * 0.22, r * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();

    drawStem(ctx, 0, -r * 0.64, Math.max(2.5, r * 0.11), r * 0.36);
    drawLeaf(ctx, r * 0.05, -r * 0.74, r * 0.55, -0.45, isGolden ? "#fef08a" : "#4ade80", isGolden ? "#d97706" : "#15803d");
    drawGloss(ctx, -r * 0.38, -r * 0.22, r * 0.17, r * 0.32, 0.36, isGolden ? 0.58 : 0.34);

    if (isGolden) {
      // Subtle star crest
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.beginPath();
      const sr = r * 0.2;
      for (let i = 0; i < 8; i++) {
        const rad = i % 2 === 0 ? sr : sr * 0.42;
        const a = (i * Math.PI) / 4 - Math.PI / 2;
        const px = r * 0.26 + Math.cos(a) * rad;
        const py = -r * 0.1 + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawBananaShape(ctx, r) {
    ctx.save();
    ctx.rotate(-0.18);
    const grad = ctx.createLinearGradient(-r * 0.9, -r * 0.5, r * 0.9, r * 0.6);
    grad.addColorStop(0, "#fef08a");
    grad.addColorStop(0.5, "#facc15");
    grad.addColorStop(1, "#ca8a04");

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-r * 0.88, -r * 0.56);
    ctx.bezierCurveTo(-r * 0.3, r * 1.12, r * 0.72, r * 1.06, r * 0.96, -r * 0.32);
    ctx.bezierCurveTo(r * 0.68, r * 0.28, -r * 0.1, r * 0.34, -r * 0.62, -r * 0.72);
    ctx.closePath();
    ctx.fill();

    // Inner ridge
    ctx.strokeStyle = "rgba(255,255,255,0.46)";
    ctx.lineWidth = Math.max(1.8, r * 0.068);
    ctx.beginPath();
    ctx.moveTo(-r * 0.62, -r * 0.44);
    ctx.bezierCurveTo(-r * 0.14, r * 0.56, r * 0.52, r * 0.52, r * 0.8, -r * 0.22);
    ctx.stroke();

    // Subtle longitudinal crease
    ctx.strokeStyle = "rgba(161, 98, 7, 0.32)";
    ctx.lineWidth = Math.max(1.2, r * 0.04);
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, -r * 0.52);
    ctx.bezierCurveTo(-r * 0.18, r * 0.78, r * 0.56, r * 0.72, r * 0.86, -r * 0.26);
    ctx.stroke();

    // Brown tips
    ctx.fillStyle = "#713f12";
    ctx.beginPath();
    ctx.ellipse(-r * 0.76, -r * 0.64, r * 0.13, r * 0.095, 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(r * 0.94, -r * 0.32, r * 0.1, r * 0.075, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawOrangeShape(ctx, r) {
    const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r * 1.05);
    grad.addColorStop(0, "#fed7aa");
    grad.addColorStop(0.28, "#fb923c");
    grad.addColorStop(0.8, "#ea580c");
    grad.addColorStop(1, "#9a3412");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
    ctx.fill();

    // Subtle peel dimples
    ctx.fillStyle = "rgba(154,52,18,0.22)";
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.2;
      const dist = r * (0.48 + (i % 3) * 0.14);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist, r * 0.04, 0, Math.PI * 2);
      ctx.fill();
    }

    drawLeaf(ctx, 0, -r * 0.88, r * 0.48, -0.5, "#4ade80", "#15803d");
    drawGloss(ctx, -r * 0.34, -r * 0.32, r * 0.2, r * 0.14, -0.55, 0.34);
  }

  function drawWatermelonShape(ctx, r) {
    // Rich dark-green striped watermelon
    const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.26, r * 0.12, 0, 0, r * 1.08);
    grad.addColorStop(0, "#4ade80");
    grad.addColorStop(0.45, "#16a34a");
    grad.addColorStop(1, "#14532d");

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.02, r * 0.9, 0, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.clip();

    // Characteristic jagged stripes
    ctx.strokeStyle = "rgba(20, 83, 45, 0.72)";
    ctx.lineWidth = r * 0.15;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * r * 0.36, -r);
      ctx.quadraticCurveTo(i * r * 0.44 + (i % 2 ? 4 : -4), 0, i * r * 0.36, r);
      ctx.stroke();
    }
    ctx.restore();

    drawGloss(ctx, -r * 0.36, -r * 0.3, r * 0.26, r * 0.13, -0.42, 0.28);
  }

  function drawPineappleShape(ctx, r) {
    // Crown leaves at top
    ctx.save();
    ctx.fillStyle = "#16a34a";
    const leaves = [
      { a: -0.55, h: 0.95, w: 0.18 },
      { a: -0.25, h: 1.08, w: 0.2 },
      { a: 0, h: 1.18, w: 0.22 },
      { a: 0.25, h: 1.08, w: 0.2 },
      { a: 0.55, h: 0.95, w: 0.18 }
    ];
    leaves.forEach((lf, idx) => {
      ctx.save();
      ctx.translate(0, -r * 0.45);
      ctx.rotate(lf.a);
      ctx.fillStyle = idx % 2 === 0 ? "#16a34a" : "#22c55e";
      ctx.beginPath();
      ctx.moveTo(-r * lf.w, 0);
      ctx.quadraticCurveTo(0, -r * lf.h * 0.65, 0, -r * lf.h);
      ctx.quadraticCurveTo(0, -r * lf.h * 0.65, r * lf.w, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
    ctx.restore();

    // Body oval
    const grad = ctx.createRadialGradient(-r * 0.22, r * 0.02, r * 0.1, 0, r * 0.16, r * 0.9);
    grad.addColorStop(0, "#fef08a");
    grad.addColorStop(0.45, "#f59e0b");
    grad.addColorStop(1, "#92400e");

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, r * 0.18, r * 0.68, r * 0.78, 0, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.clip();

    // Cross-hatch diamond texture
    ctx.strokeStyle = "rgba(120, 53, 15, 0.45)";
    ctx.lineWidth = Math.max(1.4, r * 0.05);
    const step = r * 0.28;
    for (let d = -r * 1.4; d <= r * 1.4; d += step) {
      ctx.beginPath();
      ctx.moveTo(d - r, -r * 0.7);
      ctx.lineTo(d + r, r * 1.2);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(d + r, -r * 0.7);
      ctx.lineTo(d - r, r * 1.2);
      ctx.stroke();
    }
    ctx.restore();

    drawGloss(ctx, -r * 0.26, -r * 0.04, r * 0.14, r * 0.28, 0.24, 0.28);
  }

  function drawStrawberryShape(ctx, r) {
    const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.2, r * 0.1, 0, r * 0.1, r * 1.05);
    grad.addColorStop(0, "#fda4af");
    grad.addColorStop(0.32, "#f43f5e");
    grad.addColorStop(0.85, "#be123c");
    grad.addColorStop(1, "#881337");

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, r * 0.94);
    ctx.bezierCurveTo(r * 0.68, r * 0.48, r * 0.98, -r * 0.22, r * 0.62, -r * 0.66);
    ctx.quadraticCurveTo(0, -r * 0.85, -r * 0.62, -r * 0.66);
    ctx.bezierCurveTo(-r * 0.98, -r * 0.22, -r * 0.68, r * 0.48, 0, r * 0.94);
    ctx.closePath();
    ctx.fill();

    // Seeds
    ctx.fillStyle = "#fef08a";
    const seedCoords = [
      [-0.36, -0.26], [0, -0.32], [0.36, -0.26],
      [-0.44, 0.06], [-0.15, 0.04], [0.15, 0.04], [0.44, 0.06],
      [-0.25, 0.36], [0.02, 0.38], [0.27, 0.36],
      [-0.08, 0.64], [0.1, 0.64]
    ];
    seedCoords.forEach(([sx, sy]) => {
      ctx.beginPath();
      ctx.ellipse(sx * r, sy * r, r * 0.045, r * 0.072, sx * 0.4, 0, Math.PI * 2);
      ctx.fill();
    });

    // Green leafy cap
    ctx.fillStyle = "#22c55e";
    for (let i = -2; i <= 2; i++) {
      ctx.save();
      ctx.translate(0, -r * 0.66);
      ctx.rotate(i * 0.5);
      ctx.beginPath();
      ctx.ellipse(0, r * 0.14, r * 0.14, r * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    drawStem(ctx, 0, -r * 0.72, Math.max(2, r * 0.08), r * 0.2);
    drawGloss(ctx, -r * 0.28, -r * 0.32, r * 0.14, r * 0.22, 0.35, 0.32);
  }

  function drawGrapesShape(ctx, r) {
    drawStem(ctx, 0, -r * 0.68, Math.max(2.5, r * 0.1), r * 0.28);
    drawLeaf(ctx, r * 0.04, -r * 0.78, r * 0.48, -0.35, "#4ade80", "#15803d");

    const berries = [
      [-0.36, -0.38], [0, -0.4], [0.36, -0.38],
      [-0.5, -0.06], [-0.18, -0.08], [0.18, -0.08], [0.5, -0.06],
      [-0.34, 0.26], [0, 0.24], [0.34, 0.26],
      [-0.18, 0.56], [0.18, 0.56],
      [0, 0.8]
    ];
    const br = r * 0.24;
    berries.forEach(([bx, by]) => {
      const cx = bx * r;
      const cy = by * r;
      const g = ctx.createRadialGradient(cx - br * 0.32, cy - br * 0.34, br * 0.1, cx, cy, br * 1.1);
      g.addColorStop(0, "#e9d5ff");
      g.addColorStop(0.32, "#a855f7");
      g.addColorStop(0.85, "#6b21a8");
      g.addColorStop(1, "#3b0764");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, br, 0, Math.PI * 2);
      ctx.fill();
      drawGloss(ctx, cx - br * 0.32, cy - br * 0.32, br * 0.25, br * 0.16, -0.5, 0.4);
    });
  }

  function drawMangoShape(ctx, r) {
    ctx.save();
    ctx.rotate(-0.28);
    const grad = ctx.createRadialGradient(-r * 0.24, -r * 0.26, r * 0.1, 0, 0.08 * r, r * 1.12);
    grad.addColorStop(0, "#fef08a");
    grad.addColorStop(0.4, "#fbbf24");
    grad.addColorStop(0.78, "#f97316");
    grad.addColorStop(1, "#dc2626");

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.9);
    ctx.bezierCurveTo(r * 0.72, -r * 0.82, r * 0.96, r * 0.08, r * 0.42, r * 0.8);
    ctx.bezierCurveTo(r * 0.02, r * 1.05, -r * 0.65, r * 0.82, -r * 0.74, r * 0.14);
    ctx.bezierCurveTo(-r * 0.84, -r * 0.56, -r * 0.42, -r * 0.95, 0, -r * 0.9);
    ctx.closePath();
    ctx.fill();

    drawLeaf(ctx, r * 0.04, -r * 0.86, r * 0.54, -0.25, "#4ade80", "#15803d");
    drawGloss(ctx, -r * 0.3, -r * 0.28, r * 0.18, r * 0.34, 0.28, 0.32);
    ctx.restore();
  }

  function drawCoconutShape(ctx, r) {
    const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.28, r * 0.12, 0, 0, r * 1.04);
    grad.addColorStop(0, "#b45309");
    grad.addColorStop(0.45, "#78350f");
    grad.addColorStop(1, "#451a03");

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
    ctx.fill();

    // Fibrous shell ridges
    ctx.strokeStyle = "rgba(255, 228, 196, 0.14)";
    ctx.lineWidth = Math.max(1.2, r * 0.04);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.22, Math.sin(a) * r * 0.22, r * 0.6, a - 0.55, a + 0.55);
      ctx.stroke();
    }

    // Natural coconut pores clustered subtly near the top
    [
      [-0.17, -0.34],
      [0.14, -0.36],
      [-0.02, -0.15]
    ].forEach(([ex, ey]) => {
      ctx.fillStyle = "rgba(41, 21, 7, 0.78)";
      ctx.beginPath();
      ctx.ellipse(ex * r, ey * r, r * 0.09, r * 0.068, ex * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(180, 120, 60, 0.35)";
      ctx.lineWidth = Math.max(1, r * 0.03);
      ctx.stroke();
    });

    // Subtle white inner-milk crescent shine peeking at bottom edge? No, clean shell highlight
    drawGloss(ctx, -r * 0.36, -r * 0.34, r * 0.22, r * 0.12, -0.5, 0.2);
  }

  function drawKiwiShape(ctx, r) {
    // Classic inviting sliced-front kiwi medallion so it's instantly recognizable
    const rimGrad = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.2, 0, 0, r * 1.0);
    rimGrad.addColorStop(0, "#a16207");
    rimGrad.addColorStop(1, "#5c3409");
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.94, r * 0.86, 0, 0, Math.PI * 2);
    ctx.fill();

    // Vibrant green kiwi flesh
    const fleshGrad = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r * 0.82);
    fleshGrad.addColorStop(0, "#bef264");
    fleshGrad.addColorStop(0.55, "#84cc16");
    fleshGrad.addColorStop(1, "#4d7c0f");
    ctx.fillStyle = fleshGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.82, r * 0.75, 0, 0, Math.PI * 2);
    ctx.fill();

    // Radial pale veins
    ctx.strokeStyle = "rgba(236, 252, 203, 0.38)";
    ctx.lineWidth = Math.max(1.1, r * 0.032);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.18);
      ctx.lineTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.65);
      ctx.stroke();
    }

    // Creamy core
    ctx.fillStyle = "#ecfccb";
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.26, r * 0.23, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ring of tiny black kiwi seeds
    ctx.fillStyle = "#1c1917";
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      ctx.save();
      ctx.translate(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.38);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.055, r * 0.03, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawGloss(ctx, -r * 0.28, -r * 0.28, r * 0.22, r * 0.12, -0.5, 0.24);
  }

  function drawLemonShape(ctx, r) {
    ctx.save();
    ctx.rotate(-0.25);
    const grad = ctx.createRadialGradient(-r * 0.26, -r * 0.28, r * 0.1, 0, 0, r * 1.12);
    grad.addColorStop(0, "#fef9c3");
    grad.addColorStop(0.4, "#fde047");
    grad.addColorStop(0.88, "#eab308");
    grad.addColorStop(1, "#a16207");

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-r * 1.04, 0);
    ctx.bezierCurveTo(-r * 0.72, -r * 0.78, r * 0.72, -r * 0.78, r * 1.04, 0);
    ctx.bezierCurveTo(r * 0.72, r * 0.78, -r * 0.72, r * 0.78, -r * 1.04, 0);
    ctx.closePath();
    ctx.fill();

    drawLeaf(ctx, r * 0.55, -r * 0.35, r * 0.42, -0.7, "#4ade80", "#15803d");
    drawGloss(ctx, -r * 0.22, -r * 0.28, r * 0.28, r * 0.11, -0.15, 0.44);
    ctx.restore();
  }

  function drawPeachShape(ctx, r) {
    const grad = ctx.createRadialGradient(-r * 0.28, -r * 0.26, r * 0.1, 0, 0, r * 1.05);
    grad.addColorStop(0, "#ffedd5");
    grad.addColorStop(0.32, "#fdba74");
    grad.addColorStop(0.7, "#fb7185");
    grad.addColorStop(1, "#e11d48");

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.68);
    ctx.bezierCurveTo(r * 0.52, -r * 1.0, r * 1.02, -r * 0.45, r * 0.9, r * 0.2);
    ctx.bezierCurveTo(r * 0.8, r * 0.72, r * 0.22, r * 0.98, 0, r * 0.94);
    ctx.bezierCurveTo(-r * 0.22, r * 0.98, -r * 0.8, r * 0.72, -r * 0.9, r * 0.2);
    ctx.bezierCurveTo(-r * 1.02, -r * 0.45, -r * 0.52, -r * 1.0, 0, -r * 0.68);
    ctx.closePath();
    ctx.fill();

    // Soft peach crease
    ctx.strokeStyle = "rgba(190,18,60,0.3)";
    ctx.lineWidth = Math.max(1.4, r * 0.05);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.66);
    ctx.quadraticCurveTo(r * 0.18, r * 0.04, 0, r * 0.88);
    ctx.stroke();

    drawLeaf(ctx, 0.04 * r, -r * 0.74, r * 0.52, -0.5, "#4ade80", "#15803d");
    drawGloss(ctx, -r * 0.36, -r * 0.24, r * 0.16, r * 0.26, 0.35, 0.34);
  }

  function drawWholeFruit(ctx, fruitDef, r) {
    switch (fruitDef.id) {
      case "apple": drawAppleShape(ctx, r, false); break;
      case "golden": drawAppleShape(ctx, r, true); break;
      case "banana": drawBananaShape(ctx, r); break;
      case "orange": drawOrangeShape(ctx, r); break;
      case "watermelon": drawWatermelonShape(ctx, r); break;
      case "pineapple": drawPineappleShape(ctx, r); break;
      case "strawberry": drawStrawberryShape(ctx, r); break;
      case "grapes": drawGrapesShape(ctx, r); break;
      case "mango": drawMangoShape(ctx, r); break;
      case "coconut": drawCoconutShape(ctx, r); break;
      case "kiwi": drawKiwiShape(ctx, r); break;
      case "lemon": drawLemonShape(ctx, r); break;
      case "peach": drawPeachShape(ctx, r); break;
      default: drawOrangeShape(ctx, r); break;
    }
  }

  function drawCutCrossSection(ctx, fruitDef, r) {
    // Draws a crisp cross-section ellipse along the horizontal cut edge (y = 0)
    const h = r * 0.26;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.9, h, 0, 0, Math.PI * 2);
    ctx.fillStyle = fruitDef.rind;
    ctx.fill();

    if (fruitDef.id === "watermelon") {
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.8, h * 0.82, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#dcfce7";
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.72, h * 0.68, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#fb7185";
      ctx.fill();
      ctx.fillStyle = "#1f2937";
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.arc(i * r * 0.16, (i % 2) * h * 0.14, r * 0.04, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (fruitDef.id === "kiwi") {
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.82, h * 0.82, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#84cc16";
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.3, h * 0.35, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#ecfccb";
      ctx.fill();
      ctx.fillStyle = "#1f2937";
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.45, Math.sin(a) * h * 0.48, r * 0.032, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (fruitDef.id === "orange" || fruitDef.id === "lemon") {
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.82, h * 0.8, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#fffbeb";
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.74, h * 0.68, 0, 0, Math.PI * 2);
      ctx.fillStyle = fruitDef.pulp;
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = Math.max(1.2, r * 0.04);
      ctx.beginPath();
      ctx.moveTo(-r * 0.74, 0);
      ctx.lineTo(r * 0.74, 0);
      ctx.moveTo(0, -h * 0.68);
      ctx.lineTo(0, h * 0.68);
      ctx.stroke();
    } else if (fruitDef.id === "coconut") {
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.78, h * 0.78, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.56, h * 0.54, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#e2e8f0";
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.8, h * 0.76, 0, 0, Math.PI * 2);
      ctx.fillStyle = fruitDef.pulp;
      ctx.fill();
      if (fruitDef.id === "apple" || fruitDef.id === "golden") {
        ctx.fillStyle = fruitDef.isGolden ? "#b45309" : "#713f12";
        ctx.beginPath();
        ctx.ellipse(-r * 0.12, 0, r * 0.06, h * 0.25, 0, 0, Math.PI * 2);
        ctx.ellipse(r * 0.12, 0, r * 0.06, h * 0.25, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function renderFruit(ctx, entity, timeSec) {
    const r = entity.radius;
    ctx.save();
    ctx.translate(entity.x, entity.y);

    // Subtle soft drop shadow for depth
    ctx.save();
    ctx.translate(4, 10);
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Special Golden Fruit soft pulsing halo & orbiting sparkles
    if (entity.def.isGolden) {
      const pulse = 0.88 + Math.sin(timeSec * 5 + entity.phase) * 0.12;
      const halo = ctx.createRadialGradient(0, 0, r * 0.45, 0, 0, r * 1.65 * pulse);
      halo.addColorStop(0, "rgba(254, 240, 138, 0.55)");
      halo.addColorStop(0.55, "rgba(251, 191, 36, 0.2)");
      halo.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.65 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Gentle sparkles
      for (let i = 0; i < 3; i++) {
        const a = timeSec * 2.2 + (i * Math.PI * 2) / 3 + entity.phase;
        const sx = Math.cos(a) * r * 1.24;
        const sy = Math.sin(a) * r * 1.14;
        const sr = r * 0.12 * (0.7 + 0.3 * Math.sin(timeSec * 6 + i));
        ctx.fillStyle = "#fef9c3";
        ctx.beginPath();
        ctx.moveTo(sx, sy - sr);
        ctx.lineTo(sx + sr * 0.32, sy - sr * 0.32);
        ctx.lineTo(sx + sr, sy);
        ctx.lineTo(sx + sr * 0.32, sy + sr * 0.32);
        ctx.lineTo(sx, sy + sr);
        ctx.lineTo(sx - sr * 0.32, sy + sr * 0.32);
        ctx.lineTo(sx - sr, sy);
        ctx.lineTo(sx - sr * 0.32, sy - sr * 0.32);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.rotate(entity.rotation);
    drawWholeFruit(ctx, entity.def, r);
    ctx.restore();
  }

  function renderHalf(ctx, half) {
    const r = half.radius;
    ctx.save();
    ctx.translate(half.x, half.y);
    ctx.globalAlpha = Math.max(0, Math.min(1, half.alpha));
    ctx.rotate(half.cutAngle);

    // Clip cleanly to upper or lower half along the swipe line
    ctx.save();
    ctx.beginPath();
    if (half.side < 0) {
      ctx.rect(-r * 1.8, -r * 1.8, r * 3.6, r * 1.8);
    } else {
      ctx.rect(-r * 1.8, 0, r * 3.6, r * 1.8);
    }
    ctx.clip();

    ctx.rotate(half.localRot);
    drawWholeFruit(ctx, half.def, r);
    ctx.restore();

    // Inner juicy cross-section reveal
    drawCutCrossSection(ctx, half.def, r);
    ctx.restore();
  }

  NS.fruits = {
    LIST: FRUITS,
    GOLDEN: GOLDEN_FRUIT,
    renderFruit,
    renderHalf
  };
})(window);
