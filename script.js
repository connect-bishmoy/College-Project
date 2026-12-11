import * as THREE from 'three';

/* ============================================================
   GRAVITY PHYSICS & WEBGL
   ============================================================ */
const control = { progress: 0, started: false };
const mousePos  = { x: 99, y: 99, isDown: false };

window.addEventListener('pointermove', e => {
  mousePos.x = (e.clientX / window.innerWidth) * 2 - 1;
  mousePos.y = -(e.clientY / window.innerHeight) * 2 + 1;
});
window.addEventListener('mousedown',  () => mousePos.isDown = true);
window.addEventListener('mouseup',    () => mousePos.isDown = false);
window.addEventListener('touchstart', () => mousePos.isDown = true, { passive: true });
window.addEventListener('touchend',   () => mousePos.isDown = false, { passive: true });

const bgLayer = document.getElementById('bgLayer');
const BG_GRADIENTS = [
  'radial-gradient(circle at center, #ffffff 0%, #ecefff 35%, #c2d1ff 100%)',
  'radial-gradient(circle at center, #ffffff 0%, #fbffe5 38%, #e8ff9c 100%)',
  'radial-gradient(circle at center, #ffffff 0%, #fff0f1 38%, #ffd1d5 100%)'
];
bgLayer.style.background = BG_GRADIENTS[0];
let currentBgStage = 0;

const SCROLL_LERP = 0.09;
let targetScroll  = window.scrollY;
let currentScroll = window.scrollY;

window.addEventListener('wheel', (e) => {
  if (e.ctrlKey) return;
  e.preventDefault();
  targetScroll += e.deltaY;
  const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  targetScroll = Math.max(0, Math.min(max, targetScroll));
}, { passive: false });

window.addEventListener('scroll', () => {
  if (Math.abs(window.scrollY - currentScroll) > 2) {
    currentScroll = window.scrollY;
    targetScroll  = window.scrollY;
  }
}, { passive: true });

function smoothScrollLoop() {
  const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  targetScroll = Math.max(0, Math.min(max, targetScroll));

  currentScroll += (targetScroll - currentScroll) * SCROLL_LERP;
  if (Math.abs(targetScroll - currentScroll) < 0.4) currentScroll = targetScroll;

  if (Math.abs(window.scrollY - currentScroll) > 0.5) {
    window.scrollTo(0, currentScroll);
  }

  updateScrollProgress();
  requestAnimationFrame(smoothScrollLoop);
}

function updateScrollProgress() {
  const vh = window.innerHeight || 1;
  control.progress = currentScroll / vh;

  const p = control.progress;
  const stage = p > 1.55 ? 2 : p > 0.7 ? 1 : 0;
  if (stage !== currentBgStage) {
    currentBgStage = stage;
    bgLayer.style.background = BG_GRADIENTS[stage];
  }
}
requestAnimationFrame(smoothScrollLoop);

/* REVEAL OBSERVER */
const revealObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (entry.isIntersecting) {
      entry.target.classList.add('is-in');
      revealObserver.unobserve(entry.target);
    }
  }
}, { threshold: 0.15 });
document.querySelectorAll('.reveal, .reveal-fast').forEach(el => revealObserver.observe(el));

/* MARQUEE */
(function buildMarquee() {
  const words = ['Less noise', 'More gravity', 'Design with weight', "Let's build"];
  const group = words.map(w => `<span class="marquee-item">${w}</span><span class="marquee-dot"></span>`).join('');
  document.getElementById('marqueeTrack').innerHTML = `<div class="marquee-group">${group}</div><div class="marquee-group">${group}</div>`;
})();

/* LOADER */
const loaderEl      = document.getElementById('loader');
const loaderStatus  = document.getElementById('loaderStatus');
const loaderFill    = document.getElementById('loaderFill');
const loaderCounter = document.getElementById('loaderCounter');

let loaderValue   = 0;
let loaderReady   = false;
let loaderLeaving = false;
let loaderFinished = false;
let lastLoaderTime = performance.now();

