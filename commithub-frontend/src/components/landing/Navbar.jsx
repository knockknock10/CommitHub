import { useState } from "react";
import { Link } from "react-router-dom";
import Logo from "../ui/Logo";
import ThemeToggle from "../ui/ThemeToggle";

const NAV_LINKS = [
    { href: "#features", label: "Features" },
    { href: "#permissions", label: "Permissions" },
    { href: "#cli", label: "Command line" }
];

const Navbar = () => {
    const [open, setOpen] = useState(false);
    const close = () => setOpen(false);

    return (
        <header className="ch-nav">
            <div className="ch-nav-inner">
                <Link to="/" className="ch-nav-brand" onClick={close}>
                    <Logo size={24} />
                    Branchline
                </Link>
                <nav
                    id="ch-nav-links"
                    className={`ch-nav-links${open ? " ch-nav-links-open" : ""}`}
                    aria-label="Primary"
                >
                    {NAV_LINKS.map((link) => (
                        <a key={link.href} href={link.href} className="ch-nav-link" onClick={close}>
                            {link.label}
                        </a>
                    ))}
                    <Link to="/login" className="ch-nav-link ch-nav-link-mobile-only" onClick={close}>
                        Sign in
                    </Link>
                </nav>
                <div className="ch-nav-right">
                    <ThemeToggle />
                    <Link to="/login" className="ch-nav-signin">Sign in</Link>
                    <Link to="/signup" className="ch-nav-cta">Get started</Link>
                    <button
                        type="button"
                        className="ch-nav-toggle"
                        aria-label={open ? "Close menu" : "Open menu"}
                        aria-expanded={open}
                        aria-controls="ch-nav-links"
                        onClick={() => setOpen((value) => !value)}
                    >
                        <svg viewBox="0 0 16 16" fill="none" width="16" height="16" aria-hidden="true">
                            {open
                                ? <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                                : <path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />}
                        </svg>
                    </button>
                </div>
            </div>
        </header>
    );
};

export default Navbar;
