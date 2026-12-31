const roles = ["Owner", "Maintainer", "Developer", "Reporter", "Read only"];

/* Mirrors ROLE_PERMISSIONS in backend/services/permissionService.js */
const rows = [
    { permission: "Read", grants: [1, 1, 1, 1, 1] },
    { permission: "Push commits", grants: [1, 1, 1, 0, 0] },
    { permission: "Open and review pull requests", grants: [1, 1, 1, 1, 0] },
    { permission: "Merge pull requests", grants: [1, 1, 1, 0, 0] },
    { permission: "Manage branch protection", grants: [1, 1, 0, 0, 0] },
    { permission: "Manage collaborators", grants: [1, 1, 0, 0, 0] },
    { permission: "Manage settings", grants: [1, 1, 0, 0, 0] },
    { permission: "Delete repository", grants: [1, 0, 0, 0, 0] }
];

const Permissions = () => {
    return (
        <section className="ch-section" id="permissions">
            <div className="ch-grid">
                <div className="ch-intro">
                <h2 className="ch-h2">Permissions you can reason about</h2>
                <p className="ch-lede">
                    Every request is checked on the server against one role-to-permission map.
                    Organization and team grants resolve to the highest applicable role.
                </p>
                </div>
                <div className="ch-table-wrap">
                    <table className="ch-table">
                        <caption className="ch-sr-only">Repository permissions by role</caption>
                        <thead>
                            <tr>
                                <th scope="col">Permission</th>
                                {roles.map((role) => (
                                    <th scope="col" key={role}>{role}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((row) => (
                                <tr key={row.permission}>
                                    <th scope="row">{row.permission}</th>
                                    {row.grants.map((granted, index) => (
                                        <td key={roles[index]}>
                                            {granted
                                                ? <svg className="ch-yes" viewBox="0 0 16 16" width="16" height="16" fill="none" role="img" aria-label="Allowed"><path d="M3.5 8.5l3 3 6-6.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                                                : <span className="ch-no" role="img" aria-label="Not allowed">&ndash;</span>}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </section>
    );
};

export default Permissions;
