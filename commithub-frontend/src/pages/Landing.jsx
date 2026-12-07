import Navbar from "../components/landing/Navbar";
import Hero from "../components/landing/Hero";
import Features from "../components/landing/Features";
import Permissions from "../components/landing/Permissions";
import Cli from "../components/landing/Cli";
import CTA from "../components/landing/CTA";
import Footer from "../components/landing/Footer";

const Landing = () => {
    return (
        <div className="ch-landing">
            <a href="#main" className="ch-skip">Skip to content</a>
            <Navbar />
            <main id="main">
                <Hero />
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
