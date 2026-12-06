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
        <section className="ch-section ch-section-alt" id="permissions">
            <div className="ch-container">
                <h2 className="ch-h2">Permissions you can reason about</h2>
                <p className="ch-lede">
                    Every request is checked on the server against one role-to-permission map.
                    Organization and team grants resolve to the highest applicable role.
                </p>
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
                                                ? <span className="ch-yes" aria-label="Allowed">Yes</span>
                                                : <span className="ch-no" aria-label="Not allowed">&ndash;</span>}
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
