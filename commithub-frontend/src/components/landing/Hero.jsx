import { Link } from "react-router-dom";
import FileTree from "../ui/FileTree";
import { CheckIcon } from "../ui/icons";

const tree = [
    {
        name: "src",
        type: "folder",
        open: true,
        children: [
            { name: "handlers.js", type: "file" },
            { name: "health.js", type: "file", status: "added" },
            { name: "router.js", type: "file", status: "modified", active: true }
        ]
    },
    {
        name: "tests",
        type: "folder",
        open: true,
        children: [{ name: "router.test.js", type: "file", status: "modified" }]
    },
    { name: "package.json", type: "file" },
    { name: "README.md", type: "file" }
];

const diff = [
    { n: 10, kind: "ctx", text: 'import { list, create } from "./handlers.js";' },
    { n: 11, kind: "add", text: 'import { health } from "./health.js";' },
    { n: 12, kind: "ctx", text: "" },
    { n: 13, kind: "ctx", text: 'router.get("/", list);' },
    { n: 14, kind: "del", text: 'router.get("/ping", (req, res) => res.send("ok"));' },
    { n: 14, kind: "add", text: 'router.get("/health", health);' },
    { n: 15, kind: "ctx", text: 'router.post("/", create);' }
];

const SIGN = { add: "+", del: "−", ctx: "" };

const checks = [
    { label: "Required approvals", detail: "1 of 1" },
    { label: "Branch protection", detail: "Satisfied" },
    { label: "Merge conflicts", detail: "None" }
];

const Hero = () => (
    <section className="ch-hero">
        <div className="ch-container">
            <div className="ch-hero-copy">
                <h1 className="ch-hero-title">Where code is reviewed and rules are enforced.</h1>
                <p className="ch-hero-desc">
                    Repositories, pull requests, inline review and role-based access
                    in one application. Every merge rule is checked on the server.
                </p>
                <div className="ch-hero-actions">
                    <Link to="/signup" className="ch-btn ch-btn-primary">Create an account</Link>
                    <Link to="/login" className="ch-btn ch-btn-secondary">Sign in</Link>
                </div>
            </div>

            <figure className="ch-window" aria-label="Example pull request review">
                <div className="ch-window-bar">
                    <span className="ch-window-path">payments-api</span>
                    <span className="ch-window-sep">/</span>
                    <span className="ch-window-title">Add health check route</span>
                    <span className="ch-window-num">#42</span>
                    <span className="ch-window-state">Open</span>
                </div>

                <div className="ch-window-body">
                    <nav className="ch-window-tree" aria-label="Changed files">
                        <p className="ch-window-label">Files changed</p>
                        <FileTree nodes={tree} label="Repository files" />
                    </nav>

                    <div className="ch-window-diff">
                        <p className="ch-window-file">src/router.js</p>
                        <div className="ch-diff" aria-hidden="true">
                            {diff.map((line, index) => (
                                <div key={index} className={`ch-diff-line ch-diff-${line.kind}`}>
                                    <span className="ch-diff-n">{line.n}</span>
                                    <span className="ch-diff-sign">{SIGN[line.kind]}</span>
                                    <code>{line.text}</code>
                                </div>
                            ))}
                        </div>
                        <div className="ch-thread">
                            <span className="ch-thread-avatar" aria-hidden="true">PR</span>
                            <div>
                                <p className="ch-thread-name">priya <span>on line 14</span></p>
                                <p className="ch-thread-text">Return 503 when the database is unreachable.</p>
                            </div>
                        </div>
                    </div>

                    <aside className="ch-window-side">
                        <p className="ch-window-label">Merge checks</p>
                        <ul className="ch-checks">
                            {checks.map((check) => (
                                <li key={check.label}>
                                    <CheckIcon size={14} />
                                    <span>{check.label}</span>
                                    <span className="ch-check-detail">{check.detail}</span>
                                </li>
                            ))}
                        </ul>
                        <span className="ch-btn ch-btn-primary ch-window-merge" aria-hidden="true">
                            Merge pull request
                        </span>
                    </aside>
                </div>
                <figcaption className="ch-window-caption">Illustrative example</figcaption>
            </figure>
        </div>
    </section>
);

export default Hero;
