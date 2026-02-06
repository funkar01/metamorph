import './style.css';
import * as THREE from 'three';
import { ParticleSystem } from './ParticleSystem.js';
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const app = document.querySelector('#app');

// Scene Setup
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x000000, 0.05);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.z = 15;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
app.appendChild(renderer.domElement);

// Controls
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;

// Axes Helper
const axesHelper = new THREE.AxesHelper(5);
scene.add(axesHelper);

let currentDebugBoxHelper = null;

// Particles
const particleSystem = new ParticleSystem(scene, 5000);

// Font Loading & Text Generation
const loader = new FontLoader();
let loadedFont = null;

function makeTextSprite(message, parameters) {
  if (parameters === undefined) parameters = {};
  const fontface = parameters.hasOwnProperty("fontface") ? parameters["fontface"] : "Arial";
  const fontsize = parameters.hasOwnProperty("fontsize") ? parameters["fontsize"] : 24;
  const borderThickness = parameters.hasOwnProperty("borderThickness") ? parameters["borderThickness"] : 0;
  const borderColor = parameters.hasOwnProperty("borderColor") ? parameters["borderColor"] : { r: 0, g: 0, b: 0, a: 1.0 };
  const backgroundColor = parameters.hasOwnProperty("backgroundColor") ? parameters["backgroundColor"] : { r: 255, g: 255, b: 255, a: 0.0 };
  const textColor = parameters.hasOwnProperty("textColor") ? parameters["textColor"] : { r: 255, g: 255, b: 255, a: 1.0 };

  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  context.font = "Bold " + fontsize + "px " + fontface;

  // get size data (height depends only on font size)
  const metrics = context.measureText(message);
  const textWidth = metrics.width;

  // background color
  context.fillStyle = "rgba(" + backgroundColor.r + "," + backgroundColor.g + "," + backgroundColor.b + "," + backgroundColor.a + ")";
  context.strokeStyle = "rgba(" + borderColor.r + "," + borderColor.g + "," + borderColor.b + "," + borderColor.a + ")";

  context.lineWidth = borderThickness;
  // context.fillStyle = "rgba(0, 0, 0, 0)"; // Transparent

  context.fillStyle = "rgba(" + textColor.r + "," + textColor.g + "," + textColor.b + "," + textColor.a + ")";
  context.fillText(message, borderThickness, fontsize + borderThickness);

  const texture = new THREE.CanvasTexture(canvas);
  const spriteMaterial = new THREE.SpriteMaterial({ map: texture });
  const sprite = new THREE.Sprite(spriteMaterial);

  // Scale sprite to match font size roughly in world units
  sprite.scale.set(1, 0.5, 1.0);
  return sprite;
}

function createAxisLabels() {
  const labels = ['X', 'Y', 'Z'];
  const positions = [
    new THREE.Vector3(6, 0, 0),
    new THREE.Vector3(0, 6, 0),
    new THREE.Vector3(0, 0, 6)
  ];
  const colors = [
    { r: 255, g: 0, b: 0, a: 1.0 }, // Red
    { r: 0, g: 255, b: 0, a: 1.0 }, // Green
    { r: 0, g: 0, b: 255, a: 1.0 }  // Blue
  ];

  labels.forEach((text, i) => {
    const sprite = makeTextSprite(text, {
      fontsize: 64,
      textColor: colors[i]
    });
    sprite.position.copy(positions[i]);
    // Adjust scale so they aren't tiny or huge. 64px font mapped to 1x1 sprite is blurry if zoomed.
    // Let's make world scale reasonable.
    sprite.scale.set(2, 1, 1);
    scene.add(sprite);
  });
}

loader.load('https://threejs.org/examples/fonts/helvetiker_regular.typeface.json', (font) => {
  loadedFont = font;
  createAxisLabels();
});