function markSceneReady() { if (!loaderFinished) loaderReady = true; }
function onLoaderDone() {
  loaderFinished = true;
  control.started = true;
  document.getElementById('siteHeader').classList.add('is-in');
  document.getElementById('hero').classList.add('is-in');
}

function loaderTick(now) {
  const dt = Math.min((now - lastLoaderTime) / 1000, 0.05);
  lastLoaderTime = now;

  if (!loaderLeaving) {
    if (loaderReady) {
      loaderValue += (100 - loaderValue) * 6 * dt;
      if (loaderValue >= 99.4) loaderValue = 100;
    } else {
      loaderValue += (92 - loaderValue) * 1.7 * dt;
    }

    const shown = Math.min(100, Math.floor(loaderValue));
    loaderFill.style.width = loaderValue + '%';
    loaderCounter.textContent = String(shown).padStart(3, '0') + '%';
    loaderStatus.textContent = loaderValue < 100 ? 'Calibrating workspace' : 'Entering orbit';

    if (loaderValue >= 99.9 && loaderReady) {
      loaderLeaving = true;
      setTimeout(() => loaderEl.classList.add('is-leaving'), 140);
      setTimeout(() => onLoaderDone(), 140 + 520);
    }
  }
  requestAnimationFrame(loaderTick);
}
requestAnimationFrame(loaderTick);
setTimeout(() => { if (!loaderFinished) markSceneReady(); }, 6000);

/* THREE.JS SCENE */
let currentBallColor = '#2F69FF';
let sceneHandle = null;

