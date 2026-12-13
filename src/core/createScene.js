import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

export function createScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9bcfd0);
  scene.fog = new THREE.Fog(0x9bcfd0, 38, 105);
  const camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.1, 150);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.25));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.querySelector('#game').appendChild(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xe8f7ff, 0x59664b, 1.7));
  const sun = new THREE.DirectionalLight(0xfff2d9, 2.15);
  sun.position.set(-18, 28, -10); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.00025;
  sun.shadow.camera.left = -28; sun.shadow.camera.right = 28; sun.shadow.camera.top = 28; sun.shadow.camera.bottom = -28;
  scene.add(sun);
  return { THREE, scene, camera, renderer };
}
