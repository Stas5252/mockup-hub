import * as THREE from "./vendor/three.module.min.js";

const stage = document.querySelector(".sculpture");
const preference = matchMedia("(prefers-reduced-motion: reduce)");

function studioReflection(renderer) {
  const map = document.createElement("canvas");
  map.width = 1024;
  map.height = 512;
  const paint = map.getContext("2d");
  paint.fillStyle = "#45454b";
  paint.fillRect(0, 0, map.width, map.height);

  const softbox = (x, y, w, h, color) => {
    paint.shadowColor = color;
    paint.shadowBlur = 15;
    paint.fillStyle = color;
    paint.fillRect(x, y, w, h);
    paint.shadowBlur = 0;
  };
  softbox(120, 33, 318, 97, "#ffffff");
  softbox(371, 145, 29, 318, "#ecf0ff");
  softbox(490, 24, 480, 22, "#f7f8ff");
  softbox(660, 85, 156, 258, "#b1b6c1");
  softbox(540, 356, 288, 47, "#d7ff4a");
  softbox(43, 172, 25, 191, "#ddfa8a");
  softbox(111, 212, 158, 141, "#17171a");
  softbox(830, 150, 130, 250, "#14181c");
  softbox(240, 411, 210, 54, "#f5f6ff");

  const texture = new THREE.CanvasTexture(map);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  const filter = new THREE.PMREMGenerator(renderer);
  const environment = filter.fromEquirectangular(texture);
  filter.dispose();
  texture.dispose();
  return environment.texture;
}

function ribbon({ radius, height, ripple, depth, width, thickness, twist }) {
  const longitudinal = 280;
  const profile = 40;
  const positions = [];
  const indices = [];
  const point = (t) => {
    const r = radius + ripple * Math.cos(3 * t);
    return new THREE.Vector3(r * Math.cos(t), height * r * Math.sin(t), depth * Math.sin(2 * t + .2));
  };

  for (let i = 0; i < longitudinal; i++) {
    const t = i / longitudinal * Math.PI * 2;
    const center = point(t);
    const tangent = point(t + .001).sub(point(t - .001)).normalize();
    const cross = new THREE.Vector3(Math.cos(t), Math.sin(t), 0);
    cross.addScaledVector(tangent, -cross.dot(tangent)).normalize();
    cross.applyAxisAngle(tangent, t * twist + .48 * Math.sin(2 * t) + .31);
    const normal = tangent.clone().cross(cross).normalize();
    for (let j = 0; j < profile; j++) {
      const angle = j / profile * Math.PI * 2;
      const superellipse = (x) => Math.sign(x) * Math.abs(x) ** .43;
      const across = superellipse(Math.cos(angle)) * width * (.83 + .17 * Math.sin(3 * t + .3));
      const outward = superellipse(Math.sin(angle)) * thickness;
      const vertex = center.clone().addScaledVector(cross, across).addScaledVector(normal, outward);
      positions.push(vertex.x, vertex.y, vertex.z);

      const next = (i + 1) % longitudinal;
      const a = i * profile + j;
      const b = i * profile + (j + 1) % profile;
      const c = next * profile + j;
      const d = next * profile + (j + 1) % profile;
      indices.push(a, b, c, b, d, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function mount() {
  const canvas = stage.querySelector("canvas");
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch {
    return;
  }

  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.4));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.45;

  const scene = new THREE.Scene();
  scene.environment = studioReflection(renderer);
  const camera = new THREE.PerspectiveCamera(35, 1, .1, 40);
  camera.position.z = 8;
  const sculpture = new THREE.Group();
  scene.add(sculpture);

  const chrome = new THREE.MeshStandardMaterial({
    color: 0xeaf0ff, metalness: 1, roughness: .165, envMapIntensity: 1.8,
    side: THREE.DoubleSide,
  });
  const bright = chrome.clone();
  bright.color.set(0xebffc7);
  bright.roughness = .23;

  const outer = new THREE.Mesh(ribbon({
    radius: 1.46, height: .88, ripple: .23, depth: .38, width: .52, thickness: .13, twist: 1,
  }), chrome);
  outer.rotation.set(.32, -.15, -.36);
  sculpture.add(outer);
  const inner = new THREE.Mesh(ribbon({
    radius: .83, height: 1.35, ripple: .09, depth: .48, width: .24, thickness: .10, twist: -1,
  }), bright);
  inner.rotation.set(.45, .95, .59);
  inner.position.set(.44, .12, .24);
  sculpture.add(inner);

  const pointer = { x: 0, y: 0 };
  const toggle = document.querySelector(".sculpture-toggle");
  let paused = false;
  let visible = false;
  let animation = 0;
  let lastFrame = 0;
  let elapsed = 0;

  function draw() {
    const seconds = elapsed * .001;
    const scroll = Math.min(1, Math.max(0, -stage.getBoundingClientRect().top / stage.offsetHeight));
    sculpture.rotation.x += (.16 + Math.sin(seconds * .52) * .19 + pointer.y * .22 - sculpture.rotation.x) * .065;
    sculpture.rotation.y += (-.25 + Math.sin(seconds * .39) * .36 + pointer.x * .35 + scroll * .62 - sculpture.rotation.y) * .065;
    sculpture.rotation.z = -.25 + Math.sin(seconds * .37) * .12;
    renderer.render(scene, camera);
    stage.classList.add("model-ready");
  }

  function tick(time) {
    if (time - lastFrame >= 30) {
      elapsed += lastFrame ? Math.min(48, time - lastFrame) : 0;
      lastFrame = time;
      draw();
    }
    animation = requestAnimationFrame(tick);
  }

  function updateAnimation() {
    cancelAnimationFrame(animation);
    lastFrame = 0;
    if (visible && !paused && !preference.matches && !document.hidden) animation = requestAnimationFrame(tick);
  }

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updateAnimation();
  });
  observer.observe(stage);

  const size = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.position.z = Math.max(7.65, 7.32 / camera.aspect);
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    draw();
  });
  size.observe(stage);
  stage.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    const rect = stage.getBoundingClientRect();
    pointer.x = (event.clientX - rect.left) / rect.width - .5;
    pointer.y = (event.clientY - rect.top) / rect.height - .5;
  });
  stage.addEventListener("pointerleave", () => { pointer.x = pointer.y = 0; });
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    observer.disconnect();
    size.disconnect();
    cancelAnimationFrame(animation);
    stage.classList.remove("model-ready");
    if (toggle) toggle.hidden = true;
  });
  if (toggle) {
    toggle.hidden = false;
    toggle.addEventListener("click", () => {
      paused = !paused;
      toggle.setAttribute("aria-pressed", String(paused));
      toggle.textContent = paused ? "Продолжить 3D" : "Пауза 3D";
      updateAnimation();
    });
  }
  document.addEventListener("visibilitychange", updateAnimation);
  preference.addEventListener("change", updateAnimation);
}

if (stage) mount();
