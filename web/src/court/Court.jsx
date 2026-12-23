import { useEffect, useRef, useState } from "react";

// three.js comes from a CDN, and only once the page itself is ready, so nobody waits for it.
const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.172.0/build/three.module.min.js";

const wantsCalm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches || Boolean(navigator.connection?.saveData);
const whenIdle = (fn) => (window.requestIdleCallback ? window.requestIdleCallback(fn, { timeout: 900 }) : setTimeout(fn, 200));

/**
 * The canvas for the 3D stage. Calls onStage(stage) when it is ready and onStage(null) when it goes.
 * Until then, and wherever 3D isn't available, a painted court shows instead.
 */
export default function Court({ world, onStage, onEvent }) {
  const canvas = useRef(null);
  const latest = useRef({ world, onStage, onEvent });
  const [ready, setReady] = useState(false);
  useEffect(() => { latest.current = { world, onStage, onEvent }; });

  useEffect(() => {
    let stage = null;
    let gone = false;
    let onView = true;
    const el = canvas.current;
    const check = () => stage?.run(onView && !document.hidden);
    const sizes = new ResizeObserver(() => stage?.resize());
    const views = new IntersectionObserver((entries) => { onView = entries.at(-1).isIntersecting; check(); });
    const lost = (e) => { e.preventDefault(); stage?.run(false); setReady(false); };

    whenIdle(async () => {
      try {
        const [THREE, { createStage }] = await Promise.all([
          import(/* @vite-ignore */ THREE_URL),
          import("./stage"),
          document.fonts.load("900 40px Anybody").catch(() => {}),
        ]);
        if (gone) return;
        stage = createStage(THREE, el, { world: latest.current.world, still: wantsCalm(), on: (...args) => latest.current.onEvent?.(...args) });
        if (import.meta.env.DEV) window.stage = stage; // handy in the console: stage.stats()
        sizes.observe(el);
        views.observe(el);
        document.addEventListener("visibilitychange", check);
        el.addEventListener("webglcontextlost", lost);
        latest.current.onStage(stage);
        check();
        setReady(true);
      } catch (err) {
        console.info("Showing the painted court instead of the 3D one:", err.message);
      }
    });

    return () => {
      gone = true;
      sizes.disconnect();
      views.disconnect();
      document.removeEventListener("visibilitychange", check);
      el.removeEventListener("webglcontextlost", lost);
      if (stage) { latest.current.onStage(null); stage.dispose(); }
    };
  }, []);

  return <canvas ref={canvas} className={`stage__canvas ${ready ? "is-ready" : ""}`} aria-hidden="true" />;
}
