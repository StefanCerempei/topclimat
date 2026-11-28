// Rulează automat după `npm install` (postinstall).
// Pe Hostinger, upload-ul de fișiere nu are mereu un pas de build: dacă site-ul React
// nu e compilat (lipsește frontend-client/dist), îl compilăm aici, înainte de pornirea serverului.
const { existsSync } = require('node:fs');
const { execSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const index = path.join(root, 'frontend-client', 'dist', 'index.html');

if (existsSync(index)) {
    console.log('[topclimat] Frontend deja compilat.');
    process.exit(0);
}

try {
    console.log('[topclimat] Compilez frontend-ul React…');
    execSync('npm --prefix frontend-client install --include=dev && npm --prefix frontend-client run build', {
        cwd: root,
        stdio: 'inherit'
    });
    console.log('[topclimat] Frontend compilat.');
} catch (err) {
    // Nu oprim instalarea: API-ul pornește oricum, iar /api/health rămâne disponibil.
    console.error('[topclimat] Compilarea frontend-ului a eșuat:', err.message);
}
