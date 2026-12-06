import { Link } from "react-router-dom";

const CTA = () => {
    return (
        <section className="ch-cta">
            <div className="ch-section-inner">
                <div className="ch-cta-inner">
                    <h2 className="ch-section-title">Start building on CommitHub.</h2>
                    <p className="ch-cta-desc">
                        Create an account and set up your first repository in minutes.
                    </p>
                    <div className="ch-cta-actions">
                        <Link to="/signup" className="ch-hero-cta ch-hero-cta-primary ch-cta-primary-btn">
                            Get started free
                            <svg viewBox="0 0 16 16" fill="none" width="12" height="12" aria-hidden="true">
                                <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
                            </svg>
                        </Link>
                        <Link to="/login" className="ch-hero-cta ch-hero-cta-ghost ch-cta-ghost-btn">
                            Sign in to dashboard
                        </Link>
                    </div>
                    <div className="ch-cta-trust">
                        <span className="ch-cta-trust-item">Open source</span>
                        <span className="ch-cta-trust-sep">/</span>
                        <span className="ch-cta-trust-item">React, Express &amp; MongoDB</span>
                        <span className="ch-cta-trust-sep">/</span>
                        <span className="ch-cta-trust-item">JWT authentication</span>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default CTA;
