import { Link } from "react-router-dom";

const CTA = () => {
    return (
        <section className="ch-section ch-cta">
            <div className="ch-container ch-cta-inner">
                <div>
                    <h2 className="ch-h2">Try it</h2>
                    <p className="ch-lede">
                        Create an account, make a repository and open your first pull request.
                    </p>
                </div>
                <div className="ch-hero-actions">
                    <Link to="/signup" className="ch-btn ch-btn-primary">Create an account</Link>
                    <a
                        href="https://github.com/knockknock10/CommitHub"
                        className="ch-btn ch-btn-secondary"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        View source
                    </a>
                </div>
            </div>
        </section>
    );
};

export default CTA;
