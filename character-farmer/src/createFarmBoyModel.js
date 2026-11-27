import * as THREE from 'three';
import { buildFingerlessGrip } from './hands.js';
import { buildFace } from './face.js';

function phys(color, extras = {}) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: extras.roughness ?? 0.55,
    metalness: extras.metalness ?? 0.0,
    clearcoat: extras.clearcoat ?? 0.0,
    clearcoatRoughness: extras.clearcoatRoughness ?? 0.35,
    sheen: extras.sheen ?? 0.0,
    sheenColor: extras.sheenColor ?? color,
    emissive: extras.emissive ?? 0x000000,
    emissiveIntensity: extras.emissiveIntensity ?? 0,
    side: extras.side ?? THREE.FrontSide,
    map: extras.map ?? null,
  });
}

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

function ellip(rx, ry, rz, mat, segs = 22) {
  const g = new THREE.SphereGeometry(1, segs, segs);
  g.scale(rx, ry, rz);
  return new THREE.Mesh(g, mat);
}

function cap(r, h, mat, segs = 8) {
  const cylH = Math.max(0.002, h - 2 * r);
  return new THREE.Mesh(new THREE.CapsuleGeometry(r, cylH, segs, 14), mat);
}

function box(w, h, d, mat) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
}

function cyl(rt, rb, h, mat, segs = 20) {
  return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs), mat);
}

function torus(r, tube, mat, rs = 20, ts = 12, arc = Math.PI * 2) {
  return new THREE.Mesh(new THREE.TorusGeometry(r, tube, ts, rs, arc), mat);
}

function leafTexture(bgHex, leafHex) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = leafHex;
  const drawLeaf = (x, y, s, rot) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.quadraticCurveTo(s * 0.7, 0, 0, s);
    ctx.quadraticCurveTo(-s * 0.7, 0, 0, -s);
    ctx.fill();
    ctx.restore();
  };
  drawLeaf(128, 100, 48, 0);
  drawLeaf(88, 150, 34, -0.7);
  drawLeaf(168, 150, 34, 0.7);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Bishop / parallel-transport frame along a curve. Avoids Frenet flips on near-straight locks. */
function parallelFrames(curve, segments) {
  const tangents = [];
  for (let i = 0; i <= segments; i += 1) {
    tangents.push(curve.getTangentAt(i / segments).normalize());
  }
  const up = Math.abs(tangents[0].y) < 0.85 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const n0 = new THREE.Vector3().crossVectors(tangents[0], up).normalize();
  if (n0.lengthSq() < 1e-6) n0.set(1, 0, 0);
  n0.crossVectors(tangents[0], n0).cross(tangents[0]).normalize();
  const normals = [n0.clone()];
  const binormals = [new THREE.Vector3().crossVectors(tangents[0], n0).normalize()];
  const axis = new THREE.Vector3();
  for (let i = 1; i <= segments; i += 1) {
    axis.crossVectors(tangents[i - 1], tangents[i]);
    const sin = axis.length();
    const nrm = normals[i - 1].clone();
    if (sin > 1e-6) {
      axis.multiplyScalar(1 / sin);
      const angle = Math.acos(THREE.MathUtils.clamp(tangents[i - 1].dot(tangents[i]), -1, 1));
      nrm.applyAxisAngle(axis, angle);
    }
    nrm.addScaledVector(tangents[i], -nrm.dot(tangents[i])).normalize();
    normals.push(nrm);
    binormals.push(new THREE.Vector3().crossVectors(tangents[i], nrm).normalize());
  }
  return { tangents, normals, binormals };
}

