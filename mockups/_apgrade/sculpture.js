import * as THREE from "./vendor/three.module.min.js";

const stage = document.querySelector("[data-scene]");
const preference = matchMedia("(prefers-reduced-motion: reduce)");

function studioReflection(renderer, light) {
  const width = 512;
  const height = 256;
  const pixels = new Float32Array(width * height * 4);
  const softboxes = light
    ? [[.17,.23,.085,.12,7,1,1,1],[.43,.30,.038,.15,4.8,.65,.79,1],[.7,.32,.11,.13,4,1,1,1],[.87,.72,.10,.045,2.1,.20,.43,1],[.24,.82,.16,.075,2.2,.53,.73,1]]
    : [[.14,.20,.075,.09,10,1,1,1],[.33,.37,.025,.17,6.6,.89,.95,1],[.60,.14,.12,.038,9,1,1,1],[.77,.35,.095,.075,6,1,1,1],[.64,.77,.075,.057,4.7,.56,1,.10],[.14,.72,.055,.086,2.2,.51,1,.18],[.88,.75,.064,.045,2.8,.69,.79,1]];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const v = y / height;
      const fill = light ? .19 : .046;
      const color = [fill,fill,fill];
      for (const [cx,cy,w,h,power,r,g,b] of softboxes) {
        const dx = Math.min(Math.abs(u - cx), 1 - Math.abs(u - cx)) / w;
        const dy = (v - cy) / h;
        const intensity = power * Math.exp(-1.6 * (dx ** 6 + dy ** 6));
        color[0] += r * intensity;
        color[1] += g * intensity;
        color[2] += b * intensity;
      }
      pixels.set([...color,1], (y * width + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(pixels, width, height, THREE.RGBAFormat, THREE.FloatType);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.needsUpdate = true;

  const filter = new THREE.PMREMGenerator(renderer);
  const environment = filter.fromEquirectangular(texture);
  filter.dispose();
  texture.dispose();
  return environment.texture;
}

function loop({ radius, width, thickness, stretch, wave, depth, twist }) {
  const steps = 178;
  const sections = 24;
  const vertices = [];
  const indices = [];
  const point = (t) => {
    const r = radius + wave * Math.cos(3 * t + .45);
    return new THREE.Vector3(r * Math.cos(t), stretch * r * Math.sin(t), depth * Math.sin(2 * t + .1));
  };
  for (let i = 0; i < steps; i++) {
    const t = i * 2 * Math.PI / steps;
    const center = point(t);
    const tangent = point(t + .001).sub(point(t - .001)).normalize();
    const across = new THREE.Vector3(Math.cos(t), Math.sin(t), 0);
    across.addScaledVector(tangent, -across.dot(tangent)).normalize()
      .applyAxisAngle(tangent, twist * t + .48 * Math.sin(t * 3) + .36);
    const normal = tangent.clone().cross(across).normalize();
    const next = (i + 1) % steps;

    for (let j = 0; j < sections; j++) {
      const angle = j * 2 * Math.PI / sections;
      const rounded = (x) => Math.sign(x) * Math.abs(x) ** .68;
      const horizontal = rounded(Math.cos(angle)) * width * (.85 + .15 * Math.sin(t * 3 + .8));
      const vertical = rounded(Math.sin(angle)) * thickness * (.9 + .1 * Math.cos(t * 2));
      const p = center.clone().addScaledVector(across, horizontal).addScaledVector(normal, vertical);
      vertices.push(p.x,p.y,p.z);
      const a = i * sections + j;
      const b = i * sections + (j + 1) % sections;
      const c = next * sections + j;
      const d = next * sections + (j + 1) % sections;
      indices.push(a,b,c,b,d,c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function graphiteModel(scene) {
  const sculpture = new THREE.Group();
  scene.add(sculpture);
  sculpture.rotation.set(.16,-.21,.06);
  const mirror = new THREE.MeshStandardMaterial({
    color: 0xe7eaf0, metalness: 1, roughness: .142,
    envMapIntensity: 1.48, side: THREE.DoubleSide,
  });
  const graphite = mirror.clone();
  graphite.color.set(0xa6acb2);
  graphite.roughness = .195;
  const acid = new THREE.MeshPhysicalMaterial({
    color: 0xc3ff19, transmission: .89, thickness: .56, ior: 1.46,
    roughness: .12, metalness: .04, clearcoat: .36,
    attenuationColor: 0x92fa0c, attenuationDistance: 1.4,
    envMapIntensity: 1.16, emissive: 0x455b02, emissiveIntensity: .16,
  });
  const body = new THREE.Mesh(loop({
    radius: 1.33, width: .44, thickness: .19, stretch: 1.08, wave: .22, depth: .39, twist: 1,
  }),mirror);
  body.rotation.set(.27,.40,-.44);
  const ribbon = new THREE.Mesh(loop({
    radius: 1.18, width: .38, thickness: .22, stretch: 1.19, wave: .18, depth: .50, twist: -1,
  }),acid);
  ribbon.rotation.set(-.21,-.57,.54);
  ribbon.position.set(.09,.1,.17);
  const rim = new THREE.Mesh(loop({
    radius: .96, width: .20, thickness: .12, stretch: 1.12, wave: .16, depth: .37, twist: 1,
  }),graphite);
  rim.rotation.set(.43,1.0,1.15);
  rim.position.set(.49,-.18,.19);
  sculpture.add(body,ribbon,rim);
  return { sculpture, ribbon, rim };
}

function pathFrom(path, points) {
  const corner = (origin, destination) => origin.map((value,axis) => value * .84 + destination[axis] * .16);
  for (const [index,point] of points.entries()) {
    const before = corner(point,points[(index + points.length - 1) % points.length]);
    const after = corner(point,points[(index + 1) % points.length]);
    if (index === 0) path.moveTo(...before);
    else path.lineTo(...before);
    path.quadraticCurveTo(...point,...after);
  }
  path.closePath();
  return path;
}

async function blueModel(scene) {
  const { logoContours } = await import("./logo-contours.js?v=5");
  const sign = new THREE.Group();
  scene.add(sign);
  const colors = {
    gear: { tint:0xe6f4ff, absorption:0x92b9f1, trim:0x5c86ca, start:[-1.6,-.22,.55], spin:-.66 },
    letter: { tint:0xcdedff, absorption:0x3976ff, trim:0x395ca9, start:[.10,1.45,.30], spin:.18 },
    arrow: { tint:0xe0f3ff, absorption:0x5b99ff, trim:0x3c78c5, start:[1.55,-.62,.75], spin:.55 },
  };
  const sections = Object.entries(colors).map(([name, style], index) => {
    const body = new THREE.Group();
    sign.add(body);
    const glass = new THREE.MeshPhysicalMaterial({
      color: style.tint, roughness: .06, metalness: .035,
      transmission: .94, thickness: .73, ior: 1.48,
      attenuationColor: style.absorption, attenuationDistance: 1.05,
      clearcoat: .55, envMapIntensity: 1.14,
    });
    const rim = new THREE.MeshPhysicalMaterial({
      color: style.trim, roughness: .13, metalness: .48, envMapIntensity: 1.26, clearcoat: .32,
    });
    for (const outline of logoContours[name]) {
      const shape = pathFrom(new THREE.Shape(), outline.outline);
      shape.holes = outline.holes.map((points) => pathFrom(new THREE.Path(), points));
      const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: .23, bevelThickness: .073, bevelOffset: -.036, bevelSize: .043,
        bevelSegments: 4, curveSegments: 4, steps: 1,
      });
      const piece = new THREE.Mesh(geometry,[glass,rim]);
      piece.position.z = index * .024;
      body.add(piece);
    }
    return { body, start: style.start, spin: style.spin, material: glass };
  });
  return { sign, sections };
}

function usesSoftwareRendering(renderer) {
  const context = renderer.getContext();
  const info = context.getExtension("WEBGL_debug_renderer_info");
  if (!info) return false;
  const device = context.getParameter(info.UNMASKED_RENDERER_WEBGL);
  return /swiftshader|llvmpipe|softpipe|software/i.test(device);
}

async function mount() {
  const isLight = stage.dataset.scene === "logo";
  const canvas = stage.querySelector("canvas");
  const toggle = stage.querySelector(".sculpture-toggle");
  const toggleLabel = toggle?.querySelector("span");
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch {
    return;
  }
  if (usesSoftwareRendering(renderer)) {
    renderer.dispose();
    renderer.forceContextLoss();
    return;
  }
  renderer.setClearColor(isLight ? 0xe1ecfc : 0x12161a, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = isLight ? 1.16 : 1.25;

  const scene = new THREE.Scene();
  scene.environment = studioReflection(renderer,isLight);
  if (isLight) scene.background = new THREE.Color(0xdce9fd);
  const camera = new THREE.PerspectiveCamera(isLight ? 37 : 39,1,.1,55);
  const model = isLight ? await blueModel(scene) : graphiteModel(scene);
  const pointer = { x: 0, y: 0 };
  let frame = 0;
  let previousTime = 0;
  let elapsed = isLight ? 2100 : 0;
  let visible = false;
  let alternate = false;
  let contextLost = false;

  function draw() {
    const reduced = preference.matches;
    const limit = isLight ? 1880 : 1120;
    const amount = reduced ? 1 : Math.min(1, elapsed / limit);
    let active = amount < 1;
    if (isLight) {
      const { sign, sections } = model;
      for (const [index, section] of sections.entries()) {
        const t = reduced ? 1 : THREE.MathUtils.clamp((elapsed - index * 205) / 1130,0,1);
        const travel = (1 - t) ** 3;
        section.body.visible = reduced || elapsed >= index * 205;
        section.body.position.set(...section.start.map((value) => value * travel));
        section.body.rotation.set(travel * .34, -travel * .42, travel * section.spin);
        const flash = Math.max(0, 1 - Math.abs(elapsed - 1480) / 420);
        section.material.emissive.set(0x235cfc);
        section.material.emissiveIntensity = reduced ? 0 : flash * .28;
      }
      const x = -.16 + pointer.y * .21;
      const y = -.26 + pointer.x * .25;
      sign.rotation.x = reduced ? -.16 : THREE.MathUtils.lerp(sign.rotation.x,x,.15);
      sign.rotation.y = reduced ? -.26 : THREE.MathUtils.lerp(sign.rotation.y,y,.15);
      sign.rotation.z = .047;
      active ||= Math.abs(x-sign.rotation.x) + Math.abs(y-sign.rotation.y) > .005;
      camera.position.set(0,0,Math.max(7.5,6.92 / camera.aspect));
    } else {
      const { sculpture, ribbon, rim } = model;
      const scroll = Math.max(0,-stage.getBoundingClientRect().top / stage.offsetHeight);
      const x = .16 + pointer.y * .26 + scroll * .31;
      const y = (alternate ? .63 : -.21) + pointer.x * .40 - scroll * .31;
      sculpture.rotation.x = reduced ? x : THREE.MathUtils.lerp(sculpture.rotation.x,x,.105);
      sculpture.rotation.y = reduced ? y : THREE.MathUtils.lerp(sculpture.rotation.y,y,.105);
      const entrance = (1 - amount) ** 2;
      sculpture.rotation.z = .06 + entrance * .28;
      sculpture.position.y = -.075 - entrance * .32;
      ribbon.rotation.z = .54 + scroll * .23 - entrance * .32;
      rim.rotation.x = .43 + scroll * .27;
      active ||= Math.abs(x-sculpture.rotation.x) + Math.abs(y-sculpture.rotation.y) > .005;
      camera.position.set(0,0,Math.max(6.03,5.8 / camera.aspect));
    }
    renderer.render(scene,camera);
    stage.classList.add("model-ready");
    return active;
  }

  function tick(time) {
    if (previousTime && time - previousTime < 28) {
      frame = requestAnimationFrame(tick);
      return;
    }
    elapsed += previousTime ? time - previousTime : 16;
    previousTime = time;
    if (draw()) frame = requestAnimationFrame(tick);
    else {
      frame = 0;
      previousTime = 0;
    }
  }

  function wake() {
    if (!frame && visible && !contextLost && !document.hidden && !preference.matches) frame = requestAnimationFrame(tick);
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    previousTime = 0;
  }

  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
    else stop();
  });
  intersection.observe(stage);

  const resize = new ResizeObserver(([entry]) => {
    const { width,height } = entry.contentRect;
    if (!width || !height || contextLost) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.3, 1100 / Math.max(width,height)));
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
    draw();
  });
  resize.observe(stage);

  stage.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || preference.matches) return;
    const bounds = stage.getBoundingClientRect();
    pointer.x = (event.clientX - bounds.left) / bounds.width - .5;
    pointer.y = (event.clientY - bounds.top) / bounds.height - .5;
    wake();
  });
  stage.addEventListener("pointerleave", () => { pointer.x = pointer.y = 0; wake(); });
  if (!isLight) window.addEventListener("scroll",wake,{ passive:true });

  if (isLight) {
    const logo = stage.closest(".logo-build");
    document.addEventListener("apgrade:assemble",() => { elapsed = 0; wake(); });
    if (logo?.dataset.assemblyStart) {
      elapsed = Math.max(0,performance.now() - Number(logo.dataset.assemblyStart));
      wake();
    }
  }
  if (toggle) {
    toggle.hidden = false;
    toggle.addEventListener("click",() => {
      alternate = !alternate;
      toggle.setAttribute("aria-pressed",String(alternate));
      if (toggleLabel) toggleLabel.textContent = alternate ? "Исходный ракурс" : "Повернуть объект";
      if (preference.matches) draw();
      else wake();
    });
  }

  canvas.addEventListener("webglcontextlost",(event) => {
    event.preventDefault();
    contextLost = true;
    stop();
    intersection.disconnect();
    resize.disconnect();
    stage.classList.remove("model-ready");
    if (toggle) toggle.hidden = true;
  });
  document.addEventListener("visibilitychange",() => { if (document.hidden) stop(); else wake(); });
  preference.addEventListener("change",() => { stop(); draw(); wake(); });
}

if (stage) mount().catch(() => stage.classList.remove("model-ready"));
