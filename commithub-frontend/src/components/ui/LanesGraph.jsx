// Signature motif: a commit graph with two branches that fork from main and merge back.
const MAIN = 70;
const FEAT = 160;
const FIX = 250;

const Node = ({ x, y, color, delay }) => (
    <circle
        cx={x}
        cy={y}
        r="5.5"
        className="lanes-node"
        style={{ "--delay": `${delay}ms`, "--c": color }}
    />
);

const Label = ({ x, y, children, tone = "text" }) => (
    <text x={x} y={y} className={`lanes-label lanes-label-${tone}`}>
        {children}
    </text>
);

const LanesGraph = ({ className = "" }) => (
    <svg
        className={`lanes ${className}`.trim()}
        viewBox="0 0 580 310"
        role="img"
        aria-label="Commit graph: two branches fork from main and merge back"
    >
        <g fill="none" strokeWidth="2" strokeLinecap="round">
            <path pathLength="1" className="lanes-line lanes-main" d="M60 70H540" />
            <path pathLength="1" className="lanes-line lanes-fix" style={{ "--delay": "500ms" }}
                d="M130 70C130 150 150 250 210 250H270C320 250 330 150 330 70" />
            <path pathLength="1" className="lanes-line lanes-feat" style={{ "--delay": "350ms" }}
                d="M130 70C130 120 150 160 200 160H360C440 160 470 120 470 70" />
        </g>

        <Node x={60} y={MAIN} color="var(--text-strong)" delay={200} />
        <Node x={130} y={MAIN} color="var(--text-strong)" delay={350} />
        <Node x={200} y={FEAT} color="var(--accent)" delay={700} />
        <Node x={280} y={FEAT} color="var(--accent)" delay={850} />
        <Node x={360} y={FEAT} color="var(--accent)" delay={1000} />
        <Node x={210} y={FIX} color="var(--merged)" delay={800} />
        <Node x={270} y={FIX} color="var(--merged)" delay={950} />
        <Node x={330} y={MAIN} color="var(--merged)" delay={1200} />
        <Node x={470} y={MAIN} color="var(--success)" delay={1400} />

        <Label x={60} y={MAIN - 16}>init</Label>
        <Label x={130} y={MAIN - 16}>Add router</Label>
        <Label x={330} y={MAIN - 16}>Merge fix/retry</Label>
        <Label x={470} y={MAIN - 16} tone="success">Merge #42</Label>

        <Label x={200} y={FEAT - 16}>Add /health route</Label>
        <Label x={200} y={FEAT + 26} tone="accent">feature/health</Label>
        <Label x={210} y={FIX + 26}>Retry on timeout</Label>
        <Label x={210} y={FIX + 44} tone="merged">fix/retry</Label>
    </svg>
);

export default LanesGraph;
