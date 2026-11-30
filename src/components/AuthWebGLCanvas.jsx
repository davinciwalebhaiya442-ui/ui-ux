'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';

const vertexShader = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 1.0);
}
`;

// Minimal cinematic atmospheric light cone, subtle volumetric haze & 35mm film grain
const fragmentShader = `
precision highp float;

uniform float uTime;
uniform vec2 uMouse;
uniform vec2 uResolution;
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
  for (int i = 0; i < 4; i++) {
    value += amp * noise(p);
    p *= 2.02;
    amp *= 0.5;
  }
  return value;
}

void main() {
  vec2 aspectUv = (gl_FragCoord.xy - 0.5 * uResolution.xy) / min(uResolution.x, uResolution.y);
  vec2 mouseAspect = (uMouse - 0.5) * vec2(uResolution.x / min(uResolution.x, uResolution.y), uResolution.y / min(uResolution.x, uResolution.y));

  // Slow drifting atmospheric haze
  float t = uTime * 0.06;
  float haze = fbm(aspectUv * 1.15 + vec2(t * 0.5, -t * 0.35));
  float haze2 = fbm(aspectUv * 2.1 - vec2(t * 0.3, t * 0.4));

  // Soft overhead cinema projector / moonlit cone
  vec2 beamOrigin = vec2(mouseAspect.x * 0.18, 0.85);
  float distFromCenter = abs(aspectUv.x - beamOrigin.x);
  float beamWidth = 0.25 + (0.85 - aspectUv.y) * 0.45;
  float cone = exp(-pow(distFromCenter / max(0.2, beamWidth), 2.0) * 1.8);
  cone *= smoothstep(-0.75, 0.65, aspectUv.y);

  // Subtle cursor halo
  float cursorGlow = exp(-length(aspectUv - mouseAspect) * 2.4) * 0.09;

  // Deep cinema void palette (#040508 -> soft silver-slate light)
  vec3 voidBlack = vec3(0.015, 0.018, 0.026);
  vec3 coolSlate = vec3(0.11, 0.14, 0.21);
  vec3 silverBeam = vec3(0.32, 0.39, 0.52);

  vec3 col = voidBlack;
  col += coolSlate * (cone * (0.45 + 0.55 * haze));
  col += silverBeam * (cone * haze2 * 0.18);
  col += silverBeam * cursorGlow;

  // Organic 35mm cinema grain
  float grain = (hash(gl_FragCoord.xy + fract(uTime * 13.7)) - 0.5) * 0.026;
  col += grain;

  // Smooth edge vignette
  float vig = 1.0 - smoothstep(0.35, 1.35, length(aspectUv));
  col *= mix(0.25, 1.0, vig);

  gl_FragColor = vec4(col, 1.0);
}
`;

export default function AuthWebGLCanvas() {
  const mountRef = useRef(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer;
    let frameId;
    let geometry;
    let material;

    try {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const scene = new THREE.Scene();
      const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: false,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(dpr);
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      container.appendChild(renderer.domElement);

      const uniforms = {
        uTime: { value: 0 },
        uMouse: { value: new THREE.Vector2(0.5, 0.5) },
        uResolution: { value: new THREE.Vector2(window.innerWidth * dpr, window.innerHeight * dpr) },
      };

      geometry = new THREE.PlaneGeometry(2, 2);
      material = new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms,
        depthWrite: false,
        depthTest: false,
      });
      scene.add(new THREE.Mesh(geometry, material));

      const targetMouse = new THREE.Vector2(0.5, 0.5);

      const onPointerMove = (e) => {
        targetMouse.x = e.clientX / Math.max(1, window.innerWidth);
        targetMouse.y = 1.0 - e.clientY / Math.max(1, window.innerHeight);
      };

      const onResize = () => {
        if (!renderer) return;
        const nextDpr = Math.min(window.devicePixelRatio || 1, 1.5);
        renderer.setPixelRatio(nextDpr);
        renderer.setSize(window.innerWidth, window.innerHeight);
        uniforms.uResolution.value.set(window.innerWidth * nextDpr, window.innerHeight * nextDpr);
      };

      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('resize', onResize);

      const clock = new THREE.Clock();
      const animate = () => {
        frameId = requestAnimationFrame(animate);
        uniforms.uTime.value = clock.getElapsedTime();
        uniforms.uMouse.value.lerp(targetMouse, 0.035);
        renderer.render(scene, camera);
      };
      animate();

      return () => {
        cancelAnimationFrame(frameId);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('resize', onResize);
        geometry?.dispose();
        material?.dispose();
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
      className="pointer-events-none fixed inset-0 z-0 bg-[#040508]"
      aria-hidden="true"
    />
  );
}
