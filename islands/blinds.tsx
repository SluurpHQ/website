// The Business page's hero, behind its words: React Bits' GradientBlinds, added with
// `sluurp add @react-bits/GradientBlinds-JS-CSS` and used as it came.
import { useEffect, useRef } from "react";
import GradientBlinds from "../components/GradientBlinds.jsx";

export default function Blinds() {
  const ref = useRef<HTMLDivElement>(null);
  // It follows the pointer over its own canvas, which the hero's words cover: moves over the whole hero handed on.
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const hero = box.closest("section") ?? box;
    const pass = (e: PointerEvent) => {
      const canvas = box.querySelector("canvas");
      if (canvas && e.target !== canvas) canvas.dispatchEvent(new PointerEvent("pointermove", { clientX: e.clientX, clientY: e.clientY, bubbles: false }));
    };
    hero.addEventListener("pointermove", pass);
    return () => hero.removeEventListener("pointermove", pass);
  }, []);
  return (
    <div className="plus-hero-blinds" aria-hidden="true" ref={ref}>
      <GradientBlinds gradientColors={["#ff9ffc", "#5227ff"]} angle={141} noise={0} blindCount={16} blindMinWidth={80} spotlightRadius={0.5} distortAmount={4} mouseDampening={0.15} shineDirection="left" slide={3} start={[0.68, 0.15]} follow={[0.25, 0.05]} />
    </div>
  );
}
