export default function Logo({ light = false }) {
    return (
        <span className={`logo ${light ? 'logo-light' : ''}`}>
            <svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
                <rect width="40" height="40" rx="10" className="logo-tile" />
                <rect x="7" y="11" width="26" height="11" rx="4" className="logo-unit" />
                <rect x="10" y="18.5" width="20" height="1.6" rx=".8" className="logo-slot" />
                <path d="M11 28c2.5 2 5-2 7.5 0s5-2 7.5 0 3 .6 3 .6" className="logo-air" />
            </svg>
            <span className="logo-text">
                Top Climat<span className="logo-md">MD</span>
            </span>
        </span>
    );
}
