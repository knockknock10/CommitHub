import { useEffect, useRef, useState } from "react";
import still from "../../assets/hero-fan.webp";

const webglAvailable = () => {
    try {
        const canvas = document.createElement("canvas");
        return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
    } catch {
        return false;
    }
};

/* Shows a still image first. When WebGL works and the visitor has not asked
   for reduced motion, the 3D scene is loaded after the page has finished
   loading and takes over from the still. */
const HeroStage = () => {
    const stage = useRef(null);
    const [live, setLive] = useState(false);

    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !webglAvailable()) return undefined;

        let cancelled = false;
        let dispose = null;

        const start = async () => {
            const { mountFan } = await import("./heroScene.js");
            if (cancelled) return;
            dispose = mountFan(stage.current, { onReady: () => setLive(true), onLost: () => setLive(false) });
        };
        const schedule = () => ("requestIdleCallback" in window
            ? window.requestIdleCallback(start, { timeout: 2000 })
            : setTimeout(start, 300));

        if (document.readyState === "complete") schedule();
        else window.addEventListener("load", schedule, { once: true });

        return () => {
            cancelled = true;
            window.removeEventListener("load", schedule);
            if (dispose) dispose();
        };
    }, []);

    return (
        <div className={`ch-stage${live ? " ch-stage-live" : ""}`} data-layer="fg" ref={stage}>
            <img
                className="ch-stage-still"
                src={still}
                width="960"
                height="720"
                alt="Screens from Branchline: repositories, code, issues, activity and pull requests"
                decoding="async"
            />
        </div>
    );
};

export default HeroStage;
