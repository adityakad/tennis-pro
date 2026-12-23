import { useImperativeHandle, useRef } from "react";

/**
 * A headline whose letters stretch when the ball lands. Call ref.bounce(x) with a place on the screen
 * and the letters nearest to it take the hit.
 */
export default function Kinetic({ ref, lines }) {
  const box = useRef(null);
  useImperativeHandle(ref, () => ({
    bounce(x, power = 1) {
      const letters = [...(box.current?.querySelectorAll("i") || [])];
      const spots = letters.map((l) => { const r = l.getBoundingClientRect(); return r.left + r.width / 2; });
      const reach = Math.max(90, window.innerWidth * 0.11);
      letters.forEach((l, i) => {
        const hit = Math.exp(-(((spots[i] - x) / reach) ** 2)) * power;
        if (hit < 0.08) return;
        l.style.transition = "none";
        l.style.fontStretch = `${100 + hit * (window.innerWidth > 860 ? 48 : 22)}%`;
        l.style.transform = `translateY(${hit * 0.07}em) scaleY(${1 - hit * 0.16})`;
        requestAnimationFrame(() => requestAnimationFrame(() => { l.style.transition = ""; l.style.fontStretch = ""; l.style.transform = ""; }));
      });
    },
  }), []);

  return (
    <h1 className="kinetic" aria-label={lines.join(" ")}>
      <span ref={box} aria-hidden="true">
        {lines.map((line, n) => (
          <span key={n} className="kinetic__line">
            {line.split(" ").map((word, w) => (
              <span key={w} className="kinetic__word">{[...word].map((c, i) => <i key={i} style={{ "--n": n * 6 + w * 5 + i }}>{c}</i>)}</span>
            ))}
          </span>
        ))}
      </span>
    </h1>
  );
}
