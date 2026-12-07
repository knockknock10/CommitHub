import { useTheme } from "../../context/ThemeContext";
import { SunIcon, MoonIcon } from "./icons";

const ThemeToggle = ({ className = "" }) => {
    const { resolved, toggleTheme } = useTheme();
    const next = resolved === "dark" ? "light" : "dark";

    return (
        <button
            type="button"
            className={`theme-toggle ${className}`.trim()}
            onClick={toggleTheme}
            aria-label={`Switch to ${next} theme`}
            title={`Switch to ${next} theme`}
        >
            {resolved === "dark" ? <SunIcon size={16} /> : <MoonIcon size={16} />}
        </button>
    );
};

export default ThemeToggle;
