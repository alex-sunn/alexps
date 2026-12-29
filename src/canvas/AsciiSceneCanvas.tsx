import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { mapPixelToAsciiCell } from './asciiMapper';
import { createPresetSceneGroups, networkNodes, type AsciiScene } from './proceduralGeometries';
import type { ScenePreset, ThemeMode } from '../types/portfolio';

interface AsciiSceneCanvasProps {
  activePreset: ScenePreset;
  theme: ThemeMode;
}

const CELL_W = 7;
const CELL_H = 11;
const ASSEMBLY_MS = 650;

interface FallbackPoint {
  x: number;
  y: number;
  z: number;
  accent: number;
}

function generateFallbackShape(preset: ScenePreset): FallbackPoint[] {
  const pts: FallbackPoint[] = [];

  if (preset === 'agent-lattice') {
    const nodes = networkNodes();
    nodes.slice(1).forEach((node, index) => {
      for (const target of [nodes[0], nodes[1 + ((index + 1) % 14)]]) {
        for (let step = 0; step < 18; step++) {
          const { x, y, z } = node.clone().lerp(target, step / 18);
          pts.push({ x, y, z, accent: step === 0 ? 1 : 0 });
        }
      }
    });
    return pts;
  }

  if (preset === 'apex-beacon') {
    for (let edge = 0; edge < 8; edge++) {
      const angle = edge * Math.PI / 4;
      for (let i = 0; i <= 32; i++) {
        const radius = i <= 24 ? i / 15 : 1.6 - (i - 24) / 10;
        pts.push({
          x: Math.cos(angle) * radius,
          y: -1.85 + i * 0.095,
          z: Math.sin(angle) * radius,
          accent: Math.abs(i - 24) <= 1 ? 1 : 0,
        });
      }
    }
    return pts;
  }

  if (preset === 'skyline-spire') {
    for (let i = 0; i < 6; i++) {
      const baseX = (i - 2.5) * 0.55;
      const height = 0.6 + ((i % 3) + 1) * 0.55;
      for (let h = 0; h <= 8; h++) {
        const y = -1.2 + (h / 8) * height;
        pts.push({ x: baseX, y, z: i % 2 === 0 ? 0.3 : -0.3, accent: h >= 7 ? 1 : 0 });
      }
    }
    return pts;
  }

  for (let i = 0; i < 72; i++) {
    const theta = (i / 72) * Math.PI * 2;
    pts.push({
      x: Math.cos(theta) * 1.85,
      y: Math.sin(theta * 2) * 0.55,
      z: Math.sin(theta) * 1.85,
      accent: 1,
    });
  }
  for (let lat = -3; lat <= 3; lat++) {
    const phi = (lat / 3.5) * (Math.PI / 2);
    const ringR = Math.cos(phi) * 1.15;
    const count = Math.max(6, Math.round(ringR * 16));
    for (let j = 0; j < count; j++) {
      const a = (j / count) * Math.PI * 2;
      pts.push({
        x: Math.cos(a) * ringR,
        y: Math.sin(phi) * 1.15,
        z: Math.sin(a) * ringR,
        accent: 0,
      });
    }
  }
  return pts;
}

