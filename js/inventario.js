/* js/inventario.js — Gestión Multi-Sede + Lectura Automática de Columna "Imágenes" en Excel */
const invApp = {
    state: {
        currentUser: null,
        brand: {},
        sedes: [],
        products: [],
        users: [],
        editorPhotos: [],
        editorSedes: [],
        editorAvailable: true,
        pendingBulkRows: [],
        visibleLimit: 50
    },

    async init() {
        this.ensureUrlInputInModal();
        await this.reloadData();
    },

    /* Agrega un campo opcional en el modal de producto para pegar/cambiar links de fotos manualmente */
    ensureUrlInputInModal() {
        const statusEl = document.getElementById('webpUploadStatus');
        if (!statusEl || document.getElementById('manualPhotoUrlBar')) return;

        const bar = document.createElement('div');
        bar.id = 'manualPhotoUrlBar';
        bar.className = 'flex items-center gap-2 pt-1';
        bar.innerHTML = `
            <input
                id="manualPhotoUrlInput"
                type="url"
                placeholder="O pega aquí un enlace directo de imagen (https://i.postimg.cc/...)"
                class="neu-inset flex-1 px-3 py-2 text-xs font-mono"
            />
            <button
                type="button"
                onclick="invApp.addPhotoFromUrl()"
                class="neu-btn px-3 py-2 text-xs font-bold text-accent shrink-0"
            >
                + Añadir Link
            </button>
        `;
        statusEl.parentNode.insertBefore(bar, statusEl);
    },

    addPhotoFromUrl() {
        const input = document.getElementById('manualPhotoUrlInput');
        if (!input) return;
        const url = input.value.trim();
        if (!/^https?:\/\/.+/i.test(url)) {
            MireinaCore.showToast('Ingresa un enlace válido que comience con http:// o https://', 'warning');
            return;
        }
        this.state.editorPhotos.push(url);
        input.value = '';
        this.renderEditorPhotos();
        MireinaCore.showToast('Imagen por enlace añadida. Recuerda pulsar Guardar Producto.', 'success');
    },

    async reloadData() {
        try {
            const { data } = await apiClient.get('?action=bootstrap');
            if (!data.currentUser) {
                window.location.href = 'login.html';
                return;
            }
            this.state.currentUser = data.currentUser;
            this.state.brand = data.brand || {};
            this.state.sedes = data.sedes || [];
            this.state.products = data.products || [];
            this.state.users = data.users || [];

            MireinaCore.applyTheme(this.state.brand.surface, this.state.brand.accent);
            this.renderAll();
        } catch (err) {
            MireinaCore.showToast('Error conectando con api.php y la base de datos.', 'warning');
        }
    },

    isProductActive(p) {
        return Boolean(p.isAvailable) && Array.isArray(p.sedes) && p.sedes.length > 0;
    },

    renderAll() {
        document.getElementById('adminUserBadge').textContent = `${this.state.currentUser.fullName} (@${this.state.currentUser.username})`;
        document.getElementById('tabCountProducts').textContent = String(this.state.products.length);
        document.getElementById('tabCountSedes').textContent = String(this.state.sedes.length);
        document.getElementById('tabCountUsers').textContent = String(this.state.users.length);

        const total = this.state.products.length;
        const avail = this.state.products.filter(p => this.isProductActive(p)).length;
        const out = total - avail;
        const withPhotos = this.state.products.filter(p => p.photos && p.photos.length > 0).length;

        document.getElementById('adminKpiGrid').innerHTML = `
            <div class="neu-card p-4"><span class="text-[11px] font-mono uppercase opacity-65">Productos Únicos (SKU)</span><p class="text-2xl font-extrabold font-mono mt-1">${total}</p></div>
            <div class="neu-card p-4"><span class="text-[11px] font-mono uppercase text-emerald-600 font-bold">Disponibles (Switch ON)</span><p class="text-2xl font-extrabold font-mono text-emerald-600 mt-1">${avail}</p></div>
            <div class="neu-card p-4"><span class="text-[11px] font-mono uppercase text-rose-600 font-bold">Agotados (Switch OFF)</span><p class="text-2xl font-extrabold font-mono text-rose-600 mt-1">${out}</p></div>
            <div class="neu-card p-4"><span class="text-[11px] font-mono uppercase text-accent font-bold">Con Fotos Activas</span><p class="text-2xl font-extrabold font-mono text-accent mt-1">${withPhotos}</p></div>
        `;

        const cats = Array.from(new Set(this.state.products.map(p => p.category))).sort();
        const catFilter = document.getElementById('adminCategoryFilter');
        const currentCat = catFilter.value || 'all';
        catFilter.innerHTML = `<option value="all">Categoría: Todas</option>` +
            cats.map(c => `<option value="${MireinaCore.escapeHtml(c)}" ${currentCat === c ? 'selected' : ''}>${MireinaCore.escapeHtml(c)}</option>`).join('');

        const sedeFilter = document.getElementById('adminSedeFilter');
        const currentSede = sedeFilter.value || 'all';
        sedeFilter.innerHTML = `<option value="all">Sede: Todas las Sedes (${this.state.sedes.length})</option>` +
            this.state.sedes.map(s => `<option value="${s.id}" ${currentSede === s.id ? 'selected' : ''}>Disponibles en: ${MireinaCore.escapeHtml(s.name)}</option>`).join('');

        const bulkSedeSelect = document.getElementById('bulkTargetSede');
        const currentBulkSede = bulkSedeSelect.value || (this.state.sedes[0]?.id || 'ALL');
        bulkSedeSelect.innerHTML =
            this.state.sedes.map(s => `<option value="${s.id}" ${currentBulkSede === s.id ? 'selected' : ''}>Sede: ${MireinaCore.escapeHtml(s.name)} (${MireinaCore.escapeHtml(s.city)})</option>`).join('') +
            `<option value="ALL" ${currentBulkSede === 'ALL' ? 'selected' : ''}>Todas las Sedes (Aplicar a las 9 Sedes)</option>`;

        document.getElementById('setBrandName').value = this.state.brand.name || '';
        document.getElementById('setBrandSubtitle').value = this.state.brand.subtitle || '';
        document.getElementById('setHeroTitle').value = this.state.brand.heroTitle || '';
        document.getElementById('setSurfacePreset').value = this.state.brand.surface || 'rose';
        document.getElementById('setAccentColor').value = this.state.brand.accent || '#f50b4c';

        this.renderProductsList();
        this.renderSedesGrid();
        this.renderUsersGrid();
        lucide.createIcons();
    },

    switchTab(tab) {
        ['products', 'bulk', 'sedes', 'users', 'settings'].forEach(t => {
            const cap = t.charAt(0).toUpperCase() + t.slice(1);
            document.getElementById('section' + cap).classList.toggle('hidden', t !== tab);
            document.getElementById('tabBtn' + cap).className = t === tab
                ? 'px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 neu-btn-accent'
                : 'px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 opacity-75';
        });
    },

    resetLimitAndRender() {
        this.state.visibleLimit = 50;
        this.renderProductsList();
    },

    renderProductsList() {
        const q = (document.getElementById('adminSearchInput')?.value || '').trim().toLowerCase();
        const sedeId = document.getElementById('adminSedeFilter')?.value || 'all';
        const cat = document.getElementById('adminCategoryFilter')?.value || 'all';
        const status = document.getElementById('adminStatusFilter')?.value || 'all';

        const filtered = this.state.products.filter(p => {
            const active = this.isProductActive(p);
            if (cat !== 'all' && p.category !== cat) return false;
            if (sedeId !== 'all' && (!Array.isArray(p.sedes) || !p.sedes.includes(sedeId))) return false;
            if (status === 'available' && !active) return false;
            if (status === 'out' && active) return false;
            if (q && !`${p.name} ${p.sku} ${p.category}`.toLowerCase().includes(q)) return false;
            return true;
        });

        const visible = filtered.slice(0, this.state.visibleLimit);
        let html = visible.map(p => {
            const cover = (p.photos && p.photos.length) ? p.photos[0] : MireinaCore.generateStudioSvgForProduct(p.name, p.sku, p.category);
            const isOn = Boolean(p.isAvailable);
            const prodSedes = Array.isArray(p.sedes) ? p.sedes : [];

            const sedeChipsHtml = this.state.sedes.map(s => {
                const hasSede = prodSedes.includes(s.id);
                return `
                    <button
                        type="button"
                        onclick="invApp.toggleProductSede(${p.id}, '${s.id}')"
                        class="sede-chip ${hasSede ? 'active' : ''}"
                        title="${hasSede ? 'Disponible en ' + s.name + ' (Clic para quitar)' : 'No disponible en ' + s.name + ' (Clic para activar)'}"
                    >
                        ${hasSede ? '✓ ' : ''}${MireinaCore.escapeHtml(s.name)}
                    </button>
                `;
            }).join('');

            return `
                <div class="neu-card p-4 flex flex-col gap-3.5">
                    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div class="flex items-center gap-3.5 min-w-0">
                            <img src="${cover}" loading="lazy" class="w-14 h-14 rounded-xl object-cover shrink-0 bg-white/40" />
                            <div class="min-w-0">
                                <div class="flex flex-wrap items-center gap-2">
                                    <span class="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-[#09090d] text-white">SKU #${MireinaCore.escapeHtml(p.sku)}</span>
                                    <span class="text-xs font-mono text-accent font-semibold">${MireinaCore.escapeHtml(p.category)}</span>
                                    <span class="text-[11px] font-mono opacity-65">(${(p.photos || []).length} foto${(p.photos || []).length === 1 ? '' : 's'})</span>
                                </div>
                                <h4 class="font-bold text-sm truncate mt-0.5">${MireinaCore.escapeHtml(p.name)}</h4>
                            </div>
                        </div>

                        <div class="flex flex-wrap items-center gap-3 shrink-0">
                            <div class="neu-inset px-3.5 py-1.5 rounded-xl text-right">
                                <span class="text-[10px] font-mono uppercase opacity-60 block">Precio Oficial</span>
                                <span class="font-mono font-extrabold text-sm text-accent">$${Number(p.price).toFixed(2)}</span>
                            </div>

                            <!-- Switch estilo Apple Disponible / Agotado -->
                            <div class="neu-inset px-3.5 py-1.5 rounded-xl flex items-center gap-3">
                                <div class="text-right">
                                    <span class="text-[10px] font-mono uppercase opacity-60 block">Catálogo</span>
                                    <span class="font-mono font-bold text-xs ${isOn ? 'text-emerald-600' : 'text-rose-600'}">
                                        ${isOn ? 'Disponible' : 'Agotado'}
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    onclick="invApp.toggleAvailability(${p.id})"
                                    class="apple-switch ${isOn ? 'is-on' : ''}"
                                    title="Cambiar entre Disponible y Agotado"
                                >
                                    <span class="apple-switch-knob"></span>
                                </button>
                            </div>

                            <button onclick="invApp.openProductModal(${p.id})" class="neu-btn px-3 py-2 text-xs font-bold text-accent flex items-center gap-1.5">
                                <i data-lucide="edit-3" class="w-3.5 h-3.5"></i>
                                <span>Editar / Fotos</span>
                            </button>
                            <button onclick="invApp.deleteProduct(${p.id})" class="neu-btn p-2 text-rose-600" title="Eliminar"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
                        </div>
                    </div>

                    <!-- Barra rápida de Sedes donde está disponible el producto -->
                    <div class="pt-2.5 border-t border-slate-300/30 flex flex-wrap items-center justify-between gap-2">
                        <div class="flex flex-wrap items-center gap-1.5">
                            <span class="text-[10px] font-mono uppercase opacity-65 mr-1 flex items-center gap-1">
                                <i data-lucide="map-pin" class="w-3 h-3 text-accent"></i>
                                Sedes (${prodSedes.length}/${this.state.sedes.length}):
                            </span>
                            ${sedeChipsHtml}
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        if (filtered.length > this.state.visibleLimit) {
            html += `
                <div class="pt-3 flex justify-center">
                    <button onclick="invApp.loadMoreAdminProducts()" class="neu-btn px-6 py-2.5 text-xs font-bold text-accent">
                        Mostrar más productos (${filtered.length - this.state.visibleLimit} restantes)
                    </button>
                </div>
            `;
        }

        document.getElementById('adminProductsList').innerHTML = html;
        lucide.createIcons();
    },

    loadMoreAdminProducts() {
        this.state.visibleLimit += 50;
        this.renderProductsList();
    },

    async toggleAvailability(id) {
        const prod = this.state.products.find(p => Number(p.id) === Number(id));
        if (!prod) return;
        prod.isAvailable = !prod.isAvailable;

        if (prod.isAvailable && (!Array.isArray(prod.sedes) || prod.sedes.length === 0)) {
            prod.sedes = this.state.sedes.map(s => s.id);
            await apiClient.post('?action=save_product', {
                id: prod.id,
                sku: prod.sku,
                name: prod.name,
                price: prod.price,
                isAvailable: true,
                category: prod.category,
                description: prod.description || '',
                photos: prod.photos || [],
                sedes: prod.sedes
            });
        } else {
            await apiClient.post('?action=toggle_availability', { id: prod.id, isAvailable: prod.isAvailable });
        }

        this.renderAll();
    },

    async toggleProductSede(productId, sedeId) {
        const prod = this.state.products.find(p => Number(p.id) === Number(productId));
        if (!prod) return;
        if (!Array.isArray(prod.sedes)) prod.sedes = [];

        const exists = prod.sedes.includes(sedeId);
        if (exists) {
            prod.sedes = prod.sedes.filter(id => id !== sedeId);
        } else {
            prod.sedes.push(sedeId);
            prod.isAvailable = true;
        }

        this.renderAll();
        await apiClient.post('?action=toggle_product_sede', {
            productId: prod.id,
            sedeId,
            active: !exists
        });
    },

    async deleteProduct(id) {
        await apiClient.post('?action=delete_product', { id });
        await this.reloadData();
        MireinaCore.showToast('Producto eliminado.', 'info');
    },

    /* ========================================================================
       MODAL CREAR / EDITAR PRODUCTO + SELECCIÓN DE SEDES + SUBIDA .WEBP / URL
       ======================================================================== */
    openProductModal(id = null) {
        this.ensureUrlInputInModal();
        const p = id ? this.state.products.find(x => Number(x.id) === Number(id)) : null;
        document.getElementById('productModalTitle').textContent = p ? `Editar SKU #${p.sku}` : 'Nuevo Producto';
        document.getElementById('prodEditId').value = p ? p.id : '';
        document.getElementById('prodEditName').value = p ? p.name : '';
        document.getElementById('prodEditSku').value = p ? p.sku : '';
        document.getElementById('prodEditPrice').value = p ? p.price : '';
        document.getElementById('prodEditCategory').value = p ? p.category : '';
        document.getElementById('prodEditDescription').value = p ? (p.description || '') : '';

        this.state.editorAvailable = p ? Boolean(p.isAvailable) : true;
        this.state.editorSedes = p && Array.isArray(p.sedes) ? [...p.sedes] : this.state.sedes.map(s => s.id);
        this.state.editorPhotos = p && Array.isArray(p.photos) ? [...p.photos] : [];

        this.renderModalSwitchState();
        this.renderModalSedesChips();
        document.getElementById('webpUploadStatus').classList.add('hidden');
        this.renderEditorPhotos();
        document.getElementById('productEditorModal').classList.remove('hidden');
        lucide.createIcons();
    },

    toggleModalSwitch() {
        this.state.editorAvailable = !this.state.editorAvailable;
        this.renderModalSwitchState();
    },

    renderModalSwitchState() {
        const btn = document.getElementById('prodModalSwitchBtn');
        const lbl = document.getElementById('prodModalSwitchLabel');
        if (!btn || !lbl) return;
        btn.classList.toggle('is-on', this.state.editorAvailable);
        lbl.textContent = this.state.editorAvailable ? 'Disponible' : 'Agotado';
        lbl.className = `text-xs font-mono font-bold ${this.state.editorAvailable ? 'text-emerald-600' : 'text-rose-600'}`;
    },

    renderModalSedesChips() {
        const container = document.getElementById('prodEditSedesCheckboxes');
        if (!container) return;
        container.innerHTML = this.state.sedes.map(s => {
            const active = this.state.editorSedes.includes(s.id);
            return `
                <button
                    type="button"
                    onclick="invApp.toggleModalSedeChip('${s.id}')"
                    class="sede-chip ${active ? 'active' : ''} py-1.5 px-3 text-xs"
                >
                    ${active ? '✓ ' : ''}${MireinaCore.escapeHtml(s.name)}
                </button>
            `;
        }).join('');
    },

    toggleModalSedeChip(sedeId) {
        if (this.state.editorSedes.includes(sedeId)) {
            this.state.editorSedes = this.state.editorSedes.filter(id => id !== sedeId);
        } else {
            this.state.editorSedes.push(sedeId);
        }
        this.renderModalSedesChips();
    },

    setAllModalSedes(selectAll) {
        this.state.editorSedes = selectAll ? this.state.sedes.map(s => s.id) : [];
        this.renderModalSedesChips();
    },

    closeProductModal() {
        document.getElementById('productEditorModal').classList.add('hidden');
    },

    renderEditorPhotos() {
        const grid = document.getElementById('prodEditPhotosGrid');
        if (!this.state.editorPhotos.length) {
            grid.innerHTML = `<p class="col-span-full text-xs opacity-65">Sin fotos aún. Sube archivos JPG, PNG, HEIC o pega un link arriba.</p>`;
            return;
        }
        grid.innerHTML = this.state.editorPhotos.map((url, idx) => {
            const isExternal = /^https?:\/\//i.test(url);
            return `
                <div class="neu-card p-2">
                    <div class="relative">
                        <img src="${MireinaCore.escapeHtml(url)}" class="w-full h-24 object-cover rounded-xl bg-white/40" />
                        <span class="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-[#09090d]/80 text-white">
                            ${isExternal ? 'URL' : 'WEBP'}
                        </span>
                    </div>
                    <div class="flex justify-between mt-1.5 text-[10px] font-mono">
                        <button type="button" onclick="invApp.makePhotoCover(${idx})" class="${idx === 0 ? 'text-accent font-bold' : ''}">${idx === 0 ? '★ Portada' : 'Portada'}</button>
                        <button type="button" onclick="invApp.removePhoto(${idx})" class="text-rose-600 font-bold">Quitar</button>
                    </div>
                </div>
            `;
        }).join('');
    },

    makePhotoCover(idx) {
        const [item] = this.state.editorPhotos.splice(idx, 1);
        this.state.editorPhotos.unshift(item);
        this.renderEditorPhotos();
    },

    removePhoto(idx) {
        this.state.editorPhotos.splice(idx, 1);
        this.renderEditorPhotos();
    },

    async handleProductPhotosUpload(e) {
        const files = Array.from(e.target.files || []);
        if (!files.length) return;

        const sku = document.getElementById('prodEditSku').value.trim() || 'temp';
        const statusEl = document.getElementById('webpUploadStatus');
        statusEl.classList.remove('hidden');
        statusEl.textContent = `Comprimiendo ${files.length} foto(s) a .WEBP y subiendo al servidor...`;

        const formData = new FormData();
        formData.append('sku', sku);

        for (const file of files) {
            const webpBlob = await this.convertFileToWebpBlob(file);
            formData.append('photos[]', webpBlob, `${sku}.webp`);
        }

        try {
            const { data } = await apiClient.post('?action=upload_photos', formData);
            if (data.ok && Array.isArray(data.urls)) {
                // Si el usuario sube fotos nuevas desde su PC/teléfono, las colocamos al inicio como portada
                this.state.editorPhotos.unshift(...data.urls);
                statusEl.textContent = `✓ ${data.urls.length} foto(s) guardadas en formato .WEBP en /uploads/products/${sku}/`;
                this.renderEditorPhotos();
            }
        } catch (err) {
            statusEl.textContent = 'Error al subir las fotos al servidor.';
        }
        e.target.value = '';
    },

    async convertFileToWebpBlob(file) {
        let sourceBlob = file;
        const isHeic = /\.heic$|\.heif$/i.test(file.name) || file.type === 'image/heic' || file.type === 'image/heif';
        if (isHeic && window.heic2any) {
            const converted = await window.heic2any({ blob: file, toType: 'image/jpeg', quality: 0.85 });
            sourceBlob = Array.isArray(converted) ? converted[0] : converted;
        }

        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
                const img = new Image();
                img.onload = () => {
                    const maxDim = 1000;
                    let { width, height } = img;
                    if (width > maxDim || height > maxDim) {
                        if (width > height) {
                            height = Math.round((height * maxDim) / width);
                            width = maxDim;
                        } else {
                            width = Math.round((width * maxDim) / height);
                            height = maxDim;
                        }
                    }
                    const canvas = document.createElement('canvas');
                    canvas.width = width;
                    canvas.height = height;
                    canvas.getContext('2d').drawImage(img, 0, 0, width, height);
                    canvas.toBlob((blob) => resolve(blob), 'image/webp', 0.82);
                };
                img.onerror = reject;
                img.src = reader.result;
            };
            reader.onerror = reject;
            reader.readAsDataURL(sourceBlob);
        });
    },

    async saveProduct(e) {
        e.preventDefault();
        const name = document.getElementById('prodEditName').value.trim();
        const sku = document.getElementById('prodEditSku').value.trim();
        const payload = {
            id: document.getElementById('prodEditId').value || null,
            name,
            sku,
            price: Number(document.getElementById('prodEditPrice').value) || 0,
            isAvailable: this.state.editorAvailable,
            category: document.getElementById('prodEditCategory').value.trim() || MireinaCore.inferCategoryFromTitle(name),
            description: document.getElementById('prodEditDescription').value.trim(),
            sedes: this.state.editorSedes,
            photos: this.state.editorPhotos
        };

        await apiClient.post('?action=save_product', payload);
        this.closeProductModal();
        await this.reloadData();
        MireinaCore.showToast(`Producto SKU #${sku} actualizado correctamente.`, 'success');
    },

    /* ========================================================================
       CARGA MASIVA DE EXCEL (CON COLUMNA "IMÁGENES" EN COLUMNA D / ÍNDICE 3)
       ======================================================================== */
    handleExcelFile(e) {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (evt) => {
            const wb = XLSX.read(new Uint8Array(evt.target.result), { type: 'array' });
            const sheetName = wb.SheetNames.includes('Productos') ? 'Productos' : wb.SheetNames[0];
            const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: '' });

            const parsed = [];
            let withImagesCount = 0;

            for (let i = 0; i < rows.length; i++) {
                const r = rows[i];
                const title = String(r[0] ?? '').trim();
                const sku = String(r[1] ?? '').trim();
                if (!title || !sku || /^(obligatorio|no editable|título de la publicación|inventario)/i.test(title)) continue;
                if (/^(obligatorio|no editable|sku)$/i.test(sku)) continue;

                const stock = Math.max(0, parseInt(String(r[2] ?? '0').replace(/[^\d-]/g, ''), 10) || 0);

                // Columna D (índice 3): Imágenes (extrae 1 o varias URLs limpiando espacios al final)
                const rawImagesCell = String(r[3] ?? '').trim();
                const extractedUrls = (rawImagesCell.match(/https?:\/\/[^\s,;"'<>]+/gi) || [])
                    .map(u => u.trim())
                    .filter(Boolean);

                if (extractedUrls.length > 0) {
                    withImagesCount++;
                }

                // Columna E (índice 4): Precio (USD)
                const price = parseFloat(String(r[4] ?? '0').replace(',', '.').replace(/[^\d.]/g, '')) || 0;

                parsed.push({
                    sku,
                    name: title,
                    stock,
                    price: Number(price.toFixed(2)),
                    category: MireinaCore.inferCategoryFromTitle(title),
                    photos: extractedUrls
                });
            }

            this.state.pendingBulkRows = parsed;
            const targetSedeId = document.getElementById('bulkTargetSede').value;
            const sedeObj = this.state.sedes.find(s => s.id === targetSedeId);
            const sedeLabel = sedeObj ? sedeObj.name : 'Todas las Sedes';

            document.getElementById('bulkPreviewContainer').classList.remove('hidden');
            document.getElementById('bulkPreviewTitle').textContent = `Archivo leído: ${file.name} → Destino: ${sedeLabel}`;
            document.getElementById('bulkPreviewStats').textContent =
                `${parsed.length} SKUs leídos • ${parsed.filter(x => x.stock > 0).length} disponibles en ${sedeLabel} • ${withImagesCount} productos con foto detectada.`;
        };
        reader.readAsArrayBuffer(file);
        e.target.value = '';
    },

    async confirmBulkSync() {
        if (!this.state.pendingBulkRows.length) return;
        const btn = document.getElementById('btnConfirmBulk');
        btn.disabled = true;
        try {
            const targetSede = document.getElementById('bulkTargetSede').value;
            const { data } = await apiClient.post('?action=bulk_sync', {
                items: this.state.pendingBulkRows,
                mode: document.getElementById('bulkSyncMode').value,
                targetSede
            });
            if (data.ok) {
                document.getElementById('bulkPreviewContainer').classList.add('hidden');
                this.state.pendingBulkRows = [];
                await this.reloadData();
                this.switchTab('products');
                MireinaCore.showToast(`¡Inventario e imágenes sincronizados (${data.count} SKUs)!`, 'success');
            }
        } catch (err) {
            MireinaCore.showToast(err.response?.data?.message || 'Error al sincronizar el inventario.', 'warning');
        } finally {
            btn.disabled = false;
        }
    },

    exportExcel() {
        const aoa = [
            ['Inventario / Edición rápida', '', '', '', ''],
            ['Título de la publicación', 'SKU', 'Stock', 'Imágenes', 'Precio (USD)'],
            ['', '', 'Obligatorio', 'Obligatorio', 'Obligatorio'],
            ['No editable', 'No editable', 'Solo números enteros (ej.: 10).', 'Imágenes de los productos', 'Solo números.']
        ];
        this.state.products.forEach(p => {
            const imgString = Array.isArray(p.photos) && p.photos.length ? p.photos.join(', ') : '';
            aoa.push([p.name, p.sku, this.isProductActive(p) ? 1 : 0, imgString, p.price]);
        });
        const ws = XLSX.utils.aoa_to_sheet(aoa);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Productos');
        XLSX.writeFile(wb, `Carga Masiva-Catalogo.xlsx`);
    },

    renderSedesGrid() {
        document.getElementById('adminSedesGrid').innerHTML = this.state.sedes.map(s => {
            const countInSede = this.state.products.filter(p => Boolean(p.isAvailable) && Array.isArray(p.sedes) && p.sedes.includes(s.id)).length;
            return `
                <div class="reina-sede-banner p-5 flex flex-col justify-between gap-3">
                    <div>
                        <div class="flex justify-between items-center">
                            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-mono bg-[#09090d] text-white font-bold">${MireinaCore.escapeHtml(s.city)}</span>
                            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-mono bg-white text-[#09090d] font-extrabold">${countInSede} productos activos</span>
                        </div>
                        <h4 class="font-display text-2xl font-bold uppercase text-[#09090d] mt-1.5">${MireinaCore.escapeHtml(s.name)}</h4>
                        <div class="reina-black-box p-3 text-xs space-y-1 mt-2">
                            <p>${MireinaCore.escapeHtml(s.address)}</p>
                            ${s.reference ? `<p class="text-[#ff4d7e] font-semibold">Ref: ${MireinaCore.escapeHtml(s.reference)}</p>` : ''}
                            <p class="text-zinc-400 font-mono text-[11px] pt-1">${MireinaCore.escapeHtml(s.hours)} • +${MireinaCore.escapeHtml(s.phone)}</p>
                        </div>
                    </div>
                    <div class="flex flex-wrap gap-2 pt-1">
                        <button onclick="invApp.openSedeModal('${s.id}')" class="neu-btn-dark px-3 py-1.5 text-xs font-bold">Editar Sede</button>
                        <button onclick="invApp.copyShareCatalogLink('${s.id}')" class="neu-btn px-3 py-1.5 text-xs font-bold text-[#09090d] flex items-center gap-1">
                            <i data-lucide="share-2" class="w-3.5 h-3.5"></i>
                            <span>Copiar Link Catálogo</span>
                        </button>
                    </div>
                </div>
            `;
        }).join('');
    },

    copyShareCatalogLink(sedeId) {
        const base = window.location.href.replace(/inventario\.html.*$/, 'catalogo.html');
        const finalUrl = sedeId && sedeId !== 'ALL' ? `${base}?sede=${encodeURIComponent(sedeId)}` : base;
        navigator.clipboard?.writeText(finalUrl);
        MireinaCore.showToast(`Enlace copiado: ${finalUrl}`, 'success');
    },

    openSedeModal(id = null) {
        const s = id ? this.state.sedes.find(x => x.id === id) : null;
        document.getElementById('sedeEditId').value = s ? s.id : '';
        document.getElementById('sedeEditName').value = s ? s.name : '';
        document.getElementById('sedeEditCity').value = s ? s.city : '';
        document.getElementById('sedeEditPhone').value = s ? s.phone : '';
        document.getElementById('sedeEditAddress').value = s ? s.address : '';
        document.getElementById('sedeEditReference').value = s ? s.reference : '';
        document.getElementById('sedeEditHours').value = s ? s.hours : '';
        document.getElementById('sedeEditorModal').classList.remove('hidden');
    },

    async saveSede(e) {
        e.preventDefault();
        await apiClient.post('?action=save_sede', {
            id: document.getElementById('sedeEditId').value,
            name: document.getElementById('sedeEditName').value,
            city: document.getElementById('sedeEditCity').value,
            phone: document.getElementById('sedeEditPhone').value,
            address: document.getElementById('sedeEditAddress').value,
            reference: document.getElementById('sedeEditReference').value,
            hours: document.getElementById('sedeEditHours').value
        });
        document.getElementById('sedeEditorModal').classList.add('hidden');
        await this.reloadData();
        MireinaCore.showToast('Sede actualizada.', 'success');
    },

    renderUsersGrid() {
        document.getElementById('adminUsersGrid').innerHTML = this.state.users.map(u => `
            <div class="neu-card p-5 flex items-center justify-between">
                <div>
                    <span class="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-accent-soft text-accent font-bold">${MireinaCore.escapeHtml(u.role)}</span>
                    <h4 class="font-bold text-sm mt-1">${MireinaCore.escapeHtml(u.fullName)}</h4>
                    <p class="text-xs font-mono opacity-75">@${MireinaCore.escapeHtml(u.username)}</p>
                </div>
                <button onclick="invApp.openUserModal(${u.id})" class="neu-btn px-3 py-1.5 text-xs font-bold text-accent">Editar</button>
            </div>
        `).join('');
    },

    openUserModal(id = null) {
        const u = id ? this.state.users.find(x => Number(x.id) === Number(id)) : null;
        document.getElementById('userEditId').value = u ? u.id : '';
        document.getElementById('userEditFullName').value = u ? u.fullName : '';
        document.getElementById('userEditUsername').value = u ? u.username : '';
        document.getElementById('userEditPassword').value = '';
        document.getElementById('userEditRole').innerHTML = `<option value="ALL">Super Administrador (Todas las Sedes)</option>` +
            this.state.sedes.map(s => `<option value="${s.id}" ${u && u.role === s.id ? 'selected' : ''}>Encargado: ${MireinaCore.escapeHtml(s.name)}</option>`).join('');
        document.getElementById('userEditorModal').classList.remove('hidden');
    },

    async saveUser(e) {
        e.preventDefault();
        await apiClient.post('?action=save_user', {
            id: document.getElementById('userEditId').value,
            fullName: document.getElementById('userEditFullName').value,
            username: document.getElementById('userEditUsername').value,
            password: document.getElementById('userEditPassword').value,
            role: document.getElementById('userEditRole').value
        });
        document.getElementById('userEditorModal').classList.add('hidden');
        await this.reloadData();
        MireinaCore.showToast('Usuario guardado en la base de datos.', 'success');
    },

    async saveBrandSettings() {
        await apiClient.post('?action=save_settings', {
            name: document.getElementById('setBrandName').value,
            subtitle: document.getElementById('setBrandSubtitle').value,
            heroTitle: document.getElementById('setHeroTitle').value,
            surface: document.getElementById('setSurfacePreset').value,
            accent: document.getElementById('setAccentColor').value
        });
        await this.reloadData();
        MireinaCore.showToast('Apariencia actualizada para todos los clientes.', 'success');
    },

    async logout() {
        try {
            await apiClient.post('?action=logout');
        } catch (e) {}
        localStorage.removeItem('MI_REINA_ADMIN_TOKEN');
        window.location.replace('login.html');
    }
};

window.addEventListener('DOMContentLoaded', () => invApp.init());