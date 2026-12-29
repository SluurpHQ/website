// The landing's stack of Sluurp nodes: clicked, each card's two copies fan out to either side, as a swarm's
// leader (centre) and its replicas; clicked again, they fold back. The chips inside stay links.
import { useEffect } from "react";

export default function SwarmStack() {
  useEffect(() => {
    const stack = document.querySelector<HTMLElement>(".stack-nodes");
    if (!stack) return;
    stack.style.cursor = "pointer";
    stack.setAttribute("role", "button");
    stack.setAttribute("tabindex", "0");
    stack.setAttribute("aria-expanded", "false");
    const flip = () => {
      const open = !stack.hasAttribute("data-open");
      stack.toggleAttribute("data-open", open);
      stack.setAttribute("aria-expanded", String(open));
    };
    const click = (e: MouseEvent) => {
      if ((e.target as Element).closest("a")) return;
      flip();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); }
    };
    stack.addEventListener("click", click);
    stack.addEventListener("keydown", key);
    return () => {
      stack.removeEventListener("click", click);
      stack.removeEventListener("keydown", key);
    };
  }, []);
  return <span hidden></span>;
}
