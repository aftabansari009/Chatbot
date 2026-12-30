import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function mountScene(host) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    host.classList.add('scene-fallback');
    return () => {};
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.8;
  room.dispose();
  pmrem.dispose();
  const camera = new THREE.OrthographicCamera(-3, 3, 2, -2, 0.1, 100);
  camera.position.set(4, 3.2, 8);
  camera.lookAt(0, 0, 0);
  scene.add(new THREE.AmbientLight(0xd9e6ff, 1.5));
  const light = (color, intensity, x, y, z) => {
    const l = new THREE.DirectionalLight(color, intensity);
    l.position.set(x, y, z);
    scene.add(l);
  };
  light(0xffffff, 3.5, 3, 6, 5);
  light(0xff6735, 4, -3, 1, -4);
  light(0x8ca9d5, 2, 2, 0, -4);
  const object = new THREE.Group();
  scene.add(object);
  const metal = new THREE.MeshStandardMaterial({ color: 0x89929b, metalness: 0.92, roughness: 0.24 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x282d30, metalness: 0.72, roughness: 0.32 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x3b3d3c, metalness: 0.35, roughness: 0.48 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xf15b29, metalness: 0.48, roughness: 0.32 });
  const mesh = (geometry, material, parent = object) => {
    const m = new THREE.Mesh(geometry, material);
    parent.add(m);
    return m;
  };
  const cylinder = (radius, length, material, x) => {
    const m = mesh(new THREE.CylinderGeometry(radius, radius, length, 64), material);
    m.rotation.z = Math.PI / 2;
    m.position.x = x;
    return m;
  };
  cylinder(0.155, 3.7, metal, 0);
  cylinder(0.205, 1.75, dark, 0);
  for (let i = 0; i < 48; i++) {
    const ring = mesh(new THREE.TorusGeometry(0.204, 0.009, 5, 40), metal);
    ring.rotation.y = Math.PI / 2;
    ring.position.x = -0.84 + i * 0.036;
  }
  function hexGeometry(radius, depth, bevel) {
    const shape = new THREE.Shape();
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 6 + i * Math.PI / 3;
      const x = radius * Math.cos(a), y = radius * Math.sin(a);
      if (!i) shape.moveTo(x, y); else shape.lineTo(x, y);
    }
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: bevel, bevelThickness: bevel });
  }
  for (const side of [-1, 1]) {
    cylinder(0.28, 0.2, metal, side * 0.97);
    cylinder(0.35, 0.13, orange, side * 1.09);
    for (const [center, radius, depth, mat] of [[1.35, 0.72, 0.30, rubber], [1.72, 0.83, 0.34, dark]]) {
      const plate = mesh(hexGeometry(radius, depth, 0.065), mat);
      plate.rotation.y = Math.PI / 2;
      plate.position.x = side * center - depth / 2;
    }
    const stripe = mesh(hexGeometry(0.78, 0.035, 0.014), orange);
    stripe.rotation.y = Math.PI / 2;
    stripe.position.x = side * 1.52 - 0.0175;
    const cap = mesh(hexGeometry(0.58, 0.035, 0.025), orange);
    cap.rotation.y = Math.PI / 2;
    cap.position.x = side * 1.97 - 0.0175;
    const inset = mesh(hexGeometry(0.49, 0.035, 0.018), dark);
    inset.rotation.y = Math.PI / 2;
    inset.position.x = side * 2.02 - 0.0175;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f57a4a'; ctx.font = 'bold 84px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('MB', 128, 131);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const label = mesh(new THREE.PlaneGeometry(0.72, 0.72), new THREE.MeshBasicMaterial({ map: texture, transparent: true }));
    label.rotation.y = side * Math.PI / 2;
    label.position.x = side * 2.065;
  }
  object.rotation.set(0.12, -0.28, 0.55);
  object.position.y = 0.12;
  const floor = new THREE.Group();
  scene.add(floor);
  floor.position.y = -1.13;
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xf66b38, transparent: true, opacity: 0.36 });
  for (const r of [1.25, 1.48, 1.78, 2.08]) {
    const ring = mesh(new THREE.RingGeometry(r, r + 0.008, 128), ringMat, floor);
    ring.rotation.x = -Math.PI / 2;
  }
  let width = 1, height = 1, frame = 0, dragging = false, previous = 0, yaw = 0;
  const resize = () => {
    width = host.clientWidth || 1; height = host.clientHeight || 1;
    const aspect = width / height;
    const viewHeight = Math.max(3.08, 4.9 / aspect);
    camera.left = -viewHeight * aspect / 2; camera.right = viewHeight * aspect / 2;
    camera.top = viewHeight / 2; camera.bottom = -viewHeight / 2;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  };
  const down = e => { dragging = true; previous = e.clientX; host.setPointerCapture(e.pointerId); };
  const move = e => { if (dragging) { yaw += (e.clientX - previous) * 0.012; previous = e.clientX; } };
  const up = () => { dragging = false; };
  host.addEventListener('pointerdown', down); host.addEventListener('pointermove', move);
  host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up);
  const observer = new ResizeObserver(resize); observer.observe(host); resize();
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const render = time => {
    if (!reduced) object.position.y = 0.12 + Math.sin(time * 0.0015) * 0.035;
    object.rotation.y = -0.28 + yaw;
    renderer.render(scene, camera);
    frame = requestAnimationFrame(render);
  };
  frame = requestAnimationFrame(render);
  return () => {
    cancelAnimationFrame(frame); observer.disconnect();
    host.removeEventListener('pointerdown', down); host.removeEventListener('pointermove', move);
    host.removeEventListener('pointerup', up); host.removeEventListener('pointercancel', up);
    scene.traverse(o => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } });
    environment.dispose(); renderer.dispose(); renderer.domElement.remove();
  };
}
