import { useState } from "react";
import { Link } from "react-router-dom";

const NAV_LINKS = [
    { href: "#features", label: "What you get" },
    { href: "#workflow", label: "How it works" },
    { href: "#repos", label: "Repos" },
    { href: "#collaborate", label: "Collaborate" }
];

const Navbar = () => {
    const [open, setOpen] = useState(false);
    const close = () => setOpen(false);

    return (
        <header className="ch-nav">
            <div className="ch-nav-inner">
                <Link to="/" className="ch-nav-brand" onClick={close}>
                    <svg viewBox="0 0 32 32" fill="none" width="18" height="18" className="ch-nav-mark" aria-hidden="true">
                        <path d="M16 2L2 9l14 7 14-7-14-7z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        <path d="M2 23l14 7 14-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        <path d="M2 16l14 7 14-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                    CommitHub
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
                    <Link to="/login" className="ch-nav-signin">Sign in</Link>
                    <Link to="/signup" className="ch-nav-cta">
                        Get started
                        <svg viewBox="0 0 16 16" fill="none" width="12" height="12" aria-hidden="true">
                            <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                    </Link>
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
