"use client";

import dynamic from "next/dynamic";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type DragEvent,
} from "react";
import { decideMode, type Signals } from "@/lib/viewer/capability";
import { formatBytes, validateModelFile } from "@/lib/viewer/file";
import {
  applyPatch,
  type MaterialInfo,
  type MaterialPatch,
} from "@/lib/viewer/materials";
import { ENV_PRESETS, getPreset } from "@/lib/viewer/presets";
import { Poster } from "./Poster";
import { DEFAULT_MODEL, type ModelSource } from "./state";

// three.js and React Three Fiber live only in this chunk. It is requested when
// the visitor is going to see the scene, never for the static fallback.
const Scene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => (
    <div role="status" className="flex h-full items-center justify-center text-sm text-ink-muted">
      Loading 3D…
    </div>
  ),
});

type Gate = "checking" | "3d" | "no-webgl" | "reduced-motion" | "low-power";

let cachedGate: Gate | null = null;

function readSignals(): Signals {
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  let hasWebGL = false;
  try {
    const c = document.createElement("canvas");
    hasWebGL = !!(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    hasWebGL = false;
  }
  return {
    prefersReducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    saveData: nav.connection?.saveData === true,
    deviceMemory: nav.deviceMemory,
    effectiveType: nav.connection?.effectiveType,
    hasWebGL,
  };
}

function getGate(): Gate {
  if (cachedGate === null) {
    const d = decideMode(readSignals());
    cachedGate = d.mode === "3d" ? "3d" : d.reason;
  }
  return cachedGate;
}

const subscribeNever = () => () => {};

const STATIC_COPY: Record<Exclude<Gate, "3d" | "checking">, string> = {
  "no-webgl": "Your browser cannot run WebGL, so here is a picture instead.",
  "reduced-motion":
    "You have reduced motion turned on, so the 3D scene is not started automatically.",
  "low-power":
    "Data saver or a low-power device was detected, so the 3D scene is not started automatically.",
};

export function Viewer() {
  const gate = useSyncExternalStore<Gate>(subscribeNever, getGate, () => "checking");
  const [forced, setForced] = useState(false);
  const [lost, setLost] = useState(false);
  const [model, setModel] = useState<ModelSource>(DEFAULT_MODEL);
  const [mats, setMats] = useState<MaterialInfo[]>([]);
  const originals = useRef<MaterialInfo[]>([]);
  const [selected, setSelected] = useState("all");
  const [envId, setEnvId] = useState("studio");
  const [speedChoice, setSpeedChoice] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [inView, setInView] = useState(true);
  const stage = useRef<HTMLDivElement>(null);
  const blobUrl = useRef<string | null>(null);
  const ids = { part: useId(), color: useId(), metal: useId(), rough: useId(), wire: useId(), env: useId(), spin: useId() };

  const reducedMotion = gate === "reduced-motion";
  const scene3d = (gate === "3d" || forced) && gate !== "no-webgl" && !lost;
  // Auto-rotate is off by default under reduced motion, even if the visitor
  // started the scene; they can still turn it up themselves.
  const speed = speedChoice ?? (reducedMotion ? 0 : 1.5);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, [scene3d]);

  useEffect(
    () => () => {
      if (blobUrl.current) URL.revokeObjectURL(blobUrl.current);
    },
    [],
  );

  const onLoaded = useCallback((info: MaterialInfo[]) => {
    originals.current = info;
    setMats(info);
    setSelected("all");
  }, []);

  const loadFile = useCallback((file: File | undefined) => {
    if (!file) return;
    const problem = validateModelFile(file);
    if (problem) {
      setError(problem);
      return;
    }
    if (blobUrl.current) URL.revokeObjectURL(blobUrl.current);
    blobUrl.current = URL.createObjectURL(file);
    setError(null);
    setModel({ url: blobUrl.current, name: file.name, size: file.size });
  }, []);

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    loadFile(e.dataTransfer.files[0]);
  };

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    loadFile(e.target.files?.[0]);
    e.target.value = "";
  };

  const backToDefault = useCallback((message: string) => {
    if (blobUrl.current) {
      URL.revokeObjectURL(blobUrl.current);
      blobUrl.current = null;
    }
    setError(message);
    setModel(DEFAULT_MODEL);
  }, []);

  const patch = (p: MaterialPatch) => setMats((cur) => applyPatch(cur, selected, p));
  const current = mats.find((m) => m.id === selected) ?? mats[0];

  const resetParts = () => {
    setMats(originals.current);
    setSelected("all");
  };

  const preset = getPreset(envId);
  const showPanel = scene3d;

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_20rem]">
      <div>
        <div
          ref={stage}
          data-testid="stage"
          data-mode={scene3d ? "3d" : "static"}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          style={{ background: scene3d ? preset.background : "var(--surface-muted)" }}
          className={`relative h-[min(65vh,34rem)] min-h-[20rem] overflow-hidden rounded-xl border ${
            dragging ? "border-brand ring-2 ring-brand" : "border-line"
          }`}
        >
          {scene3d ? (
            <Scene
              url={model.url}
              envId={envId}
              rotateSpeed={speed}
              inView={inView}
              mats={mats}
              selected={selected}
              onLoaded={onLoaded}
              onSelect={setSelected}
              onError={backToDefault}
              onContextLost={() => setLost(true)}
            />
          ) : (
            <Poster />
          )}
          {dragging && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-surface/70 text-lg font-medium">
              Drop a .glb file to load it
            </div>
          )}
        </div>

        <div className="mt-3 min-h-6 text-sm" aria-live="polite">
          {error && (
            <p role="alert" className="text-danger">
              {error}
            </p>
          )}
          {lost && (
            <p role="alert" className="text-danger">
              The graphics context was lost, so the 3D scene was stopped. Reload the page to try again.
            </p>
          )}
          {!scene3d && gate !== "checking" && !lost && (
            <p role="status" className="text-ink-muted">
              {STATIC_COPY[gate === "3d" ? "low-power" : gate]}
            </p>
          )}
        </div>

        {!scene3d && gate !== "checking" && gate !== "no-webgl" && (
          <button
            type="button"
            onClick={() => setForced(true)}
            className="mt-2 rounded-md bg-brand px-4 py-2 text-sm font-medium text-brand-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Start the 3D scene
          </button>
        )}
      </div>

      <section aria-label="Viewer controls" className="space-y-5 text-sm">
        <div>
          <h2 className="font-semibold">Model</h2>
          <p className="mt-1 break-all text-ink-muted" data-testid="model-name">
            {model.name} · {formatBytes(model.size)}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <label className="cursor-pointer rounded-md border border-line px-3 py-1.5 font-medium has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand">
              Open .glb…
              <input
                type="file"
                accept=".glb,model/gltf-binary"
                className="sr-only"
                onChange={onPick}
                aria-label="Open a .glb file"
              />
            </label>
            {model.url !== DEFAULT_MODEL.url && (
              <button
                type="button"
                onClick={() => {
                  if (blobUrl.current) URL.revokeObjectURL(blobUrl.current);
                  blobUrl.current = null;
                  setError(null);
                  setModel(DEFAULT_MODEL);
                }}
                className="rounded-md border border-line px-3 py-1.5 font-medium"
              >
                Back to the vase
              </button>
            )}
          </div>
        </div>

        {showPanel && (
          <>
            <fieldset className="space-y-3 rounded-lg border border-line p-3" disabled={mats.length === 0}>
              <legend className="px-1 font-semibold">Material</legend>
              <div>
                <label htmlFor={ids.part} className="block font-medium">Part</label>
                <select
                  id={ids.part}
                  value={selected}
                  onChange={(e) => setSelected(e.target.value)}
                  className="mt-1 w-full rounded-md border border-line bg-surface px-2 py-1.5"
                >
                  <option value="all">All parts</option>
                  {mats.map((m) => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-ink-muted">You can also click a part in the scene.</p>
              </div>
              {current ? (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <label htmlFor={ids.color} className="font-medium">Colour</label>
                    <input
                      id={ids.color}
                      type="color"
                      value={current.color}
                      onChange={(e) => patch({ color: e.target.value })}
                      className="h-8 w-14 cursor-pointer rounded border border-line bg-transparent"
                    />
                  </div>
                  <Slider id={ids.metal} label="Metalness" value={current.metalness} onChange={(v) => patch({ metalness: v })} />
                  <Slider id={ids.rough} label="Roughness" value={current.roughness} onChange={(v) => patch({ roughness: v })} />
                  <label htmlFor={ids.wire} className="flex items-center gap-2 font-medium">
                    <input
                      id={ids.wire}
                      type="checkbox"
                      checked={current.wireframe}
                      onChange={(e) => patch({ wireframe: e.target.checked })}
                    />
                    Wireframe
                  </label>
                  <button type="button" onClick={resetParts} className="rounded-md border border-line px-3 py-1.5 font-medium">
                    Reset materials
                  </button>
                </>
              ) : (
                <p className="text-ink-muted">This model has no editable materials.</p>
              )}
            </fieldset>

            <div className="space-y-3 rounded-lg border border-line p-3">
              <h2 className="font-semibold">Stage</h2>
              <div>
                <label htmlFor={ids.env} className="block font-medium">Environment</label>
                <select
                  id={ids.env}
                  value={envId}
                  onChange={(e) => setEnvId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-line bg-surface px-2 py-1.5"
                >
                  {ENV_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>{p.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor={ids.spin} className="flex justify-between font-medium">
                  <span>Auto-rotate speed</span>
                  <span className="text-ink-muted">{speed === 0 ? "off" : speed.toFixed(1)}</span>
                </label>
                <input
                  id={ids.spin}
                  type="range"
                  min={0}
                  max={6}
                  step={0.5}
                  value={speed}
                  onChange={(e) => setSpeedChoice(Number(e.target.value))}
                  className="mt-1 w-full"
                />
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function Slider({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="flex justify-between font-medium">
        <span>{label}</span>
        <span className="text-ink-muted">{value.toFixed(2)}</span>
      </label>
      <input
        id={id}
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 w-full"
      />
    </div>
  );
}