function buildScene(ballColor) {
  if (sceneHandle) { sceneHandle.destroy(); sceneHandle = null; }
  const container = document.getElementById('webgl');
  container.innerHTML = '';
  const canvas = document.createElement('canvas');
  canvas.style.display = 'block';
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, container.clientWidth / container.clientHeight, 0.1, 100);
  camera.position.set(0, 0, 11);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const hemiLight = new THREE.HemisphereLight(0xffffff, new THREE.Color(ballColor), 1.6);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.4);
  keyLight.position.set(-6, 10, 8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width = 2048;
  keyLight.shadow.mapSize.height = 2048;
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 30;
  keyLight.shadow.camera.left = -8;
  keyLight.shadow.camera.right = 8;
  keyLight.shadow.camera.top = 8;
  keyLight.shadow.camera.bottom = -8;
  keyLight.shadow.bias = -0.0003;
  keyLight.shadow.radius = 12.0;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xffffff, 1.25);
  rimLight.position.set(8, 7, -8);
  scene.add(rimLight);

  const frontLight = new THREE.DirectionalLight(0xffffff, 0.4);
  frontLight.position.set(0, 0, 11);
  scene.add(frontLight);

  const sideBounceLight = new THREE.DirectionalLight(0xffffff, 0.3);
  sideBounceLight.position.set(-9, -2, 4);
  scene.add(sideBounceLight);

  let viewportWidth = 10;
  let viewportHeight = 6;
  const updateFrustumBounds = () => {
    const fovRad = THREE.MathUtils.degToRad(camera.fov);
    viewportHeight = 2 * Math.tan(fovRad / 2) * camera.position.z;
    viewportWidth = viewportHeight * (container.clientWidth / container.clientHeight);
  };
  updateFrustumBounds();

  const isMobile = window.innerWidth < 768;
  const ballCount = isMobile ? 54 : 96;

  const getDynamicColors = (baseColor) => {
    const hex = baseColor.toLowerCase();
    if (hex === '#e1fc03') return { pastel: new THREE.Color('#FBFFE2'), light: new THREE.Color('#EFFE69'), medium: new THREE.Color('#E1FC03'), deep: new THREE.Color('#B1E200'), glass: new THREE.Color('#DCFF32') };
    if (hex === '#ffc5c2' || hex === '#ffa19e') return { pastel: new THREE.Color('#FFF5F4'), light: new THREE.Color('#FFECEB'), medium: new THREE.Color('#FFA6B3'), deep: new THREE.Color('#FF4D6D'), glass: new THREE.Color('#FFA6B3') };
    if (hex === '#96e5ff') return { pastel: new THREE.Color('#F0F9FF'), light: new THREE.Color('#C9F1FF'), medium: new THREE.Color('#96E5FF'), deep: new THREE.Color('#2BA5FF'), glass: new THREE.Color('#98E4FF') };
    if (hex === '#2f69ff') return { pastel: new THREE.Color('#ECEFFF'), light: new THREE.Color('#A8C1FF'), medium: new THREE.Color('#2F69FF'), deep: new THREE.Color('#0A33BF'), glass: new THREE.Color('#4D80FF') };
    if (hex === '#141414' || hex === '#000000') return { pastel: new THREE.Color('#D8D8D8'), light: new THREE.Color('#555555'), medium: new THREE.Color('#242424'), deep: new THREE.Color('#0A0A0A'), glass: new THREE.Color('#1F1F1F') };
    const c = new THREE.Color(baseColor);
    return { pastel: c.clone().offsetHSL(0, -0.15, 0.25), light: c.clone().offsetHSL(0, -0.05, 0.12), medium: c.clone(), deep: c.clone().offsetHSL(0.01, 0.1, -0.12), glass: c.clone() };
  };

  const palette = getDynamicColors(ballColor);
  const isBlack = ['#141414', '#18181b', '#000000'].includes(ballColor.toLowerCase());
  const palHero = palette;
  const palLime = getDynamicColors('#E1FC03');
  const palPink = getDynamicColors('#FFC5C2');
  const ROLES = ['pastel', 'light', 'medium', 'deep', 'glass'];
  const curPal = { pastel: new THREE.Color(), light: new THREE.Color(), medium: new THREE.Color(), deep: new THREE.Color(), glass: new THREE.Color() };

  const sphereGeometry = new THREE.SphereGeometry(1, 48, 48);
  const balls = [];

  for (let i = 0; i < ballCount; i++) {
    let radius = 0.33;
    const rand = Math.random();
    if (rand < 0.3) radius = 0.27 + Math.random() * 0.12;
    else if (rand < 0.8) radius = 0.42 + Math.random() * 0.18;
    else radius = 0.66 + Math.random() * 0.21;

    const mass = Math.pow(radius, 3);
    let chosenColor = palette.medium;
    let color = palette.medium;
    let sphereMat;
    let role = 'medium';
    const isGlass = Math.random() < 0.22 && !isBlack;

    if (isGlass) {
      sphereMat = new THREE.MeshPhysicalMaterial({
        color: palette.glass, roughness: 0.08, metalness: 0.0, clearcoat: 1.0, clearcoatRoughness: 0.03, transmission: 0.95, ior: 1.485, thickness: 2.2, specularColor: new THREE.Color('#ffffff'), specularIntensity: 1.0, attenuationColor: palette.pastel, attenuationDistance: 1.0, emissive: palette.glass, emissiveIntensity: 0.12, transparent: true
      });
      color = palette.glass; role = 'glass';
    } else {
      const colorRand = Math.random();
      if (colorRand < 0.25) { chosenColor = palette.pastel; role = 'pastel'; }
      else if (colorRand < 0.55) { chosenColor = palette.light; role = 'light'; }
      else if (colorRand < 0.85) { chosenColor = palette.medium; role = 'medium'; }
      else { chosenColor = palette.deep; role = 'deep'; }
      sphereMat = new THREE.MeshPhysicalMaterial({
        color: chosenColor, roughness: 0.44, metalness: 0.0, clearcoat: 0.24, clearcoatRoughness: 0.35, emissive: isBlack ? new THREE.Color('#000000') : chosenColor, emissiveIntensity: isBlack ? 0.0 : 0.08, transparent: true
      });
      color = chosenColor;
    }

    const group = new THREE.Group();
    const sphereMesh = new THREE.Mesh(sphereGeometry, sphereMat);
    sphereMesh.scale.setScalar(radius);
    sphereMesh.castShadow = true;
    sphereMesh.receiveShadow = true;
    group.add(sphereMesh);
    scene.add(group);

    balls.push({
      id: i, radius, mass, position: new THREE.Vector3(0, 0, 0), velocity: new THREE.Vector3(), meshGroup: group, sphere: sphereMesh, material: sphereMat, role, isGlass, visualScale: radius, color, restPosition: new THREE.Vector3(0, 0, 0), shapeTarget: new THREE.Vector3(), angleY: Math.random() * Math.PI * 2, angleZ: 0.1 + Math.random() * 0.45
    });
  }

  const meanRadius = balls.reduce((sum, b) => sum + b.radius, 0) / balls.length;
  let shapeScale = 1;

  const inHeart = (x, y) => {
    const a = x * x + y * y - 1;
    return a * a * a - x * x * y * y * y <= 0;
  };

  const assignHeartTargets = () => {
    const S = Math.min(viewportWidth * 0.30, viewportHeight * 0.27);
    const baseCY = -viewportHeight * 0.03;
    shapeScale = Math.max(0.3, Math.min(1, (S * 0.45 / 2.3) / meanRadius));
    for (let i = 0; i < balls.length; i++) {
      let x = 0, y = 0, tries = 0;
      do {
        x = (Math.random() * 2 - 1) * 1.25;
        y = Math.random() * 2.55 - 1.4;
        tries++;
      } while (!inHeart(x, y) && tries < 60);
      balls[i].shapeTarget.set(x * S, (y + 0.12) * S + baseCY, (Math.random() - 0.5) * 0.35);
    }
  };
  assignHeartTargets();

  const scatterFar = (withInwardVelocity) => {
    const R = Math.max(viewportWidth, viewportHeight) * 1.5;
    for (const b of balls) {
      const a = Math.random() * Math.PI * 2;
      const px = Math.cos(a) * R * 1.25;
      const py = Math.sin(a) * R * 0.85;
      const pz = (Math.random() - 0.5) * 4;
      b.position.set(px, py, pz);
      b.meshGroup.position.copy(b.position);
      if (withInwardVelocity) b.velocity.set(-px, -py, -pz).normalize().multiplyScalar(0.08 + Math.random() * 0.05);
      else b.velocity.set(0, 0, 0);
    }
  };
  scatterFar(false);

  const params = { gravity: 0, rebound: -0.3, mouseRepelForce: 0.05, mouseRepelRadius: 4.4, damping: 0.91, centerAttractForce: 0.0035, bounciness: 0.02 };
  const mouseProjVec  = new THREE.Vector3();
  const mouseWorld3D  = new THREE.Vector3();
  const updateMouse3D = () => {
    if (!mousePos) return;
    mouseProjVec.set(mousePos.x, mousePos.y, 0.5);
    mouseProjVec.unproject(camera);
    const dir = mouseProjVec.sub(camera.position).normalize();
    const distance = -camera.position.z / dir.z;
    mouseWorld3D.copy(camera.position).add(dir.multiplyScalar(distance));
  };

  const clamp01     = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const smoothstep  = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const lerp        = (a, b, t) => a + (b - a) * t;
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

  let animationFrameId = 0;
  const clock = new THREE.Clock();
  let localStarted = false;
  let entranceStart = 0;
  let reportedReady = false;

  const diffVec = new THREE.Vector3(), collideDiff = new THREE.Vector3(), relVel = new THREE.Vector3();
  const deltaPos = new THREE.Vector3(), rotAxis = new THREE.Vector3(), prevMouseWorld = new THREE.Vector3();
  let mouseSpeed = 0;

  const simulateAndRender = () => {
    animationFrameId = requestAnimationFrame(simulateAndRender);
    const time = clock.getElapsedTime();
    clock.getDelta();
    updateMouse3D();
    const ctrl = control;

    if (ctrl?.started && !localStarted) {
      localStarted = true;
      entranceStart = time;
      scatterFar(true);
    }
    if (!localStarted) {
      renderer.render(scene, camera);
      if (!reportedReady) { reportedReady = true; markSceneReady(); }
      return;
    }

    const progress = ctrl?.progress ?? 0;
    const heroF   = 1 - smoothstep(0.30, 0.80, progress);
    const dropRaw = smoothstep(0.40, 0.95, progress);
    const flyF    = smoothstep(2.7, 3.45, progress);
    const shapeF  = smoothstep(1.40, 2.05, progress) * (1 - smoothstep(2.55, 3.0, progress));
    const dropF   = dropRaw * (1 - smoothstep(1.25, 1.75, progress));

    const bLime = smoothstep(0.55, 1.05, progress);
    const bPink = smoothstep(1.40, 1.95, progress);
    for (const role of ROLES) {
      curPal[role].copy(palHero[role]).lerp(palLime[role], bLime).lerp(palPink[role], bPink);
    }
    hemiLight.groundColor.copy(curPal.medium);

    const entranceT = easeOutCubic(clamp01((time - entranceStart) / 2.2));
    const attractionBoost = lerp(7.5, 1, entranceT);
    const isMouseInteracting = !!mousePos && (Math.abs(mousePos.x) < 0.99 || Math.abs(mousePos.y) < 0.99);
    
    mouseSpeed = isMouseInteracting ? mouseWorld3D.distanceTo(prevMouseWorld) : 0;
    if (mouseSpeed > 3) mouseSpeed = 3;
    prevMouseWorld.copy(mouseWorld3D);

    let damping = 0.91;
    damping = lerp(damping, 0.992, dropF);
    damping = lerp(damping, 0.90, shapeF);
    damping = lerp(damping, 0.985, flyF);

    const camZ = camera.position.z;
    const clusterActive = Math.max(heroF, entranceT < 1 ? 1 : 0);

    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (heroF > 0.01) {
        b.velocity.x += Math.sin(time * 0.4 + b.id * 1.5) * 0.0004 * b.radius * heroF;
        b.velocity.y += Math.cos(time * 0.5 + b.id * 1.2) * 0.0004 * b.radius * heroF;
        b.velocity.z += Math.sin(time * 0.35 + b.id) * 0.0001 * heroF;
      }
      const clusterStrength = params.centerAttractForce * attractionBoost * clusterActive;
      if (clusterStrength > 0.00001) {
        b.velocity.x += (0 - b.position.x) * clusterStrength * 0.38;
        b.velocity.y += (0 - b.position.y) * clusterStrength * 1.85;
        b.velocity.z += (0 - b.position.z) * clusterStrength * 1.8;
      }
      if (dropF > 0.001) b.velocity.y -= 0.011 * dropF;
      if (shapeF > 0.001) {
        const k = 0.06 * shapeF;
        b.velocity.x += (b.shapeTarget.x - b.position.x) * k;
        b.velocity.y += (b.shapeTarget.y - b.position.y) * k;
        b.velocity.z += (b.shapeTarget.z - b.position.z) * k;
      }
      if (flyF > 0.001) {
        const stagger = (b.id * 0.6180339887) % 1;
        const local = smoothstep(stagger * 0.55, stagger * 0.55 + 0.45, flyF);
        b.velocity.z += 0.05 * local;
        b.velocity.x += b.position.x * 0.006 * local;
        b.velocity.y += b.position.y * 0.006 * local;
      }
      if (mousePos && isMouseInteracting) {
        diffVec.subVectors(b.position, mouseWorld3D);
        const rawDist = diffVec.length();
        const down = mousePos.isDown;
        const activeRepelRadius = down ? params.mouseRepelRadius * 1.4 : params.mouseRepelRadius;
        const activeRepelForce  = down ? params.mouseRepelForce * 1.7 : params.mouseRepelForce;
        if (rawDist < activeRepelRadius && rawDist > 0.0001) {
          const ratio = rawDist / activeRepelRadius;
          const smoothFactor = 1.0 - (ratio * ratio * (3.0 - 2.0 * ratio));
          const speedBoost = 1 + mouseSpeed * 3.2;
          const push = smoothFactor * activeRepelForce * speedBoost;
          diffVec.normalize();
          diffVec.z *= 0.12;
          diffVec.normalize();
          b.velocity.addScaledVector(diffVec, push);
        }
      }
      b.velocity.multiplyScalar(damping);
      b.position.addScaledVector(b.velocity, 1);
      const c = b.isGlass ? curPal.glass : curPal[b.role];
      b.material.color.copy(c);
      if (!isBlack) b.material.emissive.copy(c);
      b.material.opacity = flyF > 0.001 ? 1 - smoothstep(camZ - 2.6, camZ - 0.3, b.position.z) : 1;
      const targetVis = b.radius * (1 - (1 - shapeScale) * shapeF);
      b.visualScale += (targetVis - b.visualScale) * 0.12;
      b.sphere.scale.setScalar(b.visualScale);
    }

    const collideScale = 0.28 * (1 - 0.93 * shapeF) * (1 - flyF);
    for (let step = 0; step < 4; step++) {
      for (let i = 0; i < balls.length; i++) {
        for (let j = i + 1; j < balls.length; j++) {
          const b1 = balls[i], b2 = balls[j];
          collideDiff.subVectors(b2.position, b1.position);
          const dist = collideDiff.length();
          const minDist = b1.visualScale + b2.visualScale;
          if (dist < minDist && dist > 0.001) {
            const overlap = minDist - dist;
            collideDiff.multiplyScalar(1 / dist);
            const totalMass = b1.mass + b2.mass;
            const ratio1 = b2.mass / totalMass, ratio2 = b1.mass / totalMass;
            b1.position.addScaledVector(collideDiff, -overlap * ratio1 * collideScale);
            b2.position.addScaledVector(collideDiff,  overlap * ratio2 * collideScale);
            relVel.subVectors(b2.velocity, b1.velocity);
            const velAlongNormal = relVel.dot(collideDiff);
            if (velAlongNormal < -0.0001) {
              const impulse = -(1 + params.bounciness) * velAlongNormal / (1 / b1.mass + 1 / b2.mass);
              b1.velocity.addScaledVector(collideDiff, -impulse / b1.mass);
              b2.velocity.addScaledVector(collideDiff,  impulse / b2.mass);
            }
          }
        }
      }
    }

    const xBound = viewportWidth / 2 - 0.2, topY = viewportHeight / 2 - 0.05, floorY = -viewportHeight / 2 + 0.05, zBound = 2.0;
    const restitution = 0.30 + 0.35 * dropF;
    const contain = flyF < 0.5, zContain = flyF < 0.02;

    for (let i = 0; i < balls.length; i++) {
      const b = balls[i], r = b.visualScale;
      if (contain) {
        if (b.position.x < -xBound - r) { b.position.x = -xBound - r; b.velocity.x *= params.rebound; }
        else if (b.position.x > xBound + r) { b.position.x = xBound + r; b.velocity.x *= params.rebound; }
        if (b.position.y - r < floorY) {
          b.position.y = floorY + r;
          if (b.velocity.y < 0) b.velocity.y = -b.velocity.y * restitution;
          if (dropF > 0.3) { b.velocity.x *= 0.86; b.velocity.z *= 0.86; }
        }
        if (b.position.y + r > topY) {
          b.position.y = topY - r;
          if (b.velocity.y > 0) b.velocity.y *= params.rebound;
        }
      }
      if (zContain) {
        if (b.position.z < -zBound) { b.position.z = -zBound; b.velocity.z *= params.rebound; }
        else if (b.position.z > zBound) { b.position.z = zBound; b.velocity.z *= params.rebound; }
      }
      deltaPos.copy(b.position).sub(b.meshGroup.position);
      if (deltaPos.lengthSq() > 0.000001) {
        rotAxis.set(deltaPos.y, -deltaPos.x, 0).normalize();
        const rotAngle = (deltaPos.length() / b.radius) * 0.95;
        b.meshGroup.rotateOnWorldAxis(rotAxis, rotAngle);
      }
      b.meshGroup.position.copy(b.position);
    }

    renderer.render(scene, camera);
    if (!reportedReady) { reportedReady = true; markSceneReady(); }
  };
  simulateAndRender();

  const handleResize = () => {
    const width = container.clientWidth, height = container.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
    updateFrustumBounds();
    assignHeartTargets();
  };
  new ResizeObserver(handleResize).observe(container);

  return {
    destroy() {
      cancelAnimationFrame(animationFrameId);
      scene.traverse(obj => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
          else obj.material.dispose();
        }
      });
      renderer.dispose();
      if (renderer.forceContextLoss) renderer.forceContextLoss();
      container.innerHTML = '';
    }
  };
}
buildScene(currentBallColor);


