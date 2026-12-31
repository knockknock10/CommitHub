import { useEffect, useRef } from "react";
import { startScrollMotion } from "../lib/scrollMotion";
import Navbar from "../components/landing/Navbar";
import Hero from "../components/landing/Hero";
import ReviewWindow from "../components/landing/ReviewWindow";
import Features from "../components/landing/Features";
import Permissions from "../components/landing/Permissions";
import Cli from "../components/landing/Cli";
import CTA from "../components/landing/CTA";
import Footer from "../components/landing/Footer";

const Landing = () => {
    const root = useRef(null);

    useEffect(() => startScrollMotion(root.current), []);

    return (
        <div className="ch-landing" ref={root}>
            <a href="#main" className="ch-skip">Skip to content</a>
            <Navbar />
            <main id="main">
                <Hero />
                <ReviewWindow />
                <Features />
                <Permissions />
                <Cli />
                <CTA />
            </main>
            <Footer />
        </div>
    );
};

export default Landing;
