// Ilustrația unui aparat split, folosită când produsul nu are poză.
// Eticheta afișează marca și puterea, ca fiecare card să rămână diferit.
export default function AcUnit({ brand, btu, inverter }) {
    return (
        <svg className="ac-illustration" viewBox="0 0 320 200" role="img" aria-label={`${brand} ${btu} BTU`}>
            <rect x="0" y="0" width="320" height="200" className="ac-bg" />
            <g transform="translate(36 52)">
                <rect width="248" height="78" rx="18" className="ac-body" />
                <path d="M0 54h248v6a18 18 0 0 1-18 18H18A18 18 0 0 1 0 60z" className="ac-shade" />
                <rect x="22" y="58" width="204" height="5" rx="2.5" className="ac-vent" />
                <circle cx="222" cy="24" r="3.5" className={inverter ? 'ac-led-on' : 'ac-led'} />
                <text x="22" y="32" className="ac-brand">
                    {brand}
                </text>
            </g>
            <g className="ac-air" transform="translate(70 148)">
                <path d="M0 6c14 10 28-10 42 0s28-10 42 0 28-10 42 0 28-10 42 0" />
                <path d="M20 26c12 8 24-8 36 0s24-8 36 0 24-8 36 0" />
            </g>
        </svg>
    );
}
