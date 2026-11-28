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
- **Setări site**: datele firmei (telefon, email, adresă, program, rețele, emailul pentru alerte), toate textele principale ale site-ului în RO/RU, serviciile cu prețuri (adaugi / ascunzi / ștergi), orele de programare pe fiecare zi, numărul de echipe, prețul montajului la comandă
- Poze la produse încărcate direct din panou (salvate în baza de date, nu se pierd la redeploy)
- Ștergere pentru produse, tehnicieni; administratorul poate șterge și comenzi, lucrări, clienți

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

## De ajustat înainte de lansare (totul din `/admin` → Setări site)

- Prețurile serviciilor și ale montajului (valorile inițiale sunt orientative).
- Programul pentru lucrări și numărul de echipe.
- Textele de garanție și restul textelor de pe prima pagină.
- Pozele produselor: Produse → Editează → Încarcă poză.

## Publicare prin upload (fără GitHub)

Încarcă zip-ul proiectului în hPanel. La `npm install`, scriptul `scripts/ensure-frontend.cjs` compilează singur site-ul React dacă lipsește `frontend-client/dist`.
