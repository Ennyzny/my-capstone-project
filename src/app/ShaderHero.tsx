"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FRAGMENT_SHADER, VERTEX_SHADER } from "@/lib/shader/hero-shader";
import { backingSize, easeToward, shouldRun } from "@/lib/shader/quality";

type State = "starting" | "running" | "paused" | "static" | "fallback";

/** Time shown in the still frame (reduced motion): picked because the ribbon is well placed. */
const STATIC_TIME = 40;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.warn("[hero] shader failed to compile:", gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function ShaderHero() {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // data-state exposes what the shader is doing (also used by the browser checks).
  const [state, setState] = useState<State>("starting");

  useEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    if (!section || !canvas) return;

    const gl = canvas.getContext("webgl", {
      antialias: false,
      alpha: false,
      powerPreference: "low-power",
    });
    const vs = gl && compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = gl && compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    const program = gl && vs && fs ? gl.createProgram() : null;
    if (!gl || !vs || !fs || !program) {
      setState("fallback"); // no WebGL: the CSS gradient behind the canvas stays
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      setState("fallback");
      return;
    }
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    const aPos = gl.getAttribLocation(program, "a_pos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(program, "u_resolution");
    const uTime = gl.getUniformLocation(program, "u_time");
    const uMouse = gl.getUniformLocation(program, "u_mouse");

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = motionQuery.matches;
    let tabHidden = document.hidden;
    let onScreen = true;
    let lost = false;

    // Cursor: target is where the pointer is, mouse is the eased value we draw.
    const target = { x: 0.62, y: 0.55 };
    const mouse = { x: 0.62, y: 0.55 };
    // The shader's own clock. It only advances while we draw, so resuming
    // after a hidden tab does not jump.
    let clock = reducedMotion ? STATIC_TIME : 0;
    let last = 0;
    let raf = 0;

    function resize() {
      if (!canvas || !gl) return;
      const rect = canvas.getBoundingClientRect();
      const { width, height } = backingSize(
        rect.width,
        rect.height,
        window.devicePixelRatio || 1,
      );
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
    }

    function draw() {
      if (!canvas || !gl) return;
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, clock);
      gl.uniform2f(uMouse, mouse.x, mouse.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function frame(now: number) {
      raf = 0;
      const dt = Math.min((now - last) / 1000, 0.1); // a stall must not leap
      last = now;
      clock += dt;
      mouse.x = easeToward(mouse.x, target.x, dt, 0.3);
      mouse.y = easeToward(mouse.y, target.y, dt, 0.3);
      draw();
      if (shouldRun({ reducedMotion, tabHidden, onScreen }) && !lost) {
        raf = requestAnimationFrame(frame);
      }
    }

    function sync() {
      if (lost) return;
      const run = shouldRun({ reducedMotion, tabHidden, onScreen });
      if (run && raf === 0) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
        setState("running");
      } else if (!run) {
        if (raf !== 0) cancelAnimationFrame(raf);
        raf = 0;
        if (reducedMotion) {
          clock = STATIC_TIME;
          resize();
          draw(); // one still frame, drawn once
          setState("static");
        } else {
          setState("paused");
        }
      }
    }

    function onPointer(e: PointerEvent) {
      const rect = section!.getBoundingClientRect();
      target.x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      target.y = Math.min(1, Math.max(0, 1 - (e.clientY - rect.top) / rect.height));
    }
    const onVisibility = () => {
      tabHidden = document.hidden;
      sync();
    };
    const onMotionChange = () => {
      reducedMotion = motionQuery.matches;
      sync();
    };
    const onContextLost = (e: Event) => {
      e.preventDefault();
      lost = true;
      if (raf !== 0) cancelAnimationFrame(raf);
      raf = 0;
      setState("fallback");
    };

    const resizeObserver = new ResizeObserver(() => {
      resize();
      if (raf === 0) draw(); // paused or static: repaint at the new size
    });
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      sync();
    });

    resizeObserver.observe(canvas);
    visibilityObserver.observe(section);
    section.addEventListener("pointermove", onPointer);
    document.addEventListener("visibilitychange", onVisibility);
    motionQuery.addEventListener("change", onMotionChange);
    canvas.addEventListener("webglcontextlost", onContextLost);

    resize();
    draw(); // first frame straight away, so there is never an empty canvas
    sync();

    return () => {
      if (raf !== 0) cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      section.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", onVisibility);
      motionQuery.removeEventListener("change", onMotionChange);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      gl.deleteProgram(program);
      gl.deleteBuffer(buffer);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      data-testid="shader-hero"
      data-state={state}
      // Fallback layer: the same palette as a CSS gradient. It is the first paint,
      // the reduced-motion/no-WebGL look, and sits under the canvas.
      className="relative isolate flex min-h-[calc(100svh-4rem)] flex-1 items-center overflow-hidden bg-[#06150f] bg-[radial-gradient(ellipse_at_70%_30%,#14573a_0%,transparent_60%),radial-gradient(ellipse_at_20%_80%,#3a3a1c_0%,transparent_55%)]"
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        data-testid="shader-canvas"
        className={`absolute inset-0 -z-10 h-full w-full transition-opacity duration-700 ${
          state === "starting" || state === "fallback" ? "opacity-0" : "opacity-100"
        }`}
      />
      <div className="mx-auto w-full max-w-page px-4 py-16 sm:px-6">
        <p className="text-sm font-medium uppercase tracking-widest text-[#d9c98a]">
          Eco-friendly. Made from reed.
        </p>
        <h1 className="mt-4 max-w-3xl text-5xl font-semibold tracking-tight text-white sm:text-7xl">
          EkoTrstika
        </h1>
        <p className="mt-5 max-w-xl text-lg text-[#e6efe8] sm:text-xl">
          Everyday things woven from reed that grows back every year, so the
          river bank and your kitchen both stay green.
        </p>
        <div className="mt-9 flex flex-col gap-3 sm:flex-row">
          <Link
            href="/products"
            className="rounded-full bg-[#e9d98f] px-6 py-3 text-center font-medium text-[#10200f] hover:bg-[#f3e6a6] focus-visible:outline-white"
          >
            See products
          </Link>
          <Link
            href="/contact"
            className="rounded-full border border-white/60 px-6 py-3 text-center font-medium text-white hover:bg-white/10 focus-visible:outline-white"
          >
            Contact us
          </Link>
        </div>
      </div>
    </section>
  );
}
