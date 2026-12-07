// Branchline mark: a main line with a branch that forks and merges back.
const Logo = ({ size = 20, className = "" }) => (
    <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="none"
        className={className}
        aria-hidden="true"
    >
        <rect width="24" height="24" rx="6" fill="var(--btn-primary-bg)" />
        <path
            d="M8 5.5v13M8 9c0 3.2 8 1.6 8 5.2"
            stroke="var(--btn-primary-text)"
            strokeWidth="1.7"
            strokeLinecap="round"
        />
        <circle cx="8" cy="5.5" r="1.9" fill="var(--btn-primary-text)" />
        <circle cx="8" cy="18.5" r="1.9" fill="var(--btn-primary-text)" />
        <circle cx="16" cy="14.5" r="1.9" fill="var(--accent)" stroke="var(--btn-primary-bg)" strokeWidth="1" />
    </svg>
);

export default Logo;