/* ============================================================
   APP LOGIC (CoverPage Studio)
   ============================================================ */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

const toastEl = $('#toast');
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  setTimeout(() => toastEl.classList.remove('show'), 3000);
}

function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'numeric', year: 'numeric' }).replace(/\//g, '.');
}

// LOGO LOGIC
let logoDataUrl = null;
let selectedEmblemId = null;

const EMBLEMS = [
  { id: 'tcea', label: 'College Logo', src: 'imagelogo.png' }
];
const emblemGrid = $('#emblemGrid');

// Build emblem button
EMBLEMS.forEach(e => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'emblem-btn';
  btn.dataset.emblemId = e.id;
  btn.innerHTML = `<img src="${e.src}" alt="Logo" onerror="this.style.display='none'; this.nextElementSibling.style.display='block';"><span style="display:none; margin-top:12px; font-size:10px;">No Image</span><span>${e.label}</span>`;
  btn.addEventListener('click', () => selectEmblem(e));
  emblemGrid.appendChild(btn);
});

function selectEmblem(emblem) {
  logoDataUrl = emblem.src;
  selectedEmblemId = emblem.id;
  $$('.emblem-btn').forEach(b => b.classList.toggle('is-selected', b.dataset.emblemId === emblem.id));
  $('#logoUploadPreview').innerHTML = '';
  $('#logoUpload').value = '';
  renderLogo();
}

