import { Link } from "react-router-dom";
import Logo from "../ui/Logo";

const REPO_URL = "https://github.com/knockknock10/CommitHub";

const Footer = () => {
    return (
        <footer className="ch-footer">
            <div className="ch-grid">
                <div className="ch-footer-about">
                    <p className="ch-footer-brand"><Logo size={20} /> Branchline</p>
                    <p className="ch-footer-note">
                        A full-stack code collaboration app built with React, Express and PostgreSQL.
                    </p>
                </div>
                <nav className="ch-footer-nav" aria-label="Footer">
                    <Link to="/login">Sign in</Link>
                    <Link to="/signup">Create account</Link>
                    <a href={REPO_URL} target="_blank" rel="noopener noreferrer">Source code</a>
                    <a href={`${REPO_URL}#readme`} target="_blank" rel="noopener noreferrer">README</a>
                </nav>
            </div>
        </footer>
    );
};

export default Footer;
