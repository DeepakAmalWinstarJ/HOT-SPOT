import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface InteractiveCompass3DProps {
  size?: number;
  className?: string;
  label?: string;
}

/**
 * Refined WebGL 3D Compass inspired by the official HotSpot emblem colors:
 * Deep Navy (#103B54), Forest Green (#123F32 / #21865B), Sunset Orange (#F49A35), Golden Sand (#E9BD7C).
 * Gently responds to pointer movement and respects prefers-reduced-motion.
 */
export const InteractiveCompass3D: React.FC<InteractiveCompass3DProps> = ({
  size = 156,
  className = '',
  label = 'Interactive 3D HotSpot Compass',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(size, size);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.set(0, 0.25, 4.4);

    // Warm sunlit + forest ambient lighting
    const ambient = new THREE.AmbientLight(0xf7f5ed, 1.35);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfff4de, 1.9);
    keyLight.position.set(3, 4, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x43a878, 0.9);
    rimLight.position.set(-4, -2, 3);
    scene.add(rimLight);

    const compassGroup = new THREE.Group();
    scene.add(compassGroup);

    // Outer Golden Sand Brass Bezel
    const bezelGeo = new THREE.TorusGeometry(1.18, 0.09, 20, 64);
    const bezelMat = new THREE.MeshStandardMaterial({
      color: 0xe9bd7c,
      metalness: 0.65,
      roughness: 0.28,
    });
    const bezel = new THREE.Mesh(bezelGeo, bezelMat);
    compassGroup.add(bezel);

    // Deep Navy Housing Ring
    const navyRingGeo = new THREE.TorusGeometry(1.03, 0.075, 16, 64);
    const navyRingMat = new THREE.MeshStandardMaterial({
      color: 0x103b54,
      metalness: 0.35,
      roughness: 0.35,
    });
    const navyRing = new THREE.Mesh(navyRingGeo, navyRingMat);
    compassGroup.add(navyRing);

    // Warm Cream Dial Face
    const dialGeo = new THREE.CylinderGeometry(0.98, 0.98, 0.09, 64);
    dialGeo.rotateX(Math.PI / 2);
    const dialMat = new THREE.MeshStandardMaterial({
      color: 0xf7f5ed,
      metalness: 0.05,
      roughness: 0.65,
    });
    const dial = new THREE.Mesh(dialGeo, dialMat);
    dial.position.z = -0.05;
    compassGroup.add(dial);

    // Cardinal tick markers
    for (let i = 0; i < 8; i++) {
      const isMajor = i % 2 === 0;
      const tickGeo = new THREE.BoxGeometry(isMajor ? 0.05 : 0.028, isMajor ? 0.16 : 0.09, 0.03);
      const tickMat = new THREE.MeshStandardMaterial({
        color: i === 0 ? 0xf49a35 : 0x123f32,
        roughness: 0.4,
      });
      const tick = new THREE.Mesh(tickGeo, tickMat);
      const angle = (i * Math.PI) / 4;
      tick.position.set(Math.sin(angle) * 0.82, Math.cos(angle) * 0.82, 0.02);
      tick.rotation.z = -angle;
      compassGroup.add(tick);
    }

    // Two-tone 3D Needle (North = Sunset Orange #F49A35, South = Nature Green #21865B)
    const needleGroup = new THREE.Group();
    needleGroup.position.z = 0.07;
    compassGroup.add(needleGroup);

    const northConeGeo = new THREE.ConeGeometry(0.13, 0.72, 4);
    const northMat = new THREE.MeshStandardMaterial({
      color: 0xf49a35,
      metalness: 0.25,
      roughness: 0.32,
    });
    const northNeedle = new THREE.Mesh(northConeGeo, northMat);
    northNeedle.position.y = 0.35;
    needleGroup.add(northNeedle);

    const southConeGeo = new THREE.ConeGeometry(0.13, 0.72, 4);
    const southMat = new THREE.MeshStandardMaterial({
      color: 0x21865b,
      metalness: 0.25,
      roughness: 0.38,
    });
    const southNeedle = new THREE.Mesh(southConeGeo, southMat);
    southNeedle.rotation.z = Math.PI;
    southNeedle.position.y = -0.35;
    needleGroup.add(southNeedle);

    const hubGeo = new THREE.SphereGeometry(0.095, 24, 24);
    const hubMat = new THREE.MeshStandardMaterial({
      color: 0x103b54,
      metalness: 0.5,
      roughness: 0.25,
    });
    needleGroup.add(new THREE.Mesh(hubGeo, hubMat));

    // Initial tilted angle echoing the HotSpot logo diagonal needle
    needleGroup.rotation.z = -0.62;
    compassGroup.rotation.x = 0.14;
    compassGroup.rotation.y = -0.18;

    let targetMouseX = 0;
    let targetMouseY = 0;
    const onPointerMove = (e: PointerEvent) => {
      if (prefersReduced) return;
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      targetMouseX = nx * 0.32;
      targetMouseY = ny * 0.22;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let frameId = 0;
    let t = 0;
    const renderLoop = () => {
      if (!prefersReduced) {
        t += 0.016;
        compassGroup.rotation.y += (targetMouseX - 0.16 - compassGroup.rotation.y) * 0.05;
        compassGroup.rotation.x += (targetMouseY + 0.12 - compassGroup.rotation.x) * 0.05;
        needleGroup.rotation.z = -0.62 + Math.sin(t * 1.1) * 0.1 + targetMouseX * 0.55;
      }
      renderer.render(scene, camera);
      if (!prefersReduced) {
        frameId = requestAnimationFrame(renderLoop);
      }
    };

    renderLoop();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      bezelGeo.dispose();
      bezelMat.dispose();
      navyRingGeo.dispose();
      navyRingMat.dispose();
      dialGeo.dispose();
      dialMat.dispose();
      northConeGeo.dispose();
      northMat.dispose();
      southConeGeo.dispose();
      southMat.dispose();
      hubGeo.dispose();
      hubMat.dispose();
      renderer.dispose();
    };
  }, [size]);

  if (webglFailed) {
    return (
      <div
        aria-label={label}
        style={{ width: size, height: size }}
        className={`flex items-center justify-center rounded-full bg-white/90 p-2 shadow-lg ${className}`}
      >
        <img src="/brand/hotspot-emblem.png" alt={label} className="h-full w-full object-contain" />
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      role="img"
      aria-label={label}
      style={{ width: size, height: size }}
      className={`select-none ${className}`}
    />
  );
};
