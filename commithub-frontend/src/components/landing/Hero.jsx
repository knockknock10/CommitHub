import { Fragment } from "react";
import { Link } from "react-router-dom";
import ArrowIcon from "../ui/ArrowIcon";
import HeroStage from "./HeroStage";

const TITLE = "Where code is reviewed and rules are enforced.";

/* Letters are split for the entrance animation; the heading keeps its full
   text in aria-label and the split copy is hidden from screen readers. */
const SplitTitle = () => {
    let index = 0;
    return (
        <span aria-hidden="true">
            {TITLE.split(" ").map((word, w) => (
                <Fragment key={w}>
                    <span className="ch-word">
                        {[...word].map((letter) => (
                            <span key={index} className="ch-letter" style={{ "--i": index++ }}>
                                {letter}
                            </span>
                        ))}
                    </span>
                    {" "}
                </Fragment>
            ))}
        </span>
    );
};

const Hero = () => (
    <section className="ch-hero" data-hero>
        <div className="ch-hero-bg" data-layer="bg" aria-hidden="true">
            <div className="ch-grid ch-hero-rules">
                {Array.from({ length: 12 }, (_, column) => <span key={column} />)}
            </div>
        </div>
        <div className="ch-grid ch-hero-grid">
            <div className="ch-hero-copy" data-layer="content">
                <h1 className="ch-hero-title" aria-label={TITLE}>
                    <SplitTitle />
                </h1>
                <p className="ch-hero-desc ch-reveal" style={{ "--d": "700ms" }}>
                    Repositories, pull requests, inline review and role-based access
                    in one application.
                </p>
                <div className="ch-hero-actions ch-reveal" style={{ "--d": "900ms" }}>
                    <Link to="/signup" className="ch-btn">
                        Create an account <ArrowIcon />
                    </Link>
                    <Link to="/login" className="ch-link">Sign in</Link>
                </div>
            </div>
            <HeroStage />
        </div>
    </section>
);

export default Hero;
