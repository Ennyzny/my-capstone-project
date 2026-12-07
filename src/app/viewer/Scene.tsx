"use client";

import { Suspense, useEffect, useMemo, useRef, type ComponentRef, type RefObject } from "react";
import { Canvas, useThree, type ThreeEvent } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Lightformer,
  OrbitControls,
  useGLTF,
  useProgress,
} from "@react-three/drei";
import {
  Box3,
  Color,
  Mesh,
  MeshStandardMaterial,
  type Material,
  type Object3D,
} from "three";
import { computeFit } from "@/lib/viewer/fit";
import type { MaterialInfo } from "@/lib/viewer/materials";
import { getPreset } from "@/lib/viewer/presets";
import { ModelBoundary } from "./ModelBoundary";

const TARGET_SIZE = 2;
type OrbitHandle = ComponentRef<typeof OrbitControls>;
const KEY_STEP = 0.2; // radians per arrow press

/**
 * The canvas is a Tab stop with an accessible name, and the arrow keys orbit it
 * (+ / - zoom), so the scene is not mouse-only (WCAG 2.1.1).
 */
function KeyboardOrbit({ controls }: { controls: RefObject<OrbitHandle | null> }) {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const el = gl.domElement;
    el.setAttribute("tabindex", "0");
    el.setAttribute("role", "img");
    el.setAttribute(
      "aria-label",
      "3D model of the product. Use the arrow keys to rotate it and plus or minus to zoom.",
    );
    const onKey = (e: KeyboardEvent) => {
      const c = controls.current;
      if (!c) return;
      let handled = true;
      if (e.key === "ArrowLeft") c.setAzimuthalAngle(c.getAzimuthalAngle() - KEY_STEP);
      else if (e.key === "ArrowRight") c.setAzimuthalAngle(c.getAzimuthalAngle() + KEY_STEP);
      else if (e.key === "ArrowUp") c.setPolarAngle(c.getPolarAngle() - KEY_STEP);
      else if (e.key === "ArrowDown") c.setPolarAngle(c.getPolarAngle() + KEY_STEP);
      else if (e.key === "+" || e.key === "=") c.object.position.multiplyScalar(0.9);
      else if (e.key === "-") c.object.position.multiplyScalar(1.1);
      else handled = false;
      if (!handled) return;
      e.preventDefault();
      c.update();
      invalidate();
    };
    el.addEventListener("keydown", onKey);
    return () => el.removeEventListener("keydown", onKey);
  }, [gl, controls, invalidate]);
  return null;
}
const SELECT_GLOW = new Color("#3f9b52");
const NO_GLOW = new Color("#000000");

type Prepared = {
  root: Object3D;
  materials: Map<string, MeshStandardMaterial>;
  fit: ReturnType<typeof computeFit>;
};

/** Clone the cached scene and its materials so edits never touch the cache. */
function prepare(source: Object3D): Prepared {
  const root = source.clone(true);
  const cloned = new Map<Material, MeshStandardMaterial>();
  const materials = new Map<string, MeshStandardMaterial>();
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const list = Array.isArray(o.material) ? o.material : [o.material];
    const next = list.map((m: Material) => {
      if (!(m instanceof MeshStandardMaterial)) return m;
      let c = cloned.get(m);
      if (!c) {
        c = m.clone();
        cloned.set(m, c);
        materials.set(c.uuid, c);
      }
      return c;
    });
    o.material = Array.isArray(o.material) ? next : next[0];
  });
  const box = new Box3().setFromObject(root);
  const fit = computeFit(
    [box.min.x, box.min.y, box.min.z],
    [box.max.x, box.max.y, box.max.z],
    TARGET_SIZE,
  );
  return { root, materials, fit };
}

