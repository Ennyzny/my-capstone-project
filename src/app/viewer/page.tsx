import type { Metadata } from "next";
import { Viewer } from "./Viewer";

export const metadata: Metadata = {
  title: "3D viewer",
  description:
    "Rotate, zoom and restyle a reed vase in 3D, or drop in your own .glb file.",
};

export default function ViewerPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">3D viewer</h1>
      <p className="mt-2 max-w-2xl text-ink-muted">
        Drag to rotate, pinch or scroll to zoom, and click a part of the model
        to restyle it. Drop any .glb file on the stage to look at it instead.
      </p>
      <Viewer />
    </main>
  );
}
