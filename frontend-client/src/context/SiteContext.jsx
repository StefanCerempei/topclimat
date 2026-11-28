// Setările site-ului, editabile din panou: datele firmei, textele RO/RU, serviciile, prețul montajului.
// Se încarcă o singură dată, la pornire. Până sosesc, site-ul folosește valorile implicite din cod.
import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api/client';

export const DEFAULT_SITE = {
    ready: false,
    company: {
        name: 'Top Climat MD',
        phone: '+37361141157',
        phoneLabel: '+373 61 141 157',
        email: 'contact@topclimat.md',
        addressRo: 'Chișinău, Republica Moldova',
        addressRu: 'Кишинёв, Республика Молдова',
        hoursRo: 'L–V 8:00–19:00 · S 9:00–15:00',
        hoursRu: 'Пн–Пт 8:00–19:00 · Сб 9:00–15:00',
        facebook: 'https://www.facebook.com/topclimat.md',
        instagram: 'https://www.instagram.com/topclimat.md'
    },
    content: { ro: {}, ru: {} },
    pricing: { installSmall: 1800, installLarge: 2500, largeFromBtu: 18000, freeDelivery: true },
    slotHours: 2,
    services: []
};

const SiteContext = createContext(DEFAULT_SITE);

export function SiteProvider({ children }) {
    const [site, setSite] = useState(DEFAULT_SITE);

    useEffect(() => {
        api.site()
            .then((d) => setSite({ ...DEFAULT_SITE, ...d, ready: true }))
            .catch(() => setSite((s) => ({ ...s, ready: true })));
    }, []);

    return <SiteContext.Provider value={site}>{children}</SiteContext.Provider>;
}

export const useSite = () => useContext(SiteContext);
