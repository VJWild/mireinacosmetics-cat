/* ==========================================================================
   js/core.js — NÚCLEO COMPARTIDO: AXIOS CLIENT, TEMAS, PORTADAS SVG Y UTILIDADES
   ========================================================================== */

const AUTH_TOKEN_KEY = 'MI_REINA_ADMIN_TOKEN';

const apiClient = axios.create({
    baseURL: 'api.php',
    withCredentials: true
});

// Envía automáticamente el token en cada petición para que nunca se cierre la sesión sola
apiClient.interceptors.request.use((config) => {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (token) {
        config.headers['X-Mireina-Token'] = token;
    }
    return config;
});

const OFFICIAL_MI_REINA_SEDES = [
    {
        id: 'SEDE-SABANA-GRANDE',
        name: 'SABANA GRANDE',
        city: 'Urb. La Florida',
        phone: '584226777772',
        address: 'Av. Los Jabillos, Edif. Argui, Piso PB, Local C, Urb. La Florida',
        reference: 'Diagonal a la Panadería y Pastelería Gaby Café',
        hours: 'Lun a Sáb 09:30am a 07:30pm | Dom 09:30am a 05:00pm'
    },
    {
        id: 'SEDE-FUERZAS-ARMADAS',
        name: 'AV. FUERZAS ARMADAS',
        city: 'Urb. San José',
        phone: '584226777772',
        address: 'Av. Fuerzas Armadas, esquina Crucecitas a San Román, Edif. Granoral, Piso PB, Local 2, Urb. San José',
        reference: 'Al lado de la Heladería Mega Cream',
        hours: 'Lun a Sáb 08:30am a 06:30pm | Dom 09:00am a 03:00pm'
    },
    {
        id: 'SEDE-BARALT',
        name: 'AV. BARALT',
        city: 'Centro - Plaza Miranda',
        phone: '584226777772',
        address: 'Av. Baralt, Edif. Plaza Miranda, Piso PB, Local 02',
        reference: 'Frente a la Plaza Miranda',
        hours: 'Lun a Sáb 08:00am a 06:00pm | Dom 08:30am a 03:00pm'
    },
    {
        id: 'SEDE-MARRON-1',
        name: 'LA MARRÓN 1',
        city: 'Urb. Catedral',
        phone: '584226777772',
        address: 'Av. Urdaneta, Esquina de Ibarras a Madrices, Edificio Alfa-Beta, Piso PB, Local 03, Urb. Catedral',
        reference: 'Diagonal al Ministerio de Industria y Comercio',
        hours: 'Lun a Sáb 08:30am a 06:30pm'
    },
    {
        id: 'SEDE-MARRON-2',
        name: 'LA MARRÓN 2',
        city: 'Centro - Ibarra a Madrices',
        phone: '584226777772',
        address: 'Esq. De Ibarra a Madrices, Edif. Cine Central, Piso PB, Local 09',
        reference: 'Diagonal a Mango Bajito',
        hours: 'Lun a Sáb 08:30am a 06:30pm'
    },
    {
        id: 'SEDE-PLAZA-VENEZOLANO',
        name: 'PLAZA EL VENEZOLANO',
        city: 'Urb. Catedral',
        phone: '584226777772',
        address: 'Esquina San Jacinto a Dr. Paúl, Local NRO. 35-1, Urb. Catedral',
        reference: 'A dos locales de Roselab',
        hours: 'Lun a Sáb 09:00am a 07:00pm | Dom 09:00am a 03:00pm'
    },
    {
        id: 'SEDE-CASA-BERA',
        name: 'CASA BERA',
        city: 'La Candelaria',
        phone: '584226777772',
        address: 'Esquina de Candilito a Urapal, Edif. Conjunto Residencial Casa Bera, Piso PB, Local PB-005-D',
        reference: 'Frente a la Plaza La Candelaria',
        hours: 'Lun a Sáb 09:00am a 06:30pm'
    },
    {
        id: 'SEDE-PARQUE-CARABOBO',
        name: 'PARQUE CARABOBO',
        city: 'Av. Sur 13',
        phone: '584226777772',
        address: 'Av. Sur 13 Misericordia a Miguelacho, Edif. Jayros, PB Local 2',
        reference: 'Diagonal a la Academia Americana',
        hours: 'Lun a Sáb 09:00am a 07:00pm | Dom 09:00am a 03:30pm'
    },
    {
        id: 'SEDE-URDANETA',
        name: 'AV. URDANETA',
        city: 'Edif. Cervantes',
        phone: '584226777772',
        address: 'Av. Urdaneta, Edif. Cervantes, Piso PB, Local 2-B',
        reference: 'Dos locales antes de Arturos',
        hours: 'Lun a Sáb 08:30am a 06:30pm'
    }
];

