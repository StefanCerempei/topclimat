// SEO fără randare pe server: index.html primește pentru fiecare pagină publică
// titlul, descrierea, canonical, hreflang (RO/RU) și datele structurate (JSON-LD).
// Paginile de produs au JSON-LD „Product” cu prețul în MDL. Plus robots.txt și sitemap.xml.
import { pool } from './db.js';
import { config } from './config.js';
import { escapeHtml as e } from './text.js';
import { getSetting, phoneLabel } from './settings.js';

const SITE = 'Top Climat MD';

const PAGES = {
    '/': {
        ro: ['Aer condiționat în Chișinău — vânzare, montaj, service | Top Climat MD', 'Aparate de aer condiționat inverter MDV, Midea, Hyundai, Vivax cu montaj profesional în Chișinău. Programează online montajul sau mentenanța.'],
        ru: ['Кондиционеры в Кишинёве — продажа, монтаж, сервис | Top Climat MD', 'Инверторные кондиционеры MDV, Midea, Hyundai, Vivax с профессиональным монтажом в Кишинёве. Онлайн-запись на монтаж и обслуживание.']
    },
    '/catalog': {
        ro: ['Catalog aer condiționat — prețuri în lei | Top Climat MD', 'Alege aparatul de aer condiționat după putere (BTU), suprafață, clasă energetică și preț.'],
        ru: ['Каталог кондиционеров — цены в леях | Top Climat MD', 'Подберите кондиционер по мощности (BTU), площади, энергоклассу и цене.']
    },
    '/servicii': {
        ro: ['Servicii: montaj, mentenanță, reparație aer condiționat | Top Climat MD', 'Montaj profesional, igienizare, încărcare freon, reparații și demontare aer condiționat în Chișinău și împrejurimi.'],
        ru: ['Услуги: монтаж, обслуживание, ремонт кондиционеров | Top Climat MD', 'Профессиональный монтаж, чистка, заправка фреоном, ремонт и демонтаж кондиционеров в Кишинёве.']
    },
    '/programare': {
        ro: ['Programează online o lucrare | Top Climat MD', 'Alege serviciul, ziua și ora. Tehnicianul te sună înainte de deplasare.'],
        ru: ['Онлайн-запись на услугу | Top Climat MD', 'Выберите услугу, день и время. Мастер позвонит перед выездом.']
    },
    '/contact': {
        ro: ['Contact | Top Climat MD', 'Sună-ne la +373 61 141 157 sau scrie-ne. L–V 8:00–19:00, S 9:00–15:00, Chișinău.'],
        ru: ['Контакты | Top Climat MD', 'Звоните +373 61 141 157 или напишите нам. Пн–Пт 8:00–19:00, Сб 9:00–15:00, Кишинёв.']
    },
    '/comanda': {
        ro: ['Coșul tău | Top Climat MD', 'Finalizează comanda. Plata la livrare sau la montaj.'],
        ru: ['Ваша корзина | Top Climat MD', 'Оформите заказ. Оплата при доставке или монтаже.']
    }
};

const ORG_JSONLD = (base, c) => ({
    '@context': 'https://schema.org',
    '@type': 'HVACBusiness',
    name: c.name,
    url: base,
    telephone: c.phone,
    email: c.email,
    address: { '@type': 'PostalAddress', streetAddress: c.addressRo, addressLocality: 'Chișinău', addressCountry: 'MD' },
    areaServed: 'Chișinău',
    openingHoursSpecification: [
        { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '08:00', closes: '19:00' },
        { '@type': 'OpeningHoursSpecification', dayOfWeek: 'Saturday', opens: '09:00', closes: '15:00' }
    ],
    sameAs: [c.facebook, c.instagram].filter(Boolean)
});

export function baseUrl(req) {
    return config.appUrl || `${req.protocol}://${req.get('host')}`;
}

/** „/ru/catalog/x” → { lang: 'ru', path: '/catalog/x' } */
export function splitLang(pathname) {
    if (pathname === '/ru' || pathname.startsWith('/ru/')) return { lang: 'ru', path: pathname.slice(3) || '/' };
    return { lang: 'ro', path: pathname };
}

const KNOWN = new Set(['/', '/catalog', '/servicii', '/programare', '/contact', '/comanda', '/multumim']);

/** public = pagină indexabilă, app = pagină de aplicație (admin, coș), missing = 404 */
export function classifyPath(pathname) {
    if (pathname === '/admin' || pathname.startsWith('/admin/')) return 'app';
    const { path } = splitLang(pathname);
    if (path === '/comanda' || path === '/multumim') return 'app';
    if (KNOWN.has(path) || /^\/catalog\/[a-z0-9-]+$/.test(path)) return 'public';
    return 'missing';
}

