// Punctul de pornire al aplicației Top Climat MD.
// Servește API-ul (/api/...) și site-ul React compilat (frontend-client/dist)
// de pe același domeniu, deci nu e nevoie de CORS și cookie-urile de sesiune sunt sigure.

import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { config, configOk, configProblems } from './src/config.js';
import { pool, migrate } from './src/db.js';
import { seedProducts } from './src/seed.js';
import { seedServices } from './src/services.js';
import { loadUser } from './src/auth.js';
import { mailEnabled, verifyMailer } from './src/mailer.js';
import authRoutes from './src/routes/auth.js';
import publicRoutes from './src/routes/public.js';
import adminRoutes from './src/routes/admin.js';
import { baseUrl, classifyPath, renderHtml, robotsTxt, sitemapXml } from './src/seo.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../frontend-client/dist');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // Hostinger rulează aplicația în spatele unui proxy

app.use(
    helmet({
        contentSecurityPolicy: {
            useDefaults: true,
            directives: {
                'script-src': ["'self'"],
                'style-src': ["'self'", "'unsafe-inline'"],
                'font-src': ["'self'"], // fonturile sunt găzduite local, nu de pe Google
                // Pozele produselor pot fi pe alt domeniu (URL pus din panou)
                'img-src': ["'self'", 'data:', 'blob:', 'https:'],
                'connect-src': ["'self'"],
                'frame-src': ['https://www.google.com'] // harta din pagina de contact
            }
        },
        crossOriginEmbedderPolicy: false,
        referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
    })
);

if (config.corsOrigin) {
    // Folosit doar dacă frontend-ul e pe alt domeniu decât API-ul.
    app.use('/api', (req, res, next) => {
        res.set('Access-Control-Allow-Origin', config.corsOrigin);
        res.set('Access-Control-Allow-Credentials', 'true');
        res.set('Access-Control-Allow-Headers', 'Content-Type');
        res.set('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
        res.set('Vary', 'Origin');
        if (req.method === 'OPTIONS') return res.sendStatus(204);
        next();
    });
}

// Pozele încărcate din panou vin ca octeți (nu JSON); le micșorăm în browser înainte de trimitere
app.use('/api/admin/images', express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '3mb' }));
// Textele site-ului pot fi mai lungi decât restul cererilor
app.use('/api/admin/settings', express.json({ limit: '300kb' }));
app.use(express.json({ limit: '50kb' }));
app.use(cookieParser());
app.use('/api', loadUser);

app.get('/api/health', async (_req, res) => {
    if (!configOk) {
        return res.status(503).json({ ok: false, problems: configProblems });
    }
    try {
        await pool.query('SELECT 1');
        res.json({ ok: true, db: 'connected', email: mailEnabled });
    } catch (err) {
        console.error(`[topclimat] Health: baza de date nu răspunde (${err.code}) la ${config.db.host}:${config.db.port}`);
        res.status(503).json({ ok: false, db: 'unreachable', error: err.code || 'UNKNOWN' });
    }
});

// Dacă lipsesc setări obligatorii, restul API-ului răspunde clar cu 503 în loc să cadă serverul.
app.use('/api', (_req, res, next) => {
    if (configOk) return next();
    res.status(503).json({ error: 'Serviciul nu este configurat încă. Încearcă mai târziu.' });
});

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', publicRoutes);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Ruta API nu există.' }));

app.get('/robots.txt', (req, res) => res.type('text/plain').set('Cache-Control', 'public, max-age=3600').send(robotsTxt(baseUrl(req))));
app.get('/sitemap.xml', async (req, res) => {
    res.type('application/xml').set('Cache-Control', 'public, max-age=3600').send(await sitemapXml(baseUrl(req)));
});

// Site-ul React
if (fs.existsSync(distDir)) {
    app.use(
        express.static(distDir, {
            index: false,
            setHeaders(res, filePath) {
                if (filePath.includes(`${path.sep}assets${path.sep}`)) {
                    res.set('Cache-Control', 'public, max-age=31536000, immutable');
                }
            }
        })
    );
    let indexTemplate = null;
    const template = () => (indexTemplate ??= fs.readFileSync(path.join(distDir, 'index.html'), 'utf8'));
    app.get(/.*/, async (req, res) => {
        // Fișier lipsă (ex. /assets/vechi.js după o nouă versiune): 404 simplu, nu pagina HTML
        if (/\.[a-z0-9]{2,5}$/i.test(req.path)) return res.status(404).type('text/plain').send('Not found');
        const pathname = req.path.length > 1 ? req.path.replace(/\/+$/, '') : req.path;
        const kind = classifyPath(pathname);
        res.set('Cache-Control', 'no-cache');
        let out;
        try {
            out = configOk ? await renderHtml(template(), { base: baseUrl(req), pathname, kind }) : { html: template(), status: 200 };
        } catch (err) {
            console.error('[topclimat] SEO:', err.message);
            out = { html: template(), status: kind === 'missing' ? 404 : 200 };
        }
        res.status(out.status).type('html').send(out.html);
    });
} else {
    app.get('/', (_req, res) => res.send('Top Climat API rulează. Frontend-ul nu e compilat (lipsește frontend-client/dist).'));
}

// Eroare neașteptată: o logăm, dar nu trimitem detalii interne la client.
app.use((err, _req, res, _next) => {
    console.error('[topclimat] Eroare:', err);
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON invalid.' });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Fișierul e prea mare (maxim 3 MB).' });
    res.status(500).json({ error: 'A apărut o eroare la noi. Încearcă din nou.' });
});

if (!configOk) {
    console.error('[topclimat] Configurare incompletă:', configProblems.join('; '));
} else
    try {
        await migrate();
        await seedProducts();
        await seedServices();
        console.log('[topclimat] Baza de date este pregătită.');
    } catch (err) {
        console.error('[topclimat] Nu mă pot conecta la baza de date. Verifică DB_HOST / DB_USER / DB_PASSWORD / DB_NAME.');
        console.error(err.message);
    }

verifyMailer();

app.listen(config.port, () => {
    console.log(`[topclimat] Server pornit pe portul ${config.port}`);
});
