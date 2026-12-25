import { useEffect, useRef } from 'react';
import * as THREE from 'three';


function makeNebiTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);
  const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  gradient.addColorStop(0, '#4eaaa9');
  gradient.addColorStop(0.48, '#83ded7');
  gradient.addColorStop(1, '#3c9299');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  let seed = 93741;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 5200; i++) {
    const x = random() * canvas.width;
    const y = random() * canvas.height;
    const length = 2 + random() * 18;
    const alpha = 0.025 + random() * 0.09;
    ctx.fillStyle = random() > 0.5
      ? 'rgba(225,255,245,' + alpha.toFixed(3) + ')'
      : 'rgba(13,72,83,' + alpha.toFixed(3) + ')';
    ctx.beginPath();
    ctx.ellipse(x, y, length, 0.45 + random() * 1.5, random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 180; i++) {
    const x = random() * canvas.width;
    const y = random() * canvas.height;
    const radius = 3 + random() * 13;
    const spot = ctx.createRadialGradient(x, y, 0, x, y, radius);
    spot.addColorStop(0, 'rgba(225,255,242,0.12)');
    spot.addColorStop(1, 'rgba(225,255,242,0)');
    ctx.fillStyle = spot;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export default function Nebi3D() {
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    } catch {
      host.classList.add('nebi-3d-fallback');
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.domElement.className = 'nebi-3d-canvas';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 30);
    camera.position.set(0, 0.25, 5.2);
    scene.add(new THREE.AmbientLight(0x9bdde8, 1.5));
    const key = new THREE.PointLight(0xffe0ad, 3.2, 12);
    key.position.set(-2.5, 3, 4);
    scene.add(key);
    const rim = new THREE.PointLight(0x48cde0, 2.8, 10);
    rim.position.set(2, -1, -2);
    scene.add(rim);

    const root = new THREE.Group();
    scene.add(root);
    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(0.78, 40, 32),
      new THREE.MeshStandardMaterial({ color: 0x153b60, roughness: 0.78, metalness: 0.12 })
    );
    root.add(planet);
    const landMat = new THREE.MeshStandardMaterial({ color: 0x3d987c, roughness: 0.95 });
    const landGeo = new THREE.SphereGeometry(0.792, 32, 24);
    const land = new THREE.Mesh(landGeo, landMat);
    land.scale.set(1, 0.96, 1);
    root.add(land);
    const cloud = new THREE.Mesh(new THREE.SphereGeometry(0.81, 32, 24), new THREE.MeshBasicMaterial({ color: 0x9de8ef, transparent: true, opacity: 0.12, wireframe: true }));
    root.add(cloud);

    const orbit = new THREE.Group();
    root.add(orbit);
    const nebiTexture = makeNebiTexture();
    const bodyMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: nebiTexture, bumpMap: nebiTexture, bumpScale: 0.018, roughness: 0.3, metalness: 0.05, clearcoat: 0.82, clearcoatRoughness: 0.2 });
    const bellyMat = new THREE.MeshPhysicalMaterial({ color: 0xb9f2e7, roughness: 0.42, clearcoat: 0.6 });
    const darkMat = new THREE.MeshPhysicalMaterial({ color: 0x17223e, roughness: 0.16, clearcoat: 1 });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd47e, emissive: 0x9b5b13, emissiveIntensity: 1.1, metalness: 0.25, roughness: 0.28 });
    const creature = new THREE.Group();
    creature.scale.setScalar(0.64);
    creature.position.set(1.05, 0.08, 0.12);
    orbit.add(creature);

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 40, 32), bodyMat);
    body.scale.set(0.94, 1.05, 0.78);
    creature.add(body);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.29, 32, 24), bellyMat);
    belly.position.set(0, -0.13, 0.255);
    belly.scale.set(0.9, 0.72, 0.3);
    creature.add(belly);

    const earGeo = new THREE.SphereGeometry(0.16, 24, 18);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, bodyMat);
      ear.position.set(side * 0.34, 0.28, 0.02);
      ear.scale.set(0.62, 1.35, 0.48);
      ear.rotation.z = side * -0.55;
      creature.add(ear);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 20), darkMat);
      eye.position.set(side * 0.145, 0.035, 0.335);
      eye.scale.set(0.82, 1.18, 0.45);
      creature.add(eye);
      const shine = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), whiteMat);
      shine.position.set(side * 0.145 - 0.018, 0.065, 0.365);
      creature.add(shine);
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.065, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff91ad, transparent: true, opacity: 0.38 }));
      cheek.position.set(side * 0.27, -0.11, 0.31);
      cheek.scale.set(1.2, 0.55, 0.25);
      creature.add(cheek);
    }
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.22, 12), bodyMat);
    antenna.position.set(0, 0.51, 0.02);
    antenna.rotation.z = -0.16;
    creature.add(antenna);
    const star = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 1), goldMat);
    star.position.set(-0.02, 0.64, 0.02);
    creature.add(star);
    const tail = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 10, 28, Math.PI * 1.45), bodyMat);
    tail.position.set(0.36, -0.24, -0.08);
    tail.rotation.set(0.3, 0.2, -0.8);
    creature.add(tail);
    for (const side of [-1, 1]) {
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 14), bodyMat);
      foot.position.set(side * 0.2, -0.39, 0.12);
      foot.scale.set(1.1, 0.62, 0.9);
      creature.add(foot);
    }

    const orbitLine = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.006, 6, 100), new THREE.MeshBasicMaterial({ color: 0x83dbe4, transparent: true, opacity: 0.38 }));
    orbitLine.rotation.x = Math.PI * 0.34;
    root.add(orbitLine);

    let raf = 0;
    let start = 0;
    let lastFrame = 0;
    let inView = true;
    const resize = () => {
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    const intersection = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver((entries) => {
      inView = entries[0]?.isIntersecting ?? true;
      if (inView && !raf) raf = requestAnimationFrame(animate);
      if (!inView && raf) { cancelAnimationFrame(raf); raf = 0; }
    }, { rootMargin: '80px' }) : null;
    intersection?.observe(host);
    const animate = (now: number) => {
      raf = 0;
      if (!inView || document.hidden) return;
      if (now - lastFrame < 30) { raf = requestAnimationFrame(animate); return; }
      lastFrame = now;
      if (!start) start = now;
      const t = (now - start) / 1000;
      root.rotation.y = t * 0.12;
      land.rotation.y = -t * 0.035;
      cloud.rotation.y = t * 0.055;
      orbit.rotation.y = t * 0.34;
      creature.position.y = 0.08 + Math.sin(t * 2.2) * 0.055;
      creature.rotation.z = Math.sin(t * 1.4) * 0.08;
      star.rotation.y = t * 1.1;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(animate);
    };
    const onVisibility = () => {
      if (document.hidden && raf) { cancelAnimationFrame(raf); raf = 0; }
      else if (!document.hidden && inView && !raf) raf = requestAnimationFrame(animate);
    };
    document.addEventListener('visibilitychange', onVisibility);
    raf = requestAnimationFrame(animate);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      intersection?.disconnect();
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        }
      });
      nebiTexture.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={hostRef} className="nebi-3d-host" aria-label="Three-dimensional Nebi companion" />;
}