export function AsciiSceneCanvas({ activePreset, theme }: AsciiSceneCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activePresetRef = useRef<ScenePreset>(activePreset);
  const themeRef = useRef<ThemeMode>(theme);

  useEffect(() => {
    activePresetRef.current = activePreset;
  }, [activePreset]);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

    let width = window.innerWidth || 1280;
    let height = window.innerHeight || 800;
    let cols = Math.max(36, Math.min(200, Math.floor(width / CELL_W)));
    let rows = Math.max(22, Math.min(92, Math.floor(height / CELL_H)));

    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };


    const syncCanvasSize = () => {
      width = window.innerWidth || 1280;
      height = window.innerHeight || 800;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      cols = Math.max(36, Math.min(200, Math.floor(width / CELL_W)));
      rows = Math.max(22, Math.min(92, Math.floor(height / CELL_H)));
    };
    syncCanvasSize();

    let renderer: THREE.WebGLRenderer | null = null;
    let renderTarget: THREE.WebGLRenderTarget | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    let groups: Record<ScenePreset, AsciiScene> | null = null;
    let pixelBuffer = new Uint8Array(cols * rows * 4);

    try {
      const glCanvas = document.createElement('canvas');
      renderer = new THREE.WebGLRenderer({
        canvas: glCanvas,
        antialias: false,
        alpha: true,
        powerPreference: 'low-power',
      });
      renderer.setSize(cols, rows, false);
      renderTarget = new THREE.WebGLRenderTarget(cols, rows, {
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        format: THREE.RGBAFormat,
        type: THREE.UnsignedByteType,
      });

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 50);
      camera.position.set(0, 0.05, 4.45);

      groups = createPresetSceneGroups();
      for (const { group } of Object.values(groups)) {
        group.visible = false;
        scene.add(group);
      }
    } catch {
      renderer = null;
      renderTarget = null;
    }

    let resized = true;
    const handleResize = () => {
      resized = true;
      syncCanvasSize();
      if (renderer && renderTarget && camera) {
        renderer.setSize(cols, rows, false);
        renderTarget.setSize(cols, rows);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        pixelBuffer = new Uint8Array(cols * rows * 4);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (width <= 0 || height <= 0) return;
      pointer.targetX = (e.clientX / width - 0.5) * 2;
      pointer.targetY = (e.clientY / height - 0.5) * 2;
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    let frameId = 0;
    let visiblePreset = activePresetRef.current;
    let pendingPreset = visiblePreset;
    let fallbackPoints = generateFallbackShape(visiblePreset);
    let started = performance.now();
    let leaving = false;
    let lastFrame = -Infinity;
    let lastTheme: ThemeMode | undefined;
    let lastReduced = false;

    const drawAsciiGrid = (now: number) => {
      frameId = requestAnimationFrame(drawAsciiGrid);
      const reduced = motion.matches;
      if (document.hidden || now - lastFrame < 1000 / 32) return;
      if (reduced && lastReduced && !resized && lastTheme === themeRef.current &&
          visiblePreset === activePresetRef.current && !leaving) return;
      lastFrame = now;
      lastReduced = reduced;
      lastTheme = themeRef.current;
      resized = false;

      if (pendingPreset !== activePresetRef.current) {
        pendingPreset = activePresetRef.current;
        started = now;
        leaving = true;
      }
      // Dissolve the outgoing glyphs before building the new silhouette.
      const exitMs = 210;
      if (leaving && (reduced || now - started >= exitMs)) {
        if (groups) groups[visiblePreset].group.visible = false;
        visiblePreset = pendingPreset;
        if (!renderer) fallbackPoints = generateFallbackShape(visiblePreset);
        started += exitMs;
        leaving = false;
      }
      const age = Math.max(0, now - started);
      const assemblyProgress = reduced ? 1 : leaving
        ? 1 - age / exitMs
        : Math.min(1, age / (ASSEMBLY_MS - exitMs));
      const t = reduced ? 0.4 : now * 0.001;
      pointer.x = reduced ? 0 : pointer.x + (pointer.targetX - pointer.x) * 0.1;
      pointer.y = reduced ? 0 : pointer.y + (pointer.targetY - pointer.y) * 0.1;

      ctx.clearRect(0, 0, width, height);
      ctx.font = '400 9px "Geist Mono", ui-monospace, monospace';
      ctx.textBaseline = 'top';

      const currentTheme = themeRef.current;
      const skyline = visiblePreset === 'skyline-spire';
      const rotation = t * (skyline ? 0.09 : 0.24) + pointer.x * 0.35;
      const tilt = (skyline ? 0.18 : Math.sin(t * 0.42) * 0.18) + pointer.y * 0.2;

      if (renderer && renderTarget && scene && camera && groups) {
        const { group, update } = groups[visiblePreset];
        group.visible = true;
        group.scale.setScalar(Math.min(0.94, width / height * 0.92));
        group.position.x = width >= 1050 ? 0.82 : 0;
        group.rotation.set(tilt, rotation, 0);
        update?.(t, reduced || leaving ? 2 : age / 1000);

        renderer.setRenderTarget(renderTarget);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.readRenderTargetPixels(renderTarget, 0, 0, cols, rows, pixelBuffer);
        renderer.setRenderTarget(null);

        const cellDx = width / cols;
        const cellDy = height / rows;

        for (let row = 0; row < rows; row++) {
          const flippedRow = rows - 1 - row;
          for (let col = 0; col < cols; col++) {
            const idx = (flippedRow * cols + col) * 4;
            const lum = pixelBuffer[idx] / 255;
            if (lum < 0.04) continue;

            const accent = pixelBuffer[idx + 2] / 255;
            const seed = ((col * 37 + row * 17) % 97) / 97;
            const { char, color } = mapPixelToAsciiCell(
              lum,
              accent,
              assemblyProgress,
              seed,
              currentTheme,
            );
            if (char === ' ') continue;

            ctx.fillStyle = color;
            const drift = 1 - assemblyProgress;
            ctx.fillText(char, col * cellDx + drift * (seed - 0.5) * 75, row * cellDy - drift * 28);
          }
        }
      } else {
        const cosY = Math.cos(rotation);
        const sinY = Math.sin(rotation);
        const cosX = Math.cos(tilt);
        const sinX = Math.sin(tilt);

        const centerX = width * (width >= 1050 ? 0.68 : 0.5);
        const centerY = height * 0.5;
        const scale = Math.min(width, height) * 0.24;

        fallbackPoints.forEach((pt, index) => {
          const rx = pt.x * cosY - pt.z * sinY;
          const rz = pt.x * sinY + pt.z * cosY;
          const ry = pt.y * cosX - rz * sinX;
          const depthZ = pt.y * sinX + rz * cosX;

          const perspective = 4 / (4.8 - depthZ);
          const screenX = centerX + rx * scale * perspective;
          const screenY = centerY - ry * scale * perspective;
          const lum = Math.min(1, Math.max(0.25, 0.6 + depthZ * 0.22));
          const seed = (index % 31) / 31;

          const { char, color } = mapPixelToAsciiCell(
            lum,
            visiblePreset === 'agent-lattice' && (index + Math.floor(t * 8)) % 18 === 0 ? 1 : pt.accent,
            assemblyProgress,
            seed,
            currentTheme,
          );
          if (char === ' ') return;

          ctx.fillStyle = color;
          ctx.fillText(char, screenX, screenY);
        });
      }

    };

    frameId = requestAnimationFrame(drawAsciiGrid);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', handlePointerMove);
      scene?.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          object.material.dispose();
        }
      });
      if (renderTarget) renderTarget.dispose();
      if (renderer) renderer.dispose();
    };
  }, []);

  return (
    <canvas
      id="gl-backdrop"
      data-scene={activePreset}
      ref={canvasRef}
      className="ascii-backdrop"
      aria-hidden="true"
    />
  );
}
