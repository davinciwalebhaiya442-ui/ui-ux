'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';

const bgVertexShader = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 1.0);
}
`;

const bgFragmentShader = `
precision highp float;

uniform float uTime;
uniform vec2 uMouse;
uniform vec2 uResolution;
uniform vec3 uPrimaryColor;
uniform vec3 uAccentColor;
varying vec2 vUv;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float value = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    value += amp * noise(p);
    p = rot * p * 2.02;
    amp *= 0.5;
  }
  return value;
}

void main() {
  vec2 aspectUv = (gl_FragCoord.xy - 0.5 * uResolution.xy) / min(uResolution.x, uResolution.y);
  vec2 mouseAspect = (uMouse - 0.5) * vec2(uResolution.x / min(uResolution.x, uResolution.y), uResolution.y / min(uResolution.x, uResolution.y));

  float distToMouse = length(aspectUv - mouseAspect);
  float mousePull = exp(-distToMouse * 2.0);

  float t = uTime * 0.12;
  vec2 q = vec2(
    fbm(aspectUv * 1.35 + vec2(0.0, t)),
    fbm(aspectUv * 1.35 + vec2(5.2, -t * 0.8))
  );

  vec2 r = vec2(
    fbm(aspectUv * 1.7 + 2.0 * q + vec2(1.7, 9.2) + 0.16 * t + mousePull * 0.35),
    fbm(aspectUv * 1.7 + 2.0 * q + vec2(8.3, 2.8) - 0.14 * t - mousePull * 0.25)
  );

  float f = fbm(aspectUv * 1.5 + 2.2 * r);

  // Anamorphic horizontal cinema lens flare along cursor Y
  float streak = exp(-abs(aspectUv.y - mouseAspect.y) * 11.0) * exp(-distToMouse * 1.35) * 0.28;

  vec3 obsidian = vec3(0.010, 0.012, 0.020);
  vec3 col = mix(obsidian, uPrimaryColor * 0.32, clamp(f * f * 1.5, 0.0, 1.0));
  col = mix(col, uAccentColor * 0.28, clamp(pow(length(q), 2.1) * 0.45, 0.0, 0.6));

  // Subtle caustic ridge
  float ridge = smoothstep(0.64, 0.90, f);
  col += mix(uPrimaryColor, uAccentColor, 0.5) * ridge * 0.14;

  // Cursor anamorphic flare
  col += uPrimaryColor * mousePull * 0.20;
  col += uAccentColor * streak;

  // 35mm film grain
  float grain = (hash(gl_FragCoord.xy + fract(uTime * 19.7)) - 0.5) * 0.032;
  col += grain;

  // Deep cinema vignette
  float vig = 1.0 - smoothstep(0.45, 1.45, length(aspectUv));
  col *= mix(0.35, 1.0, vig);

  gl_FragColor = vec4(col, 1.0);
}
`;

const LUT_PALETTES = {
  aces: {
    primary: new THREE.Color('#3b82f6'),
    accent: new THREE.Color('#67e8f9'),
    rim: new THREE.Color('#e0f2fe'),
  },
  kodak: {
    primary: new THREE.Color('#d97706'),
    accent: new THREE.Color('#fcd34d'),
    rim: new THREE.Color('#fef3c7'),
  },
  teal: {
    primary: new THREE.Color('#06b6d4'),
    accent: new THREE.Color('#f97316'),
    rim: new THREE.Color('#ffedd5'),
  },
};

export default function AuthWebGLCanvas({ lutMode = 'aces' }) {
  const mountRef = useRef(null);
  const targetPaletteRef = useRef(LUT_PALETTES.aces);

  useEffect(() => {
    targetPaletteRef.current = LUT_PALETTES[lutMode] || LUT_PALETTES.aces;
  }, [lutMode]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer;
    let frameId;
    let bgGeo;
    let bgMat;
    let knotGeo;
    let knotMat;
    let wireGeo;
    let wireMat;
    let dustGeo;
    let dustMat;

    try {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(dpr);
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.autoClear = false;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      container.appendChild(renderer.domElement);

      // 1. Background Shader Scene
      const bgScene = new THREE.Scene();
      const bgCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const currentPrimary = targetPaletteRef.current.primary.clone();
      const currentAccent = targetPaletteRef.current.accent.clone();

      const bgUniforms = {
        uTime: { value: 0 },
        uMouse: { value: new THREE.Vector2(0.5, 0.5) },
        uResolution: { value: new THREE.Vector2(window.innerWidth * dpr, window.innerHeight * dpr) },
        uPrimaryColor: { value: currentPrimary },
        uAccentColor: { value: currentAccent },
      };

      bgGeo = new THREE.PlaneGeometry(2, 2);
      bgMat = new THREE.ShaderMaterial({
        vertexShader: bgVertexShader,
        fragmentShader: bgFragmentShader,
        uniforms: bgUniforms,
        depthWrite: false,
        depthTest: false,
      });
      bgScene.add(new THREE.Mesh(bgGeo, bgMat));

      // 2. 3D Sculptural Prism & Orbital Cinema Dust Scene
      const fgScene = new THREE.Scene();
      const fgCamera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
      fgCamera.position.set(0, 0, 5.4);

      const heroGroup = new THREE.Group();
      heroGroup.position.x = window.innerWidth >= 1024 ? -0.95 : 0;
      fgScene.add(heroGroup);

      // Main Iridescent Dark Chrome TorusKnot
      knotGeo = new THREE.TorusKnotGeometry(1.05, 0.31, 220, 36, 2, 3);
      knotMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#090d16'),
        metalness: 0.94,
        roughness: 0.14,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        iridescence: 1.0,
        iridescenceIOR: 1.45,
        iridescenceThicknessRange: [120, 480],
      });
      const knotMesh = new THREE.Mesh(knotGeo, knotMat);
      heroGroup.add(knotMesh);

      // Subtle architectural wireframe halo
      wireGeo = new THREE.IcosahedronGeometry(2.15, 1);
      wireMat = new THREE.MeshBasicMaterial({
        color: currentPrimary.clone(),
        wireframe: true,
        transparent: true,
        opacity: 0.07,
      });
      const wireMesh = new THREE.Mesh(wireGeo, wireMat);
      heroGroup.add(wireMesh);

      // Floating 3D Cinema Dust Particles
      const dustCount = 260;
      const dustPositions = new Float32Array(dustCount * 3);
      for (let i = 0; i < dustCount; i++) {
        dustPositions[i * 3] = (Math.random() - 0.5) * 10;
        dustPositions[i * 3 + 1] = (Math.random() - 0.5) * 7;
        dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 6 - 1;
      }
      dustGeo = new THREE.BufferGeometry();
      dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
      dustMat = new THREE.PointsMaterial({
        color: 0xffffff,
        size: 0.022,
        transparent: true,
        opacity: 0.35,
      });
      const dustPoints = new THREE.Points(dustGeo, dustMat);
      fgScene.add(dustPoints);

      // Dynamic Studio Lights
      const ambientLight = new THREE.AmbientLight(0xffffff, 0.35);
      fgScene.add(ambientLight);

      const keyLight = new THREE.PointLight(currentPrimary.clone(), 24, 15);
      keyLight.position.set(2.5, 2.2, 3.2);
      fgScene.add(keyLight);

      const fillLight = new THREE.PointLight(currentAccent.clone(), 20, 15);
      fillLight.position.set(-3.2, -1.8, 2.6);
      fgScene.add(fillLight);

      const rimLight = new THREE.DirectionalLight(0xffffff, 2.4);
      rimLight.position.set(0, 3.5, -2.5);
      fgScene.add(rimLight);

      const targetMouse = new THREE.Vector2(0.5, 0.5);
      const smoothMouse = new THREE.Vector2(0.5, 0.5);

      const onPointerMove = (e) => {
        targetMouse.x = e.clientX / Math.max(1, window.innerWidth);
        targetMouse.y = 1.0 - e.clientY / Math.max(1, window.innerHeight);
      };

      const onResize = () => {
        if (!renderer) return;
        const nextDpr = Math.min(window.devicePixelRatio || 1, 1.5);
        renderer.setPixelRatio(nextDpr);
        renderer.setSize(window.innerWidth, window.innerHeight);
        bgUniforms.uResolution.value.set(window.innerWidth * nextDpr, window.innerHeight * nextDpr);
        fgCamera.aspect = window.innerWidth / window.innerHeight;
        fgCamera.updateProjectionMatrix();
        heroGroup.position.x = window.innerWidth >= 1024 ? -0.95 : 0;
      };

      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('resize', onResize);

      const clock = new THREE.Clock();
      const animate = () => {
        frameId = requestAnimationFrame(animate);
        const t = clock.getElapsedTime();

        smoothMouse.lerp(targetMouse, 0.055);
        bgUniforms.uTime.value = t;
        bgUniforms.uMouse.value.copy(smoothMouse);

        // Smoothly lerp LUT colors in real time
        const pal = targetPaletteRef.current;
        currentPrimary.lerp(pal.primary, 0.05);
        currentAccent.lerp(pal.accent, 0.05);
        keyLight.color.copy(currentPrimary);
        fillLight.color.copy(currentAccent);
        wireMat.color.copy(currentPrimary);
        rimLight.color.lerp(pal.rim, 0.05);

        // Sculptural motion + cursor parallax
        const mx = (smoothMouse.x - 0.5) * 2.0;
        const my = (smoothMouse.y - 0.5) * 2.0;

        knotMesh.rotation.x = t * 0.18 + my * 0.45;
        knotMesh.rotation.y = t * 0.24 + mx * 0.65;
        knotMesh.position.y = Math.sin(t * 0.7) * 0.08;

        wireMesh.rotation.y = -t * 0.08 + mx * 0.2;
        wireMesh.rotation.z = t * 0.05;

        dustPoints.rotation.y = t * 0.025 + mx * 0.08;
        dustPoints.rotation.x = -my * 0.05;

        keyLight.position.x = 2.5 + mx * 1.8;
        keyLight.position.y = 2.2 + my * 1.5;

        renderer.clear();
        renderer.render(bgScene, bgCamera);
        renderer.clearDepth();
        renderer.render(fgScene, fgCamera);
      };
      animate();

      return () => {
        cancelAnimationFrame(frameId);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('resize', onResize);
        bgGeo?.dispose();
        bgMat?.dispose();
        knotGeo?.dispose();
        knotMat?.dispose();
        wireGeo?.dispose();
        wireMat?.dispose();
        dustGeo?.dispose();
        dustMat?.dispose();
        renderer?.dispose();
        if (renderer?.domElement && container.contains(renderer.domElement)) {
          container.removeChild(renderer.domElement);
        }
      };
    } catch {
      return undefined;
    }
  }, []);

  return (
    <div
      ref={mountRef}
      className="pointer-events-none fixed inset-0 z-0 bg-[#03050a]"
      aria-hidden="true"
    />
  );
}
