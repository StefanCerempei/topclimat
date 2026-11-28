import { pool } from './db.js';

export function toProductDto(r, { admin = false } = {}) {
    const dto = {
        id: r.id,
        slug: r.slug,
        brand: r.brand,
        series: r.series,
        model: r.model,
        title: [r.brand, r.series, r.model].filter(Boolean).join(' '),
        btu: r.btu,
        areaM2: r.area_m2,
        energyClass: r.energy_class,
        inverter: Boolean(r.inverter),
        wifi: Boolean(r.wifi),
        priceMdl: r.price_mdl,
        oldPriceMdl: r.old_price_mdl,
        stock: r.stock,
        imageUrl: r.image_url,
        descriptionRo: r.description_ro,
        descriptionRu: r.description_ru,
        featured: Boolean(r.featured)
    };
    if (admin) {
        dto.active = Boolean(r.active);
        dto.updatedAt = r.updated_at;
    }
    return dto;
}

const SORTS = {
    price_asc: 'price_mdl ASC, id ASC',
    price_desc: 'price_mdl DESC, id ASC',
    btu_asc: 'btu ASC, price_mdl ASC',
    popular: 'featured DESC, price_mdl ASC'
};

const csv = (v) =>
    String(v || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 20);

/** Catalogul public cu filtre (query string) + valorile posibile ale filtrelor. */
export async function listProducts(query) {
    const where = ['active = 1'];
    const params = [];
    const brands = csv(query.brand);
    if (brands.length) {
        where.push(`brand IN (${brands.map(() => '?').join(',')})`);
        params.push(...brands);
    }
    const classes = csv(query.class);
    if (classes.length) {
        where.push(`energy_class IN (${classes.map(() => '?').join(',')})`);
        params.push(...classes);
    }
    const btus = csv(query.btu).map(Number).filter(Number.isFinite);
    if (btus.length) {
        where.push(`btu IN (${btus.map(() => '?').join(',')})`);
        params.push(...btus);
    }
    if (query.inverter === '1') where.push('inverter = 1');
    if (query.wifi === '1') where.push('wifi = 1');
    if (Number(query.minPrice) > 0) {
        where.push('price_mdl >= ?');
        params.push(Number(query.minPrice));
    }
    if (Number(query.maxPrice) > 0) {
        where.push('price_mdl <= ?');
        params.push(Number(query.maxPrice));
    }
    // Suprafața camerei: aparatele potrivite (cu rezervă de ~15%)
    if (Number(query.area) > 0) {
        where.push('area_m2 >= ? AND area_m2 <= ?');
        params.push(Number(query.area), Math.max(Number(query.area) * 1.6, Number(query.area) + 15));
    }
    if (query.q) {
        where.push("CONCAT_WS(' ', brand, series, model) LIKE ?");
        params.push(`%${String(query.q).slice(0, 80)}%`);
    }

    const order = SORTS[query.sort] || SORTS.popular;
    const limit = Math.min(48, Math.max(1, Number(query.limit) || 12));
    const page = Math.max(1, Number(query.page) || 1);

    const whereSql = where.join(' AND ');
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM products WHERE ${whereSql}`, params);
    const [rows] = await pool.query(`SELECT * FROM products WHERE ${whereSql} ORDER BY ${order} LIMIT ? OFFSET ?`, [
        ...params,
        limit,
        (page - 1) * limit
    ]);
    const [facetRows] = await pool.query(
        'SELECT brand, energy_class, btu, MIN(price_mdl) AS minp, MAX(price_mdl) AS maxp FROM products WHERE active = 1 GROUP BY brand, energy_class, btu'
    );
    const uniq = (arr) => [...new Set(arr)];
    const classOrder = ['A+++', 'A++', 'A+', 'A', 'B', 'C'];
    return {
        products: rows.map((r) => toProductDto(r)),
        total,
        page,
        pages: Math.max(1, Math.ceil(total / limit)),
        facets: {
            brands: uniq(facetRows.map((r) => r.brand)).sort(),
            classes: uniq(facetRows.map((r) => r.energy_class)).sort((a, b) => classOrder.indexOf(a) - classOrder.indexOf(b)),
            btus: uniq(facetRows.map((r) => r.btu)).sort((a, b) => a - b),
            minPrice: facetRows.length ? Math.min(...facetRows.map((r) => r.minp)) : 0,
            maxPrice: facetRows.length ? Math.max(...facetRows.map((r) => r.maxp)) : 0
        }
    };
}

export async function getProductBySlug(slug) {
    const [rows] = await pool.query('SELECT * FROM products WHERE slug = ? AND active = 1', [slug]);
    return rows[0] ? toProductDto(rows[0]) : null;
}

/** Produse similare: aceeași putere, apoi apropiate ca preț. */
export async function relatedProducts(product, limit = 4) {
    const [rows] = await pool.query(
        `SELECT * FROM products WHERE active = 1 AND id <> ?
         ORDER BY (btu = ?) DESC, ABS(CAST(price_mdl AS SIGNED) - ?) ASC LIMIT ?`,
        [product.id, product.btu, product.priceMdl, limit]
    );
    return rows.map((r) => toProductDto(r));
}
