import * as THREE from 'three';

function add(parent, mesh, name, runtime) {
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  if (runtime) {
    runtime.nodes[name] = mesh;
    runtime.meshes[name] = mesh;
  }
  return mesh;
}

function cyl(rt, rb, h, mat, segs = 12) {
  return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs), mat);
}

function ellip(rx, ry, rz, mat, segs = 12) {
  const g = new THREE.SphereGeometry(1, segs, segs);
  g.scale(rx, ry, rz);
  return new THREE.Mesh(g, mat);
}

function arcPts(axis, az0, az1, radius, along, n = 8) {
  const pts = [];
  for (let i = 0; i < n; i += 1) {
    const t = i / (n - 1);
    const az = az0 + (az1 - az0) * t;
    const s = Math.sin(az) * radius;
    const c = Math.cos(az) * radius;
    if (axis === 'y') pts.push(new THREE.Vector3(s, along, c));
    else pts.push(new THREE.Vector3(s, c, along));
  }
  return pts;
}

function wrapTube(hand, name, pts, radius, mat, runtime, tubular = 12) {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.35);
  add(hand, new THREE.Mesh(new THREE.TubeGeometry(curve, tubular, radius, 8, false), mat), name, runtime);
  const start = pts[0];
  const end = pts[pts.length - 1];
  add(hand, new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 10), mat), `${name}-a`, runtime).position.copy(start);
  add(hand, new THREE.Mesh(new THREE.SphereGeometry(radius * 0.92, 12, 10), mat), `${name}-b`, runtime).position.copy(end);
}

/**
 * Fingerless work glove.
 * wrap='y' — hoe shaft along local +Y.
 * wrap='z' — can bail along local +Z.
 * Each finger is one continuous C-tube (glove) plus a shorter skin tip on the far side.
 */
export function buildFingerlessGrip(hand, tag, sign, runtime, M, wrap) {
  if (wrap === 'y') {
    add(hand, cyl(0.015, 0.019, 0.026, M.glove, 12), `wrist-${tag}`, runtime).position.set(0, 0.030, 0.003);
    add(hand, ellip(0.014, 0.009, 0.007, M.glove, 12), `palm-${tag}`, runtime).position.set(0.0, 0.004, 0.021);

    // Stack four C-wraps along the shaft. Pitch 0.018 keeps gaps at tube r ~0.005.
    const ys = [0.026, 0.008, -0.010, -0.028];
    const gloveR = [0.0046, 0.0049, 0.0045, 0.0039];
    const orbit = 0.0182;
    for (let i = 0; i < 4; i += 1) {
      wrapTube(hand, `fglove-${tag}-${i}`, arcPts('y', 0.12, 1.72, orbit, ys[i]), gloveR[i], M.glove, runtime);
      wrapTube(hand, `ftip-${tag}-${i}`, arcPts('y', 1.58, 2.85, orbit * 0.96, ys[i], 6), gloveR[i] * 0.80, M.skin, runtime, 8);
    }

    wrapTube(hand, `th1-${tag}`, arcPts('y', -0.18, -1.42, 0.0200, 0.016), 0.0070, M.glove, runtime, 10);
    wrapTube(hand, `th2-${tag}`, arcPts('y', -1.28, -2.28, 0.0192, 0.006, 6), 0.0058, M.skin, runtime, 8);
    return;
  }

  add(hand, cyl(0.015, 0.019, 0.024, M.glove, 12), `wrist-${tag}`, runtime).position.set(0, 0.022, 0.0);
  add(hand, ellip(0.014, 0.010, 0.013, M.glove, 12), `palm-${tag}`, runtime).position.set(0, 0.015, 0.0);

  const zs = [0.018, 0.006, -0.006, -0.018];
  const gloveR = [0.0043, 0.0046, 0.0042, 0.0037];
  const orbit = 0.0156;
  for (let i = 0; i < 4; i += 1) {
    wrapTube(hand, `fglove-${tag}-${i}`, arcPts('z', 0.12, 1.72, orbit, zs[i]), gloveR[i], M.glove, runtime);
    wrapTube(hand, `ftip-${tag}-${i}`, arcPts('z', 1.58, 2.85, orbit * 0.96, zs[i], 6), gloveR[i] * 0.80, M.skin, runtime, 8);
  }

  wrapTube(hand, `th1-${tag}`, arcPts('z', -0.18, -1.42, 0.0170, 0.010), 0.0064, M.glove, runtime, 10);
  wrapTube(hand, `th2-${tag}`, arcPts('z', -1.28, -2.28, 0.0162, 0.002, 6), 0.0054, M.skin, runtime, 8);
}
