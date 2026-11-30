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

// Dark obsidian liquid-chrome & anamorphic cinema caustic shader
const fragmentShader = `
precision highp float;

uniform float uTime;
uniform vec2 uMouse;
uniform vec2 uResolution;
varying vec2 vUv;

// Smooth 2D simplex-like hash & noise
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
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
  vec2 uv = gl_FragCoord.xy / uResolution.xy;
  vec2 aspectUv = (gl_FragCoord.xy - 0.5 * uResolution.xy) / min(uResolution.x, uResolution.y);
  vec2 mouseAspect = (uMouse - 0.5) * vec2(uResolution.x / min(uResolution.x, uResolution.y), uResolution.y / min(uResolution.x, uResolution.y));

  float distToMouse = length(aspectUv - mouseAspect);
  float mousePull = exp(-distToMouse * 2.2);

  // Domain-warped fluid motion
  float t = uTime * 0.14;
  vec2 q = vec2(
    fbm(aspectUv * 1.4 + vec2(0.0, t)),
    fbm(aspectUv * 1.4 + vec2(5.2, -t * 0.8))
  );

  vec2 r = vec2(
    fbm(aspectUv * 1.8 + 2.2 * q + vec2(1.7, 9.2) + 0.18 * t + mousePull * 0.35),
    fbm(aspectUv * 1.8 + 2.2 * q + vec2(8.3, 2.8) - 0.15 * t - mousePull * 0.25)
  );

  float f = fbm(aspectUv * 1.6 + 2.4 * r);

  // Anamorphic horizontal lens streak near cursor
  float streak = exp(-abs(aspectUv.y - mouseAspect.y) * 9.0) * exp(-distToMouse * 1.4) * 0.32;

  // Deep obsidian -> midnight cobalt -> silver-cyan specular ridge
  vec3 obsidian = vec3(0.012, 0.016, 0.028);
  vec3 deepNavy = vec3(0.035, 0.075, 0.165);
  vec3 electricCobalt = vec3(0.14, 0.36, 0.78);
  vec3 silverMist = vec3(0.55, 0.75, 0.95);

  vec3 col = mix(obsidian, deepNavy, clamp(f * f * 1.6, 0.0, 1.0));
  col = mix(col, electricCobalt, clamp(pow(length(q), 2.2) * 0.55, 0.0, 0.65));

  // Crisp liquid-chrome highlight ridges
  float ridge = smoothstep(0.62, 0.88, f);
  col += silverMist * ridge * 0.16;

  // Cursor anamorphic glow + subtle streak
  col += vec3(0.22, 0.48, 0.95) * mousePull * 0.22;
  col += vec3(0.45, 0.72, 1.0) * streak;

  // Subtle 35mm cinema grain
  float grain = (hash(gl_FragCoord.xy + fract(uTime * 17.3)) - 0.5) * 0.035;
  col += grain;

  // Editorial edge vignette
  float vig = 1.0 - smoothstep(0.45, 1.45, length(aspectUv));
  col *= mix(0.45, 1.0, vig);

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
    let scene;
    let camera;
    let geometry;
    let material;

    try {
      scene = new THREE.Scene();
      camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: false,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      container.appendChild(renderer.domElement);

      const uniforms = {
        uTime: { value: 0 },
        uMouse: { value: new THREE.Vector2(0.5, 0.5) },
        uResolution: {
          value: new THREE.Vector2(
            window.innerWidth * Math.min(window.devicePixelRatio || 1, 1.5),
            window.innerHeight * Math.min(window.devicePixelRatio || 1, 1.5)
          ),
        },
      };

      geometry = new THREE.PlaneGeometry(2, 2);
      material = new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms,
        depthWrite: false,
        depthTest: false,
      });

      const mesh = new THREE.Mesh(geometry, material);
      scene.add(mesh);

      const targetMouse = new THREE.Vector2(0.5, 0.5);

      const onPointerMove = (e) => {
        targetMouse.x = e.clientX / Math.max(1, window.innerWidth);
        targetMouse.y = 1.0 - e.clientY / Math.max(1, window.innerHeight);
      };

      const onResize = () => {
        if (!renderer) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        renderer.setPixelRatio(dpr);
        renderer.setSize(window.innerWidth, window.innerHeight);
        uniforms.uResolution.value.set(window.innerWidth * dpr, window.innerHeight * dpr);
      };

      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('resize', onResize);

      const clock = new THREE.Clock();
      const animate = () => {
        frameId = requestAnimationFrame(animate);
        uniforms.uTime.value = clock.getElapsedTime();
        // Smooth inertial mouse lerp
        uniforms.uMouse.value.lerp(targetMouse, 0.06);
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
      className="pointer-events-none fixed inset-0 z-0 bg-[#03050a]"
      aria-hidden="true"
    />
  );
}
