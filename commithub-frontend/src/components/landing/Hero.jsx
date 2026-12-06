import { Link } from "react-router-dom";

const ArrowIcon = () => (
    <svg viewBox="0 0 16 16" fill="none" width="12" height="12" aria-hidden="true">
        <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

const sidebarItems = [
    { label: "Repos", active: true },
    { label: "Issues" },
    { label: "Pull requests" },
    { label: "Activity" },
    { label: "Notifications" }
];

const fileRows = [
    { type: "folder", name: "src/" },
    { type: "file", name: "  index.js" },
    { type: "file", name: "  router.js" },
    { type: "file", name: "package.json" },
    { type: "file", name: "README.md" }
];

const sampleCode = `import express from "express";

const app = express();

app.get("/health", (req, res) => {
    res.json({ status: "ok" });
});

app.listen(3000);`;

const Hero = () => {
    return (
        <section className="ch-hero">
            <div className="ch-hero-grain" aria-hidden="true" />
            <div className="ch-hero-content">
                <p className="ch-hero-eyebrow">your code, one place</p>
                <h1 className="ch-hero-title">
                    all your repos.
                    <br />
                    <span className="ch-hero-title-accent">one dashboard.</span>
                </h1>
                <p className="ch-hero-desc">
                    Create repositories, branch and commit, open pull requests,
                    review changes and track issues — all in one place.
                </p>
                <div className="ch-hero-actions">
                    <Link to="/signup" className="ch-hero-cta ch-hero-cta-primary">
                        Get started free
                        <ArrowIcon />
                    </Link>
                    <Link to="/login" className="ch-hero-cta ch-hero-cta-ghost">
                        Sign in
                    </Link>
                </div>
            </div>
            <div className="ch-hero-visual" aria-hidden="true">
                <div className="ch-app-window">
                    <div className="ch-app-window-bar">
                        <div className="ch-app-window-dots">
                            <span className="ch-dot ch-dot-red" />
                            <span className="ch-dot ch-dot-yellow" />
                            <span className="ch-dot ch-dot-green" />
                        </div>
                        <div className="ch-app-window-title">my-app</div>
                        <span className="ch-app-window-badge">example</span>
                    </div>
                    <div className="ch-app-content">
                        <div className="ch-app-sidebar">
                            {sidebarItems.map((item) => (
                                <div
                                    key={item.label}
                                    className={`ch-sidebar-item${item.active ? " ch-sidebar-item-active" : ""}`}
                                >
                                    {item.label}
                                </div>
                            ))}
                        </div>
                        <div className="ch-app-main">
                            <div className="ch-file-tree">
                                <div className="ch-file-tree-header">
                                    <span>explore</span>
                                    <span className="ch-file-tree-badge">main</span>
                                </div>
                                {fileRows.map((row) => (
                                    <div key={row.name} className="ch-file-row">
                                        <span className={`ch-file-icon ch-file-icon-${row.type}`}>
                                            {row.type === "folder" ? "📁" : "📄"}
                                        </span>
                                        {row.name}
                                    </div>
                                ))}
                            </div>
                            <div className="ch-code-window">
                                <div className="ch-code-header">
                                    <div className="ch-code-header-dots">
                                        <span className="ch-dot ch-dot-red" />
                                        <span className="ch-dot ch-dot-yellow" />
                                        <span className="ch-dot ch-dot-green" />
                                    </div>
                                    <span className="ch-code-filename">src/index.js</span>
                                    <div className="ch-code-right">
                                        <span className="ch-code-lang">JavaScript</span>
                                    </div>
                                </div>
                                <div className="ch-code-body"><code>{sampleCode}</code></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default Hero;
