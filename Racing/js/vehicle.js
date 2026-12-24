/* ============================================================================
   Racing – Ultimate Vehicle Adventure — Vehicle Renderer
   Crisp multi-layered procedural vector rendering for all 12 vehicles:
   - Rear 3/4 chase camera view (dynamic steering, lean, brake lights,
     wheel spin, ambulance siren lights, articulated trolley swing!)
   - 3D-style showroom preview canvas for Vehicle Selection screen
   ============================================================================ */
(function (global) {
  "use strict";

  function roundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function drawTire(ctx, x, y, w, h, spin, rimColor) {
    ctx.save();
    roundRect(ctx, x, y, w, h, Math.min(6, w * 0.28));
    ctx.fillStyle = "#111827";
    ctx.fill();
    ctx.strokeStyle = "#020617";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Animated tread bars
    ctx.save();
    ctx.beginPath();
    roundRect(ctx, x + 2, y + 2, w - 4, h - 4, 3);
    ctx.clip();
    ctx.fillStyle = "#334155";
    const step = 7;
    const offset = ((spin * 18) % step + step) % step;
    for (let ty = y - step + offset; ty < y + h + step; ty += step) {
      ctx.fillRect(x + 2, ty, w - 4, 2.5);
    }
    ctx.restore();

    if (rimColor) {
      ctx.fillStyle = rimColor;
      ctx.fillRect(x + w * 0.2, y + h * 0.15, w * 0.12, h * 0.7);
    }
    ctx.restore();
  }

  function drawTaillight(ctx, x, y, w, h, braking) {
    ctx.save();
    roundRect(ctx, x, y, w, h, 3);
    ctx.fillStyle = braking ? "#ff2222" : "#991b1b";
    ctx.fill();
    if (braking) {
      ctx.shadowColor = "#ff3333";
      ctx.shadowBlur = 14;
      ctx.fillStyle = "#fecaca";
      roundRect(ctx, x + 2, y + 2, Math.max(2, w - 4), Math.max(2, h - 4), 2);
      ctx.fill();
    } else {
      ctx.fillStyle = "#ef4444";
      roundRect(ctx, x + 2, y + 2, Math.max(2, w - 4), Math.max(2, h - 4), 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawExhaustSmoke(ctx, x, y, time, intensity) {
    if (intensity <= 0.1) return;
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const p = ((time * 3.5 + i * 0.33) % 1);
      const r = 3 + p * 8 * intensity;
      ctx.globalAlpha = (1 - p) * 0.38 * intensity;
      ctx.fillStyle = "#e2e8f0";
      ctx.beginPath();
      ctx.arc(x + Math.sin(time * 8 + i) * 3, y - p * 16, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Draw rear chase-camera view of a vehicle centered at (cx, bottomY).
   * state: { steer, braking, throttle, speed, wheelSpin, bounceY, time, trailerAngle, isPlayer, hitFlash }
   */
  function drawChaseVehicle(ctx, vehicle, cx, bottomY, scale, state) {
    const s = scale;
    const st = state || {};
    const steer = st.steer || 0;
    const braking = Boolean(st.braking);
    const throttle = st.throttle || 0;
    const spin = st.wheelSpin || 0;
    const bounce = (st.bounceY || 0) * s;
    const time = st.time || 0;
    const c = vehicle.colors;

    ctx.save();
    ctx.translate(cx, bottomY + bounce);

    // Contact shadow
    const shadowW = (vehicle.id.includes("bike") || vehicle.id === "bicycle" ? 26 : 58) * s;
    const shadowH = 12 * s;
    ctx.save();
    ctx.translate(0, -bounce * 0.6);
    ctx.fillStyle = "rgba(15, 23, 42, 0.42)";
    ctx.beginPath();
    ctx.ellipse(0, 0, shadowW, shadowH, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Subtle body roll/lean on steering
    const leanAngle = steer * (vehicle.leanFactor || 0.2) * 0.26;
    ctx.rotate(leanAngle);
    ctx.scale(s, s);

    if (st.hitFlash > 0) {
      ctx.shadowColor = "#ef4444";
      ctx.shadowBlur = 18;
    }

    switch (vehicle.id) {
      case "bicycle":
        drawBicycle(ctx, c, steer, spin, time, braking);
        break;
      case "motorcycle":
        drawMotorcycle(ctx, c, steer, spin, time, braking, false);
        break;
      case "sports-bike":
        drawMotorcycle(ctx, c, steer, spin, time, braking, true);
        break;
      case "sports-car":
        drawSportsCar(ctx, c, steer, spin, time, braking, throttle);
        break;
      case "suv":
        drawSUV(ctx, c, steer, spin, time, braking);
        break;
      case "truck":
        drawTruck(ctx, c, steer, spin, time, braking, throttle);
        break;
      case "ambulance":
        drawAmbulance(ctx, c, steer, spin, time, braking);
        break;
      case "tractor":
        drawTractor(ctx, c, steer, spin, time, braking, throttle);
        break;
      case "tractor-trolley":
        drawTractorWithTrolley(ctx, c, steer, spin, time, braking, throttle, st.trailerAngle || 0);
        break;
      case "jcb":
        drawJCB(ctx, c, steer, spin, time, braking, throttle);
        break;
      case "bus":
        drawBus(ctx, c, steer, spin, time, braking);
        break;
      case "car":
      default:
        drawSedanCar(ctx, c, steer, spin, time, braking, throttle);
        break;
    }

    ctx.restore();
  }

  function drawBicycle(ctx, c, steer, spin, time, braking) {
    // Rear wheel
    drawTire(ctx, -6, -42, 12, 42, spin, "#cbd5e1");
    // Rear mudguard
    ctx.strokeStyle = c.secondary;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -28, 16, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    // Frame stays
    ctx.strokeStyle = c.primary;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-7, -22);
    ctx.lineTo(0, -54);
    ctx.lineTo(7, -22);
    ctx.stroke();

    // Handlebar slightly turning
    const hx = steer * 7;
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-24 + hx, -72);
    ctx.quadraticCurveTo(hx, -78, 24 + hx, -72);
    ctx.stroke();

    // Grips
    ctx.fillStyle = c.accent;
    roundRect(ctx, -28 + hx, -75, 8, 6, 3);
    ctx.fill();
    roundRect(ctx, 20 + hx, -75, 8, 6, 3);
    ctx.fill();

    // Seat
    roundRect(ctx, -9, -60, 18, 8, 4);
    ctx.fillStyle = "#1e293b";
    ctx.fill();

    // Rear red reflector / tail light
    drawTaillight(ctx, -4, -46, 8, 6, braking);

    // Rider (fun pedaling animation)
    const pedal = Math.sin(spin * 2.5) * 4;
    // Legs
    ctx.fillStyle = "#1e3a8a";
    roundRect(ctx, -14, -52 + pedal, 9, 24, 4);
    ctx.fill();
    roundRect(ctx, 5, -52 - pedal, 9, 24, 4);
    ctx.fill();
    // Torso jacket
    roundRect(ctx, -17, -86, 34, 36, 10);
    ctx.fillStyle = c.primary;
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.stroke();
    // Arms to handlebar
    ctx.strokeStyle = c.primary;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-14, -80);
    ctx.lineTo(-22 + hx, -72);
    ctx.moveTo(14, -80);
    ctx.lineTo(22 + hx, -72);
    ctx.stroke();
    // Backpack accent
    roundRect(ctx, -10, -82, 20, 22, 5);
    ctx.fillStyle = c.accent;
    ctx.fill();
    // Helmet
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.arc(0, -100, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.stroke();
    // Helmet vent stripes
    ctx.fillStyle = c.secondary;
    ctx.fillRect(-3, -112, 6, 16);
  }

  function drawMotorcycle(ctx, c, steer, spin, time, braking, isSport) {
    const tireW = isSport ? 22 : 17;
    drawTire(ctx, -tireW / 2, -38, tireW, 38, spin, "#94a3b8");

    // Exhaust pipes
    ctx.fillStyle = "#64748b";
    roundRect(ctx, -20, -34, 8, 22, 3);
    ctx.fill();
    if (isSport) {
      roundRect(ctx, 12, -34, 8, 22, 3);
      ctx.fill();
    }

    // Swingarm & license plate
    ctx.fillStyle = "#1e293b";
    roundRect(ctx, -8, -46, 16, 12, 2);
    ctx.fill();
    ctx.fillStyle = "#fef08a";
    ctx.fillRect(-6, -42, 12, 7);

    // Tail fairing
    ctx.fillStyle = c.primary;
    ctx.beginPath();
    ctx.moveTo(-22, -46);
    ctx.lineTo(-14, -66);
    ctx.lineTo(14, -66);
    ctx.lineTo(22, -46);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = c.secondary;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Tail light
    drawTaillight(ctx, -11, -59, 22, 8, braking);

    // Turn signals
    ctx.fillStyle = "#fb923c";
    ctx.beginPath();
    ctx.arc(-18, -52, 3, 0, Math.PI * 2);
    ctx.arc(18, -52, 3, 0, Math.PI * 2);
    ctx.fill();

    // Handlebars
    const hx = steer * 8;
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-28 + hx, -72);
    ctx.lineTo(28 + hx, -72);
    ctx.stroke();

    // Mirrors
    ctx.fillStyle = "#0f172a";
    roundRect(ctx, -35 + hx, -82, 9, 6, 2);
    ctx.fill();
    roundRect(ctx, 26 + hx, -82, 9, 6, 2);
    ctx.fill();

    // Rider
    const crouch = isSport ? 10 : 0;
    // Boots/legs
    ctx.fillStyle = "#0f172a";
    roundRect(ctx, -20, -54, 11, 24, 4);
    ctx.fill();
    roundRect(ctx, 9, -54, 11, 24, 4);
    ctx.fill();

    // Racing suit torso
    ctx.fillStyle = isSport ? c.primary : "#1e293b";
    roundRect(ctx, -18, -90 + crouch, 36, 38 - crouch * 0.4, 10);
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.stroke();
    // Suit shoulder pads / stripe
    ctx.fillStyle = c.accent;
    ctx.fillRect(-5, -88 + crouch, 10, 30);

    // Helmet
    ctx.fillStyle = isSport ? c.accent : "#f8fafc";
    ctx.beginPath();
    ctx.arc(0, -101 + crouch, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = c.primary;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Racing stripe on helmet
    ctx.fillStyle = c.primary;
    ctx.fillRect(-3, -114 + crouch, 6, 18);

    // Sport windshield peak
    if (isSport) {
      ctx.fillStyle = "rgba(186, 230, 253, 0.55)";
      ctx.beginPath();
      ctx.arc(0, -82, 16, Math.PI, 0);
      ctx.fill();
    }
  }

  function drawSedanCar(ctx, c, steer, spin, time, braking, throttle) {
    // Tires
    drawTire(ctx, -50, -28, 18, 28, spin, "#94a3b8");
    drawTire(ctx, 32, -28, 18, 28, spin, "#94a3b8");

    // Exhaust
    drawExhaustSmoke(ctx, -26, -6, time, throttle * 0.7);
    ctx.fillStyle = "#64748b";
    ctx.beginPath();
    ctx.arc(-26, -8, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Lower bumper
    roundRect(ctx, -52, -22, 104, 16, 6);
    ctx.fillStyle = c.secondary;
    ctx.fill();

    // Main body
    ctx.fillStyle = c.primary;
    ctx.beginPath();
    ctx.moveTo(-51, -18);
    ctx.lineTo(-47, -46);
    ctx.lineTo(47, -46);
    ctx.lineTo(51, -18);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Cabin / roof
    ctx.fillStyle = c.primary;
    ctx.beginPath();
    ctx.moveTo(-40, -46);
    ctx.lineTo(-30, -74);
    ctx.lineTo(30, -74);
    ctx.lineTo(40, -46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Rear window
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.moveTo(-34, -48);
    ctx.lineTo(-26, -70);
    ctx.lineTo(26, -70);
    ctx.lineTo(34, -48);
    ctx.closePath();
    ctx.fill();
    // Window sky reflection
    ctx.fillStyle = "rgba(125, 211, 252, 0.35)";
    ctx.beginPath();
    ctx.moveTo(-26, -50);
    ctx.lineTo(-19, -68);
    ctx.lineTo(4, -68);
    ctx.lineTo(-4, -50);
    ctx.closePath();
    ctx.fill();

    // Side mirrors
    ctx.fillStyle = c.primary;
    roundRect(ctx, -54, -48, 10, 7, 3);
    ctx.fill();
    roundRect(ctx, 44, -48, 10, 7, 3);
    ctx.fill();

    // Trunk highlight
    ctx.fillStyle = "rgba(255,255,255,0.2)";
    ctx.fillRect(-40, -44, 80, 4);

    // Tail lights
    drawTaillight(ctx, -45, -36, 22, 10, braking);
    drawTaillight(ctx, 23, -36, 22, 10, braking);

    // Plate
    roundRect(ctx, -14, -34, 28, 10, 2);
    ctx.fillStyle = "#f8fafc";
    ctx.fill();
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawSportsCar(ctx, c, steer, spin, time, braking, throttle) {
    // Wide slick tires
    drawTire(ctx, -58, -26, 22, 26, spin, "#facc15");
    drawTire(ctx, 36, -26, 22, 26, spin, "#facc15");

    // Twin exhaust flame/smoke
    drawExhaustSmoke(ctx, -20, -4, time, throttle);
    drawExhaustSmoke(ctx, 20, -4, time, throttle);

    // Low aerodynamic body
    ctx.fillStyle = c.primary;
    ctx.beginPath();
    ctx.moveTo(-60, -10);
    ctx.lineTo(-56, -38);
    ctx.lineTo(56, -38);
    ctx.lineTo(60, -10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#7f1d1d";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Racing stripes
    ctx.fillStyle = c.accent;
    ctx.fillRect(-12, -38, 9, 28);
    ctx.fillRect(3, -38, 9, 28);

    // Low sleek canopy
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.moveTo(-42, -38);
    ctx.lineTo(-28, -60);
    ctx.lineTo(28, -60);
    ctx.lineTo(42, -38);
    ctx.closePath();
    ctx.fill();
    // Glass sheen
    ctx.fillStyle = "rgba(56, 189, 248, 0.35)";
    ctx.beginPath();
    ctx.moveTo(-30, -40);
    ctx.lineTo(-21, -56);
    ctx.lineTo(6, -56);
    ctx.lineTo(-6, -40);
    ctx.closePath();
    ctx.fill();

    // Rear GT wing spoiler
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(-36, -46, 6, 10);
    ctx.fillRect(30, -46, 6, 10);
    roundRect(ctx, -56, -54, 112, 9, 3);
    ctx.fillStyle = "#1e293b";
    ctx.fill();
    ctx.fillStyle = c.primary;
    ctx.fillRect(-56, -54, 4, 14);
    ctx.fillRect(52, -54, 4, 14);

    // Diffuser
    roundRect(ctx, -38, -16, 76, 12, 3);
    ctx.fillStyle = "#0f172a";
    ctx.fill();
    ctx.fillStyle = "#94a3b8";
    ctx.beginPath();
    ctx.arc(-20, -10, 4.5, 0, Math.PI * 2);
    ctx.arc(20, -10, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Aggressive quad tail lights
    drawTaillight(ctx, -51, -30, 16, 9, braking);
    drawTaillight(ctx, -33, -30, 10, 9, braking);
    drawTaillight(ctx, 23, -30, 10, 9, braking);
    drawTaillight(ctx, 35, -30, 16, 9, braking);
  }

  function drawSUV(ctx, c, steer, spin, time, braking) {
    // Chunky off-road tires
    drawTire(ctx, -54, -34, 21, 34, spin, "#cbd5e1");
    drawTire(ctx, 33, -34, 21, 34, spin, "#cbd5e1");

    // Skid plate
    roundRect(ctx, -40, -16, 80, 10, 3);
    ctx.fillStyle = "#64748b";
    ctx.fill();

    // Boxy tall body
    roundRect(ctx, -54, -56, 108, 42, 7);
    ctx.fillStyle = c.primary;
    ctx.fill();
    ctx.strokeStyle = c.secondary;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Upper cabin
    roundRect(ctx, -48, -90, 96, 38, 8);
    ctx.fillStyle = c.primary;
    ctx.fill();
    ctx.stroke();

    // Roof rack
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-42, -94);
    ctx.lineTo(42, -94);
    ctx.stroke();
    ctx.fillRect(-36, -94, 4, 6);
    ctx.fillRect(32, -94, 4, 6);

    // Rear window
    roundRect(ctx, -40, -84, 80, 26, 4);
    ctx.fillStyle = "#0f172a";
    ctx.fill();
    ctx.fillStyle = "rgba(186, 230, 253, 0.28)";
    ctx.fillRect(-34, -81, 24, 20);

    // Spare wheel on tailgate
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(0, -40, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = c.secondary;
    ctx.beginPath();
    ctx.arc(0, -40, 10, 0, Math.PI * 2);
    ctx.fill();

    // Tall tail lights
    drawTaillight(ctx, -50, -52, 12, 24, braking);
    drawTaillight(ctx, 38, -52, 12, 24, braking);
  }

  function drawTruck(ctx, c, steer, spin, time, braking, throttle) {
    // Dual heavy tires
    drawTire(ctx, -64, -36, 26, 36, spin, "#94a3b8");
    drawTire(ctx, 38, -36, 26, 36, spin, "#94a3b8");

    // Diesel stack smoke
    drawExhaustSmoke(ctx, -58, -116, time, throttle * 0.9);
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(-61, -116, 6, 48);

    // Underbody chassis
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(-58, -30, 116, 16);

    // Massive cargo container
    roundRect(ctx, -60, -124, 120, 96, 5);
    ctx.fillStyle = "#e2e8f0";
    ctx.fill();
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Corrugated vertical ribs
    ctx.fillStyle = "#cbd5e1";
    for (let x = -48; x <= 48; x += 16) {
      ctx.fillRect(x, -118, 4, 84);
    }

    // Center accent stripe & hazard chevron
    ctx.fillStyle = c.accent;
    ctx.fillRect(-58, -42, 116, 12);
    ctx.fillStyle = "#1e293b";
    for (let x = -54; x < 54; x += 20) {
      ctx.fillRect(x, -42, 10, 12);
    }

    // Top marker lights
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(-50, -118, 3, 0, Math.PI * 2);
    ctx.arc(0, -118, 3, 0, Math.PI * 2);
    ctx.arc(50, -118, 3, 0, Math.PI * 2);
    ctx.fill();

    // Rear bumper & tail lights
    roundRect(ctx, -62, -26, 124, 14, 3);
    ctx.fillStyle = c.primary;
    ctx.fill();
    drawTaillight(ctx, -56, -23, 20, 8, braking);
    drawTaillight(ctx, 36, -23, 20, 8, braking);
  }

  function drawAmbulance(ctx, c, steer, spin, time, braking) {
    drawTire(ctx, -54, -32, 20, 32, spin, "#cbd5e1");
    drawTire(ctx, 34, -32, 20, 32, spin, "#cbd5e1");

    // Boxy white medical body
    roundRect(ctx, -54, -104, 108, 84, 7);
    ctx.fillStyle = c.primary;
    ctx.fill();
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Red horizontal stripe
    ctx.fillStyle = c.accent;
    ctx.fillRect(-53, -54, 106, 11);

    // Rear door seam
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -98);
    ctx.lineTo(0, -22);
    ctx.stroke();

    // Rear windows
    roundRect(ctx, -40, -92, 32, 24, 4);
    ctx.fillStyle = "#1e293b";
    ctx.fill();
    roundRect(ctx, 8, -92, 32, 24, 4);
    ctx.fill();

    // Medical red cross
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(-6, -41, 12, 24);
    ctx.fillRect(-12, -35, 24, 12);

    // Flashing emergency lightbar!
    const flash = Math.floor(time * 9) % 2 === 0;
    roundRect(ctx, -38, -114, 76, 10, 4);
    ctx.fillStyle = "#1e293b";
    ctx.fill();
    ctx.save();
    ctx.fillStyle = flash ? "#ff2222" : "#7f1d1d";
    if (flash) {
      ctx.shadowColor = "#ff2222";
      ctx.shadowBlur = 16;
    }
    roundRect(ctx, -36, -113, 28, 8, 3);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.fillStyle = !flash ? "#3b82f6" : "#1e3a8a";
    if (!flash) {
      ctx.shadowColor = "#3b82f6";
      ctx.shadowBlur = 16;
    }
    roundRect(ctx, 8, -113, 28, 8, 3);
    ctx.fill();
    ctx.restore();

    // Rear bumper & tail lights
    roundRect(ctx, -56, -24, 112, 11, 3);
    ctx.fillStyle = "#64748b";
    ctx.fill();
    drawTaillight(ctx, -50, -34, 14, 12, braking);
    drawTaillight(ctx, 36, -34, 14, 12, braking);
  }

  function drawTractor(ctx, c, steer, spin, time, braking, throttle) {
    // Huge deep-lug rear tractor tires
    drawTire(ctx, -56, -54, 24, 54, spin, c.accent);
    drawTire(ctx, 32, -54, 24, 54, spin, c.accent);

    // Side fenders
    ctx.fillStyle = c.primary;
    roundRect(ctx, -54, -64, 26, 16, 6);
    ctx.fill();
    roundRect(ctx, 28, -64, 26, 16, 6);
    ctx.fill();
    ctx.strokeStyle = c.secondary;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Axle / hitch bar
    ctx.fillStyle = "#1f2937";
    ctx.fillRect(-32, -26, 64, 14);
    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    ctx.arc(0, -18, 6, 0, Math.PI * 2);
    ctx.fill();

    // Engine & tall cab
    roundRect(ctx, -30, -58, 60, 32, 6);
    ctx.fillStyle = c.primary;
    ctx.fill();

    // Cab pillars & glass
    roundRect(ctx, -32, -104, 64, 48, 6);
    ctx.fillStyle = "rgba(186, 230, 253, 0.35)";
    ctx.fill();
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = 5;
    ctx.stroke();

    // Cab roof
    roundRect(ctx, -36, -110, 72, 10, 4);
    ctx.fillStyle = c.primary;
    ctx.fill();
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Exhaust stack
    drawExhaustSmoke(ctx, -22, -116, time, throttle * 1.1);
    ctx.fillStyle = "#334155";
    ctx.fillRect(-25, -116, 6, 46);

    // Rotating amber beacon
    ctx.fillStyle = Math.floor(time * 6) % 2 === 0 ? "#fbbf24" : "#b45309";
    ctx.beginPath();
    ctx.arc(0, -115, 5, 0, Math.PI * 2);
    ctx.fill();

    // Fender tail lights
    drawTaillight(ctx, -48, -60, 12, 8, braking);
    drawTaillight(ctx, 36, -60, 12, 8, braking);
  }

  function drawTractorWithTrolley(ctx, c, steer, spin, time, braking, throttle, trailerAngle) {
    // Draw tractor ahead slightly smaller & shifted by inverse trailer articulation
    ctx.save();
    ctx.translate(-trailerAngle * 28, -18);
    ctx.scale(0.84, 0.84);
    drawTractor(ctx, c, steer, spin, time, braking, throttle);
    ctx.restore();

    // Draw hitch bar connecting trolley to tractor
    ctx.strokeStyle = "#1f2937";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(-trailerAngle * 22, -28);
    ctx.stroke();

    // Draw rear heavy articulated cargo trolley
    ctx.save();
    ctx.translate(trailerAngle * 10, 4);
    drawTire(ctx, -56, -34, 20, 34, spin, "#cbd5e1");
    drawTire(ctx, 36, -34, 20, 34, spin, "#cbd5e1");

    // Wooden/metal cargo bed walls
    roundRect(ctx, -58, -74, 116, 46, 4);
    ctx.fillStyle = c.accent; // vibrant blue trolley
    ctx.fill();
    ctx.strokeStyle = "#1e3a8a";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Side plank rails
    ctx.fillStyle = "#60a5fa";
    ctx.fillRect(-54, -64, 108, 4);
    ctx.fillRect(-54, -50, 108, 4);

    // Harvest grain / hay heap on top
    ctx.fillStyle = "#eab308";
    ctx.beginPath();
    ctx.moveTo(-50, -74);
    ctx.quadraticCurveTo(0, -92, 50, -74);
    ctx.closePath();
    ctx.fill();

    // Reflective safety triangles & tail lights
    ctx.fillStyle = "#f97316";
    ctx.beginPath();
    ctx.moveTo(-36, -36);
    ctx.lineTo(-26, -50);
    ctx.lineTo(-16, -36);
    ctx.closePath();
    ctx.fill();
    drawTaillight(ctx, -52, -40, 14, 9, braking);
    drawTaillight(ctx, 38, -40, 14, 9, braking);
    ctx.restore();
  }

  function drawJCB(ctx, c, steer, spin, time, braking, throttle) {
    // Huge rear tires
    drawTire(ctx, -60, -52, 26, 52, spin, "#eab308");
    drawTire(ctx, 34, -52, 26, 52, spin, "#eab308");

    // Fenders
    ctx.fillStyle = c.primary;
    roundRect(ctx, -58, -60, 26, 14, 4);
    ctx.fill();
    roundRect(ctx, 32, -60, 26, 14, 4);
    ctx.fill();

    // Heavy body chassis
    roundRect(ctx, -38, -56, 76, 36, 5);
    ctx.fillStyle = c.primary;
    ctx.fill();
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Tall yellow cab
    roundRect(ctx, -36, -108, 72, 54, 6);
    ctx.fillStyle = "rgba(148, 163, 184, 0.35)";
    ctx.fill();
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = 5;
    ctx.stroke();
    roundRect(ctx, -40, -114, 80, 10, 4);
    ctx.fillStyle = c.primary;
    ctx.fill();

    // Beacon light
    ctx.fillStyle = Math.floor(time * 7) % 2 === 0 ? "#fb923c" : "#92400e";
    ctx.beginPath();
    ctx.arc(0, -120, 6, 0, Math.PI * 2);
    ctx.fill();

    // Folded Rear Backhoe Excavator Arm (signature JCB look!)
    ctx.save();
    ctx.translate(10, -40);
    ctx.rotate(Math.sin(time * 1.4) * 0.04);
    // Boom
    ctx.fillStyle = c.primary;
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = 2.5;
    roundRect(ctx, -12, -74, 18, 74, 5);
    ctx.fill();
    ctx.stroke();
    // Hydraulic piston
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-2, -10);
    ctx.lineTo(-14, -52);
    ctx.stroke();
    // Bucket folded
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.moveTo(-24, -72);
    ctx.lineTo(14, -72);
    ctx.lineTo(20, -48);
    ctx.lineTo(-16, -54);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    drawExhaustSmoke(ctx, -28, -116, time, throttle * 1.2);
    // Rear stabilizer legs
    ctx.fillStyle = c.secondary;
    ctx.fillRect(-42, -32, 10, 22);
    ctx.fillRect(32, -32, 10, 22);

    drawTaillight(ctx, -54, -56, 12, 8, braking);
    drawTaillight(ctx, 42, -56, 12, 8, braking);
  }

  function drawBus(ctx, c, steer, spin, time, braking) {
    // Wide coach dual tires
    drawTire(ctx, -64, -34, 24, 34, spin, "#cbd5e1");
    drawTire(ctx, 40, -34, 24, 34, spin, "#cbd5e1");

    // Tall coach shell
    roundRect(ctx, -64, -128, 128, 108, 10);
    ctx.fillStyle = c.primary;
    ctx.fill();
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Accent wave stripe
    ctx.fillStyle = c.accent;
    ctx.fillRect(-62, -62, 124, 12);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-62, -48, 124, 5);

    // Wide rear window
    roundRect(ctx, -54, -116, 108, 42, 6);
    ctx.fillStyle = "#0f172a";
    ctx.fill();
    ctx.fillStyle = "rgba(186, 230, 253, 0.25)";
    ctx.fillRect(-46, -111, 36, 32);

    // Top AC unit
    roundRect(ctx, -30, -135, 60, 8, 4);
    ctx.fillStyle = "#e2e8f0";
    ctx.fill();

    // Engine vents
    ctx.fillStyle = c.secondary;
    for (let y = -40; y <= -24; y += 5) {
      ctx.fillRect(-38, y, 76, 2.5);
    }

    // Tall corner tail light clusters
    drawTaillight(ctx, -59, -46, 14, 24, braking);
    drawTaillight(ctx, 45, -46, 14, 24, braking);

    // Plate
    roundRect(ctx, -16, -24, 32, 9, 2);
    ctx.fillStyle = "#fef08a";
    ctx.fill();
  }

  /**
   * 3D-style turntable showroom preview for the Vehicle Selection screen.
   */
  function drawShowroomPreview(ctx, vehicle, width, height, time) {
    ctx.clearRect(0, 0, width, height);

    // Showroom studio gradient
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, "#0f172a");
    bg.addColorStop(0.58, "#1e293b");
    bg.addColorStop(1, "#020617");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Subtle radial spotlight
    const spot = ctx.createRadialGradient(width * 0.5, height * 0.42, 12, width * 0.5, height * 0.5, width * 0.52);
    spot.addColorStop(0, "rgba(56, 189, 248, 0.28)");
    spot.addColorStop(1, "rgba(15, 23, 42, 0)");
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, width, height);

    // Rotating turntable platform
    const cx = width * 0.5;
    const cy = height * 0.78;
    const rx = Math.min(width * 0.38, 126);
    const ry = 24;

    ctx.save();
    ctx.fillStyle = "#334155";
    ctx.beginPath();
    ctx.ellipse(cx, cy + 8, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#475569";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Subtle rotating grid spokes on turntable
    ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      const a = time * 0.6 + (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * rx * 0.94, cy + Math.sin(a) * ry * 0.94);
      ctx.stroke();
    }
    ctx.restore();

    // Slight gentle bob + steering sweep to showcase vehicle dynamism
    const swaySteer = Math.sin(time * 1.4) * 0.22;
    const scale = Math.min(width / 195, height / 170) * (vehicle.id === "bicycle" ? 1.05 : vehicle.id === "bus" ? 0.92 : 0.98);
    drawChaseVehicle(ctx, vehicle, cx, cy + 2, scale, {
      steer: swaySteer,
      braking: Math.sin(time * 2.2) > 0.65,
      throttle: 0.4,
      wheelSpin: time * 1.8,
      bounceY: Math.sin(time * 3) * 1.2,
      time: time,
      trailerAngle: Math.sin(time * 1.1) * 0.25
    });
  }

  global.VehicleRenderer = {
    drawChaseVehicle,
    drawShowroomPreview,
    drawTire,
    roundRect
  };
})(window);
