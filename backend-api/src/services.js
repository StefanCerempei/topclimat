// Serviciile care se pot programa online și prețurile lor orientative (lei, MDL).
// ATENȚIE: prețurile de mai jos sunt valori de pornire — ajustează-le la tarifele reale.
// Numele afișate (RO/RU) sunt în frontend-client/src/i18n.js, după `code`.

export const SERVICES = [
    // Montaj standard: traseu până la 3 m, consolă, găurire perete
    { code: 'installation', fromMdl: 1800, perUnit: true, durationHours: 3 },
    // Curățare și igienizare (split), verificare presiune freon
    { code: 'maintenance', fromMdl: 500, perUnit: true, durationHours: 1 },
    // Reparație: prețul final după diagnostic
    { code: 'repair', fromMdl: 300, perUnit: false, durationHours: 2 },
    // Încărcare freon / verificare scurgeri
    { code: 'refill', fromMdl: 600, perUnit: true, durationHours: 1 },
    // Demontare (ex. la mutare)
    { code: 'dismantling', fromMdl: 700, perUnit: true, durationHours: 2 },
    // Vizită de evaluare / consultanță la domiciliu
    { code: 'survey', fromMdl: 0, perUnit: false, durationHours: 1 }
];

// Numele în română, pentru istoricul din CRM
export const SERVICE_NAMES_RO = {
    installation: 'Montaj',
    maintenance: 'Mentenanță',
    repair: 'Reparație',
    refill: 'Încărcare freon',
    dismantling: 'Demontare',
    survey: 'Evaluare la domiciliu'
};

export const SERVICE_CODES = SERVICES.map((s) => s.code);

export const serviceByCode = (code) => SERVICES.find((s) => s.code === code) || null;

/** Montajul la comanda unui aparat: mai scump pentru 18 000+ BTU. */
export function installationPrice(btu) {
    return btu >= 18000 ? 2500 : 1800;
}

/** Estimarea afișată clientului la programare. */
export function estimateFor(code, units = 1) {
    const s = serviceByCode(code);
    if (!s) return null;
    return s.perUnit ? s.fromMdl * units : s.fromMdl;
}
