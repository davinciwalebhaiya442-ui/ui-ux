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

// Cinematic minimal shader: deep obsidian, volumetric projector beam, subtle anamorphic flare & soft bokeh dust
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
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    value += amp * noise(p);
    p = rot * p * 2.02;
    amp *= 0.5;
  }
  return value;
}

// Soft floating bokeh light particle layer
float bokehLayer(vec2 uv, float scale, float speed) {
  vec2 gv = fract(uv * scale) - 0.5;
  vec2 id = floor(uv * scale);
  float n = hash(id);
  vec2 offset = vec2(sin(uTime * speed + n * 6.28), cos(uTime * speed * 0.8 + n * 6.28)) * 0.28;
  float d = length(gv - offset);
  float size = mix(0.02, 0.075, fract(n * 31.7));
  float alpha = smoothstep(size, size * 0.15, d);
  return alpha * smoothstep(0.65, 1.0, n) * 0.22;
}

void main() {
  vec2 aspectUv = (gl_FragCoord.xy - 0.5 * uResolution.xy) / min(uResolution.x, uResolution.y);
  vec2 mouseAspect = (uMouse - 0.5) * vec2(uResolution.x / min(uResolution.x, uResolution.y), uResolution.y / min(uResolution.x, uResolution.y));

  float t = uTime * 0.08;
  float haze = fbm(aspectUv * 1.2 + vec2(t * 0.6, -t * 0.4));
  float haze2 = fbm(aspectUv * 2.2 - vec2(t * 0.35, t * 0.45));

  // Overhead cinema projector cone following cursor subtly
  vec2 beamOrigin = vec2(mouseAspect.x * 0.22, 0.9);
  float distFromCenter = abs(aspectUv.x - beamOrigin.x);
  float beamWidth = 0.28 + (0.9 - aspectUv.y) * 0.48;
  float cone = exp(-pow(distFromCenter / max(0.2, beamWidth), 2.0) * 1.7);
  cone *= smoothstep(-0.85, 0.68, aspectUv.y);

  // Subtle horizontal anamorphic lens streak
  float streak = exp(-abs(aspectUv.y - mouseAspect.y * 0.45) * 14.0) * exp(-abs(aspectUv.x - mouseAspect.x * 0.45) * 1.2) * 0.18;

  // Soft cursor halo
  float cursorGlow = exp(-length(aspectUv - mouseAspect) * 2.1) * 0.14;

  // Drifting out-of-focus cinema dust motes
  float bokeh = bokehLayer(aspectUv + vec2(0.0, -uTime * 0.015), 4.5, 0.35)
              + bokehLayer(aspectUv + vec2(uTime * 0.01, -uTime * 0.02), 7.5, 0.45) * 0.6;

  // Deep obsidian -> midnight cobalt -> silver-blue highlight
  vec3 voidBlack = vec3(0.014, 0.017, 0.026);
  vec3 midnightBlue = vec3(0.055, 0.10, 0.20);
  vec3 cinemaSilver = vec3(0.28, 0.44, 0.72);

  vec3 col = voidBlack;
  col += midnightBlue * (cone * (0.55 + 0.65 * haze));
  col += cinemaSilver * (cone * haze2 * 0.20);
  col += cinemaSilver * cursorGlow;
  col += vec3(0.45, 0.68, 0.98) * streak;
  col += vec3(0.65, 0.80, 1.0) * bokeh;

  // Subtle 35mm film grain
  float grain = (hash(gl_FragCoord.xy + fract(uTime * 15.1)) - 0.5) * 0.024;
  col += grain;

  // Smooth cinema vignette
  float vig = 1.0 - smoothstep(0.38, 1.38, length(aspectUv));
  col *= mix(0.28, 1.0, vig);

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
        uniforms.uMouse.value.lerp(targetMouse, 0.045);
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
