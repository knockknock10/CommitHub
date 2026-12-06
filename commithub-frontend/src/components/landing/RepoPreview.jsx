import { Link } from "react-router-dom";

const fileRows = [
    { type: "folder", name: "src/" },
    { type: "file", name: "    index.js" },
    { type: "file", name: "    router.js" },
    { type: "folder", name: "tests/" },
    { type: "file", name: "    router.test.js" },
    { type: "file", name: "package.json" },
    { type: "file", name: "README.md" }
];

const sampleCode = `import { Router } from "express";

const router = Router();

router.get("/health", (req, res) => {
    res.json({ status: "ok" });
});

export default router;`;

const RepoPreview = () => {
    return (
        <section className="ch-repo-preview" id="repos">
            <div className="ch-section-inner">
                <div className="ch-repo-preview-grid">
                    <div className="ch-repo-preview-content">
                        <h2 className="ch-section-title">Your repos, your way.</h2>
                        <p className="ch-section-desc">
                            CommitHub keeps your repositories, branches, issues and pull
                            requests in one place, with permissions and activity built in.
                        </p>
                        <div className="ch-repo-preview-stats">
                            <div className="ch-stat">
                                <span className="ch-stat-num">Branch</span>
                                <span className="ch-stat-label">Work in isolation</span>
                            </div>
                            <div className="ch-stat">
                                <span className="ch-stat-num">Review</span>
                                <span className="ch-stat-label">Inline comments on PRs</span>
                            </div>
                            <div className="ch-stat">
                                <span className="ch-stat-num">Merge</span>
                                <span className="ch-stat-label">Conflict resolution</span>
                            </div>
                        </div>
                        <Link to="/login" className="ch-hero-cta ch-hero-cta-primary">
                            Browse your repos
                            <svg viewBox="0 0 16 16" fill="none" width="12" height="12" aria-hidden="true">
                                <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </Link>
                    </div>

                    <div className="ch-repo-window" aria-hidden="true">
                        <div className="ch-repo-window-bar">
                            <div className="ch-app-window-dots">
                                <span className="ch-dot ch-dot-red" />
                                <span className="ch-dot ch-dot-yellow" />
                                <span className="ch-dot ch-dot-green" />
                            </div>
                            <div className="ch-app-window-title">my-app</div>
                            <span className="ch-app-window-badge">example</span>
                        </div>

                        <div className="ch-repo-window-body">
                            <div className="ch-file-tree">
                                <div className="ch-file-tree-header">
                                    <span>Files</span>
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
                                    <span className="ch-code-filename">src/router.js</span>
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

export default RepoPreview;
