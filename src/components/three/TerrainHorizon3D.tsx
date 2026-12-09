import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

/**
 * Lightweight interactive 3D topographic elevation terrain visual
 * representing mountain ridges and hidden valleys in Deep Evergreen & Fresh Green.
 */
export const TerrainHorizon3D: React.FC<{ className?: string }> = ({ className = '' }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      setFallback(true);
      return;
    }

    const width = Math.min(el.clientWidth || 320, 600);
    const height = el.clientHeight || 220;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.maxWidth = '100%';
    renderer.domElement.style.display = 'block';
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 4.4, 7.5);
    camera.lookAt(0, 0.4, 0);

    const planeGeo = new THREE.PlaneGeometry(13, 8, 36, 22);
    planeGeo.rotateX(-Math.PI / 2);

    const pos = planeGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const ridge =
        Math.sin(x * 0.55) * Math.cos(z * 0.6) * 1.15 +
        Math.sin(x * 1.1 + z * 0.8) * 0.45 +
        (z < -1.2 ? 0.6 : 0);
      pos.setY(i, ridge);
    }
    planeGeo.computeVertexNormals();

    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x43a878,
      wireframe: true,
      transparent: true,
      opacity: 0.35,
    });
    const terrain = new THREE.Mesh(planeGeo, wireMat);
    scene.add(terrain);

    // Highlight summit pins in Warm Orange
    const pinGeo = new THREE.SphereGeometry(0.11, 12, 12);
    const pinMat = new THREE.MeshBasicMaterial({ color: 0xf49a35 });
    const peaks: Array<[number, number, number]> = [
      [-2.1, 1.45, -1.2],
      [1.4, 1.5, -0.4],
      [3.2, 1.15, 0.9],
    ];
    peaks.forEach(([px, py, pz]) => {
      const m = new THREE.Mesh(pinGeo, pinMat);
      m.position.set(px, py, pz);
      scene.add(m);
    });

    let targetRot = 0;
    const onMove = (e: PointerEvent) => {
      if (prefersReduced) return;
      targetRot = ((e.clientX / window.innerWidth) - 0.5) * 0.25;
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    const onResize = () => {
      if (!el) return;
      const w = el.clientWidth || 520;
      const h = el.clientHeight || 260;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let frame = 0;
    const animate = () => {
      if (!prefersReduced) {
        scene.rotation.y += (targetRot - scene.rotation.y) * 0.04;
      }
      renderer.render(scene, camera);
      if (!prefersReduced) {
        frame = requestAnimationFrame(animate);
      }
    };
    animate();

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('resize', onResize);
      planeGeo.dispose();
      wireMat.dispose();
      pinGeo.dispose();
      pinMat.dispose();
      renderer.dispose();
    };
  }, []);

  if (fallback) return null;

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none h-64 w-full ${className}`}
    />
  );
};