function taperedTube(points, rRoot, rTip, mat, radial = 8, tubular = 12) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.25);
  const { normals, binormals } = parallelFrames(curve, tubular);
  const positions = [];
  const nrm = [];
  const uvs = [];
  const indices = [];
  const cols = radial + 1;
  for (let i = 0; i <= tubular; i += 1) {
    const t = i / tubular;
    const p = curve.getPointAt(t);
    const fall = t * t * (3 - 2 * t);
    const r = THREE.MathUtils.lerp(rRoot, rTip, fall);
    const N = normals[i];
    const B = binormals[i];
    for (let j = 0; j <= radial; j += 1) {
      const a = (j / radial) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const nx = N.x * c + B.x * s;
      const ny = N.y * c + B.y * s;
      const nz = N.z * c + B.z * s;
      positions.push(p.x + nx * r, p.y + ny * r, p.z + nz * r);
      nrm.push(nx, ny, nz);
      uvs.push(j / radial, t);
    }
    if (i < tubular) {
      for (let j = 0; j < radial; j += 1) {
        const a = i * cols + j;
        const b = a + cols;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}

function openJacketGeometry() {
  // Sphere phi starts at +X and increases toward +Z. Skip a front sector so the shirt shows.
  const open = 0.46;
  const g = new THREE.SphereGeometry(
    1,
    28,
    24,
    Math.PI / 2 + open / 2,
    Math.PI * 2 - open,
    0.12,
    Math.PI * 0.78,
  );
  g.scale(0.218, 0.368, 0.180);
  return g;
}

export function createFarmBoyModel() {
  const root = new THREE.Group();
  root.name = 'FarmBoyGardener';
  const runtime = { nodes: { root }, meshes: {}, sockets: {}, colliders: {}, destructionGroups: {} };

  const M = {
    skin: phys(0xf0be9a, { roughness: 0.48, sheen: 0.32, sheenColor: 0xf7d0b0, clearcoat: 0.08 }),
    hair: phys(0x6a3c22, { roughness: 0.40, sheen: 0.15, sheenColor: 0x8a5a32 }),
    hairRoot: phys(0x3f2414, { roughness: 0.48 }),
    hairDark: phys(0x3a2114, { roughness: 0.48 }),
    shirt: phys(0x4a7a32, { roughness: 0.72 }),
    jacket: phys(0xeee3c0, { roughness: 0.62 }),
    scarf: phys(0xc4481c, { roughness: 0.56, sheen: 0.25, sheenColor: 0xe06030 }),
    pants: phys(0x4e5230, { roughness: 0.8 }),
    pantsDirt: phys(0x4a3c20, { roughness: 0.86 }),
    boot: phys(0xb47c3c, { roughness: 0.46 }),
    bootDark: phys(0x6a4220, { roughness: 0.52 }),
    leather: phys(0x8a5428, { roughness: 0.44 }),
    glove: phys(0x8b4a22, { roughness: 0.5 }),
    metal: phys(0x9aa0a6, { roughness: 0.32, metalness: 0.84 }),
    wood: phys(0xa07038, { roughness: 0.6 }),
    can: phys(0x4a7a74, { roughness: 0.4, metalness: 0.2 }),
    rope: phys(0xc4a06a, { roughness: 0.8 }),
    plant: phys(0x3f8a38, { roughness: 0.68 }),
    sclera: phys(0xf7f2ea, { roughness: 0.1, clearcoat: 0.65, clearcoatRoughness: 0.12 }),
    iris: phys(0x86aa36, { roughness: 0.14, clearcoat: 0.5 }),
    pupil: phys(0x17110c, { roughness: 0.22 }),
    lips: phys(0xc87a68, { roughness: 0.46 }),
    lantern: phys(0x7ee8ff, { roughness: 0.14, emissive: 0x5ad4ff, emissiveIntensity: 1.8 }),
    wrist: phys(0xd4b04a, { roughness: 0.36, metalness: 0.38 }),
    sole: phys(0x4a2e18, { roughness: 0.72 }),
  };
  const leafPatchMat = phys(0xeee3c0, { roughness: 0.6, map: leafTexture('#eee3c0', '#3a7a28') });
  const canMotifMat = phys(0x4a7a74, { roughness: 0.4, metalness: 0.2, map: leafTexture('#4a7a74', '#c9a24a') });

  const body = new THREE.Group();
  body.name = 'body';
  root.add(body);

  // Measured 5.42 HU. Soles at y=0, skull crown ~1.50, tuft a bit above.
  const hipY = 0.80;

  add(body, ellip(0.148, 0.09, 0.115, M.pants), 'pelvis', runtime).position.set(0, hipY, 0.01);

  for (const side of [-1, 1]) {
    const tag = side > 0 ? 'l' : 'r';
    add(body, cap(0.076, 0.34, M.pants), `thigh-${tag}`, runtime).position.set(side * 0.088, hipY - 0.16, 0.015);
    add(body, cap(0.058, 0.30, M.pants), `shin-${tag}`, runtime).position.set(side * 0.088, hipY - 0.45, 0.02);
    add(body, ellip(0.062, 0.032, 0.052, M.pantsDirt), `knee-dirt-${tag}`, runtime).position.set(side * 0.088, hipY - 0.32, 0.048);
    add(body, cyl(0.07, 0.076, 0.046, M.pants, 14), `cuff-${tag}`, runtime).position.set(side * 0.088, 0.195, 0.024);

    const boot = new THREE.Group();
    boot.name = `boot-${tag}`;
    boot.position.set(side * 0.092, 0.088, side > 0 ? 0.065 : 0.02);
    boot.rotation.y = side * 0.12;
    body.add(boot);
    runtime.nodes[boot.name] = boot;
    add(boot, cyl(0.05, 0.058, 0.14, M.boot, 14), `${boot.name}-shaft`, runtime).position.set(0, 0.048, -0.01);
    add(boot, ellip(0.052, 0.036, 0.078, M.boot, 14), `${boot.name}-toe`, runtime).position.set(0, -0.032, 0.058);
    add(boot, box(0.096, 0.026, 0.16, M.sole), `${boot.name}-sole`, runtime).position.set(0, -0.07, 0.032);
    for (let i = 0; i < 4; i += 1) {
      const lace = add(boot, box(0.038, 0.006, 0.006, M.bootDark), `${boot.name}-lace-${i}`, runtime);
      lace.position.set(0, 0.012 + i * 0.024, 0.046);
      lace.rotation.z = (i % 2 ? 0.55 : -0.55);
    }
  }

  // Shirt is the inner continuous torso. Jacket is an OPEN shell around it.
  add(body, cap(0.138, 0.22, M.shirt), 'abdomen', runtime).position.set(0, 0.93, 0.015);
  add(body, ellip(0.162, 0.148, 0.125, M.shirt, 24), 'chest', runtime).position.set(0, 1.10, 0.02);

  const jacket = add(body, new THREE.Mesh(openJacketGeometry(), M.jacket), 'jacket', runtime);
  jacket.position.set(0, 0.982, 0.008);
  // Thin hem panels hang beside the opening, not two eggs in front of the belt.
  const tailL = add(body, ellip(0.026, 0.148, 0.020, M.jacket, 16), 'jacket-tail-l', runtime);
  tailL.position.set(0.098, 0.848, 0.078);
  tailL.rotation.set(0.16, -0.18, -0.06);
  const tailR = add(body, ellip(0.026, 0.148, 0.020, M.jacket, 16), 'jacket-tail-r', runtime);
  tailR.position.set(-0.098, 0.848, 0.078);
  tailR.rotation.set(0.16, 0.18, 0.06);
  const lapelL = add(body, cap(0.007, 0.115, M.jacket, 6), 'lapel-l', runtime);
  lapelL.position.set(0.058, 1.148, 0.156);
  lapelL.rotation.set(0.22, -0.42, 0.42);
  const lapelR = add(body, cap(0.007, 0.115, M.jacket, 6), 'lapel-r', runtime);
  lapelR.position.set(-0.058, 1.148, 0.156);
  lapelR.rotation.set(0.22, 0.42, -0.42);

  for (let i = 0; i < 4; i += 1) {
    const btn = add(body, cyl(0.009, 0.009, 0.007, M.metal, 10), `button-${i}`, runtime);
    btn.rotation.x = Math.PI / 2;
    btn.position.set(0, 0.98 + i * 0.044, 0.148);
  }

  const patch = add(body, box(0.06, 0.07, 0.005, leafPatchMat), 'leaf-patch', runtime);
  patch.position.set(0.168, 1.22, 0.055);
  patch.rotation.y = -1.05;

  add(body, cyl(0.152, 0.152, 0.04, M.leather, 22), 'belt', runtime).position.set(0, 0.90, 0.012);
  add(body, box(0.05, 0.034, 0.011, M.metal), 'buckle', runtime).position.set(0, 0.90, 0.162);

  const collarL = add(body, box(0.05, 0.03, 0.018, M.shirt), 'collar-l', runtime);
  collarL.position.set(0.038, 1.248, 0.075);
  collarL.rotation.set(0.55, -0.55, 0.18);
  const collarR = add(body, box(0.05, 0.03, 0.018, M.shirt), 'collar-r', runtime);
  collarR.position.set(-0.038, 1.248, 0.075);
  collarR.rotation.set(0.55, 0.55, -0.18);

  add(body, cyl(0.05, 0.056, 0.075, M.skin, 14), 'neck', runtime).position.set(0, 1.26, 0.02);
  const scarf = add(body, torus(0.072, 0.026, M.scarf, 22, 12), 'scarf', runtime);
  scarf.position.set(0, 1.235, 0.022);
  scarf.rotation.x = Math.PI / 2;
  add(body, ellip(0.034, 0.028, 0.026, M.scarf, 12), 'scarf-knot', runtime).position.set(-0.012, 1.21, 0.095);
  const tail = add(body, cap(0.022, 0.12, M.scarf, 8), 'scarf-tail', runtime);
  tail.position.set(0.045, 1.15, 0.09);
  tail.rotation.set(0.5, 0.08, 0.35);

  // --- head: ONE skull volume. Features sit on it; no floating cheek/chin balls. ---
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0.0, 1.40, 0.03);
  head.rotation.y = 0.14;
  body.add(head);
  runtime.nodes.head = head;

  buildFace(head, runtime, M);

  // Hair: scalp mound + short locks that stay on the crown (no antenna tuft).
  add(head, ellip(0.140, 0.088, 0.138, M.hairRoot, 20), 'hair-scalp', runtime).position.set(0, 0.068, -0.016);

  const lock = (name, pts, r0, r1, mat = M.hair) => {
    const mesh = taperedTube(pts.map((p) => new THREE.Vector3(...p)), r0, r1, mat);
    add(head, mesh, name, runtime);
  };

  // Forward-falling clumps on the crown — not a bun, not antennae.
  lock('hair-tuft-a', [[0.00, 0.12, 0.02], [0.02, 0.15, 0.06], [0.03, 0.12, 0.09], [0.02, 0.08, 0.08]], 0.028, 0.008);
  lock('hair-tuft-b', [[0.03, 0.12, 0.00], [0.05, 0.14, 0.04], [0.06, 0.11, 0.07]], 0.024, 0.007);
  lock('hair-tuft-c', [[-0.03, 0.12, 0.01], [-0.02, 0.145, 0.05], [0.00, 0.12, 0.08]], 0.022, 0.007);
  // Bangs — do not cross both eye centres
  lock('hair-bang-l', [[0.05, 0.10, 0.08], [0.07, 0.07, 0.11], [0.08, 0.02, 0.09]], 0.018, 0.004);
  lock('hair-bang-r', [[-0.04, 0.10, 0.08], [-0.06, 0.07, 0.11], [-0.07, 0.03, 0.09]], 0.016, 0.004);
  // Sides
  lock('hair-side-l', [[0.10, 0.08, 0.03], [0.13, 0.02, 0.02], [0.12, -0.05, 0.00]], 0.022, 0.006);
  lock('hair-side-r', [[-0.10, 0.08, 0.02], [-0.13, 0.03, 0.01], [-0.11, -0.04, -0.01]], 0.021, 0.006);
  // Rear coverage so orbit/rear are not a helmet
  lock('hair-rear-a', [[0.04, 0.08, -0.08], [0.06, 0.02, -0.12], [0.05, -0.04, -0.10]], 0.026, 0.007);
  lock('hair-rear-b', [[-0.04, 0.08, -0.08], [-0.06, 0.02, -0.12], [-0.04, -0.03, -0.10]], 0.026, 0.007);
  lock('hair-rear-c', [[0.00, 0.10, -0.09], [0.00, 0.04, -0.13], [0.01, -0.02, -0.11]], 0.024, 0.006);

  function makeArm(sign) {
    const tag = sign > 0 ? 'l' : 'r';
    const shoulder = new THREE.Group();
    shoulder.name = `shoulder-${tag}`;
    shoulder.position.set(sign * 0.195, 1.185, 0.015);
    // Right hangs; left only slightly out to carry the can at the hip
    shoulder.rotation.z = sign > 0 ? 0.20 : -0.10;
    shoulder.rotation.x = sign > 0 ? 0.08 : 0.04;
    body.add(shoulder);
    runtime.nodes[shoulder.name] = shoulder;

    add(shoulder, cap(0.056, 0.24, M.jacket), `upper-arm-${tag}`, runtime).position.set(0, -0.12, 0);
    add(shoulder, cyl(0.06, 0.064, 0.05, M.jacket, 12), `roll-${tag}`, runtime).position.set(0, -0.22, 0);
    add(shoulder, cyl(0.048, 0.048, 0.022, M.shirt, 12), `lining-${tag}`, runtime).position.set(0, -0.248, 0);

    const forearm = new THREE.Group();
    forearm.name = `forearm-${tag}`;
    forearm.position.set(0, -0.255, 0);
    forearm.rotation.z = sign > 0 ? 0.28 : 0.04;
    forearm.rotation.x = sign > 0 ? 0.06 : 0.0;
    shoulder.add(forearm);
    runtime.nodes[forearm.name] = forearm;
    add(forearm, cap(0.042, 0.21, M.shirt), `forearm-mesh-${tag}`, runtime).position.set(0, -0.105, 0);

    const hand = new THREE.Group();
    hand.name = `hand-${tag}`;
    hand.position.set(0, -0.23, 0);
    if (tag === 'l') hand.rotation.x = 0.25;
    // Mild yaw: C-wraps readable from hero without turning the palm at the hoe close-up.
    if (tag === 'r') hand.rotation.set(0.04, 0.22, 0.02);
    forearm.add(hand);
    runtime.nodes[hand.name] = hand;
    buildFingerlessGrip(hand, tag, sign, runtime, M, tag === 'r' ? 'y' : 'z');

    if (sign > 0) {
      const band = add(forearm, torus(0.044, 0.01, M.wrist, 14, 10), 'wristband', runtime);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, -0.195, 0);
    }
    return { shoulder, forearm, hand };
  }

  const left = makeArm(1);
  const right = makeArm(-1);

  const satchel = new THREE.Group();
  satchel.name = 'satchel';
  satchel.position.set(0.17, 0.86, 0.12);
  satchel.rotation.set(0.08, -0.4, 0.1);
  body.add(satchel);
  runtime.nodes.satchel = satchel;
  add(satchel, box(0.14, 0.13, 0.06, M.leather), 'satchel-body', runtime);
  const flap = add(satchel, box(0.145, 0.07, 0.018, M.leather), 'satchel-flap', runtime);
  flap.position.set(0, 0.042, 0.035);
  flap.rotation.x = -0.35;

  const strap = add(body, cap(0.011, 0.38, M.leather, 8), 'satchel-strap', runtime);
  strap.position.set(0.015, 1.06, 0.08);
  strap.rotation.z = 0.92;
  strap.rotation.x = 0.22;

  const lantern = add(satchel, cyl(0.018, 0.018, 0.036, M.lantern, 12), 'lantern', runtime);
  lantern.position.set(0.012, -0.048, 0.05);
  add(satchel, cyl(0.02, 0.02, 0.007, M.metal, 10), 'lantern-cap', runtime).position.set(0.012, -0.026, 0.05);
  const lanternLight = new THREE.PointLight(0x5ad4ff, 0.4, 1.1, 2);
  lanternLight.position.copy(lantern.position);
  satchel.add(lanternLight);

  add(satchel, torus(0.03, 0.009, M.rope, 14, 8), 'rope', runtime).position.set(-0.05, -0.028, 0.028);
  add(satchel, torus(0.022, 0.007, M.rope, 12, 8), 'rope-2', runtime).position.set(-0.046, -0.05, 0.026);
  add(satchel, new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.055, 8), M.plant), 'plant', runtime).position.set(0.028, 0.10, 0.0);
  add(satchel, new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.04, 8), M.plant), 'plant-2', runtime).position.set(-0.008, 0.092, 0.01);

  // Hoe gripped through the right palm, shaft only downward
  const hoe = new THREE.Group();
  hoe.name = 'hoe';
  right.hand.add(hoe);
  hoe.position.set(0.0, 0.0, 0.0);
  hoe.rotation.set(0.02, 0.0, 0.02);
  runtime.nodes.hoe = hoe;
  add(hoe, cyl(0.01, 0.012, 0.62, M.wood, 10), 'hoe-shaft', runtime).position.set(0, -0.22, 0);
  add(hoe, cyl(0.016, 0.016, 0.028, M.metal, 10), 'hoe-collar', runtime).position.set(0, -0.52, 0);
  add(hoe, box(0.14, 0.026, 0.08, M.metal), 'hoe-head', runtime).position.set(0.04, -0.548, 0);

  const can = new THREE.Group();
  can.name = 'watering-can';
  left.hand.add(can);
  can.position.set(0.0, -0.048, 0.0);
  can.rotation.set(0.05, 0.25, 0.0);
  runtime.nodes.can = can;
  add(can, cyl(0.066, 0.074, 0.11, M.can, 22), 'can-body', runtime).position.set(0, -0.08, 0);
  add(can, cyl(0.07, 0.07, 0.009, M.metal, 16), 'can-rim', runtime).position.set(0, -0.022, 0);
  add(can, box(0.055, 0.055, 0.004, canMotifMat), 'can-motif', runtime).position.set(0, -0.08, 0.074);
  const handle = add(can, torus(0.048, 0.0075, M.metal, 16, 14, Math.PI), 'can-handle', runtime);
  handle.position.set(0, 0.0, 0.0);
  const spout = add(can, cyl(0.011, 0.015, 0.09, M.can, 10), 'can-spout', runtime);
  spout.position.set(-0.085, -0.055, 0.008);
  spout.rotation.z = 1.1;
  const rose = add(can, cyl(0.028, 0.028, 0.012, M.metal, 14), 'can-rose', runtime);
  rose.position.set(-0.125, -0.022, 0.008);
  rose.rotation.z = 1.1;

  root.userData.sculptRuntime = runtime;
  root.userData.identity = {
    name: 'Farm Boy Gardener',
    styleHeads: 5.42,
    route: 'stylized-procedural',
    refine: 'finished-stylized: open jacket, C-wrap grips, youth face; action=stop',
  };
  return root;
}

export default createFarmBoyModel;
