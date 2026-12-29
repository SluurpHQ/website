// The Buy page's cones, as small things you can play with, moved by a physics engine (p2-es). Picked up, a cone hangs
// from your hand by a short, unseen, stretchy band and swings as you move; let go, it falls, bounces, rocks and settles
// where its weight takes it: upright, or on its side. Clicked, it hops.
import { useEffect } from "react";
import { Body, Box, Convex, LinearSpring, World } from "p2-es";

// The world is in metres, a hundred pixels each, so the engine's tolerances suit it.
const PX = 100;
const G = 34;
// The band: short at rest, stretching under the cone's weight and the hand's pulls.
const STRING = 0.02, STRETCH = 700, BAND_DAMP = 15;
// The cone's outline, in its picture's units (64 by 72).
const OUTLINE: [number, number][] = [[27, 4], [37, 4], [62, 62], [62, 68], [2, 68], [2, 62]];

type Cone = { el: SVGElement; body: Body; k: number; centre: [number, number]; tip: [number, number]; w: number; h: number };

export default function ConeDrop() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const card = document.querySelector<HTMLElement>(".plus-notice");
    const foot = document.querySelector<HTMLElement>(".site-foot");
    const header = document.querySelector<HTMLElement>(".site-header");
    const frame = document.querySelector<HTMLElement>(".plus-buy") ?? document.body;
    const els = [...document.querySelectorAll<SVGElement>(".plus-cone")];
    if (!card || !foot || !els.length) return;

    // What the page scrolls in (the site's own scroller, else the window): the world is in its content's coordinates.
    const scroller = frame.closest<HTMLElement>("[sluurp-scroll]");
    // (Measured as the page scrolls or resizes, in fit(), not each frame: reading the scroller's box after the last
    // frame's moves has the browser lay the page out again, per cone, every frame.)
    let ox = 0, oy = 0;
    const measure = () => {
      const r = scroller?.getBoundingClientRect();
      ox = scroller ? scroller.scrollLeft - r!.left : scrollX;
      oy = scroller ? scroller.scrollTop - r!.top : scrollY;
    };
    const sx = () => ox;
    const sy = () => oy;
    const world = new World({ gravity: [0, G] });
    world.sleepMode = World.BODY_SLEEPING;
    world.defaultContactMaterial.restitution = 0.2;
    world.defaultContactMaterial.friction = 0.6;

    // The page's edges as solid ground, walls and ceiling, placed again each step as the page scrolls or resizes.
    const solid = () => {
      const b = new Body({ type: Body.STATIC });
      b.addShape(new Box({ width: 1, height: 1 }));
      world.addBody(b);
      return b;
    };
    const ground = { card: solid(), foot: solid(), left: solid(), right: solid(), top: solid() };
    const place = (b: Body, left: number, top: number, w: number, h: number) => {
      const box = b.shapes[0] as Box;
      if (box.width !== w / PX || box.height !== h / PX) {
        b.removeShape(box);
        b.addShape(new Box({ width: w / PX, height: h / PX }));
      }
      b.position[0] = (left + w / 2) / PX;
      b.position[1] = (top + h / 2) / PX;
      b.aabbNeedsUpdate = true;
    };
    const fit = () => {
      measure();
      const x0 = sx(), y0 = sy(), vw = document.documentElement.clientWidth;
      const c = card.getBoundingClientRect(), f = foot.getBoundingClientRect();
      const head = (header?.getBoundingClientRect().bottom ?? 0) + y0;
      place(ground.card, c.left + x0, c.top + y0, c.width, c.height);
      place(ground.foot, x0 - 2000, f.top + y0, vw + 4000, 400);
      place(ground.left, x0 - 400, y0 - 4000, 400, 12000);
      place(ground.right, x0 + vw, y0 - 4000, 400, 12000);
      place(ground.top, x0 - 2000, head - 400, vw + 4000, 400);
    };
    fit();

    // Each cone as a body shaped like its outline, about its centre of mass, where the page drew it.
    // The cones are drawn in a layer of their own over the window, clipped at its edges: thrown anywhere, they never
    // make the page longer or wider, so it neither scrolls past its footer nor shows a scrollbar for them.
    const layer = Object.assign(document.createElement("div"), { className: "cone-layer" });
    layer.style.cssText = "position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:50";
    document.body.append(layer);
    const area = OUTLINE.reduce((s, [x, y], i) => { const [u, v] = OUTLINE[(i + 1) % OUTLINE.length]; return s + x * v - u * y; }, 0) / 2;
    const cx = OUTLINE.reduce((s, [x, y], i) => { const [u, v] = OUTLINE[(i + 1) % OUTLINE.length]; return s + (x + u) * (x * v - u * y); }, 0) / (6 * area);
    const cy = OUTLINE.reduce((s, [x, y], i) => { const [u, v] = OUTLINE[(i + 1) % OUTLINE.length]; return s + (y + v) * (x * v - u * y); }, 0) / (6 * area);
    const ring = area > 0 ? OUTLINE : [...OUTLINE].reverse();
    const cones: Cone[] = els.map((el) => {
      el.style.pointerEvents = "auto";
      el.style.cursor = "grab";
      el.style.touchAction = "none";
      el.style.willChange = "transform";
      const r = el.getBoundingClientRect();
      const w = parseFloat(getComputedStyle(el).width) || r.width, k = w / 64;
      // The standing one starts a little tilted, so it lands on its rim and rocks upright.
      const angle = ((el.classList.contains("plus-cone-fallen") ? 108 : -8) * Math.PI) / 180;
      // The picture's centre, and its offset from the centre of mass in the cone's own frame.
      const centre: [number, number] = [(32 - cx) * k, (36 - cy) * k];
      const px = r.left + r.width / 2 + sx(), py = r.top + r.height / 2 + sy();
      const h = (w * 72) / 64;
      // Into the layer, placed by its transform alone.
      layer.append(el);
      Object.assign(el.style, { position: "absolute", left: "0", top: "0", right: "auto", bottom: "auto", width: `${w}px`, height: `${h}px`, transformOrigin: "50% 50%" });
      const cos = Math.cos(angle), sin = Math.sin(angle);
      const body = new Body({
        mass: 1, angle, allowSleep: true, sleepSpeedLimit: 0.03, sleepTimeLimit: 1, angularDamping: 0.02,
        position: [(px - (cos * centre[0] - sin * centre[1])) / PX, (py - (sin * centre[0] + cos * centre[1])) / PX],
      });
      body.addShape(new Convex({ vertices: ring.map(([x, y]) => [((x - cx) * k) / PX, ((y - cy) * k) / PX]) }));
      world.addBody(body);
      // Drawn overlapping the footer or the card (a fallen cone touches the footer's edge), it starts on top
      // instead: a body begun inside a solid one sinks into it.
      body.updateAABB();
      for (const g of [ground.foot, ground.card]) {
        g.updateAABB();
        const over = body.aabb.upperBound[1] - g.aabb.lowerBound[1];
        const inside = body.aabb.upperBound[0] > g.aabb.lowerBound[0] && body.aabb.lowerBound[0] < g.aabb.upperBound[0];
        if (inside && over > 0 && body.aabb.lowerBound[1] < g.aabb.lowerBound[1]) body.position[1] -= over;
      }
      // Then lifted a little: on load they drop into place from just above it, so they read as things to play with.
      body.position[1] -= 0.3;
      return { el, body, k, centre, tip: [((32 - cx) * k) / PX, ((4 - cy) * k) / PX], w, h };
    });

    const draw = (c: Cone) => {
      // Between the engine's last two steps, as far as time has gone: smooth whatever the screen's rate.
    const { interpolatedPosition: [x, y], interpolatedAngle: angle } = c.body, cos = Math.cos(angle), sin = Math.sin(angle);
      // Its picture's centre, on the window.
      const px = x * PX + cos * c.centre[0] - sin * c.centre[1] - sx();
      const py = y * PX + sin * c.centre[0] + cos * c.centre[1] - sy();
      c.el.style.transform = `translate(${px - c.w / 2}px, ${py - c.h / 2}px) rotate(${(angle * 180) / Math.PI}deg)`;
    };

    // The hand: a body the pointer moves, and the band from it to the held cone's tip.
    const hand = new Body({ type: Body.KINEMATIC });
    world.addBody(hand);
    let band: LinearSpring | null = null;
    let held: Cone | null = null;

    // The page's edges are measured when it scrolls or resizes (follow), not each frame: a read after the last frame's
    // moves would have the browser lay the page out again, every frame.
    let last = 0, running = false;
    const step = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000 || 1 / 60);
      last = t;
      // The band starts as long as the gap it was grabbed across, so the cone drops from where it was, then shortens.
      if (band) band.restLength += (STRING - band.restLength) * Math.min(1, 3 * dt);
      world.step(1 / 240, dt, 16);
      for (const c of cones) draw(c);
      running = !!held || cones.some((c) => c.body.sleepState !== Body.SLEEPING);
      if (running) requestAnimationFrame(step);
    };
    const go = () => {
      if (running) return;
      running = true;
      last = performance.now();
      requestAnimationFrame(step);
    };
    // Let go of the held cone: it falls with the speed it has.
    const letGo = () => {
      if (!held) return;
      if (band) world.removeSpring(band);
      band = null;
      held.body.damping = 0.1;
      held.el.style.cursor = "grab";
      held = null;
      go();
    };
    // The window losing focus drops it too: the pointer's release may never come.
    addEventListener("blur", letGo);
    // From the first frame gravity has them: each comes to rest on whatever is under it.
    for (const c of cones) draw(c);
    go();
    const at = (e: PointerEvent): [number, number] => [(e.clientX + sx()) / PX, (e.clientY + sy()) / PX];

    for (const c of cones) {
      // Pressed and let go quickly, a cone is shot up; held a moment (or moved), it's picked up by its band.
      let pressed: { x: number; y: number; timer: number } | null = null;
      const pickUp = (e: { clientX: number; clientY: number }) => {
        if (!pressed) return;
        clearTimeout(pressed.timer);
        held = c;
        hand.position[0] = (e.clientX + sx()) / PX;
        hand.position[1] = (e.clientY + sy()) / PX;
        const tip: [number, number] = [0, 0];
        c.body.toWorldFrame(tip, c.tip);
        band = new LinearSpring(c.body, hand, {
          localAnchorA: c.tip, localAnchorB: [0, 0], stiffness: STRETCH, damping: BAND_DAMP,
          restLength: Math.max(STRING, Math.hypot(tip[0] - hand.position[0], tip[1] - hand.position[1])),
        });
        world.addSpring(band);
        c.body.damping = 0.5;
        c.body.wakeUp();
        c.el.style.cursor = "grabbing";
        go();
      };
      c.el.addEventListener("pointerdown", (e) => {
        try { c.el.setPointerCapture(e.pointerId); } catch { /* a pointer the page can't hold: it still works */ }
        const where = { clientX: e.clientX, clientY: e.clientY };
        pressed = { x: e.clientX, y: e.clientY, timer: window.setTimeout(() => pickUp(where), 220) };
      });
      c.el.addEventListener("pointermove", (e) => {
        if (pressed && held !== c && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) > 6) pickUp(e);
        if (held !== c) return;
        const [x, y] = at(e);
        hand.position[0] = x;
        hand.position[1] = y;
      });
      const release = () => {
        if (pressed) clearTimeout(pressed.timer);
        // A quick press: shot straight up, spinning, without being picked up.
        if (pressed && held !== c) {
          pressed = null;
          c.body.wakeUp();
          c.body.velocity[0] = (Math.random() - 0.5) * 5;
          c.body.velocity[1] = -10.5 - Math.random() * 3;
          c.body.angularVelocity = (Math.random() - 0.5) * 16;
          go();
          return;
        }
        pressed = null;
        if (held === c) letGo();
      };
      c.el.addEventListener("pointerup", release);
      c.el.addEventListener("pointercancel", release);
    }
    // The layer is over the window: as the page scrolls, the cones go with it.
    const follow = (e?: Event) => {
      fit();
      for (const c of cones) draw(c);
      if (e?.type !== "resize") return;
      // The ground moved under them: awake again, they fall, slide and roll onto where it is now.
      for (const c of cones) c.body.wakeUp();
      go();
      // A narrower or shorter window: cones left outside come back in, above the footer and off the card.
      const vw = document.documentElement.clientWidth;
      const head = header?.getBoundingClientRect().bottom ?? 0;
      const f = foot.getBoundingClientRect().top, k = card.getBoundingClientRect();
      for (const c of cones) {
        const r = c.el.getBoundingClientRect();
        const dx = Math.max(0, -r.left) - Math.max(0, r.right - vw);
        let dy = Math.max(0, head - r.top) - Math.max(0, r.bottom - f);
        const b = r.bottom + dy, l = r.left + dx;
        if (l < k.right && l + r.width > k.left && b > k.top && b - r.height < k.bottom) dy += k.top - b;
        if (!dx && !dy) continue;
        c.body.position[0] += dx / PX;
        c.body.position[1] += dy / PX;
        c.body.velocity[0] = c.body.velocity[1] = 0;
        c.body.wakeUp();
        draw(c);
      }
    };
    (scroller ?? window).addEventListener("scroll", follow, { passive: true });
    addEventListener("resize", follow);
    // Off the page (another page, or this island gone): the layer and its cones with it.
    return () => {
      (scroller ?? window).removeEventListener("scroll", follow);
      removeEventListener("resize", follow);
      layer.remove();
    };
  }, []);
  return <span hidden></span>;
}