function createTextPoints(text) {
  if (!loadedFont) return null;

  const geometry = new TextGeometry(text, {
    font: loadedFont,
    size: 3,
    height: 0.05, // Much thinner extrusion
    curveSegments: 6,
    bevelEnabled: true,
    bevelThickness: 0.02, // Reduced bevel
    bevelSize: 0.02, // Reduced bevel size
    bevelOffset: 0,
    bevelSegments: 3
  });

  geometry.computeBoundingBox();
  geometry.center();

  const posAttribute = geometry.attributes.position;
  const vertexCount = posAttribute.count;
  const allPoints = [];

  for (let i = 0; i < vertexCount; i++) {
    allPoints.push(new THREE.Vector3(
      posAttribute.getX(i),
      posAttribute.getY(i),
      posAttribute.getZ(i)
    ));
  }

  // Safety check just in case
  if (allPoints.length === 0) return null;

  const box = new THREE.Box3().setFromPoints(allPoints);
  const size = new THREE.Vector3();
  box.getSize(size);

  // 4. Calculate Scale to fit in view
  // Reduced dimensions to keep particles 'closer to the red axis' (smaller spread)
  const targetWidth = 12;
  const scaleX = size.x > 0 ? targetWidth / size.x : 1;

  // Further reduced target height per user request ("length of yellow box too high")
  const targetHeight = 2.5;
  const scaleY = size.y > 0 ? targetHeight / size.y : 1;

  // Scale down to fit, cap at 1.5 to keep it compact
  const scale = Math.min(scaleX, scaleY, 1.5);

  const count = 5000; // Match particle system
  const finalPoints = [];

  for (let i = 0; i < count; i++) {
    const randomIndex = Math.floor(Math.random() * allPoints.length);
    const p = allPoints[randomIndex].clone();
    p.multiplyScalar(scale);
    finalPoints.push(p);
  }

  // 6. Explicitly re-center the final points to be absolutely sure
  const currentBox = new THREE.Box3().setFromPoints(finalPoints);
  const currentCenter = new THREE.Vector3();
  currentBox.getCenter(currentCenter);

  for (let i = 0; i < finalPoints.length; i++) {
    finalPoints[i].sub(currentCenter);
  }

  geometry.dispose();

  // DEBUG: Visual Helper (Re-enabled per user request)
  if (currentDebugBoxHelper) {
    scene.remove(currentDebugBoxHelper);
    currentDebugBoxHelper = null;
  }

  const debugBox = new THREE.Box3().setFromPoints(finalPoints);
  const helper = new THREE.Box3Helper(debugBox, 0xffff00);
  scene.add(helper);
  currentDebugBoxHelper = helper;

  return finalPoints;
}

// Interaction
const input = document.getElementById('text-input');
const btn = document.getElementById('morph-btn');

import { ShapeGenerator } from './ShapeGenerator.js';

// ... (existing helper function)

function triggerMorph() {
  const text = input.value.toUpperCase().trim();
  if (!text) return; // Empty input check

  // 1. Try Semantic Shape Generation first
  const shapePoints = ShapeGenerator.generatePoints(text, 5000);

  if (shapePoints) {
    particleSystem.morphTo(shapePoints);

    // Update debug helper
    if (currentDebugBoxHelper) {
      scene.remove(currentDebugBoxHelper);
    }
    const debugBox = new THREE.Box3().setFromPoints(shapePoints);
    const helper = new THREE.Box3Helper(debugBox, 0xffff00);
    scene.add(helper);
    currentDebugBoxHelper = helper;

    return;
  }

  // 2. Fallback to Text Generation
  if (!loadedFont) return;
  const targetPoints = createTextPoints(text);
  if (targetPoints) {
    particleSystem.morphTo(targetPoints);
  }
}

btn.addEventListener('click', triggerMorph);

input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    triggerMorph();
  }
});

// Animation Loop
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const deltaTime = clock.getDelta();

  controls.update(); // Update controls

  particleSystem.update(deltaTime);

  // Modify rotation: If morphing, maybe stabilize or rotate slowly around center?
  // Let's keep slow rotation for 3D effect
  // scene.rotation.y += 0.001 * deltaTime; // Disable auto-rotation so user can control view better

  renderer.render(scene, camera);
}

animate();

// Resize Handler
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
});
