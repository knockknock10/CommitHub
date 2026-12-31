import { useEffect, useState } from "react";

/* Development only: press G to show the 12-column layout grid. */
const GridOverlay = () => {
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const toggle = (event) => {
            const target = event.target;
            const typing = target instanceof HTMLElement &&
                (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
            if (event.key.toLowerCase() === "g" && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
                setVisible((value) => !value);
            }
        };
        window.addEventListener("keydown", toggle);
        return () => window.removeEventListener("keydown", toggle);
    }, []);

    if (!visible) return null;

    return (
        <div className="grid-overlay" aria-hidden="true">
            {Array.from({ length: 12 }, (_, index) => (
                <span key={index} className="grid-overlay-col" />
            ))}
        </div>
    );
};

export default GridOverlay;
