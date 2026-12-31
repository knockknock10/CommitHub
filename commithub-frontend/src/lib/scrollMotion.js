import { subscribe } from "./frameLoop";

/*
 * Scroll-linked motion for the landing page. Scroll position drives every
 * value (no timers), so it runs backward when scrolling up. Only transform and
 * opacity are written, from the shared frame loop. Normal scrolling is left
 * alone: the pinned section uses position: sticky.
 */
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const SETTLE_MS = 150;

export const startScrollMotion = (root) => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    let teardown = null;

    const start = () => {
        const bg = root.querySelector('[data-layer="bg"]');
        const content = root.querySelector('[data-layer="content"]');
        const stage = root.querySelector('[data-layer="fg"]');
        const pin = root.querySelector("[data-pin]");
        const areas = [...root.querySelectorAll("[data-pin-area]")];
        const marks = [...root.querySelectorAll("[data-pin-mark]")];

        let viewport = window.innerHeight;
        let pinTop = 0;
        let pinSpan = 1;
        let lastScroll = performance.now();
        let unsubscribe = null;
        let active = -1;

        const measure = () => {
            viewport = window.innerHeight;
            if (pin) {
                pinTop = pin.getBoundingClientRect().top + window.scrollY;
                pinSpan = Math.max(1, pin.offsetHeight - viewport);
            }
        };

        const hero = (y) => {
            /* The text leaves first, while the page is still dark. The dark
               layer then lightens only after no hero text is left to read. */
            if (bg) {
                bg.style.transform = `translate3d(0, ${y * 0.4}px, 0)`;
                bg.style.opacity = String(1 - clamp((y - viewport * 0.14) / (viewport * 0.76)));
            }
            if (content) content.style.opacity = String(1 - clamp((y - viewport * 0.06) / (viewport * 0.08)));
            if (stage) {
                stage.style.transform = `translate3d(0, ${-y * 0.25}px, 0)`;
                stage.style.opacity = String(1 - clamp((y - viewport * 0.3) / (viewport * 0.5)));
            }
        };

        const steps = (y) => {
            const progress = clamp((y - pinTop) / pinSpan);
            const count = areas.length;
            areas.forEach((area, index) => {
                const local = progress * count - index;
                const fadeIn = index === 0 ? 1 : clamp(local / 0.2);
                const fadeOut = index === count - 1 ? 1 : clamp((1 - local) / 0.2);
                const edge = local < 0.2 && index !== 0
                    ? (0.2 - clamp(local, 0, 0.2)) / 0.2
                    : local > 0.8 && index !== count - 1 ? -(local - 0.8) / 0.2 : 0;
                area.style.opacity = String(local < 0 || local > 1 ? 0 : Math.min(fadeIn, fadeOut));
                area.style.transform = `translate3d(0, ${edge * 24}px, 0)`;
            });
            const current = Math.min(count - 1, Math.floor(progress * count));
            if (current !== active) {
                active = current;
                marks.forEach((mark, index) => {
                    if (index === current) mark.setAttribute("data-active", "true");
                    else mark.removeAttribute("data-active");
                });
            }
        };

        const tick = (time) => {
            const y = window.scrollY;
            if (y < viewport * 1.2) hero(y);
            if (pin) steps(y);
            if (time - lastScroll > SETTLE_MS && unsubscribe) {
                unsubscribe();
                unsubscribe = null;
            }
        };

        const onScroll = () => {
            lastScroll = performance.now();
            if (!unsubscribe) unsubscribe = subscribe(tick);
        };
        const onResize = () => {
            measure();
            onScroll();
        };

        pin?.setAttribute("data-motion", "on");
        measure();
        hero(window.scrollY);
        if (pin) steps(window.scrollY);
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onResize);
        window.addEventListener("load", onResize, { once: true });

        return () => {
            window.removeEventListener("scroll", onScroll);
            window.removeEventListener("resize", onResize);
            window.removeEventListener("load", onResize);
            if (unsubscribe) unsubscribe();
            pin?.removeAttribute("data-motion");
            [bg, content, stage, ...areas].forEach((node) => node && node.removeAttribute("style"));
        };
    };

    const sync = () => {
        if (query.matches && teardown) {
            teardown();
            teardown = null;
        } else if (!query.matches && !teardown) {
            teardown = start();
        }
    };

    sync();
    query.addEventListener("change", sync);

    return () => {
        query.removeEventListener("change", sync);
        if (teardown) teardown();
    };
};
