"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { CSS2DObject, CSS2DRenderer } from "three/addons/renderers/CSS2DRenderer.js";

export type SceneStage = {
  stage: string;
  name: string;
  run: number;
  total: number;
  color: string;
};

const VIEW_HEIGHT = 8.8;
const STATION_X = [-4.5, -1.5, 1.5, 4.5];

export function FactoryScene({ stages, onSelect }: { stages: SceneStage[]; onSelect: (stage: string) => void }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const selectRef = useRef(onSelect);
  const stagesRef = useRef(stages);
  selectRef.current = onSelect;
  stagesRef.current = stages;

  const layoutKey = stages.map((s) => `${s.stage}:${s.run}:${s.total}:${s.color}`).join("|");

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      const fallback = document.createElement("p");
      fallback.className = "scene-fallback";
      fallback.textContent = "Thiết bị không hỗ trợ WebGL — xem danh sách công đoạn bên cạnh.";
      host.appendChild(fallback);
      return () => fallback.remove();
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.className = "scene-gl";
    host.appendChild(renderer.domElement);

    const labelRenderer = new CSS2DRenderer();
    labelRenderer.domElement.className = "scene-labels";
    host.appendChild(labelRenderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 100);
    camera.position.set(5.6, 7.4, 10.4);

    scene.add(new THREE.HemisphereLight(0xffffff, 0xe9d8d5, 1.2));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(6, 11, 7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -8;
    sun.shadow.camera.right = 8;
    sun.shadow.camera.top = 8;
    sun.shadow.camera.bottom = -8;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 30;
    sun.shadow.bias = -0.0004;
    scene.add(sun);

    const groundMat = new THREE.MeshStandardMaterial({ color: 0xf6eeec, roughness: 0.95, metalness: 0 });
    const ground = new THREE.Mesh(new RoundedBoxGeometry(12.6, 0.32, 5.8, 4, 0.14), groundMat);
    ground.position.y = -0.16;
    ground.receiveShadow = true;
    scene.add(ground);

    const railMat = new THREE.MeshStandardMaterial({ color: 0xeadcd9, roughness: 0.9, metalness: 0 });
    const rail = new THREE.Mesh(new RoundedBoxGeometry(11.1, 0.1, 2.35, 3, 0.05), railMat);
    rail.position.set(0, 0.02, 0);
    rail.receiveShadow = true;
    scene.add(rail);

    const list = stagesRef.current;
    const maxRun = Math.max(...list.map((s) => s.run), 1);
    const columns: THREE.Mesh[] = [];
    const hoverables: THREE.Mesh[] = [];

    list.forEach((stage, i) => {
      const x = STATION_X[i] ?? (i - (list.length - 1) / 2) * 2.9;
      const height = 0.7 + (stage.run / maxRun) * 2.5;

      const base = new THREE.Mesh(
        new RoundedBoxGeometry(1.95, 0.14, 2.9, 3, 0.05),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0 }),
      );
      base.position.set(x, 0.12, 0);
      base.castShadow = true;
      base.receiveShadow = true;
      scene.add(base);

      const columnMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(stage.color),
        roughness: 0.42,
        metalness: 0.08,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0,
      });
      const column = new THREE.Mesh(new RoundedBoxGeometry(1.35, height, 1.35, 4, 0.12), columnMat);
      column.position.set(x, 0.19 + height / 2, 0);
      column.castShadow = true;
      column.receiveShadow = true;
      column.userData.stage = stage.stage;
      column.userData.baseY = column.position.y;
      scene.add(column);
      columns.push(column);
      hoverables.push(column);

      const el = document.createElement("div");
      el.className = "scene-label";
      const name = document.createElement("b");
      name.textContent = stage.name;
      const meta = document.createElement("span");
      meta.textContent = `${stage.run} chạy · ${stage.total} lệnh`;
      el.append(name, meta);
      const label = new CSS2DObject(el);
      label.position.set(x, 0.19 + height + 0.42 + (i % 2) * 0.38, 0);
      scene.add(label);
    });

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.05, 0);
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minPolarAngle = Math.PI * 0.26;
    controls.maxPolarAngle = Math.PI * 0.44;
    controls.minZoom = 0.85;
    controls.maxZoom = 2.2;
    controls.autoRotate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    controls.autoRotateSpeed = 0.45;

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let hovered: THREE.Mesh | null = null;

    function setHover(next: THREE.Mesh | null) {
      if (hovered === next) return;
      if (hovered) {
        (hovered.material as THREE.MeshStandardMaterial).emissiveIntensity = 0;
        hovered.position.y = hovered.userData.baseY as number;
      }
      hovered = next;
      if (hovered) {
        (hovered.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.18;
        hovered.position.y = (hovered.userData.baseY as number) + 0.08;
      }
      renderer.domElement.style.cursor = hovered ? "pointer" : "grab";
    }

    let downX = 0;
    let downY = 0;

    function onPointerDown(e: PointerEvent) {
      downX = e.clientX;
      downY = e.clientY;
      controls.autoRotate = false;
    }

    function onPointerMove(e: PointerEvent) {
      const rect = renderer.domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(hoverables, false)[0]?.object;
      setHover((hit as THREE.Mesh | undefined) ?? null);
    }

    function onPointerUp(e: PointerEvent) {
      if (Math.abs(e.clientX - downX) > 6 || Math.abs(e.clientY - downY) > 6) return;
      if (hovered) selectRef.current(hovered.userData.stage as string);
    }

    function onPointerLeave() {
      setHover(null);
    }

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("pointerleave", onPointerLeave);

    function resize() {
      const el = hostRef.current;
      if (!el) return;
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      const aspect = w / h;
      camera.left = (-VIEW_HEIGHT * aspect) / 2;
      camera.right = (VIEW_HEIGHT * aspect) / 2;
      camera.top = VIEW_HEIGHT / 2;
      camera.bottom = -VIEW_HEIGHT / 2;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      labelRenderer.setSize(w, h);
    }
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    let raf = 0;
    function tick() {
      raf = requestAnimationFrame(tick);
      controls.update();
      renderer.render(scene, camera);
      labelRenderer.render(scene, camera);
    }
    tick();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("pointerleave", onPointerLeave);
      controls.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const mat = obj.material;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else mat.dispose();
        }
      });
      columns.length = 0;
      renderer.dispose();
      renderer.domElement.remove();
      labelRenderer.domElement.remove();
    };
  }, [layoutKey]);

  return (
    <div
      ref={hostRef}
      className="scene-canvas"
      role="img"
      aria-label="Mô hình 3D 4 công đoạn sản xuất: Thổi, Chia cuộn xếp, In, Cắt"
    />
  );
}
