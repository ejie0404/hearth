/* Hearthcroft 2D — Transparent AI Character Cutout Portraits, Dynamic Expressions & Bond Blooms.
   Loads 256x256 transparent RGBA portraits from assets/portraits/<id>.png alongside
   face_anchors.json, and renders animated code-driven facial emotions (happy, laughing,
   blush, surprised, sad, angry, worried, thinking) + 16x16 Sunbloom bond icons. */

(function () {
  const PORTRAIT_SIZE = 256;
  const aiCache = {};
  let faceAnchors = {};
  let anchorsRequested = false;

  const FARMER_KEYS = [
    "farmer_male_0",
    "farmer_male_1",
    "farmer_male_2",
    "farmer_female_0",
    "farmer_female_1",
    "farmer_female_2",
  ];

  function shadeHex(hex, amt) {
    const n = parseInt(hex.replace("#", ""), 16);
    const ch = (v) => Math.max(0, Math.min(255, Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))));
    return `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
  }

  function loadFaceAnchors() {
    if (anchorsRequested || typeof fetch !== "function") return;
    anchorsRequested = true;
    fetch("assets/portraits/face_anchors.json", { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : {}))
      .then((data) => {
        if (data && typeof data === "object") faceAnchors = data;
      })
      .catch(() => {});
  }
  loadFaceAnchors();

  function farmerPortraitSpec(gender, outfitIdx) {
    if (gender === "female") {
      if (outfitIdx === 1) {
        return { skin: "#f7cfb0", hairStyle: "ponytail", hairColor: "#a64c2c", hairShade: "#662814", eyeColor: "#2d6b3c", outfitStyle: "overalls", outfitMain: "#569a4a", outfitAccent: "#e46248", accessory: "headband" };
      }
      if (outfitIdx === 2) {
        return { skin: "#f7cfb0", hairStyle: "ponytail", hairColor: "#4f2e28", hairShade: "#2c1814", eyeColor: "#633828", outfitStyle: "overalls", outfitMain: "#c4662e", outfitAccent: "#c0364e", accessory: "headband" };
      }
      return { skin: "#f7cfb0", hairStyle: "ponytail", hairColor: "#e6b244", hairShade: "#a67022", eyeColor: "#2e649c", outfitStyle: "overalls", outfitMain: "#4c80ca", outfitAccent: "#d94862", accessory: "headband" };
    }
    if (outfitIdx === 1) {
      return { skin: "#f5c698", hairStyle: "short_spiky", hairColor: "#59301b", hairShade: "#331a0e", eyeColor: "#2d6b3c", outfitStyle: "overalls", outfitMain: "#527a34", outfitAccent: "#c43a1d", accessory: "cap" };
    }
    if (outfitIdx === 2) {
      return { skin: "#f5c698", hairStyle: "short_spiky", hairColor: "#59301b", hairShade: "#331a0e", eyeColor: "#6e3824", outfitStyle: "overalls", outfitMain: "#b54822", outfitAccent: "#871b2d", accessory: "cap" };
    }
    return { skin: "#f5c698", hairStyle: "short_spiky", hairColor: "#59301b", hairShade: "#331a0e", eyeColor: "#224482", outfitStyle: "overalls", outfitMain: "#3b5f99", outfitAccent: "#b02028", accessory: "cap" };
  }

  function portraitKeyFor(charOrSpec) {
    if (!charOrSpec) return null;
    if (charOrSpec.portraitKey) return charOrSpec.portraitKey;
    if (charOrSpec.id) return charOrSpec.id;
    return null;
  }

  function portraitURL(key) {
    return `assets/portraits/${key}.png`;
  }

  function loadPortraitImage(key, onLoad) {
    if (!key) return null;
    let rec = aiCache[key];
    if (!rec) {
      const img = new Image();
      rec = { img, loaded: false, failed: false, listeners: [] };
      aiCache[key] = rec;
      img.onload = () => {
        rec.loaded = true;
        const cbs = rec.listeners.splice(0);
        for (const fn of cbs) fn();
      };
      img.onerror = () => {
        rec.failed = true;
        rec.listeners.length = 0;
      };
      img.src = portraitURL(key);
    }
    if (onLoad && !rec.loaded && !rec.failed) {
      rec.listeners.push(onLoad);
    }
    return rec;
  }

  for (const fk of FARMER_KEYS) loadPortraitImage(fk);

  function drawProceduralFallback(g, w, h, charOrSpec) {
    const p = (charOrSpec && charOrSpec.portrait) ? charOrSpec.portrait : (charOrSpec || {});
    const skin = p.skin || "#f5ccb0";
    const hair = p.hairColor || "#6e4730";
    const main = p.outfitMain || "#4a78b8";
    g.save();
    g.scale(w / 64, h / 64);
    g.fillStyle = main;
    g.beginPath();
    g.ellipse(32, 57, 19, 16, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = skin;
    g.beginPath();
    g.ellipse(32, 24, 12.5, 13.5, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = hair;
    g.beginPath();
    g.ellipse(32, 16, 13.5, 7, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  function drawStar(g, cx, cy, r, col) {
    g.save();
    g.fillStyle = "#7a4408";
    g.beginPath();
    g.moveTo(cx, cy - r - 1.5);
    g.lineTo(cx + r * 0.34 + 1.5, cy - r * 0.34 - 1.5);
    g.lineTo(cx + r + 1.5, cy);
    g.lineTo(cx + r * 0.34 + 1.5, cy + r * 0.34 + 1.5);
    g.lineTo(cx, cy + r + 1.5);
    g.lineTo(cx - r * 0.34 - 1.5, cy + r * 0.34 + 1.5);
    g.lineTo(cx - r - 1.5, cy);
    g.lineTo(cx - r * 0.34 - 1.5, cy - r * 0.34 - 1.5);
    g.closePath();
    g.fill();
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(cx, cy - r);
    g.lineTo(cx + r * 0.3, cy - r * 0.3);
    g.lineTo(cx + r, cy);
    g.lineTo(cx + r * 0.3, cy + r * 0.3);
    g.lineTo(cx, cy + r);
    g.lineTo(cx - r * 0.3, cy + r * 0.3);
    g.lineTo(cx - r, cy);
    g.lineTo(cx - r * 0.3, cy - r * 0.3);
    g.closePath();
    g.fill();
    g.restore();
  }

  function drawFlowerAccent(g, cx, cy, r, petalCol, centerCol) {
    g.save();
    for (let i = 0; i < 5; i++) {
      const a = (Math.PI * 2 * i) / 5 - Math.PI / 2;
      const px = cx + Math.cos(a) * r * 0.72;
      const py = cy + Math.sin(a) * r * 0.72;
      g.fillStyle = "#5c2432";
      g.beginPath();
      g.arc(px, py, r * 0.46 + 1, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = petalCol;
      g.beginPath();
      g.arc(px, py, r * 0.46, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = centerCol;
    g.beginPath();
    g.arc(cx, cy, r * 0.35, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  function drawBlushStrokes(g, cx, faceY, faceW, strong = false) {
    const offX = Math.max(20, faceW * 0.25);
    const cy = faceY + 18;
    const alphaGlow = strong ? 0.38 : 0.24;
    for (const dir of [-1, 1]) {
      const bx = cx + dir * offX;
      const glow = g.createRadialGradient(bx, cy, 2, bx, cy, 18);
      glow.addColorStop(0, `rgba(255, 108, 134, ${alphaGlow})`);
      glow.addColorStop(1, "rgba(255, 108, 134, 0)");
      g.fillStyle = glow;
      g.beginPath();
      g.ellipse(bx, cy, 18, 11, 0, 0, Math.PI * 2);
      g.fill();
      if (strong) {
        g.strokeStyle = "rgba(235, 76, 108, 0.78)";
        g.lineWidth = 2.2;
        g.lineCap = "round";
        for (const sx of [-5, 0, 5]) {
          g.beginPath();
          g.moveTo(bx + sx - 2, cy - 3);
          g.lineTo(bx + sx + 2, cy + 4);
          g.stroke();
        }
      }
    }
  }

  function drawEmotionEffects(g, w, h, anchor, expression, now) {
    const cx = anchor?.cx || 128;
    const faceY = anchor?.faceY || 112;
    const faceW = anchor?.faceW || 110;
    const topY = anchor?.topY || 22;
    const t = now * 0.004;

    if (expression === "happy") {
      drawBlushStrokes(g, cx, faceY, faceW, false);
      const pulse = 1 + Math.sin(t * 1.4) * 0.16;
      drawStar(g, Math.min(w - 22, cx + faceW * 0.56), Math.max(22, topY + 24), 13 * pulse, "#ffe45e");
      drawStar(g, Math.min(w - 38, cx + faceW * 0.42), Math.max(40, topY + 46), 7.5, "#fff7b2");
    } else if (expression === "laughing") {
      drawBlushStrokes(g, cx, faceY, faceW, true);
      // Floating cheerful musical note & comic laugh lines
      const nx = Math.min(w - 26, cx + faceW * 0.56);
      const ny = Math.max(28, topY + 24 + Math.sin(t * 2.2) * 5);
      g.save();
      g.fillStyle = "#5c2410";
      g.beginPath();
      g.ellipse(nx - 4, ny + 12, 6, 4.5, -0.35, 0, Math.PI * 2);
      g.ellipse(nx + 10, ny + 9, 6, 4.5, -0.35, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#5c2410";
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(nx, ny + 10);
      g.lineTo(nx, ny - 6);
      g.lineTo(nx + 14, ny - 9);
      g.lineTo(nx + 14, ny + 7);
      g.stroke();
      g.fillStyle = "#ffd84d";
      g.beginPath();
      g.ellipse(nx - 4, ny + 12, 4.2, 3, -0.35, 0, Math.PI * 2);
      g.ellipse(nx + 10, ny + 9, 4.2, 3, -0.35, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#ffd84d";
      g.lineWidth = 2.6;
      g.beginPath();
      g.moveTo(nx, ny + 10);
      g.lineTo(nx, ny - 6);
      g.lineTo(nx + 14, ny - 9);
      g.lineTo(nx + 14, ny + 7);
      g.stroke();
      // Left-side curved giggle ticks
      g.strokeStyle = "#ff9d2e";
      g.lineWidth = 2.8;
      g.beginPath();
      g.arc(Math.max(24, cx - faceW * 0.56), faceY - 6, 10, Math.PI * 0.65, Math.PI * 1.2);
      g.stroke();
      g.restore();
    } else if (expression === "blush") {
      drawBlushStrokes(g, cx, faceY, faceW, true);
      const drift = Math.sin(t * 1.1) * 3;
      drawFlowerAccent(g, Math.min(w - 26, cx + faceW * 0.56), Math.max(26, topY + 26 + drift), 12, "#ff8fb8", "#fff08a");
      drawFlowerAccent(g, Math.max(24, cx - faceW * 0.54), Math.max(40, topY + 46 - drift), 8.5, "#ffb6d2", "#fff6b2");
    } else if (expression === "surprised") {
      const bx = Math.min(w - 30, cx + faceW * 0.52);
      const by = Math.max(18, topY + 14);
      g.save();
      // Radial shock lines around upper temple
      g.strokeStyle = "#ffe66d";
      g.lineWidth = 3;
      for (const a of [-2.4, -2.0, -0.8, -0.4]) {
        const sx = cx + Math.cos(a) * (faceW * 0.62);
        const sy = faceY - 18 + Math.sin(a) * 52;
        g.beginPath();
        g.moveTo(sx, sy);
        g.lineTo(sx + Math.cos(a) * 14, sy + Math.sin(a) * 14);
        g.stroke();
      }
      g.fillStyle = "#fff8dc";
      g.strokeStyle = "#4d1e10";
      g.lineWidth = 3;
      g.beginPath();
      g.roundRect(bx - 18, by - 4, 34, 34, 9);
      g.fill();
      g.stroke();
      g.fillStyle = "#d93626";
      g.font = "900 22px sans-serif";
      g.textAlign = "center";
      g.fillText("?!", bx - 1, by + 20);
      g.restore();
    } else if (expression === "sad") {
      g.save();
      // Cool blue downcast mood wash on upper face (clipped smoothly via gradient)
      const mood = g.createLinearGradient(0, topY, 0, faceY + 35);
      mood.addColorStop(0, "rgba(42, 68, 128, 0.34)");
      mood.addColorStop(1, "rgba(42, 68, 128, 0)");
      g.fillStyle = mood;
      g.fillRect(cx - faceW * 0.45, topY + 12, faceW * 0.9, 90);
      // Animated sliding anime teardrops below eyes
      const slide = ((t * 1.4) % 1) * 11;
      for (const side of [-1, 1]) {
        const tx = cx + side * Math.max(14, faceW * 0.19);
        const ty = faceY + 2 + slide;
        g.fillStyle = "rgba(180, 232, 255, 0.88)";
        g.strokeStyle = "#2b4d78";
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(tx, ty - 5);
        g.quadraticCurveTo(tx + 5, ty + 3, tx, ty + 6);
        g.quadraticCurveTo(tx - 5, ty + 3, tx, ty - 5);
        g.fill();
        g.stroke();
      }
      // Corner blue gloom lines
      const gx = Math.min(w - 22, cx + faceW * 0.56);
      g.strokeStyle = "#5278a8";
      g.lineWidth = 2.6;
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.moveTo(gx - i * 6, topY + 18);
        g.lineTo(gx - i * 6, topY + 38);
        g.stroke();
      }
      g.restore();
    } else if (expression === "angry") {
      g.save();
      // Fiery warm crimson brow shadow
      const fury = g.createLinearGradient(0, topY + 10, 0, faceY + 20);
      fury.addColorStop(0, "rgba(210, 38, 30, 0.28)");
      fury.addColorStop(1, "rgba(210, 38, 30, 0)");
      g.fillStyle = fury;
      g.fillRect(cx - faceW * 0.45, topY + 10, faceW * 0.9, 80);
      // Angled fierce brow accent bars above eyes
      g.strokeStyle = "#4d1410";
      g.lineWidth = 4;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(cx - faceW * 0.26, faceY - 22);
      g.lineTo(cx - faceW * 0.08, faceY - 14);
      g.moveTo(cx + faceW * 0.26, faceY - 22);
      g.lineTo(cx + faceW * 0.08, faceY - 14);
      g.stroke();
      // Pulsing anime comic anger vein cross at temple
      const vx = Math.min(w - 24, cx + faceW * 0.48);
      const vy = Math.max(24, faceY - 38);
      const pulse = 1 + Math.sin(t * 3.5) * 0.14;
      const ar = 10 * pulse;
      g.strokeStyle = "#5c0f0f";
      g.lineWidth = 5;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        g.beginPath();
        g.moveTo(vx + sx * 3, vy + sy * ar);
        g.quadraticCurveTo(vx + sx * 3, vy + sy * 3, vx + sx * ar, vy + sy * 3);
        g.stroke();
      }
      g.strokeStyle = "#ff4a3d";
      g.lineWidth = 2.8;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        g.beginPath();
        g.moveTo(vx + sx * 3, vy + sy * ar);
        g.quadraticCurveTo(vx + sx * 3, vy + sy * 3, vx + sx * ar, vy + sy * 3);
        g.stroke();
      }
      g.restore();
    } else if (expression === "worried" || expression === "annoyed") {
      g.save();
      const sx = Math.min(w - 22, cx + faceW * 0.48);
      const sy = Math.max(26, faceY - 24 + Math.sin(t * 2) * 3);
      g.fillStyle = "#8cd6ff";
      g.strokeStyle = "#204068";
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(sx, sy - 11);
      g.quadraticCurveTo(sx + 10, sy + 4, sx, sy + 12);
      g.quadraticCurveTo(sx - 10, sy + 4, sx, sy - 11);
      g.fill();
      g.stroke();
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.arc(sx - 2, sy + 3, 2, 0, Math.PI * 2);
      g.fill();
      g.restore();
    } else if (expression === "thinking") {
      g.save();
      const bx = Math.min(w - 26, cx + faceW * 0.56);
      const by = Math.max(22, topY + 28);
      g.fillStyle = "#fff8e8";
      g.strokeStyle = "#4d2c18";
      g.lineWidth = 2.2;
      for (const [ox, oy, r] of [[-12, 22, 3.5], [-4, 12, 5.5]]) {
        g.beginPath();
        g.arc(bx + ox, by + oy, r, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
      g.beginPath();
      g.roundRect(bx - 6, by - 14, 24, 24, 10);
      g.fill();
      g.stroke();
      g.fillStyle = "#6e421f";
      g.font = "900 15px sans-serif";
      g.textAlign = "center";
      g.fillText("?", bx + 6, by + 3);
      g.restore();
    }
  }

  function renderCharacterPortrait(canvas, charOrSpec, expression = "neutral", opts = {}) {
    if (!canvas) return;
    const w = PORTRAIT_SIZE, h = PORTRAIT_SIZE;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const g = canvas.getContext("2d");
    const key = portraitKeyFor(charOrSpec);
    const token = (canvas._portraitToken = (canvas._portraitToken || 0) + 1);
    const now = opts.now || performance.now();
    const talking = Boolean(opts.talking);
    const anchor = (key && faceAnchors[key]) || { cx: 128, topY: 20, botY: 250, faceY: 112, faceW: 112 };

    const drawFinished = (rec) => {
      g.clearRect(0, 0, w, h);

      let dx = 0, dy = 0, scale = 1, rot = 0;
      if (talking) dy += Math.sin(now * 0.022) * 1.8;
      if (expression === "happy") dy -= Math.abs(Math.sin(now * 0.005)) * 2.5;
      else if (expression === "laughing") dy -= Math.abs(Math.sin(now * 0.011)) * 6.5;
      else if (expression === "sad") dy += 5;
      else if (expression === "angry") dx += Math.sin(now * 0.045) * 2.2;
      else if (expression === "surprised") scale = 1.04;
      else if (expression === "thinking") rot = -0.035;
      else if (expression === "worried" || expression === "annoyed") rot = Math.sin(now * 0.004) * 0.025;

      g.save();
      g.translate(w / 2 + dx, h + dy);
      if (rot) g.rotate(rot);
      if (scale !== 1) g.scale(scale, scale);
      g.translate(-w / 2, -h);

      if (rec && rec.loaded && rec.img.naturalWidth > 0) {
        g.imageSmoothingEnabled = true;
        g.imageSmoothingQuality = "high";
        g.drawImage(rec.img, 0, 0, w, h);
      } else {
        drawProceduralFallback(g, w, h, charOrSpec);
      }
      drawEmotionEffects(g, w, h, anchor, expression, now);
      g.restore();
    };

    const rec = key
      ? loadPortraitImage(key, () => {
          if (canvas._portraitToken === token) drawFinished(aiCache[key]);
        })
      : null;

    drawFinished(rec);
  }

  // Original 16x16 Sunbloom flower emblem replacing heart icons
  function renderBondBloom(canvas, hex, borderHex = "#2a1410", isPartner = false) {
    if (!canvas) return;
    const size = 16;
    if (canvas.width !== size) canvas.width = size;
    if (canvas.height !== size) canvas.height = size;
    const g = canvas.getContext("2d");
    g.clearRect(0, 0, size, size);

    const hi = shadeHex(hex, 0.42);
    const sh = shadeHex(hex, -0.25);

    const rows = [
      "................",
      ".....BBBBBB.....",
      "....BHHHHHHB....",
      "..BBHHMMMMHHBB..",
      ".BHHMMMMMMMMSSB.",
      ".BHMMMBBBBMMMSB.",
      "BHHMMBCCCCBMMSSB",
      "BHHMMBCCCCBMMSSB",
      "BHHMMBCCCCBMMSSB",
      ".BHMMMBBBBMMMSB.",
      ".BHHMMMMMMMMSSB.",
      "..BBSSMMMMSSBB..",
      "....BSSSSSSB....",
      ".....BBBBBB.....",
      ".......BB.......",
      "................",
    ];

    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const ch = rows[y][x];
        if (ch === ".") continue;
        g.fillStyle = ch === "B" ? borderHex : ch === "H" ? hi : ch === "S" ? sh : ch === "C" ? "#ffe46b" : hex;
        g.fillRect(x, y, 1, 1);
      }
    }
    g.fillStyle = "#ffffff";
    g.fillRect(6, 6, 1, 1);
    if (isPartner) {
      g.fillStyle = "#ffe978";
      g.fillRect(13, 1, 2, 2);
      g.fillRect(1, 12, 2, 2);
    }
  }

  const portraitUrlCache = {};
  function portraitDataURL(charOrSpec, expression = "neutral") {
    const key = portraitKeyFor(charOrSpec);
    if (key) return portraitURL(key);
    const cacheKey = `${JSON.stringify(charOrSpec)}:${expression}`;
    if (!portraitUrlCache[cacheKey]) {
      const c = document.createElement("canvas");
      renderCharacterPortrait(c, charOrSpec, expression);
      portraitUrlCache[cacheKey] = c.toDataURL();
    }
    return portraitUrlCache[cacheKey];
  }

  window.renderCharacterPortrait = renderCharacterPortrait;
  window.renderBondBloom = renderBondBloom;
  window.portraitDataURL = portraitDataURL;
  window.farmerPortraitSpec = farmerPortraitSpec;
})();
