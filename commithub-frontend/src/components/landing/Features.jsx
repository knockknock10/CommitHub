const areas = [
    {
        title: "Pull requests and review",
        items: [
            "Same-repository and cross-repository (fork) pull requests",
            "Approvals and change requests tied to the reviewed commit",
            "Inline comments on lines, with resolvable threads",
            "Three-way conflict resolution in the browser"
        ]
    },
    {
        title: "Merge rules",
        items: [
            "Required approvals per branch, from 1 to 10",
            "Stale approvals dismissed when new commits land",
            "Server-enforced merge checks with the reason for each block",
            "Branch protection settings restricted to maintainers"
        ]
    },
    {
        title: "Access control",
        items: [
            "Five collaborator roles, from read-only to owner",
            "Organizations with owner, admin and member roles",
            "Teams with per-repository permission grants",
            "Private repositories checked on every request"
        ]
    },
    {
        title: "Everyday collaboration",
        items: [
            "Issues with comments, assignees and status",
            "Notifications and an activity feed",
            "Live updates over authenticated WebSockets",
            "Search across repositories, users and organizations"
        ]
    }
];

const Features = () => (
    <section className="ch-pin" id="features" data-pin>
        <div className="ch-pin-sticky">
            <div className="ch-grid ch-pin-grid">
                <div className="ch-pin-head">
                    <h2 className="ch-h2">What it covers</h2>
                    <p className="ch-lede">
                        A Git-style workflow modelled in the application. It does not
                        implement the Git wire protocol.
                    </p>
                    <ul className="ch-pin-index" aria-hidden="true">
                        {areas.map((area, index) => (
                            <li key={area.title} data-pin-mark data-active={index === 0 ? "true" : undefined}>
                                {area.title}
                            </li>
                        ))}
                    </ul>
                </div>
                <div className="ch-pin-stage">
                    {areas.map((area) => (
                        <div key={area.title} className="ch-pin-area" data-pin-area>
                            <h3 className="ch-h3">{area.title}</h3>
                            <ul>
                                {area.items.map((item) => (
                                    <li key={item}>{item}</li>
                                ))}
                            </ul>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    </section>
);

export default Features;