const MireinaCore = {
    inferCategoryFromTitle(title) {
        const t = String(title || '').toUpperCase();
        if (/PLANCHA|PLANCHGA|RIZADOR|RIZADIRA|ONDULADOR|TENAZA|WAFLERA/.test(t)) return 'Planchas y Rizadores';
        if (/SECADOR|CEPILLO DE AIRE|CEPILLO SECADOR|DIFUSOR/.test(t)) return 'Secadores y Cepillos';
        if (/MAQUINA|MÁQUINA|PATILLERA|AFEITADORA|SHAVER|TRIMMER|KEMEI|WAHL|VGR|HOJILLA|TIJERA|BARBER|AFTER SHAVE|MINOXIDIL/.test(t)) return 'Barbería y Máquinas';
        if (/CIRUGIA|CIRUGÍA|KERATINA|BOTOX|ALISADO|CERA FRIA|LISS|REPOLARIX|AMPOLLA|TRATAMIENTO|DESRRIZ|PASO 3|NUTRA PLEX/.test(t)) return 'Alisados y Tratamientos';
        if (/SHAMPOO|SHAMPO|CHAMPU|ACONDICIONADOR|MASCARILLA|HAIR MASK|BAÑO DE CREMA|MATIZADOR|SALERM 21|PROKPIL|INVERTIDA/.test(t)) return 'Shampoo y Cuidado Capilar';
        if (/TINTE|DECOLORANTE|OXIDANTE|AGUA OXIGENADA|PEROXIDO|PERÓXIDO|COLOR|BIGEN|VIBRANT ROUGE/.test(t)) return 'Coloración y Tintes';
        if (/ACEITE|SERUM|SPRAY|TERMOPROTECTOR|TERMOPOTECTOR|PROTECTOR TERMICO|CERA|GEL|GOTAS|SILICON|LOCION|TÓNICO|TONICO|CREMA DE PEINAR|CREMA PARA PEINAR|CURL|RIZOS|CRESPOS|LACA|FRIZZ|PERFUME CAPILAR|15 EN 1|10 EL 1/.test(t)) return 'Finalizadores y Styling';
        if (/LAMPARA|LÁMPARA|UÑAS|DRILL|DREMEL|ACRILICO|ESMALTE|CERA DEPIL|CALENTADOR|DEPILADORA|BAÑERA PARA PIES|FACIAL|PESTAÑAS|CORPORAL/.test(t)) return 'Estética, Uñas y Spa';
        return 'Equipos y Accesorios de Salón';
    },

    generateStudioSvgForProduct(name, sku, category, angleLabel = '') {
        const cleanTitle = String(name || 'Producto').replace(/[<>&"']/g, '');
        const line1 = cleanTitle.slice(0, 26);
        const line2 = cleanTitle.slice(26, 54);
        const extraTag = angleLabel ? ` • ${angleLabel}` : '';

        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600">
        <defs>
          <linearGradient id="mrGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#09090d" />
            <stop offset="55%" stop-color="#1a0912" />
            <stop offset="100%" stop-color="#f50b4c" />
          </linearGradient>
        </defs>
        <rect width="600" height="600" rx="36" fill="url(#mrGrad)" />
        <circle cx="500" cy="100" r="140" fill="#f50b4c" fill-opacity="0.16" />
        <circle cx="100" cy="500" r="170" fill="#ffffff" fill-opacity="0.04" />
        <rect x="48" y="48" width="250" height="38" rx="19" fill="#f50b4c" />
        <text x="68" y="72" fill="#ffffff" font-family="monospace" font-size="14" font-weight="bold">SKU #${sku}${extraTag}</text>
        <circle cx="515" cy="67" r="26" fill="#09090d" stroke="#f50b4c" stroke-width="2.5" />
        <text x="515" y="74" text-anchor="middle" fill="#f50b4c" font-family="Georgia, serif" font-size="16" font-weight="bold">M/R</text>
        <rect x="55" y="155" width="490" height="265" rx="28" fill="#09090d" fill-opacity="0.72" stroke="#f50b4c" stroke-opacity="0.45" stroke-width="1.5" />
        <text x="300" y="235" text-anchor="middle" fill="#ff4d7e" font-family="sans-serif" font-size="13" font-weight="bold" letter-spacing="3">MI REINA COSMETICS</text>
        <text x="300" y="290" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="22" font-weight="bold">${line1}</text>
        <text x="300" y="326" text-anchor="middle" fill="#f1f5f9" font-family="sans-serif" font-size="18" font-weight="600">${line2}</text>
        <text x="300" y="525" text-anchor="middle" fill="#ffffff" fill-opacity="0.8" font-family="sans-serif" font-size="13">${category}</text>
      </svg>`;

        return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
    },

    applyTheme(surfacePreset = 'rose', accentHex = '#f50b4c') {
        const root = document.documentElement;
        const presets = {
            rose: { base: '#f6eef1', card: '#faf4f6', text: '#0f0f14', muted: '#6e5a63', light: '#ffffff', dark: '#dfd0d6', border: 'rgba(255,255,255,0.78)' },
            pearl: { base: '#eef1f6', card: '#f3f5f9', text: '#111827', muted: '#64748b', light: '#ffffff', dark: '#d1d9e6', border: 'rgba(255,255,255,0.7)' },
            alabaster: { base: '#f4f1ea', card: '#f8f6f0', text: '#1c1917', muted: '#78716c', light: '#ffffff', dark: '#dcd6c8', border: 'rgba(255,255,255,0.75)' },
            obsidian: { base: '#121217', card: '#181820', text: '#f8fafc', muted: '#a1a1aa', light: '#1d1d26', dark: '#09090c', border: 'rgba(245,11,76,0.22)' }
        };
        const p = presets[surfacePreset] || presets.rose;
        root.style.setProperty('--bg-base', p.base);
        root.style.setProperty('--bg-surface', p.base);
        root.style.setProperty('--bg-card', p.card);
        root.style.setProperty('--text-main', p.text);
        root.style.setProperty('--text-muted', p.muted);
        root.style.setProperty('--shadow-light', p.light);
        root.style.setProperty('--shadow-dark', p.dark);
        root.style.setProperty('--border-subtle', p.border);

        const hex = accentHex || '#f50b4c';
        const r = parseInt(hex.slice(1, 3), 16) || 245;
        const g = parseInt(hex.slice(3, 5), 16) || 11;
        const b = parseInt(hex.slice(5, 7), 16) || 76;
        root.style.setProperty('--accent', hex);
        root.style.setProperty('--accent-rgb', `${r}, ${g}, ${b}`);
    },

    showToast(message, type = 'info') {
        const container = document.getElementById('toastContainer');
        if (!container) return;
        const toast = document.createElement('div');
        const colors = {
            success: 'border-emerald-500 text-emerald-600',
            warning: 'border-amber-500 text-amber-600',
            info: 'border-[#f50b4c] text-accent'
        };
        toast.className = `neu-card px-4 py-3 text-xs font-bold border-l-4 ${colors[type] || colors.info} animate-modal pointer-events-auto shadow-lg`;
        toast.textContent = message;
        container.appendChild(toast);
        setTimeout(() => toast.remove(), 3400);
    },

    escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }
};

// Alias para compatibilidad entre todos los módulos
const MRCore = MireinaCore;