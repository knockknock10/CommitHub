import { Link } from "react-router-dom";
import ArrowIcon from "../ui/ArrowIcon";

const CTA = () => (
    <section className="ch-section ch-cta">
        <div className="ch-grid">
            <div className="ch-cta-copy">
                <h2 className="ch-h2">Try it</h2>
                <p className="ch-lede">
                    Create an account, make a repository and open your first pull request.
                </p>
            </div>
            <div className="ch-cta-actions">
                <Link to="/signup" className="ch-btn">
                    Create an account <ArrowIcon />
                </Link>
                <a
                    href="https://github.com/knockknock10/CommitHub"
                    className="ch-link"
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    View source
                </a>
            </div>
        </div>
    </section>
);

export default CTA;
