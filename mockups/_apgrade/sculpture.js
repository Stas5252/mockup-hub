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

function outline(points) {
  const shape = new THREE.Shape();
  shape.moveTo(...points[0]);
  for (const point of points.slice(1)) shape.lineTo(...point);
  shape.closePath();
  return shape;
}

function cut(shape, material, depth, bevel) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel,
    bevelSegments: 4, curveSegments: 72, steps: 1,
  });
  return new THREE.Mesh(geometry, material);
}

function cog(chrome, inset, innerMetal) {
  const teeth = 16;
  const rim = [];
  for (let tooth = 0; tooth < teeth; tooth++) {
    for (const [step, radius] of [[0, 1.04], [.19, 1.04], [.29, 1.21], [.62, 1.21], [.72, 1.04], [.89, 1.04]]) {
      const angle = (tooth + step) / teeth * Math.PI * 2;
      rim.push([radius * Math.cos(angle), radius * Math.sin(angle)]);
    }
  }
  const aperture = new THREE.Path();
  aperture.absarc(0, 0, .68, 0, Math.PI * 2, true);
  const gearShape = outline(rim);
  gearShape.holes.push(aperture);
  const result = new THREE.Group();
  result.add(cut(gearShape, chrome, .25, .033));

  const ringProfile = [
    [.66, .11], [.70, .10], [.75, .12], [.76, .25], [.79, .285],
    [.88, .285], [.89, .26], [.90, .235], [.96, .22], [.96, .20],
  ].map(([x,y]) => new THREE.Vector2(x,y));
  const ring = new THREE.Mesh(new THREE.LatheGeometry(ringProfile, 144), innerMetal);
  ring.rotation.x = Math.PI / 2;
  result.add(ring);
  for (const radius of [.82, .845, .895]) {
    const groove = new THREE.Mesh(new THREE.TorusGeometry(radius, .008, 7, 128), inset);
    groove.position.z = radius > .87 ? .25 : .285;
    result.add(groove);
  }
  return result;
}

function letter(brushed, chrome) {
  const shape = outline([[-1.54,-1.28],[-.24,1.40],[.47,1.40],[1.72,-1.28],[.92,-1.28],[.69,-.70],[-.54,-.70],[-.78,-1.28]]);
  const counter = new THREE.Path();
  counter.moveTo(-.30,-.18);
  counter.lineTo(.12,.74);
  counter.lineTo(.46,-.18);
  counter.closePath();
  shape.holes.push(counter);
  const assembly = new THREE.Group();
  assembly.add(cut(shape, chrome, .34, .058));
  const face = cut(shape, brushed, .016, .016);
  face.position.set(0, 0, .37);
  face.scale.set(.97,.97,1);
  assembly.add(face);
  return assembly;
}

function arrow(chrome, inset, lime) {
  const assembly = new THREE.Group();
  const spine = outline([[-1.8,-1.55],[-.72,-.70],[.30,-.32],[1.19,.69],[.89,.96],[2.12,1.32],[1.85,.08],[1.57,.35],[.55,-.79],[-.49,-1.19],[-1.10,-1.63]]);
  assembly.add(cut(spine, chrome, .23, .056));
  const trim = outline([[-1.49,-1.42],[-.64,-.79],[.37,-.41],[1.70,.99],[1.77,.97],[.43,-.47],[-.62,-.85],[-1.43,-1.43]]);
  const track = cut(trim, inset, .015, .009);
  track.position.z = .283;
  assembly.add(track);
  const line = outline([[-1.36,-1.35],[-.60,-.79],[.37,-.424],[1.594,.86],[1.62,.85],[.38,-.45],[-.59,-.818],[-1.32,-1.35]]);
  const inlay = cut(line, lime, .009, .007);
  inlay.position.z = .309;
  assembly.add(inlay);
  return assembly;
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
    color: 0xd9dce1, metalness: 1, roughness: .19, envMapIntensity: 1.9,
  });
  const nickel = new THREE.MeshStandardMaterial({
    color: 0x838990, metalness: .98, roughness: .29, envMapIntensity: 1.6,
  });
  const brushed = new THREE.MeshPhysicalMaterial({
    color: 0xb4bbc6, metalness: .98, roughness: .27, envMapIntensity: 1.7,
    anisotropy: .34, anisotropyRotation: .32,
  });
  const inset = new THREE.MeshStandardMaterial({ color: 0x262924, metalness: .75, roughness: .36 });
  const lime = new THREE.MeshStandardMaterial({ color: 0xc8f82d, emissive: 0x455d02, emissiveIntensity: .65, metalness: .27, roughness: .37 });

  const gear = cog(chrome, inset, nickel);
  const housing = letter(brushed, chrome);
  const indicator = arrow(chrome, inset, lime);
  sculpture.add(gear, housing, indicator);
  sculpture.position.set(-.03, .06, 0);
  sculpture.rotation.set(-.31, -.32, -.095);

  const pointer = { x: 0, y: 0 };
  const toggle = stage.querySelector(".sculpture-toggle");
  const toggleLabel = toggle?.querySelector("span");
  let exploded = false;
  let engaged = 0;
  let visible = false;
  let animation = 0;
  let lastFrame = 0;
  let elapsed = 0;

  function draw() {
    const entry = preference.matches ? 0 : Math.max(0, 1 - elapsed / 1420) ** 2;
    const wanted = exploded ? 1 : entry;
    engaged = preference.matches ? wanted : THREE.MathUtils.lerp(engaged, wanted, .12);
    gear.position.set(-.88 - 1.42 * engaged, .19 + .26 * engaged, -.36 - .14 * engaged);
    gear.rotation.z = -.13 - engaged * .58;
    housing.position.set(.01, -.03 - .25 * engaged, -.14 + .02 * engaged);
    indicator.position.set(.035 + 1.66 * engaged, -.003 + .62 * engaged, .17 + .36 * engaged);
    indicator.rotation.z = -.12 * engaged;
    const scrolled = Math.min(1, Math.max(0, -stage.getBoundingClientRect().top / stage.offsetHeight));
    const x = -.31 + pointer.y * .22;
    const y = -.32 + pointer.x * .40 + scrolled * .30;
    camera.position.z = Math.max(7.16, 8.35 / camera.aspect) + engaged * (camera.aspect < 1.6 ? 5.12 : 2.45);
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
      exploded = !exploded;
      toggle.setAttribute("aria-pressed", String(exploded));
      if (toggleLabel) toggleLabel.textContent = exploded ? "Собрать знак" : "Разнести детали";
      if (preference.matches) draw();
      else wake();
    });
  }
  document.addEventListener("visibilitychange", updateAnimation);
  preference.addEventListener("change", updateAnimation);
}

if (stage) mount();