$('#logoUpload').addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    logoDataUrl = ev.target.result;
    selectedEmblemId = null;
    $$('.emblem-btn').forEach(b => b.classList.remove('is-selected'));
    $('#logoUploadPreview').innerHTML = `
      <div style="display:flex; align-items:center; gap:12px; padding:10px; background:#fff; border-radius:10px;">
        <img src="${logoDataUrl}" style="width:40px; height:40px; object-fit:contain; border-radius:50%;">
        <span style="font-size:12px; font-weight:600; flex:1;">${file.name}</span>
        <button type="button" onclick="clearLogo()" style="background:none; border:none; color:red; cursor:pointer; font-size:16px;">✕</button>
      </div>`;
    renderLogo();
  };
  reader.readAsDataURL(file);
});

window.clearLogo = function() {
  logoDataUrl = null; selectedEmblemId = null;
  $('#logoUpload').value = ''; $('#logoUploadPreview').innerHTML = '';
  $$('.emblem-btn').forEach(b => b.classList.remove('is-selected'));
  renderLogo();
}

function renderLogo() {
  const el = $('#pv-logo');
  el.innerHTML = '';
  el.classList.remove('is-visible');
  if (logoDataUrl) {
    const img = document.createElement('img');
    img.src = logoDataUrl;
    el.appendChild(img);
    el.classList.add('is-visible');
  }
}

