// Logo-ul Top Climat MD (aparat split cu unde de aer + „topclimat.md”), redesenat vectorial după originalul firmei.
export function LogoMark({ size = 40, className = '' }) {
    return (
        <svg className={`logo-mark ${className}`} viewBox="0 0 100 66" width={size} height={size * 0.66} aria-hidden="true">
            <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
                {/* corpul aparatului */}
                <rect x="4" y="3" width="92" height="36" rx="8" strokeWidth="5" />
                {/* afișajul */}
                <path d="M71 11.5h12" strokeWidth="5" />
                {/* liniile grilei */}
                <path d="M6 27h28M40 27h13M60 27h34" strokeWidth="4.4" />
                <path d="M6 32.5h31M44 32.5h50" strokeWidth="4.4" />
                {/* undele de aer */}
                <path d="M19 45.5c-3.2 2.4-3.2 4.3 0 6.6s3.2 4.4 0 7.4M35 45.5c-3.2 2.4-3.2 4.3 0 6.6s3.2 4.4 0 7.4M51 45.5c-3.2 2.4-3.2 4.3 0 6.6s3.2 4.4 0 7.4M67 45.5c-3.2 2.4-3.2 4.3 0 6.6s3.2 4.4 0 7.4M83 45.5c-3.2 2.4-3.2 4.3 0 6.6s3.2 4.4 0 7.4" strokeWidth="4.4" />
            </g>
            {/* cele două puncte */}
            <circle cx="12" cy="21" r="2.7" fill="currentColor" />
            <circle cx="18.5" cy="21" r="2.7" fill="currentColor" />
        </svg>
    );
}

export default function Logo({ light = false }) {
    return (
        <span className={`logo ${light ? 'logo-light' : ''}`}>
            <LogoMark size={52} />
            <span className="logo-text">topclimat.md</span>
        </span>
    );
}
