# Top Climat MD

Site nou pentru [topclimat.md](https://topclimat.md): catalog de aparate de aer condiționat, comenzi, programare online a lucrărilor și CRM integrat.
Aceeași arhitectură ca **RELOQ**: un singur server Node.js pe Hostinger servește API-ul (`/api/...`) și site-ul React compilat.

| Parte | Tehnologie |
|---|---|
| Frontend | React 18 + Vite + React Router (`frontend-client/`) |
| Backend | Express 5 + MySQL (`mysql2`) + Zod + JWT în cookie + Nodemailer (`backend-api/`) |
| Bază de date | MySQL / MariaDB; tabelele se creează singure la pornire (`backend-api/src/schema.sql`) |
| Limbi | Română (`/catalog`) și rusă (`/ru/catalog`) |

## Ce conține

**Site public (RO/RU)**
- Pagina principală cu calculatorul de suprafață: m² → BTU recomandat → aparatele potrivite
- Catalog cu filtre (putere, producător, clasă energetică, inverter, Wi-Fi), sortare, paginare; filtrele stau în link
- Pagină de produs, coș, comandă cu plata la livrare / montaj și programarea montajului direct din comandă
- Programare online pentru montaj, mentenanță, reparație, freon, demontare, evaluare, cu orele libere reale
- Contact; mesajele intră în CRM
- SEO: titlu / descriere / canonical / hreflang / JSON-LD `Product` (preț în MDL) pe fiecare pagină, `sitemap.xml`, `robots.txt`

**Panou `/admin` (CRM)**
- Tablou de bord: comenzi și lucrări noi, lucrările din următoarele 7 zile, activitate recentă
- Lucrări: calendar pe săptămână, confirmare, tehnician, mutare, preț final, blocare ore / zile
- Comenzi: listă cu filtre și căutare, statusuri, note interne
- Clienți: fișa clientului cu istoric (apeluri, note, comenzi, lucrări), etape (potențial / client / VIP / pierdut), programare manuală
- Produse: adăugare / editare, preț vechi, stoc, poză (link), descrieri RO/RU
- Echipă: tehnicieni, conturi de manager, schimbarea parolei

## Rulare locală

```bash
npm install
npm --prefix frontend-client install
cp backend-api/.env.example backend-api/.env   # completează DB_*, ADMIN_EMAIL, ADMIN_PASSWORD
npm run dev:api    # API pe portul 3000
npm run dev:web    # site pe http://localhost:5173 (cererile /api merg la 3000)
```

La prima pornire se creează tabelele, contul de administrator și cele 9 produse de pe site-ul vechi.

## Publicare pe Hostinger (ca la RELOQ)

1. hPanel → **Databases** → creează o bază MySQL (notează numele, utilizatorul, parola).
2. hPanel → **Websites → Add website → Node.js app**, conectează repo-ul GitHub `StefanCerempei/topclimat`.
   - Build command: `npm run build`
   - Entry file: `backend-api/index.cjs`
   - Node.js: 20 sau mai nou
3. **Environment variables** (din `backend-api/.env.example`): `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET` (minim 32 de caractere), `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `APP_URL=https://topclimat.md`, opțional `SMTP_*` și `BOOKING_TEAMS`.
4. Deschide `https://<domeniu>/api/health`: trebuie să arate `"ok": true`. Dacă lipsește ceva, afișează doar numele variabilelor lipsă.
5. Intră în `/admin` cu `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

## De ajustat înainte de lansare

- **Prețurile serviciilor** din `backend-api/src/services.js` (montaj 1 800 / 2 500 lei, mentenanță 500 lei etc.) sunt valori de pornire.
- **Programul și orele** pentru lucrări: `backend-api/src/slots.js` (L–V 8–18, S 9–15; ferestre de 2 ore).
- Texte de garanție din pagina principală (`frontend-client/src/i18n.jsx` → `home.trust`).
- Pozele produselor: link în panou → Produse → Editează.
