// Serviciile care se pot programa online. Stau în tabela `services` și se editează din panou.
// La o bază nouă se adaugă lista de mai jos (prețuri de pornire, de ajustat din panou).
import { pool } from './db.js';
import { getSetting } from './settings.js';

const INITIAL = [
    {
        code: 'installation', fromMdl: 1800, perUnit: 1,
        ro: ['Montaj aer condiționat', 'Montaj standard cu traseu până la 3 m, consolă, golire cu vacuum și test de funcționare.'],
        ru: ['Монтаж кондиционера', 'Стандартный монтаж: трасса до 3 м, кронштейн, вакуумирование и проверка работы.']
    },
    {
        code: 'maintenance', fromMdl: 500, perUnit: 1,
        ro: ['Mentenanță și igienizare', 'Curățarea filtrelor și a schimbătorului, dezinfectare, verificarea presiunii. Recomandat o dată pe an.'],
        ru: ['Обслуживание и чистка', 'Чистка фильтров и теплообменника, дезинфекция, проверка давления. Рекомендуем раз в год.']
    },
    {
        code: 'repair', fromMdl: 300, perUnit: 0,
        ro: ['Reparație', 'Diagnostic la domiciliu. Prețul reparației îl afli înainte să începem.'],
        ru: ['Ремонт', 'Диагностика на дому. Стоимость ремонта узнаете до начала работ.']
    },
    {
        code: 'refill', fromMdl: 600, perUnit: 1,
        ro: ['Încărcare freon', 'Căutarea scurgerilor și încărcare cu freon R32 / R410A.'],
        ru: ['Заправка фреоном', 'Поиск утечек и заправка фреоном R32 / R410A.']
    },
    {
        code: 'dismantling', fromMdl: 700, perUnit: 1,
        ro: ['Demontare', 'Demontare atentă, cu recuperarea freonului — de exemplu, la mutare.'],
        ru: ['Демонтаж', 'Аккуратный демонтаж со сбором фреона — например, при переезде.']
    },
    {
        code: 'survey', fromMdl: 0, perUnit: 0,
        ro: ['Vizită de evaluare', 'Venim, măsurăm camera și îți recomandăm aparatul și locul de montaj.'],
        ru: ['Выезд на оценку', 'Приедем, замерим комнату и подскажем модель и место установки.']
    }
];

export async function seedServices() {
    const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM services');
    if (n > 0) return;
    let sort = 0;
    for (const s of INITIAL) {
        await pool.query(
            'INSERT INTO services (code, name_ro, name_ru, desc_ro, desc_ru, from_mdl, per_unit, sort) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [s.code, s.ro[0], s.ru[0], s.ro[1], s.ru[1], s.fromMdl, s.perUnit, (sort += 10)]
        );
    }
    console.log('[topclimat] Am adăugat serviciile inițiale.');
}

export function toServiceDto(r) {
    return {
        id: r.id,
        code: r.code,
        nameRo: r.name_ro,
        nameRu: r.name_ru,
        descRo: r.desc_ro || '',
        descRu: r.desc_ru || '',
        fromMdl: r.from_mdl,
        perUnit: Boolean(r.per_unit),
        active: Boolean(r.active),
        sort: r.sort
    };
}

export async function listServices({ all = false } = {}) {
    const [rows] = await pool.query(`SELECT * FROM services ${all ? '' : 'WHERE active = 1'} ORDER BY sort, id`);
    return rows.map(toServiceDto);
}

export async function serviceByCode(code, conn = pool) {
    const [rows] = await conn.query('SELECT * FROM services WHERE code = ?', [code]);
    return rows[0] ? toServiceDto(rows[0]) : null;
}

/** Numele serviciilor { ro: {code: nume}, ru: {...} }, pentru istoricul din CRM și emailuri. */
export async function serviceNames() {
    const [rows] = await pool.query('SELECT code, name_ro, name_ru FROM services');
    const ro = {};
    const ru = {};
    for (const r of rows) {
        ro[r.code] = r.name_ro;
        ru[r.code] = r.name_ru;
    }
    return { ro, ru };
}

/** Montajul adăugat la comanda unui aparat, după prețurile din Setări. */
export async function installationPrice(btu) {
    const p = await getSetting('pricing');
    return btu >= p.largeFromBtu ? p.installLarge : p.installSmall;
}

/** Estimarea afișată clientului la programare. */
export function estimateFor(service, units = 1) {
    if (!service) return null;
    return service.perUnit ? service.fromMdl * units : service.fromMdl;
}
