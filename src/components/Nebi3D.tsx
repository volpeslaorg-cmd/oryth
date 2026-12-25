import { useEffect, useRef } from 'react';
import * as THREE from 'three';

type Mood = 'calm' | 'curious' | 'excited' | 'shy' | 'sleepy';

function makeSkinTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);
  const base = ctx.createLinearGradient(0, 0, 2048, 1024);
  base.addColorStop(0, '#173f49');
  base.addColorStop(.32, '#4e9b91');
  base.addColorStop(.58, '#a7d6c5');
  base.addColorStop(.82, '#397a7d');
  base.addColorStop(1, '#153947');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 2048, 1024);
  let seed = 93741;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 18000; i++) {
    const x = random() * 2048, y = random() * 1024;
    const alpha = .025 + random() * .11;
    ctx.fillStyle = random() > .5 ? `rgba(225,255,242,${alpha})` : `rgba(3,29,39,${alpha})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 1 + random() * 13, .5 + random() * 2.2, random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 520; i++) {
    const x = random() * 2048, y = random() * 1024, r = 3 + random() * 18;
    const spot = ctx.createRadialGradient(x, y, 0, x, y, r);
    spot.addColorStop(0, random() > .5 ? 'rgba(230,255,245,.18)' : 'rgba(5,34,44,.16)');
    spot.addColorStop(1, 'rgba(5,34,44,0)');
    ctx.fillStyle = spot;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  return texture;
}

function addFur(
  parent: THREE.Group,
  center: THREE.Vector3,
  radii: THREE.Vector3,
  material: THREE.Material,
  count: number,
  seedOffset: number,
) {
  const geometry = new THREE.ConeGeometry(.0042, .052, 4, 1);
  geometry.translate(0, .026, 0);
  const fur = new THREE.InstancedMesh(geometry, material, count);
  fur.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const normal = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  let seed = seedOffset;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const y = random() * 2 - 1;
    const angle = random() * Math.PI * 2;
    const ring = Math.sqrt(1 - y * y);
    const x = Math.cos(angle) * ring;
    const z = Math.sin(angle) * ring;
    const point = new THREE.Vector3(x * radii.x, y * radii.y, z * radii.z);
    normal.set(x / radii.x, y / radii.y, z / radii.z).normalize();
    dummy.position.copy(center).add(point).addScaledVector(normal, -.006);
    dummy.quaternion.setFromUnitVectors(up, normal);
    dummy.rotateY(random() * Math.PI * 2);
    const length = .62 + random() * 1.05;
    dummy.scale.set(.72 + random() * .5, length, .72 + random() * .5);
    dummy.updateMatrix();
    fur.setMatrixAt(i, dummy.matrix);
    const shade = .72 + random() * .36;
    color.setRGB(.52 * shade, .78 * shade, .73 * shade);
    fur.setColorAt(i, color);
  }
  fur.instanceMatrix.needsUpdate = true;
  if (fur.instanceColor) fur.instanceColor.needsUpdate = true;
  parent.add(fur);
  return fur;
}

export default function Nebi3D({ mood = 'calm' }: { mood?: Mood }) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const moodRef = useRef(mood);
  moodRef.current = mood;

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
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.domElement.className = 'nebi-3d-canvas';
    renderer.domElement.style.touchAction = 'pan-y';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, .1, 30);
    camera.position.set(0, .04, 4.1);
    scene.add(new THREE.HemisphereLight(0xc9fff4, 0x14283a, 1.9));
    const key = new THREE.PointLight(0xffe6c1, 3.2, 12);
    key.position.set(-2.2, 2.8, 3.8);
    scene.add(key);
    const fill = new THREE.PointLight(0x55d6d9, 2.4, 9);
    fill.position.set(2.4, -.7, 2.2);
    scene.add(fill);
    const rim = new THREE.PointLight(0x3e9db5, 2.7, 10);
    rim.position.set(1.6, 1.1, -2.2);
    scene.add(rim);

    const root = new THREE.Group();
    scene.add(root);
    const texture = makeSkinTexture();
    const skin = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, map: texture, bumpMap: texture, bumpScale: .025,
      roughness: .48, metalness: .015, clearcoat: .35, clearcoatRoughness: .38,
      sheen: .8, sheenColor: new THREE.Color(0x9be5d2),
    });
    const pale = new THREE.MeshPhysicalMaterial({ color: 0xc3e7d8, roughness: .56, sheen: .4 });
    const dark = new THREE.MeshPhysicalMaterial({ color: 0x071522, roughness: .13, clearcoat: 1 });
    const iris = new THREE.MeshPhysicalMaterial({ color: 0x68d5c9, roughness: .2, metalness: .35, clearcoat: 1 });
    const glint = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0xc8f3e6, roughness: .24, metalness: .12 });
    const furMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .92, metalness: 0 });
    const creature = new THREE.Group();
    root.add(creature);

    // Anatomical torso and chest: a tapered, living pear-shaped body.
    const torso = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), skin);
    torso.position.set(0, -.12, 0);
    torso.scale.set(.53, .68, .43);
    creature.add(torso);
    const chest = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 36), pale);
    chest.position.set(0, -.2, .355);
    chest.scale.set(.34, .43, .105);
    creature.add(chest);
    addFur(creature, new THREE.Vector3(0, -.12, 0), new THREE.Vector3(.535, .685, .435), furMat, 2300, 4129);

    // Long neck and a distinct, broad alien head.
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(.19, .27, .38, 40, 1), skin);
    neck.position.set(0, .43, .015);
    neck.rotation.x = -.12;
    creature.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), skin);
    head.position.set(0, .66, .035);
    head.scale.set(.47, .39, .39);
    creature.add(head);
    addFur(creature, new THREE.Vector3(0, .66, .035), new THREE.Vector3(.475, .395, .395), furMat, 1150, 8291);

    // Two swept-back sensory fins, with translucent inner membranes.
    const ears: THREE.Group[] = [];
    for (const side of [-1, 1]) {
      const ear = new THREE.Group();
      ear.position.set(side * .32, .88, -.015);
      ear.rotation.z = side * -.48;
      const outer = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), skin);
      outer.scale.set(.13, .34, .105);
      outer.rotation.z = side * -.16;
      ear.add(outer);
      const membrane = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), pale);
      membrane.position.set(0, -.015, .07);
      membrane.scale.set(.068, .235, .025);
      ear.add(membrane);
      creature.add(ear);
      ears.push(ear);
    }

    // Deep-set eyes with iris, pupil, corneal highlight and eyelid ridge.
    const eyes: THREE.Mesh[] = [];
    for (const side of [-1, 1]) {
      const socket = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 32), pale);
      socket.position.set(side * .19, .68, .365);
      socket.scale.set(.145, .145, .075);
      creature.add(socket);
      const irisMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 32), iris);
      irisMesh.position.set(side * .19, .68, .427);
      irisMesh.scale.set(.103, .11, .047);
      creature.add(irisMesh);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), dark);
      pupil.position.set(side * .19, .68, .466);
      pupil.scale.set(.047, .073, .027);
      creature.add(pupil);
      const sparkle = new THREE.Mesh(new THREE.SphereGeometry(.022, 16, 12), glint);
      sparkle.position.set(side * .19 - .027, .716, .49);
      creature.add(sparkle);
      eyes.push(irisMesh);
    }
    const brow = new THREE.Mesh(new THREE.TorusGeometry(.205, .025, 10, 48, Math.PI), skin);
    brow.position.set(0, .79, .37);
    brow.rotation.z = Math.PI;
    creature.add(brow);

    // Small sensory pits and a tapered muzzle, avoiding a familiar Earth-animal nose.
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), pale);
    muzzle.position.set(0, .49, .385);
    muzzle.scale.set(.19, .12, .12);
    creature.add(muzzle);
    const sensoryNode = new THREE.Mesh(new THREE.SphereGeometry(.045, 24, 18), hornMat);
    sensoryNode.position.set(0, .47, .49);
    creature.add(sensoryNode);
    for (const side of [-1, 1]) {
      const pore = new THREE.Mesh(new THREE.SphereGeometry(.018, 16, 12), dark);
      pore.position.set(side * .09, .49, .485);
      creature.add(pore);
    }

    // Crown crest: three flexible keratin filaments, not a cartoon antenna.
    const crest = new THREE.Group();
    crest.position.set(0, .98, -.02);
    creature.add(crest);
    for (let i = -1; i <= 1; i++) {
      const strand = new THREE.Mesh(new THREE.ConeGeometry(.025, .24 + (1 - Math.abs(i)) * .08, 12), hornMat);
      strand.position.set(i * .055, .13 + (1 - Math.abs(i)) * .035, 0);
      strand.rotation.z = i * -.23;
      crest.add(strand);
    }

    // Four articulated limbs, each built from connected tapered segments.
    const limbs: THREE.Group[] = [];
    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(side * .42, .16, .025);
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(.085, .23, 5, 12), skin);
      upper.position.y = -.13;
      upper.rotation.z = side * -.18;
      arm.add(upper);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(.105, 28, 20), skin);
      hand.position.set(side * .035, -.32, .045);
      hand.scale.set(.82, .72, .8);
      arm.add(hand);
      for (let claw = -1; claw <= 1; claw++) {
        const digit = new THREE.Mesh(new THREE.ConeGeometry(.018, .095, 8), hornMat);
        digit.position.set(side * .035 + claw * .055, -.405, .105);
        digit.rotation.x = -.72;
        digit.rotation.z = claw * .16;
        arm.add(digit);
      }
      creature.add(arm);
      limbs.push(arm);

      const leg = new THREE.Group();
      leg.position.set(side * .25, -.53, .02);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(.12, .22, 5, 14), skin);
      thigh.position.y = -.04;
      thigh.rotation.z = side * -.12;
      leg.add(thigh);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(.12, 28, 20), pale);
      foot.position.set(side * .025, -.2, .075);
      foot.scale.set(1.15, .55, 1.2);
      leg.add(foot);
      for (let claw = -1; claw <= 1; claw++) {
        const toe = new THREE.Mesh(new THREE.ConeGeometry(.018, .08, 8), hornMat);
        toe.position.set(side * .025 + claw * .065, -.225, .16);
        toe.rotation.x = -.75;
        leg.add(toe);
      }
      creature.add(leg);
      limbs.push(leg);
    }

    // Flexible, curved tail with a soft fin at its tip.
    const tailRig = new THREE.Group();
    tailRig.position.set(.35, -.36, -.16);
    creature.add(tailRig);
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(.18, -.06, -.04),
      new THREE.Vector3(.34, -.02, -.08), new THREE.Vector3(.48, .13, -.1),
      new THREE.Vector3(.58, .24, -.06),
    ]);
    const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 36, .055, 10, false), skin);
    tailRig.add(tail);
    const tailFin = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), pale);
    tailFin.position.set(.58, .24, -.06);
    tailFin.scale.set(.14, .08, .045);
    tailFin.rotation.z = .6;
    tailRig.add(tailFin);

    // A restrained bioluminescent organ under the sternum.
    const core = new THREE.Mesh(new THREE.SphereGeometry(.055, 24, 18), new THREE.MeshStandardMaterial({
      color: 0x8be7d4, emissive: 0x1b8c84, emissiveIntensity: .65, roughness: .22,
    }));
    core.position.set(0, -.2, .47);
    creature.add(core);

    let raf = 0;
    let start = 0;
    let lastFrame = 0;
    let inView = true;
    let dragging = false;
    let dragged = false;
    let lastX = 0;
    let lastY = 0;
    let targetY = 0;
    let targetX = 0;
    const onPointerDown = (event: PointerEvent) => {
      dragging = true; dragged = false; lastX = event.clientX; lastY = event.clientY;
      renderer.domElement.setPointerCapture?.(event.pointerId);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!dragging) return;
      if (Math.abs(event.clientX - lastX) + Math.abs(event.clientY - lastY) > 3) dragged = true;
      targetY += (event.clientX - lastX) * .009;
      targetX += (event.clientY - lastY) * .006;
      targetX = THREE.MathUtils.clamp(targetX, -.48, .48);
      lastX = event.clientX; lastY = event.clientY;
    };
    const onPointerUp = () => { dragging = false; };
    const onClick = (event: MouseEvent) => { if (dragged) { event.preventDefault(); event.stopPropagation(); dragged = false; } };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('click', onClick);

    const resize = () => {
      const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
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
      const currentMood = moodRef.current;
      const blink = 1 - Math.pow(Math.max(0, Math.sin(t * 1.12 + .45)), 34) * .9;
      eyes.forEach((eye) => { eye.scale.y = .11 * (currentMood === 'sleepy' ? .55 : blink); });
      ears.forEach((ear, index) => {
        ear.rotation.z = (index === 0 ? .48 : -.48) + Math.sin(t * 1.25 + index) * (currentMood === 'curious' ? .11 : .045);
      });
      const breath = Math.sin(t * 1.45) * .012;
      torso.scale.y = .68 + breath;
      chest.scale.y = .43 + breath * .65;
      tailRig.rotation.x = Math.sin(t * (currentMood === 'excited' ? 3.2 : 1.35)) * .16;
      tailRig.rotation.z = Math.sin(t * .9) * .12;
      limbs.forEach((limb, index) => {
        const phase = t * (currentMood === 'excited' ? 5 : 1.5) + index * Math.PI;
        limb.rotation.z = Math.sin(phase) * (currentMood === 'excited' ? .18 : .035);
      });
      if (currentMood === 'excited') {
        creature.position.y = Math.abs(Math.sin(t * 4)) * .055;
        creature.rotation.z = Math.sin(t * 3) * .045;
      } else if (currentMood === 'curious') {
        creature.position.y = Math.sin(t * 1.7) * .018;
        creature.rotation.z = -.1 + Math.sin(t * .8) * .025;
      } else if (currentMood === 'shy') {
        creature.position.y = Math.sin(t * 1.1) * .018;
        creature.rotation.z = .1 + Math.sin(t * .65) * .018;
      } else {
        creature.position.y = Math.sin(t * (currentMood === 'sleepy' ? .65 : 1.4)) * .022;
        creature.rotation.z = Math.sin(t * .55) * .018;
      }
      root.rotation.y += (targetY + Math.sin(t * .32) * .07 - root.rotation.y) * .035;
      root.rotation.x += (targetX - root.rotation.x) * .035;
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
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('click', onClick);
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.InstancedMesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        }
      });
      texture.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={hostRef} className="nebi-3d-host" aria-label="Interactive three-dimensional NABI companion" />;
}
