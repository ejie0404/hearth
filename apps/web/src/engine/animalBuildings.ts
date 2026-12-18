const OUTLINE = "#1c1410";

/**
 * Renders an unmistakable GBA-style Chicken Coop exterior (160x128 rendered px matching `coop` slot)
 * with a steep shingled roof, golden rooster weathervane, chicken-wire window, side nesting-box
 * bump-out with eggs, and front Dutch door + slatted chicken ramp at `tx = 34, ty = 5`.
 */
export function drawChickenCoopExterior(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  nowMs: number,
  isNight: boolean
): void {
  const w = 160;
  const h = 128;

  // Soft ground contact shadow
  ctx.fillStyle = "rgba(25, 20, 15, 0.28)";
  ctx.beginPath();
  ctx.ellipse(sx + w / 2, sy + h - 4, 72, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Main clapboard timber coop body (sx+14 .. sx+146, sy+48 .. sy+122)
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(sx + 14, sy + 48, 122, 76);

  // Horizontal warm cedar clapboard siding
  for (let py = sy + 52; py < sy + 120; py += 6) {
    ctx.fillStyle = py % 12 === 0 ? "#d9b174" : "#c59858";
    ctx.fillRect(sx + 18, py, 114, 5);
    ctx.fillStyle = "#8f6030";
    ctx.fillRect(sx + 18, py + 5, 114, 1);
  }

  // Dark oak vertical corner & doorway posts
  ctx.fillStyle = "#5c361d";
  ctx.fillRect(sx + 18, sy + 52, 8, 68);
  ctx.fillRect(sx + 124, sy + 52, 8, 68);
  ctx.fillStyle = "#7d4b29";
  ctx.fillRect(sx + 20, sy + 52, 3, 68);
  ctx.fillRect(sx + 126, sy + 52, 3, 68);

  // Stone foundation base trim
  ctx.fillStyle = "#6c6870";
  ctx.fillRect(sx + 16, sy + 116, 118, 6);
  ctx.fillStyle = "#8e8992";
  for (let bx = sx + 18; bx < sx + 130; bx += 12) {
    ctx.fillRect(bx, sy + 117, 9, 3);
  }

  // Side Protruding Wooden Nesting Box Bump-out (right wall: sx+130 .. sx+154, sy+76 .. sy+116)
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(sx + 130, sy + 76, 26, 40);
  ctx.fillStyle = "#a36a36";
  ctx.fillRect(sx + 132, sy + 88, 20, 24);
  ctx.fillStyle = "#7a4a24";
  ctx.fillRect(sx + 132, sy + 104, 20, 8);
  // Slanted hinged wooden nesting lid
  ctx.fillStyle = "#d99b52";
  ctx.fillRect(sx + 131, sy + 78, 24, 9);
  ctx.fillStyle = "#f0bc74";
  ctx.fillRect(sx + 131, sy + 78, 24, 3);
  // Straw wisps & two white eggs peeking out
  ctx.fillStyle = "#f2c95c";
  ctx.fillRect(sx + 134, sy + 92, 16, 6);
  ctx.fillStyle = "#fffaf0";
  ctx.fillRect(sx + 137, sy + 90, 4, 5);
  ctx.fillRect(sx + 144, sy + 91, 4, 5);

  // Left Poultry Chicken-Wire Mesh Window (sx+28 .. sx+54, sy+72 .. sy+96)
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(sx + 28, sy + 72, 26, 24);
  ctx.fillStyle = "#6b4322";
  ctx.fillRect(sx + 30, sy + 74, 22, 20);
  ctx.fillStyle = isNight ? "#e89c38" : "#2f2218";
  ctx.fillRect(sx + 33, sy + 77, 16, 14);
  // Crisp wire mesh grid across window
  ctx.fillStyle = isNight ? "#4d3828" : "#9aa4b0";
  for (let gx = sx + 36; gx <= sx + 46; gx += 5) {
    ctx.fillRect(gx, sy + 77, 1, 14);
  }
  for (let gy = sy + 81; gy <= sy + 89; gy += 4) {
    ctx.fillRect(sx + 33, gy, 16, 1);
  }

  // Center Dutch Coop Doorway (aligned with tx=34, ty=5 -> sx+62..98)
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(sx + 60, sy + 64, 34, 58);
  ctx.fillStyle = "#6e4020";
  ctx.fillRect(sx + 63, sy + 67, 28, 53);
  // Upper Dutch hatch + vertical slats
  ctx.fillStyle = "#8f572d";
  ctx.fillRect(sx + 66, sy + 70, 22, 22);
  ctx.fillStyle = "#522d14";
  ctx.fillRect(sx + 76, sy + 70, 2, 48);
  ctx.fillRect(sx + 65, sy + 92, 24, 3);
  // Low chicken pop-hole opening + slatted wooden chicken ramp onto step
  ctx.fillStyle = isNight ? "#d88a32" : "#1c120c";
  ctx.fillRect(sx + 69, sy + 100, 16, 18);
  // Slatted wooden chicken ramp extending slightly forward (sy+116..127)
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(sx + 66, sy + 115, 22, 13);
  ctx.fillStyle = "#d99d56";
  ctx.fillRect(sx + 68, sy + 117, 18, 9);
  ctx.fillStyle = "#8f5928";
  ctx.fillRect(sx + 68, sy + 120, 18, 2);
  ctx.fillRect(sx + 68, sy + 124, 18, 2);

  // Steep Pitched Red Cedar Shingle Roof (sy+14 .. sy+62)
  const apexX = sx + 76;
  for (let row = 0; row < 24; row++) {
    const ry = sy + 14 + row * 2;
    const halfSpan = 10 + row * 3;
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(apexX - halfSpan - 3, ry, (halfSpan + 3) * 2, 3);
    const tileCol = row % 3 === 0 ? "#963526" : row % 2 === 0 ? "#c44d38" : "#d9684e";
    ctx.fillStyle = tileCol;
    ctx.fillRect(apexX - halfSpan, ry, halfSpan * 2, 2);
    // Shingle scallop teeth
    ctx.fillStyle = "#7a271c";
    for (let sxOff = apexX - halfSpan + ((row % 2) * 5); sxOff < apexX + halfSpan - 3; sxOff += 10) {
      ctx.fillRect(sxOff, ry + 1, 2, 1);
    }
  }

  // Timber triangular front gable + Round Hen & Egg Crest Plaque
  for (let gy = 0; gy < 16; gy++) {
    const gw = 4 + gy * 2;
    ctx.fillStyle = "#e5be80";
    ctx.fillRect(apexX - gw, sy + 30 + gy, gw * 2, 1);
  }
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(apexX - 10, sy + 39, 20, 16);
  ctx.fillStyle = "#fff5dc";
  ctx.fillRect(apexX - 8, sy + 41, 16, 12);
  // Mini red-combed hen icon inside gable medallion
  ctx.fillStyle = "#d93b2b";
  ctx.fillRect(apexX - 2, sy + 42, 4, 2);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(apexX - 4, sy + 44, 8, 6);
  ctx.fillStyle = "#e8a528";
  ctx.fillRect(apexX + 4, sy + 45, 2, 2);

  // Golden Rooster Weathervane on roof peak (sy+0 .. sy+16)
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(apexX - 1, sy + 4, 2, 12);
  ctx.fillRect(apexX - 6, sy + 10, 12, 2);
  ctx.fillStyle = "#f2c144";
  ctx.fillRect(apexX - 4, sy + 2, 7, 5);
  ctx.fillRect(apexX + 2, sy + 1, 3, 3);
  ctx.fillStyle = "#d9432b";
  ctx.fillRect(apexX + 2, sy + 0, 2, 2);
  ctx.fillStyle = "#fff09c";
  ctx.fillRect(apexX - 5, sy + 1, 2, 3);

  // Hanging Coop Doorway Lantern (glows warm amber at dusk/night)
  const lx = sx + 100;
  const ly = sy + 72;
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(lx, ly, 8, 12);
  ctx.fillStyle = isNight ? "#ffcf66" : "#b59568";
  ctx.fillRect(lx + 2, ly + 3, 4, 6);
  if (isNight) {
    const glow = 0.28 + Math.sin(nowMs * 0.006) * 0.06;
    ctx.fillStyle = `rgba(255, 198, 92, ${glow.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(lx + 4, ly + 6, 16, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Renders a rustic walk-in Timber Pigsty Barn exterior over `pig-shelter` (`x: 80, y: 326`)
 * with an arched timber doorway aligned cleanly with exit tile `tx = 6, ty = 22`.
 */
export function drawPigBarnExterior(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  nowMs: number,
  isNight: boolean
): void {
  // Anchor bottom cleanly near sy + 54 matching existing pig-shelter footprint, rising ~24px upward
  const bx = sx - 6;
  const topY = sy - 20;
  const bw = 92;
  const bh = 74;

  // Ground shadow
  ctx.fillStyle = "rgba(25, 20, 15, 0.28)";
  ctx.beginPath();
  ctx.ellipse(bx + bw / 2, topY + bh - 2, 42, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Barn plank body
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(bx + 6, topY + 24, bw - 12, bh - 26);
  for (let py = topY + 28; py < topY + bh - 6; py += 6) {
    ctx.fillStyle = py % 12 === 0 ? "#b87f49" : "#9c6737";
    ctx.fillRect(bx + 10, py, bw - 20, 5);
    ctx.fillStyle = "#6b411e";
    ctx.fillRect(bx + 10, py + 5, bw - 20, 1);
  }

  // Timber corner beams
  ctx.fillStyle = "#543018";
  ctx.fillRect(bx + 10, topY + 28, 6, bh - 34);
  ctx.fillRect(bx + bw - 16, topY + 28, 6, bh - 34);

  // Dark arched walk-in pigsty doorway (centered over tx=6 -> sx+16..48)
  const doorX = sx + 22;
  const doorW = 28;
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(doorX - 3, topY + 34, doorW + 6, 38);
  ctx.fillStyle = "#6e4220";
  ctx.fillRect(doorX - 1, topY + 36, doorW + 2, 35);
  ctx.fillStyle = isNight ? "#59341a" : "#22150e";
  ctx.fillRect(doorX + 2, topY + 39, doorW - 4, 32);
  // Warm golden straw threshold
  ctx.fillStyle = "#e0b752";
  ctx.fillRect(doorX + 2, topY + 67, doorW - 4, 4);

  // Mossy pitched shingle roof
  const apexX = bx + bw / 2;
  for (let row = 0; row < 14; row++) {
    const ry = topY + row * 2;
    const halfSpan = 8 + row * 3;
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(apexX - halfSpan - 2, ry, (halfSpan + 2) * 2, 3);
    ctx.fillStyle = row % 3 === 0 ? "#664326" : "#875a36";
    ctx.fillRect(apexX - halfSpan, ry, halfSpan * 2, 2);
  }
  // Cozy moss patches on roof slopes
  ctx.fillStyle = "#5c9e3f";
  ctx.fillRect(bx + 18, topY + 18, 10, 4);
  ctx.fillRect(bx + 54, topY + 12, 8, 4);
  ctx.fillStyle = "#80c259";
  ctx.fillRect(bx + 20, topY + 18, 5, 2);

  // Cute pink Pig Snout wooden plaque on roof gable
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(apexX - 8, topY + 17, 16, 12);
  ctx.fillStyle = "#f4a4b8";
  ctx.fillRect(apexX - 6, topY + 19, 12, 8);
  ctx.fillStyle = "#c95b7a";
  ctx.fillRect(apexX - 3, topY + 21, 2, 3);
  ctx.fillRect(apexX + 1, topY + 21, 2, 3);

  // Warm porch lantern
  const lx = bx + bw - 24;
  const ly = topY + 42;
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(lx, ly, 7, 10);
  ctx.fillStyle = isNight ? "#ffd26e" : "#a8895e";
  ctx.fillRect(lx + 2, ly + 2, 3, 5);
  if (isNight) {
    const glow = 0.25 + Math.sin(nowMs * 0.005) * 0.05;
    ctx.fillStyle = `rgba(255, 195, 92, ${glow.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(lx + 3, ly + 4, 14, 0, Math.PI * 2);
    ctx.fill();
  }
}