// PREVIEW LOGIC
const form = {
  college: $('#fCollege'), course: $('#fCourse'), subject: $('#fSubject'), paperCode: $('#fPaperCode'),
  semester: $('#fSemester'), date: $('#fDate'), type: $('#fType'),
  facultyName: $('#fFacultyName'), facultyDesig: $('#fFacultyDesig'), facultyDept: $('#fFacultyDept'),
  studentName: $('#fStudentName'), studentId: $('#fStudentId'), roll: $('#fRoll'), studentDept: $('#fStudentDept')
};

function setText(id, val, fallback) {
  const el = document.getElementById(id);
  if (!el) return;
  if (val && val.trim() !== '') {
    el.textContent = val.trim();
    el.style.color = '#000';
  } else {
    el.textContent = fallback;
    el.style.color = '#a3a3a3';
  }
}

function updatePreview() {
  setText('pv-type', form.type.value, 'Lab Copy');
  setText('pv-college', form.college.value, 'Techno College of Engineering Agartala');
  setText('pv-subject', form.subject.value, 'Physics Laboratory');
  setText('pv-paperCode', form.paperCode.value, 'BS - 105');
  setText('pv-facultyName', form.facultyName.value, 'Faculty Name');
  setText('pv-facultyDesig', form.facultyDesig.value, 'Assistant Professor');
  setText('pv-facultyDept', form.facultyDept.value, 'Department');
  setText('pv-facultyCollege', form.college.value, 'College Name');
  setText('pv-studentName', form.studentName.value, 'Student Name');
  setText('pv-studentId', form.studentId.value, '—');
  setText('pv-studentDept', form.studentDept.value, 'Department');
  setText('pv-semester', form.semester.value, '—');
  setText('pv-date', formatDate(form.date.value), '—');
}

