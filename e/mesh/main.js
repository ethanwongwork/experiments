import '@fontsource-variable/fraunces/full.css';
import '@fontsource-variable/jetbrains-mono';
import * as THREE from 'three';
import gsap from 'gsap';
import { shell } from '../../src/shell.js';
import { exportable } from '../../src/export.js';
import { fitReel, reelCanvas } from '../../src/frame.js';
import frag from './mesh.frag?raw';

const { gui, thumb, reduced } = shell('mesh');

// Four colours, mapped through a domain-warped noise field. Click for the next palette.
const palettes = [
  { name: 'Dusk', colors: ['#0b0a24', '#3624d6', '#ff5b2e', '#ffd8b0'] },
  { name: 'Lagoon', colors: ['#01161c', '#00707d', '#5ce1b9', '#f3f0de'] },
  { name: 'Acid', colors: ['#0c0c0c', '#2f37ff', '#c6ff1a', '#f4f4f0'] },
  { name: 'Bloom', colors: ['#2a0712', '#c2124f', '#ff8db0', '#fff1f4'] },
  { name: 'Ember', colors: ['#120604', '#7a1500', '#ff7a00', '#fff3c4'] },
];
// ?palette=lagoon picks the starting palette (and the one exports draw in).
const fromURL = palettes.findIndex((x) => x.name.toLowerCase() === (new URLSearchParams(location.search).get('palette') ?? '').toLowerCase());
const start = Math.max(0, fromURL);
const p = { speed: 0.08, warp: 0.9, scale: 0.55, grain: 0.05, palette: start };

// The field runs around a closed path once every LOOP seconds at the default speed.
const LOOP = 8, FPS = 30, SPEED = 0.08;
const angle = (t) => ((t / LOOP) % 1) * Math.PI * 2;

const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: thumb });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
document.getElementById('stage').append(renderer.domElement);

const uniforms = {
  uTime: { value: 0 },
  uRes: { value: new THREE.Vector2() },
  uPointer: { value: new THREE.Vector2(0.5, 0.5) },
  uPull: { value: 0.35 },
  uSeed: { value: 0 },
  uWarp: { value: p.warp },
  uScale: { value: p.scale },
  uGrain: { value: p.grain },
  uColors: { value: palettes[start].colors.map((c) => new THREE.Color(c)) },
};

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
scene.add(
  new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position, 1.0); }',
      fragmentShader: frag,
    }),
  ),
);

// Legend: the palette's name and hex values.
const legend = document.createElement('ul');
legend.className = 'legend';
const name = document.createElement('p');
name.className = 'name';
document.body.append(name, legend);

function showLegend(i) {
  const pal = palettes[i];
  name.textContent = pal.name;
  legend.innerHTML = pal.colors.map((c) => `<li><i style="--c:${c}"></i>${c}</li>`).join('');
}

function setPalette(i) {
  p.palette = i;
  showLegend(i);
  palettes[i].colors.forEach((hex, k) => {
    const to = new THREE.Color(hex);
    gsap.to(uniforms.uColors.value[k], { r: to.r, g: to.g, b: to.b, duration: 1.4, ease: 'power3.inOut', delay: k * 0.06 });
  });
  gsap.fromTo(name, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 1.2, ease: 'expo.out' });
}

// The live page shows the reel as a 9:16 frame fitted to the window.
let box = fitReel(innerWidth, innerHeight);
const pointer = new THREE.Vector2(0.5, 0.5);
addEventListener('pointermove', (e) => pointer.set((e.clientX - box.x) / box.w, 1 - (e.clientY - box.y) / box.h));
addEventListener('click', () => setPalette((p.palette + 1) % palettes.length));

const live = new THREE.Vector2();
function resize() {
  box = fitReel(innerWidth, innerHeight);
  renderer.setSize(box.w, box.h, false);
  Object.assign(renderer.domElement.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px`, height: `${box.h}px` });
  renderer.getDrawingBufferSize(live);
  name.style.fontSize = `${Math.min(200, box.w * 0.26)}px`;
}
addEventListener('resize', resize);
resize();
showLegend(start);

gui.add(p, 'speed', 0, 0.6, 0.01);
gui.add(p, 'warp', 0, 4, 0.01).onChange((v) => (uniforms.uWarp.value = v));
gui.add(p, 'scale', 0.3, 4, 0.01).onChange((v) => (uniforms.uScale.value = v));
gui.add(p, 'grain', 0, 0.2, 0.005).onChange((v) => (uniforms.uGrain.value = v));
gui.add(p, 'palette', Object.fromEntries(palettes.map((x, i) => [x.name, i]))).onChange(setPalette);

// Exports: their own renderer, the URL's palette (Dusk by default), no pointer, default speed,
// grain seeded by frame index. angle(LOOP) = angle(0) and the seed wraps, so the loop closes.
let exportRenderer = null;
const exportColors = palettes[start].colors.map((c) => new THREE.Color(c));
function renderAt(t, size) {
  const out = reelCanvas(size);
  if (!exportRenderer) exportRenderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
  exportRenderer.setPixelRatio(1);
  exportRenderer.setSize(out.width, out.height, false);
  const keep = { time: uniforms.uTime.value, pull: uniforms.uPull.value, seed: uniforms.uSeed.value, colors: uniforms.uColors.value };
  uniforms.uTime.value = angle(t);
  uniforms.uPull.value = 0;
  uniforms.uSeed.value = Math.round(t * FPS) % (LOOP * FPS);
  uniforms.uColors.value = exportColors;
  uniforms.uRes.value.set(out.width, out.height);
  exportRenderer.render(scene, camera);
  out.getContext('2d').drawImage(exportRenderer.domElement, 0, 0);
  uniforms.uTime.value = keep.time;
  uniforms.uPull.value = keep.pull;
  uniforms.uSeed.value = keep.seed;
  uniforms.uColors.value = keep.colors;
  return out;
}
exportable({ loop: LOOP, fps: FPS, render: renderAt });

// Live: the same path, its pace set by the speed tweak (0.08 is the export's pace).
let clock = 0, frameNo = 0;
const timer = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(0.1, timer.getDelta());
  if (!thumb) clock += dt * (p.speed / SPEED) * (reduced ? 0.25 : 1);
  uniforms.uTime.value = angle(clock);
  uniforms.uSeed.value = thumb ? 0 : frameNo++ % (LOOP * FPS);
  uniforms.uPull.value = thumb ? 0 : 0.35;
  uniforms.uPointer.value.lerp(pointer, 0.04);
  uniforms.uRes.value.copy(live);
  renderer.render(scene, camera);
});
