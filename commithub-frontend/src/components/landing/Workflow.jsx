const steps = [
    { cmd: "$ ch init my-app", desc: "Start a repository locally, or use ch clone to copy an existing one." },
    { cmd: "$ ch branch feature", desc: "Create a branch and switch to it with ch checkout." },
    { cmd: "$ ch commit -m \"msg\"", desc: "Stage files with ch add, then record a commit." },
    { cmd: "$ ch push", desc: "Push your branch to CommitHub, then open a pull request in the app." }
];

const Workflow = () => {
    return (
        <section className="ch-workflow" id="workflow">
            <div className="ch-section-inner">
                <div className="ch-section-header ch-section-header-centered">
                    <h2 className="ch-section-title">From first commit to pull request</h2>
                    <p className="ch-section-desc">
                        The bundled ch command line tool covers the everyday Git-like
                        workflow: init, branch, commit and push.
                    </p>
                </div>
                <div className="ch-workflow-steps">
                    {steps.map((s, i) => (
                        <div key={i} className="ch-workflow-step-group">
                            <div className="ch-workflow-step">
                                <div className="ch-workflow-step-num">{i + 1}</div>
                                <span className="ch-workflow-cmd">{s.cmd}</span>
                                <p className="ch-workflow-step-desc">{s.desc}</p>
                            </div>
                            {i < steps.length - 1 && (
                                <span className="ch-workflow-arrow" aria-hidden="true">→</span>
                            )}
                        </div>
                    ))}
                </div>
                <div className="ch-workflow-install">
                    <div className="ch-install-code">
                        <span className="ch-install-prompt">$</span>
                        <span className="ch-install-cmd">cd backend && npm install && npm run ch -- --help</span>
                    </div>
                    <a
                        href="https://github.com/knockknock10/CommitHub"
                        className="ch-hero-cta ch-hero-cta-primary ch-install-btn"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        View on GitHub
                    </a>
                </div>
            </div>
        </section>
    );
};

export default Workflow;
