import { Link } from "react-router-dom";

const checks = [
    { label: "Required approvals", detail: "1 of 1 approved", state: "pass" },
    { label: "Branch protection", detail: "Rules satisfied", state: "pass" },
    { label: "Merge conflicts", detail: "None with main", state: "pass" }
];

const files = [
    { name: "src/router.js", added: 18, removed: 2 },
    { name: "tests/router.test.js", added: 42, removed: 1 }
];

const CheckIcon = () => (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
        <path d="M3.5 8.5l3 3 6-6.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

const Hero = () => {
    return (
        <section className="ch-hero">
            <div className="ch-container ch-hero-grid">
                <div className="ch-hero-copy">
                    <h1 className="ch-hero-title">
                        Code hosting with review and merge rules built in
                    </h1>
                    <p className="ch-hero-desc">
                        Repositories, branches, pull requests, inline code review,
                        conflict resolution and role-based access in one full-stack
                        application, with live updates.
                    </p>
                    <div className="ch-hero-actions">
                        <Link to="/signup" className="ch-btn ch-btn-primary">Create an account</Link>
                        <Link to="/login" className="ch-btn ch-btn-secondary">Sign in</Link>
                    </div>
                </div>

                <figure className="ch-pr" aria-label="Example pull request with merge checks">
                    <div className="ch-pr-head">
                        <span className="ch-pr-state">Open</span>
                        <span className="ch-pr-title">Add health check route</span>
                        <span className="ch-pr-num">#42</span>
                    </div>
                    <p className="ch-pr-branch">
                        <code>feature/health</code> into <code>main</code>
                    </p>

                    <ul className="ch-pr-files">
                        {files.map((file) => (
                            <li key={file.name}>
                                <code className="ch-pr-file">{file.name}</code>
                                <span className="ch-pr-added">+{file.added}</span>
                                <span className="ch-pr-removed">&minus;{file.removed}</span>
                            </li>
                        ))}
                    </ul>

                    <pre className="ch-pr-diff" aria-hidden="true">
                        <span className="ch-diff-ctx">{"  router.get(\"/\", list);"}</span>
                        <span className="ch-diff-add">{"+ router.get(\"/health\", (req, res) => {"}</span>
                        <span className="ch-diff-add">{"+     res.json({ status: \"ok\" });"}</span>
                        <span className="ch-diff-add">{"+ });"}</span>
                    </pre>

                    <div className="ch-pr-checks">
                        <p className="ch-pr-checks-title">Ready to merge</p>
                        <ul>
                            {checks.map((check) => (
                                <li key={check.label} className={`ch-check ch-check-${check.state}`}>
                                    <CheckIcon />
                                    <span className="ch-check-label">{check.label}</span>
                                    <span className="ch-check-detail">{check.detail}</span>
                                </li>
                            ))}
                        </ul>
                        <span className="ch-btn ch-btn-primary ch-pr-merge" aria-hidden="true">Merge pull request</span>
                    </div>
                    <figcaption className="ch-pr-caption">Illustrative example</figcaption>
                </figure>
            </div>
        </section>
    );
};

export default Hero;