export async function renderHtml(template, { base, pathname, kind }) {
    const { lang, path } = splitLang(pathname);
    const company = await getSetting('company');
    let title = `${SITE}`;
    let description = PAGES['/'][lang][1];
    let jsonld = [ORG_JSONLD(base, company)];
    let image = `${base}/logo-topclimat.jpg`;
    let status = kind === 'missing' ? 404 : 200;

    if (PAGES[path]) [title, description] = PAGES[path][lang];
    if (path === '/contact') {
        description =
            lang === 'ru'
                ? `Звоните ${phoneLabel(company.phone)} или напишите нам. ${company.hoursRu}.`
                : `Sună-ne la ${phoneLabel(company.phone)} sau scrie-ne. ${company.hoursRo}.`;
    }

    const productMatch = /^\/catalog\/([a-z0-9-]+)$/.exec(path);
    if (productMatch) {
        const [rows] = await pool.query('SELECT * FROM products WHERE slug = ? AND active = 1', [productMatch[1]]);
        const p = rows[0];
        if (!p) {
            status = 404;
            title = lang === 'ru' ? `Товар не найден | ${SITE}` : `Produsul nu a fost găsit | ${SITE}`;
        } else {
            const name = [p.brand, p.series, p.model].filter(Boolean).join(' ');
            title = `${name} — ${p.price_mdl} lei | ${SITE}`;
            description =
                lang === 'ru'
                    ? `${name}: ${p.btu} BTU, до ${p.area_m2} м², класс ${p.energy_class}${p.inverter ? ', инвертор' : ''}. Цена ${p.price_mdl} лей, монтаж в Кишинёве.`
                    : `${name}: ${p.btu} BTU, până la ${p.area_m2} m², clasa ${p.energy_class}${p.inverter ? ', inverter' : ''}. Preț ${p.price_mdl} lei, montaj în Chișinău.`;
            if (p.image_url) image = p.image_url.startsWith('/') ? base + p.image_url : p.image_url;
            jsonld.push({
                '@context': 'https://schema.org',
                '@type': 'Product',
                name,
                brand: { '@type': 'Brand', name: p.brand },
                sku: p.model,
                ...(p.image_url ? { image } : {}),
                description,
                offers: {
                    '@type': 'Offer',
                    priceCurrency: 'MDL',
                    price: p.price_mdl,
                    availability: p.stock === 'out' ? 'https://schema.org/OutOfStock' : p.stock === 'on_order' ? 'https://schema.org/PreOrder' : 'https://schema.org/InStock',
                    url: `${base}${pathname}`
                }
            });
        }
    }

    const roUrl = `${base}${path === '/' ? '/' : path}`;
    const ruUrl = `${base}/ru${path === '/' ? '' : path}`;
    const head = [
        `<title>${e(title)}</title>`,
        `<meta name="description" content="${e(description)}">`,
        kind === 'public' && status === 200
            ? `<link rel="canonical" href="${e(lang === 'ru' ? ruUrl : roUrl)}">
<link rel="alternate" hreflang="ro" href="${e(roUrl)}">
<link rel="alternate" hreflang="ru" href="${e(ruUrl)}">
<link rel="alternate" hreflang="x-default" href="${e(roUrl)}">`
            : '<meta name="robots" content="noindex">',
        `<meta property="og:title" content="${e(title)}">`,
        `<meta property="og:description" content="${e(description)}">`,
        `<meta property="og:type" content="${productMatch ? 'product' : 'website'}">`,
        `<meta property="og:locale" content="${lang === 'ru' ? 'ru_RU' : 'ro_RO'}">`,
        image ? `<meta property="og:image" content="${e(image)}">` : '',
        ...jsonld.map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`)
    ]
        .filter(Boolean)
        .join('\n');

    const html = template
        .replace(/<title>[\s\S]*?<\/title>/, head)
        .replace('<html lang="ro">', `<html lang="${lang}">`);
    return { html, status };
}

export const robotsTxt = (base) => `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nDisallow: /comanda\nDisallow: /ru/comanda\n\nSitemap: ${base}/sitemap.xml\n`;

export async function sitemapXml(base) {
    const [rows] = await pool.query('SELECT slug, updated_at FROM products WHERE active = 1 ORDER BY id');
    const pages = ['/', '/catalog', '/servicii', '/programare', '/contact'].map((p) => ({ path: p }));
    for (const r of rows) pages.push({ path: `/catalog/${r.slug}`, lastmod: String(r.updated_at).slice(0, 10) });
    const url = ({ path, lastmod }) => {
        const ro = `${base}${path}`;
        const ru = `${base}/ru${path === '/' ? '' : path}`;
        const alt = `<xhtml:link rel="alternate" hreflang="ro" href="${e(ro)}"/><xhtml:link rel="alternate" hreflang="ru" href="${e(ru)}"/>`;
        const lm = lastmod ? `<lastmod>${lastmod}</lastmod>` : '';
        return `<url><loc>${e(ro)}</loc>${lm}${alt}</url><url><loc>${e(ru)}</loc>${lm}${alt}</url>`;
    };
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${pages.map(url).join('')}</urlset>\n`;
}
