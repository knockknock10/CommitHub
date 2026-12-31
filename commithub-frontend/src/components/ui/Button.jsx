import { useEffect, useRef, useState } from "react";
import { CheckIcon, CloseIcon } from "./icons";
import "./Button.css";

const RESULT_MS = 1600;
const STATUS_TEXT = { loading: "Working", success: "Done", error: "Failed" };

/* An onClick that returns a promise gets loading, then success or error,
   shown inside the button. Resolving to false, or rejecting, shows the error. */
const Button = ({
    children,
    onClick,
    type = "button",
    variant = "primary",
    size = "medium",
    disabled = false,
    loading = false,
    className = "",
    ...props
}) => {
    const [status, setStatus] = useState("idle");
    const alive = useRef(true);
    const timer = useRef(0);

    useEffect(() => {
        alive.current = true;
        return () => {
            alive.current = false;
            clearTimeout(timer.current);
        };
    }, []);

    const handleClick = async (event) => {
        const result = onClick?.(event);
        if (!result || typeof result.then !== "function") return;

        clearTimeout(timer.current);
        setStatus("loading");
        let next = "success";
        try {
            if ((await result) === false) next = "error";
        } catch {
            next = "error";
        }
        if (!alive.current) return;
        setStatus(next);
        timer.current = setTimeout(() => alive.current && setStatus("idle"), RESULT_MS);
    };

    const current = loading ? "loading" : status;
    const busy = current === "loading";

    return (
        <button
            type={type}
            className={`btn ${variant} ${size} ${current !== "idle" ? `is-${current}` : ""} ${className}`}
            onClick={handleClick}
            disabled={disabled || busy}
            aria-busy={busy || undefined}
            {...props}
        >
            {busy && <span className="btn-spinner" aria-hidden="true" />}
            {children}
            {current === "success" && <CheckIcon size={14} />}
            {current === "error" && <CloseIcon size={14} />}
            <span className="btn-status" role="status">{STATUS_TEXT[current] || ""}</span>
        </button>
    );
};

export default Button;