function Model({
  url,
  mats,
  selected,
  onLoaded,
  onSelect,
}: {
  url: string;
  mats: MaterialInfo[];
  selected: string;
  onLoaded: (info: MaterialInfo[]) => void;
  onSelect: (id: string) => void;
}) {
  const gltf = useGLTF(url);
  const invalidate = useThree((s) => s.invalidate);
  const prepared = useMemo(() => prepare(gltf.scene), [gltf.scene]);
  const { root, materials, fit } = prepared;

  // Tell the panel what the model contains, once per loaded model.
  useEffect(() => {
    onLoaded(
      [...materials.entries()].map(([id, m], i) => ({
        id,
        name: m.name || `Material ${i + 1}`,
        color: `#${m.color.getHexString()}`,
        metalness: m.metalness,
        roughness: m.roughness,
        wireframe: m.wireframe,
      })),
    );
  }, [materials, onLoaded]);

  // Free GPU memory when the model is replaced or the viewer unmounts.
  useEffect(() => {
    return () => {
      materials.forEach((m) => m.dispose());
      if (url.startsWith("blob:")) {
        root.traverse((o) => {
          if (o instanceof Mesh) o.geometry.dispose();
        });
        useGLTF.clear(url);
      }
    };
  }, [materials, root, url]);

  // The panel state is the single source of truth for the material values.
  useEffect(() => {
    for (const info of mats) {
      const m = materials.get(info.id);
      if (!m) continue;
      m.color.set(info.color);
      m.metalness = info.metalness;
      m.roughness = info.roughness;
      m.wireframe = info.wireframe;
      m.emissive.copy(selected === info.id ? SELECT_GLOW : NO_GLOW);
      m.emissiveIntensity = selected === info.id ? 0.25 : 0;
    }
    invalidate();
  }, [mats, selected, materials, invalidate]);

  return (
    <group scale={fit.scale}>
      <primitive
        object={root}
        position={fit.offset}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          const m = e.object instanceof Mesh ? e.object.material : null;
          const first = Array.isArray(m) ? m[0] : m;
          if (first && materials.has(first.uuid)) onSelect(first.uuid);
        }}
        onPointerOver={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "";
        }}
      />
      <ContactShadows
        position={[0, fit.floorY / fit.scale, 0]}
        scale={10 / fit.scale}
        opacity={0.45}
        blur={2.6}
        far={4 / fit.scale}
        resolution={512}
        frames={1}
      />
    </group>
  );
}

function LoadingOverlay() {
  const { active, progress } = useProgress();
  if (!active) return null;
  return (
    <div
      role="status"
      className="pointer-events-none absolute inset-0 flex items-center justify-center"
    >
      <span className="rounded-full bg-surface/90 px-4 py-2 text-sm shadow">
        Loading model… {Math.round(progress)}%
      </span>
    </div>
  );
}

export type SceneProps = {
  url: string;
  envId: string;
  rotateSpeed: number;
  inView: boolean;
  mats: MaterialInfo[];
  selected: string;
  onLoaded: (info: MaterialInfo[]) => void;
  onSelect: (id: string) => void;
  onError: (message: string) => void;
  onContextLost: () => void;
};

export default function Scene(props: SceneProps) {
  const preset = getPreset(props.envId);
  const orbit = useRef<OrbitHandle>(null);
  // Render only when something changes, unless it is auto-rotating, and not at
  // all while the canvas is off screen.
  const frameloop = !props.inView
    ? "never"
    : props.rotateSpeed > 0
      ? "always"
      : "demand";

  return (
    <div className="relative h-full w-full">
      <ModelBoundary key={props.url} onError={props.onError}>
        <Canvas
          dpr={[1, 1.5]}
          frameloop={frameloop}
          camera={{ position: [3.2, 2, 4.2], fov: 38 }}
          style={{ touchAction: "none" }}
          onCreated={({ gl }) => {
            const canvas = gl.domElement;
            canvas.addEventListener("webglcontextlost", (e) => {
              e.preventDefault();
              // R3F forces a context loss when it tears a canvas down on
              // purpose (model swap, error boundary). Only a canvas that is
              // still on the page after a tick has really lost its context.
              setTimeout(() => {
                if (canvas.isConnected) props.onContextLost();
              }, 0);
            });
          }}
        >
          <Environment key={preset.id} resolution={256} frames={1}>
            {preset.lights.map((l, i) => (
              <Lightformer
                key={i}
                form="rect"
                position={l.position}
                scale={l.scale}
                color={l.color}
                intensity={l.intensity}
                target={[0, 0, 0]}
              />
            ))}
          </Environment>
          <ambientLight intensity={0.25} />
          <Suspense fallback={null}>
            <Model
              url={props.url}
              mats={props.mats}
              selected={props.selected}
              onLoaded={props.onLoaded}
              onSelect={props.onSelect}
            />
          </Suspense>
          <KeyboardOrbit controls={orbit} />
          <OrbitControls
            ref={orbit}
            makeDefault
            enablePan={false}
            enableDamping
            minDistance={2.2}
            maxDistance={9}
            maxPolarAngle={Math.PI * 0.52}
            autoRotate={props.rotateSpeed > 0}
            autoRotateSpeed={props.rotateSpeed}
          />
        </Canvas>
      </ModelBoundary>
      <LoadingOverlay />
    </div>
  );
}
