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

function ellip(rx, ry, rz, mat, segs = 22) {
  const g = new THREE.SphereGeometry(1, segs, segs);
  g.scale(rx, ry, rz);
  return new THREE.Mesh(g, mat);
}

/**
 * Stylized youth face on a single skull volume.
 * Landmarks (head-local, y up, z forward): eyes y=0.02 z=0.11, mouth y=-0.07.
 */
export function buildFace(head, runtime, M) {
  add(head, ellip(0.128, 0.148, 0.122, M.skin, 28), 'skull', runtime);
  add(head, ellip(0.016, 0.036, 0.018, M.skin, 10), 'ear-l', runtime).position.set(0.126, 0.0, -0.006);
  add(head, ellip(0.016, 0.036, 0.018, M.skin, 10), 'ear-r', runtime).position.set(-0.126, 0.0, -0.006);

  // Thin arched brows: two short boxes (inner rise, outer fall). Not fat capsules.
  for (const [id, sign] of [['brow-l', 1], ['brow-r', -1]]) {
    const inner = add(head, new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.0023, 0.0035), M.hairDark), id, runtime);
    inner.position.set(sign * 0.033, 0.049, 0.114);
    inner.rotation.set(0.22, sign * -0.12, sign * 0.26);
    const tail = add(head, new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.0020, 0.0032), M.hairDark), `${id}-tail`, runtime);
    tail.position.set(sign * 0.051, 0.052, 0.110);
    tail.rotation.set(0.20, sign * -0.20, sign * -0.36);
  }

  add(head, ellip(0.007, 0.0105, 0.0075, M.skin, 10), 'nose', runtime).position.set(0, -0.020, 0.125);

  // Closed slight smile from +Z: wide thin bar + two upturned corners (shallow U).
  // A partial torus previously read as a frown after XYZ euler tilt.
  const mouth = add(head, new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.0025, 0.0040), M.lips), 'mouth', runtime);
  mouth.position.set(0, -0.070, 0.112);
  const cornerL = add(mouth, new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.0024, 0.0038), M.lips), 'mouth-l', runtime);
  cornerL.position.set(0.019, 0.0018, 0);
  cornerL.rotation.z = 0.48;
  const cornerR = add(mouth, new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.0024, 0.0038), M.lips), 'mouth-r', runtime);
  cornerR.position.set(-0.019, 0.0018, 0);
  cornerR.rotation.z = -0.48;

  for (const [id, x] of [['eye-l', 0.042], ['eye-r', -0.042]]) {
    const eye = add(head, new THREE.Mesh(new THREE.SphereGeometry(0.018, 20, 16), M.sclera), id, runtime);
    eye.position.set(x, 0.020, 0.112);
    // Youth eye, slightly wide, not a flat green bean.
    eye.scale.set(1.08, 0.78, 0.86);
    eye.rotation.z = x > 0 ? -0.05 : 0.05;

    add(head, ellip(0.020, 0.0024, 0.006, M.skin, 8), `${id}-lid`, runtime).position.set(x, 0.0345, 0.116);
    add(head, ellip(0.018, 0.0018, 0.005, M.skin, 8), `${id}-lid-lo`, runtime).position.set(x, 0.0075, 0.115);

    const iris = add(eye, new THREE.Mesh(new THREE.SphereGeometry(0.0104, 16, 16), M.iris), `${id}-iris`, runtime);
    iris.position.set(0.0, 0.0, 0.0095);
    add(iris, new THREE.Mesh(new THREE.SphereGeometry(0.0046, 12, 12), M.pupil), `${id}-pupil`, runtime).position.set(0, 0, 0.006);
    const catchMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.05,
      emissive: 0xffffff,
      emissiveIntensity: 0.7,
    });
    add(eye, new THREE.Mesh(new THREE.SphereGeometry(0.0028, 8, 8), catchMat), `${id}-catch`, runtime)
      .position.set(-0.004, 0.0035, 0.016);
  }
}
