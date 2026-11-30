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

function segment(inner, outer, start, end, depth, bevel, material) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outer, start, end);
  shape.lineTo(inner * Math.cos(end), inner * Math.sin(end));
  shape.absarc(0, 0, inner, end, start, true);
  shape.closePath();

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5,
    curveSegments: Math.max(3, Math.ceil(Math.abs(end - start) * 13)), steps: 1,
  });
  geometry.translate(0, 0, -depth / 2);
  return new THREE.Mesh(geometry, material);
}

function buildParts(chrome, steel, graphite, lime) {
  const centerpiece = new THREE.Group();
  centerpiece.add(segment(1.05, 1.77, -.63, 4.82, .33, .09, chrome));
  centerpiece.add(segment(1.32, 1.58, -.57, 4.76, .13, .031, steel));
  for (const z of [-.25, .25]) {
    const track = segment(1.72, 1.77, -.56, 4.75, .022, .018, graphite);
    track.position.z = z;
    centerpiece.add(track);
  }

  const collar = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.18, .24, 24, 160), graphite);
  rim.rotation.z = .12;
  collar.add(rim);
  const finCount = 36;
  const fin = segment(1.03, 1.41, 0, .067, .41, .016, steel);
  const fins = new THREE.InstancedMesh(fin.geometry, steel, finCount);
  const rotation = new THREE.Matrix4();
  for (let i = 0; i < finCount; i++) {
    fins.setMatrixAt(i, rotation.makeRotationZ(i * Math.PI * 2 / finCount));
  }
  collar.add(fins);
  const inlay = segment(.958, .998, .69, 3.65, .056, .013, lime);
  inlay.position.z = .20;
  collar.add(inlay);

  const bridge = new THREE.Group();
  const steelShell = segment(1.30, 1.88, 1.1, 3.45, .48, .095, chrome);
  steelShell.scale.set(.93, 1.11, 1);
  bridge.add(steelShell);
  const channel = segment(1.63, 1.72, 1.30, 3.3, .025, .02, lime);
  channel.scale.copy(steelShell.scale);
  channel.position.z = .329;
  bridge.add(channel);
  return { centerpiece, collar, bridge };
}

function mount() {
  const canvas = stage.querySelector("canvas");
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch {
    return;
  }

  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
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
    color: 0xe9ebef, metalness: 1, roughness: .18, envMapIntensity: 1.75,
  });
  const steel = new THREE.MeshPhysicalMaterial({
    color: 0xa2a9ae, metalness: .99, roughness: .30, envMapIntensity: 1.6,
    anisotropy: .43, anisotropyRotation: 1.2,
  });
  const graphite = new THREE.MeshStandardMaterial({
    color: 0x343936, metalness: .96, roughness: .28, envMapIntensity: 1.55,
  });
  const lime = new THREE.MeshStandardMaterial({
    color: 0xcdfb39, emissive: 0x536e06, emissiveIntensity: .8, metalness: .4, roughness: .33,
  });
  const { centerpiece, collar, bridge } = buildParts(chrome, steel, graphite, lime);
  sculpture.add(centerpiece, collar, bridge);
  sculpture.rotation.set(.30, -.56, -.26);

  const pointer = { x: 0, y: 0 };
  const toggle = stage.querySelector(".sculpture-toggle");
  const toggleLabel = toggle?.querySelector("span");
  let alternate = false;
  let engaged = 0;
  let visible = false;
  let animation = 0;
  let lastFrame = 0;
  let elapsed = 0;

  function draw() {
    const entry = preference.matches ? 0 : Math.max(0, 1 - elapsed / 1420) ** 2;
    const wanted = alternate ? 1 : entry * .34;
    engaged = preference.matches ? wanted : THREE.MathUtils.lerp(engaged, wanted, .12);
    centerpiece.rotation.set(.14, .16 + engaged * .36, -.55);
    centerpiece.position.set(-.19, .02 + .09 * engaged, .18);
    collar.rotation.set(-.34 - engaged * .42, .65, .07);
    collar.position.set(.56 + .48 * engaged, .05 - .18 * engaged, -.22);
    bridge.rotation.set(.32, -.16, -1.60 - engaged * .32);
    bridge.position.set(.03 - .25 * engaged, -.08, .68 + .23 * engaged);
    const scrolled = Math.min(1, Math.max(0, -stage.getBoundingClientRect().top / stage.offsetHeight));
    const x = .30 + pointer.y * .24 - scrolled * .23;
    const y = -.56 + pointer.x * .38 + engaged * .97;
    camera.position.z = Math.max(6.78, 7.25 / camera.aspect) + engaged * .40;
    sculpture.rotation.x = THREE.MathUtils.lerp(sculpture.rotation.x, x, .11);
    sculpture.rotation.y = THREE.MathUtils.lerp(sculpture.rotation.y, y, .11);
    renderer.render(scene, camera);
    stage.classList.add("model-ready");
    return elapsed < 1470 || Math.abs(wanted - engaged) > .003
      || Math.abs(x - sculpture.rotation.x) > .003 || Math.abs(y - sculpture.rotation.y) > .003;
  }

  function tick(time) {
    if (lastFrame && time - lastFrame < 28) {
      animation = requestAnimationFrame(tick);
      return;
    }
    elapsed += lastFrame ? Math.min(48, time - lastFrame) : 16;
    lastFrame = time;
    if (draw()) {
      animation = requestAnimationFrame(tick);
    } else {
      animation = 0;
      lastFrame = 0;
    }
  }

  function wake() {
    if (!animation && visible && !preference.matches && !document.hidden) animation = requestAnimationFrame(tick);
  }

  function updateAnimation() {
    cancelAnimationFrame(animation);
    animation = 0;
    lastFrame = 0;
    wake();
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
    wake();
  });
  stage.addEventListener("pointerleave", () => { pointer.x = pointer.y = 0; wake(); });
  window.addEventListener("scroll", wake, { passive: true });
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    visible = false;
    observer.disconnect();
    size.disconnect();
    cancelAnimationFrame(animation);
    stage.classList.remove("model-ready");
    if (toggle) toggle.hidden = true;
  });
  if (toggle) {
    toggle.hidden = false;
    toggle.addEventListener("click", () => {
      alternate = !alternate;
      toggle.setAttribute("aria-pressed", String(alternate));
      if (toggleLabel) toggleLabel.textContent = alternate ? "Исходный вид" : "Другой ракурс";
      if (preference.matches) draw();
      else wake();
    });
  }
  document.addEventListener("visibilitychange", updateAnimation);
  preference.addEventListener("change", updateAnimation);
}

if (stage) mount();
