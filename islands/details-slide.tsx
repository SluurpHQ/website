// The Business page's questions open and close with a slide: the height animated from where it is to where it goes.
import { useEffect } from "react";

export default function DetailsSlide() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Its listeners go with it, so a reload of this module never leaves two answering one click.
    const off = new AbortController();
    for (const box of document.querySelectorAll<HTMLDetailsElement>("details.plus-qa")) {
      const summary = box.querySelector("summary");
      if (!summary) continue;
      let running: Animation | null = null;
      let closing = false;
      summary.addEventListener("click", (e) => {
        e.preventDefault();
        const from = box.offsetHeight;
        const opening = !box.open || closing;
        running?.cancel();
        box.style.overflow = "hidden";
        box.open = true;
        const edge = box.offsetHeight - box.clientHeight;
        const to = opening ? box.scrollHeight + edge : summary.offsetHeight + edge;
        closing = !opening;
        running = box.animate({ height: [`${from}px`, `${to}px`] }, { duration: 280, easing: "cubic-bezier(.2,.8,.2,1)" });
        running.onfinish = () => {
          if (closing) box.open = false;
          closing = false;
          box.style.overflow = "";
          running = null;
        };
      }, { signal: off.signal });
    }
    return () => off.abort();
  }, []);
  return <span hidden></span>;
}