Object.values(form).forEach(input => {
  if (input) {
    input.addEventListener('input', updatePreview);
    input.addEventListener('change', updatePreview);
  }
});

// PDF DOWNLOAD
const consentCheck = $('#consentCheck');

async function downloadPDF() {
  if (!consentCheck.checked) {
    toast('Please tick the consent checkbox first.');
    return;
  }
  const btn = $('#downloadBtn');
  const orig = btn.textContent;
  btn.textContent = 'Generating...';
  btn.disabled = true;

  try {
    await document.fonts.ready;
    const isA4 = $('#paperSize').value === 'a4';
    const w = isA4 ? 794 : 816;
    const h = isA4 ? 1123 : 1056;

    const clone = $('#coverPage').cloneNode(true);
    clone.style.position = 'fixed';
    clone.style.left = '-20000px';
    clone.style.width = w + 'px';
    clone.style.height = h + 'px';
    clone.style.aspectRatio = 'auto';
    clone.style.boxShadow = 'none';
    clone.style.maxWidth = 'none';
    document.body.appendChild(clone);

    await new Promise(r => setTimeout(r, 50));

    const canvas = await html2canvas(clone, { scale: 2, useCORS: true, bgcolor: '#fff', width: w, height: h });
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: 'mm', format: isA4 ? 'a4' : 'letter' });
    
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, isA4 ? 210 : 215.9, isA4 ? 297 : 279.4, undefined, 'FAST');
    pdf.save('cover-page.pdf');
    toast('PDF Downloaded successfully!');
    document.body.removeChild(clone);
  } catch (err) {
    console.error(err);
    toast('Error generating PDF.');
  } finally {
    btn.textContent = orig;
    btn.disabled = false;
  }
}

