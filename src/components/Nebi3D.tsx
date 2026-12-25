import { useEffect, useRef } from 'react';
import * as THREE from 'three';

function makeNebiTexture(maxTextureSize: number): THREE.CanvasTexture {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  const resolution = maxTextureSize >= 8192 && memory >= 6 ? 8192 : 4096;
  const canvas = document.createElement('canvas');
  canvas.width = resolution;
  canvas.height = resolution / 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  const w = canvas.width;
  const h = canvas.height;
  const base = ctx.createLinearGradient(0, 0, w, h);
  base.addColorStop(0, '#276c70');
  base.addColorStop(.28, '#78c9bf');
  base.addColorStop(.56, '#b4e5d7');
  base.addColorStop(.78, '#4d9d9b');
  base.addColorStop(1, '#1c5669');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  let seed = 93741;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Fine organic skin grain, layered in several scales.
  for (let i = 0; i < 26000; i++) {
    const x = random() * w;
    const y = random() * h;
    const len = 1 + random() * (resolution > 4096 ? 22 : 14);
    const alpha = .018 + random() * .075;
    ctx.fillStyle = random() > .52
      ? 'rgba(230,255,246,' + alpha.toFixed(3) + ')'
      : 'rgba(5,49,61,' + alpha.toFixed(3) + ')';
    ctx.beginPath();
    ctx.ellipse(x, y, len, .35 + random() * 1.8, random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 900; i++) {
    const x = random() * w;
    const y = random() * h;
    const radius = 2 + random() * (resolution > 4096 ? 24 : 15);
    const spot = ctx.createRadialGradient(x, y, 0, x, y, radius);
    spot.addColorStop(0, random() > .5 ? 'rgba(235,255,247,.16)' : 'rgba(9,53,66,.13)');
    spot.addColorStop(1, 'rgba(15,74,83,0)');
    ctx.fillStyle = spot;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, maxTextureSize > 4096 ? 8 : 4);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export default function Nebi3D({ mood = 'calm' }: { mood?: 'calm' | 'curious' | 'excited' | 'shy' | 'sleepy' }) {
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
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.className = 'nebi-3d-canvas';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(31, 1, .1, 30);
    camera.position.set(0, .08, 3.65);
    scene.add(new THREE.HemisphereLight(0xc9fff4, 0x14283a, 2.0));
    const key = new THREE.PointLight(0xffe6c1, 3.1, 12);
    key.position.set(-2.2, 2.8, 3.8);
    scene.add(key);
    const fill = new THREE.PointLight(0x55d6d9, 2.1, 9);
    fill.position.set(2.4, -.7, 2.2);
    scene.add(fill);
    const rim = new THREE.PointLight(0x3e9db5, 2.4, 10);
    rim.position.set(1.6, 1.1, -2.2);
    scene.add(rim);

    const root = new THREE.Group();
    scene.add(root);
    const maxTextureSize = renderer.capabilities.maxTextureSize;
    const nebiTexture = makeNebiTexture(maxTextureSize);
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: nebiTexture,
      bumpMap: nebiTexture,
      bumpScale: maxTextureSize >= 8192 ? .026 : .018,
      roughness: .34,
      metalness: .025,
      clearcoat: .92,
      clearcoatRoughness: .24,
      sheen: .35,
      sheenColor: new THREE.Color(0x7be0d5),
    });
    const bellyMat = new THREE.MeshPhysicalMaterial({ color: 0xc5eee3, roughness: .48, clearcoat: .55 });
    const darkMat = new THREE.MeshPhysicalMaterial({ color: 0x101b31, roughness: .12, clearcoat: 1 });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd47e, emissive: 0x9b5b13, emissiveIntensity: .8, metalness: .35, roughness: .25 });
    const blushMat = new THREE.MeshStandardMaterial({ color: 0xe88d9f, roughness: .72, transparent: true, opacity: .48 });

    const creature = new THREE.Group();
    const eyeMeshes: THREE.Mesh[] = [];
    const earMeshes: THREE.Mesh[] = [];
    const earBaseZ: number[] = [];
    creature.scale.setScalar(1.06);
    root.add(creature);

    const body = new THREE.Mesh(new THREE.SphereGeometry(.55, 96, 72), bodyMat);
    body.scale.set(.92, 1.02, .78);
    creature.add(body);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(.34, 64, 48), bellyMat);
    belly.position.set(0, -.19, .355);
    belly.scale.set(.88, .75, .3);
    creature.add(belly);

    const earGeo = new THREE.SphereGeometry(.18, 48, 32);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, bodyMat);
      ear.position.set(side * .38, .39, .02);
      ear.scale.set(.62, 1.42, .5);
      ear.rotation.z = side * -.48;
      earMeshes.push(ear);
      earBaseZ.push(side * -.48);
      creature.add(ear);

      const innerEar = new THREE.Mesh(new THREE.SphereGeometry(.095, 32, 24), bellyMat);
      innerEar.position.set(side * .385, .405, .105);
      innerEar.scale.set(.48, 1.05, .24);
      innerEar.rotation.z = side * -.48;
      creature.add(innerEar);

      const eyeSocket = new THREE.Mesh(new THREE.SphereGeometry(.105, 40, 32), bellyMat);
      eyeSocket.position.set(side * .18, .025, .445);
      eyeSocket.scale.set(1.04, 1.12, .48);
      creature.add(eyeSocket);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(.073, 40, 32), darkMat);
      eye.position.set(side * .18, .03, .485);
      eye.scale.set(.82, 1.18, .48);
      eyeMeshes.push(eye);
      creature.add(eye);
      const shine = new THREE.Mesh(new THREE.SphereGeometry(.025, 20, 16), whiteMat);
      shine.position.set(side * .18 - .02, .062, .515);
      creature.add(shine);
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(.072, 32, 24), blushMat);
      cheek.position.set(side * .31, -.16, .38);
      cheek.scale.set(1.25, .58, .24);
      creature.add(cheek);
    }

    const nose = new THREE.Mesh(new THREE.SphereGeometry(.045, 24, 18), darkMat);
    nose.position.set(0, -.105, .52);
    nose.scale.set(1.15, .72, .62);
    creature.add(nose);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(.018, .027, .22, 24), bodyMat);
    antenna.position.set(0, .67, .02);
    antenna.rotation.z = -.13;
    creature.add(antenna);
    const star = new THREE.Mesh(new THREE.IcosahedronGeometry(.095, 2), goldMat);
    star.position.set(-.025, .82, .02);
    creature.add(star);

    const tail = new THREE.Mesh(new THREE.TorusGeometry(.16, .042, 18, 64, Math.PI * 1.55), bodyMat);
    tail.position.set(.47, -.27, -.12);
    tail.rotation.set(.3, .2, -.8);
    creature.add(tail);
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.SphereGeometry(.13, 32, 24), bodyMat);
      leg.position.set(side * .23, -.52, .16);
      leg.scale.set(1.12, .62, .92);
      creature.add(leg);
      const paw = new THREE.Mesh(new THREE.SphereGeometry(.09, 24, 18), bellyMat);
      paw.position.set(side * .23, -.55, .235);
      paw.scale.set(1.05, .48, .5);
      creature.add(paw);
    }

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
    }, { rootMargin: '100px' }) : null;
    intersection?.observe(host);
    const animate = (now: number) => {
      raf = 0;
      if (!inView || document.hidden) return;
      if (now - lastFrame < 33) { raf = requestAnimationFrame(animate); return; }
      lastFrame = now;
      if (!start) start = now;
      const t = (now - start) / 1000;
      const blink = 1 - Math.pow(Math.max(0, Math.sin(t * 1.12 + .45)), 34) * .88;
      eyeMeshes.forEach((eye) => { eye.scale.y = 1.18 * (mood === 'sleepy' ? .52 : blink); });
      earMeshes.forEach((ear, index) => {
        ear.rotation.z = earBaseZ[index] + Math.sin(t * (mood === 'excited' ? 4.2 : 1.35) + index) * (mood === 'curious' ? .075 : .035);
      });

      if (mood === 'excited') {
        root.rotation.y = Math.sin(t * 1.15) * .2;
        creature.position.y = Math.abs(Math.sin(t * 4.1)) * .075;
        creature.rotation.z = Math.sin(t * 3.1) * .09;
        creature.rotation.x = Math.sin(t * 2.2) * .045;
        star.rotation.y = t * 1.9;
        tail.rotation.x = .3 + Math.sin(t * 3.4) * .22;
      } else if (mood === 'curious') {
        root.rotation.y = Math.sin(t * .72) * .2;
        creature.position.y = Math.sin(t * 1.7) * .025;
        creature.rotation.z = -.13 + Math.sin(t * 1.1) * .025;
        creature.rotation.x = .035 + Math.sin(t * .8) * .02;
        star.rotation.y = t * 1.15;
        tail.rotation.x = .3 + Math.sin(t * 2.3) * .12;
      } else if (mood === 'shy') {
        root.rotation.y = -.16 + Math.sin(t * .48) * .055;
        creature.position.y = Math.sin(t * 1.25) * .025;
        creature.rotation.z = .14 + Math.sin(t * .8) * .018;
        creature.rotation.x = -.025 + Math.sin(t * .65) * .012;
        star.rotation.y = t * .55;
        tail.rotation.x = .3 + Math.sin(t * 1.7) * .06;
      } else if (mood === 'sleepy') {
        root.rotation.y = Math.sin(t * .22) * .07;
        creature.position.y = Math.sin(t * .72) * .022;
        creature.rotation.z = Math.sin(t * .5) * .018;
        creature.rotation.x = -.045 + Math.sin(t * .42) * .015;
        star.rotation.y = t * .35;
        tail.rotation.x = .3 + Math.sin(t * .9) * .035;
      } else {
        root.rotation.y = Math.sin(t * .42) * .12;
        creature.position.y = Math.sin(t * 1.8) * .035;
        creature.rotation.z = Math.sin(t * 1.15) * .035;
        creature.rotation.x = Math.sin(t * .7) * .025;
        star.rotation.y = t * .85;
        tail.rotation.x = .3 + Math.sin(t * 2.1) * .08;
      }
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
