import { Link } from "react-router-dom";
import LanesGraph from "../ui/LanesGraph";

const checks = [
    { label: "Required approvals", detail: "1 of 1" },
    { label: "Branch protection", detail: "Satisfied" },
    { label: "Merge conflicts", detail: "None" }
];

const CheckIcon = () => (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
        <path d="M3.5 8.5l3 3 6-6.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

const Hero = () => (
    <section className="ch-hero">
        <div className="ch-container">
            <div className="ch-hero-copy">
                <h1 className="ch-hero-title">
                    Review, protect and merge code without leaving the rules to chance.
                </h1>
                <p className="ch-hero-desc">
                    CommitHub is a full-stack code collaboration app: repositories,
                    pull requests, inline review, conflict resolution and role-based
                    access, with every merge rule enforced on the server.
                </p>
                <div className="ch-hero-actions">
                    <Link to="/signup" className="ch-btn ch-btn-primary">Create an account</Link>
                    <Link to="/login" className="ch-btn ch-btn-secondary">Sign in</Link>
                </div>
            </div>

            <figure className="ch-stage" aria-label="Example repository history and pull request checks">
                <div className="ch-stage-graph">
                    <LanesGraph />
                </div>
                <div className="ch-stage-pr">
                    <div className="ch-pr-head">
                        <span className="ch-pr-state">Open</span>
                        <span className="ch-pr-num">#42</span>
                    </div>
                    <p className="ch-pr-title">Add health check route</p>
                    <p className="ch-pr-branch">
                        <code>feature/health</code> into <code>main</code>
                    </p>
                    <ul className="ch-checks">
                        {checks.map((check) => (
                            <li key={check.label}>
                                <CheckIcon />
                                <span>{check.label}</span>
                                <span className="ch-check-detail">{check.detail}</span>
                            </li>
                        ))}
                    </ul>
                    <span className="ch-btn ch-btn-primary ch-pr-merge" aria-hidden="true">Merge pull request</span>
                </div>
                <figcaption className="ch-stage-caption">Illustrative example</figcaption>
            </figure>
        </div>
    </section>
);

export default Hero;