$('#downloadBtn').addEventListener('click', downloadPDF);
$('#headerDownloadBtn').addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: 'smooth' });
  setTimeout(downloadPDF, 500);
});

// RESET
$('#resetBtn').addEventListener('click', () => {
  form.college.value = 'Techno College of Engineering Agartala';
  form.course.value = ''; form.subject.value = ''; form.paperCode.value = '';
  form.semester.value = ''; form.facultyName.value = ''; form.facultyDesig.value = '';
  form.facultyDept.value = ''; form.studentName.value = ''; form.studentId.value = '';
  form.roll.value = ''; form.studentDept.value = '';
  form.type.value = 'Lab Copy';
  form.date.value = new Date().toISOString().slice(0, 10);
  consentCheck.checked = false;
  
  clearLogo();
  selectEmblem(EMBLEMS[0]);
  updatePreview();
  toast('Form reset.');
});

// MODALS
function openModal(id) {
  const m = $(`#modal-${id}`);
  if (!m) return;
  m.classList.add('is-open');
  m.querySelector('.modal-close').focus();
}
function closeModal(m) {
  if (!m) return;
  m.classList.remove('is-open');
}
document.addEventListener('click', e => {
  const open = e.target.closest('[data-open-modal]');
  if (open) { e.preventDefault(); openModal(open.dataset.openModal); return; }
  const close = e.target.closest('[data-close-modal]');
  if (close) { closeModal(close.closest('.modal')); return; }
  if (e.target.classList.contains('modal')) closeModal(e.target);
});

$('#paperSize').addEventListener('change', (e) => {
  $('#coverPage').style.aspectRatio = e.target.value === 'a4' ? '210 / 297' : '215.9 / 279.4';
});

// INIT
form.date.value = new Date().toISOString().slice(0, 10);
selectEmblem(EMBLEMS[0]);
updatePreview();