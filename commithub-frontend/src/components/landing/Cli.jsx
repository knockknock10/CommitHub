const session = `$ ch init my-app
$ ch add .
$ ch commit -m "Initial commit"
$ ch branch feature/health
$ ch checkout feature/health
$ ch remote add origin s3://my-bucket/my-app
$ ch push origin feature/health`;

const commands = "init, clone, status, add, commit, log, branch, checkout, diff, merge, revert, remote, push, pull";

const Cli = () => {
    return (
        <section className="ch-section" id="cli">
            <div className="ch-grid">
                <div className="ch-cli-copy">
                    <h2 className="ch-h2">A command line client</h2>
                    <p className="ch-lede">
                        The bundled <code>ch</code> tool stores history locally and syncs it
                        with a remote on disk (<code>file://</code>) or in an S3 bucket
                        (<code>s3://</code>).
                    </p>
                    <p className="ch-cli-commands">
                        <span>Commands</span> {commands}
                    </p>
                </div>
                <pre className="ch-terminal" aria-label="Example command line session">
                    <code>
                        {session.split("\n").map((line, i) => (
                            <span key={i} className="ch-term-line">
                                <span className="ch-term-prompt">$</span>
                                {line.slice(1)}
                                {"\n"}
                            </span>
                        ))}
                    </code>
                </pre>
            </div>
        </section>
    );
};

export default Cli;
