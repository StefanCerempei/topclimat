// Produsele inițiale: cele afișate pe vechiul topclimat.md (noiembrie 2026).
// Se adaugă DOAR dacă tabela products e goală. Pozele le pui din panoul de administrare.
import { pool } from './db.js';
import { slugify } from './text.js';

const SEED = [
    { brand: 'MDV', series: 'Forest On/Off', model: 'MDSAF-07HRN8 / MDOAF-07HN8', btu: 7000, area: 21, cls: 'A', inverter: 0, price: 7200 },
    { brand: 'MDV', series: 'Forest On/Off', model: 'MDSAF-09HRN8 / MDOAF-09HN8', btu: 9000, area: 25, cls: 'A', inverter: 0, price: 7200 },
    { brand: 'MDV', series: 'Forest On/Off', model: 'MDSAF-12HRN8 / MDOAF-12HN8', btu: 12000, area: 35, cls: 'A', inverter: 0, price: 8000 },
    { brand: 'Hyundai', series: 'Inverter', model: 'HYAC-09CHSD/TP51I', btu: 9000, area: 25, cls: 'A+++', inverter: 1, price: 9400, featured: 1 },
    { brand: 'Midea', series: 'Extreme Inverter', model: 'MSAG-09HRFN8', btu: 9000, area: 25, cls: 'A+++', inverter: 1, price: 9500, featured: 1 },
    { brand: 'Hyundai', series: 'Inverter', model: 'HYAC-12CHSD/TP51I', btu: 12000, area: 35, cls: 'A+++', inverter: 1, price: 9800 },
    { brand: 'Midea', series: 'Extreme Inverter', model: 'MSAG-12HRFN8', btu: 12000, area: 35, cls: 'A+++', inverter: 1, price: 10500, featured: 1 },
    { brand: 'MDV', series: 'Nordic Inverter', model: 'MDSAN-12HRFN8 / MDOAN-12HFN8', btu: 12000, area: 35, cls: 'A+++', inverter: 1, price: 11500 },
    { brand: 'Vivax', series: 'R Design', model: 'R Design 09 Inverter', btu: 9000, area: 25, cls: 'A+++', inverter: 1, price: 11900, featured: 1 }
];

export async function seedProducts() {
    const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM products');
    if (n > 0) return;
    for (const p of SEED) {
        await pool.query(
            `INSERT INTO products (slug, brand, series, model, btu, area_m2, energy_class, inverter, price_mdl, featured)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [slugify(`${p.brand} ${p.series} ${p.model}`), p.brand, p.series, p.model, p.btu, p.area, p.cls, p.inverter, p.price, p.featured || 0]
        );
    }
    console.log(`[topclimat] Am adăugat ${SEED.length} produse inițiale.`);
}
