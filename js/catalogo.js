const CART_STORAGE_KEY = 'MI_REINA_CLIENT_CART_V1';

const WHATSAPP_SVG_ICON = `<svg viewBox="0 0 24 24" class="w-4 h-4 fill-current shrink-0" aria-hidden="true"><path d="M12.031 2c-5.506 0-9.989 4.478-9.99 9.984a9.964 9.964 0 0 0 1.333 4.993L2 22l5.233-1.237a9.994 9.994 0 0 0 4.779 1.217h.004c5.505 0 9.988-4.478 9.989-9.984 0-2.669-1.037-5.176-2.922-7.062A9.935 9.935 0 0 0 12.031 2Zm5.829 14.12c-.246.693-1.432 1.326-1.988 1.411-.51.078-1.176.111-1.9-.118-.44-.14-1.004-.327-1.727-.639-3.038-1.311-5.021-4.369-5.173-4.571-.151-.202-1.234-1.641-1.234-3.131 0-1.49.781-2.222 1.058-2.525.277-.303.605-.379.806-.379.202 0 .403.002.579.011.186.009.435-.071.681.52.252.606.856 2.095.931 2.247.076.151.126.328.025.53-.101.202-.151.328-.303.505-.151.177-.318.395-.454.53-.151.151-.309.315-.133.618.177.303.784 1.294 1.684 2.096 1.157 1.031 2.132 1.351 2.435 1.502.303.151.479.126.655-.076.177-.202.756-.883.958-1.186.202-.303.403-.252.681-.151.277.101 1.764.832 2.066.984.303.151.504.227.579.353.076.126.076.732-.17 1.425Z"/></svg>`;
const catalogApp = {
    state: {
        brand: {
            name: 'MI REINA COSMETICS',
            subtitle: 'Catálogo Oficial - Pedidos Directos',
            heroTitle: 'Catálogo de Productos - MI REINA COSMETICS',
            surface: 'rose',
            accent: '#f50b4c'
        },
        sedes: [...OFFICIAL_MI_REINA_SEDES],
        products: [],
        selectedSedeId: 'ALL',
        selectedCategory: 'ALL',
        stockFilter: 'all',
        visibleLimit: 24,
        galleryProductId: null,
        galleryPhotoIndex: 0,
        galleryZoomed: false,
        galleryModalQty: 1,
        orderCart: [],
        logoClicks: 0,
        logoTimer: null
    },

    async init() {
        this.loadLocalCart();
        this.setupShortcuts();

        try {
            const { data } = await apiClient.get('?action=bootstrap');
            if (data.brand) this.state.brand = data.brand;
            if (Array.isArray(data.sedes) && data.sedes.length) this.state.sedes = data.sedes;
            if (Array.isArray(data.products)) this.state.products = data.products;
            if (data.currentUser) {
                document.getElementById('adminSessionBar')?.classList.remove('hidden');
            }
        } catch (err) {
            console.warn('Cargando sedes oficiales en modo local:', err);
        }

        const params = new URLSearchParams(window.location.search);
        const sedeParam = params.get('sede');
        if (sedeParam && this.state.sedes.some(s => s.id === sedeParam)) {
            this.state.selectedSedeId = sedeParam;
        }

        MireinaCore.applyTheme(this.state.brand.surface, this.state.brand.accent);
        this.renderAll();
    },

    /* Verifica si el producto está disponible (en general o en la sede seleccionada) */
    isProductAvailableInCurrentView(p) {
        if (!p.isAvailable) return false;
        const prodSedes = Array.isArray(p.sedes) ? p.sedes : [];
        if (this.state.selectedSedeId === 'ALL') {
            return prodSedes.length > 0;
        }
        return prodSedes.includes(this.state.selectedSedeId);
    },

    loadLocalCart() {
        try {
            const saved = localStorage.getItem(CART_STORAGE_KEY);
            if (saved) this.state.orderCart = JSON.parse(saved) || [];
        } catch (e) {
            this.state.orderCart = [];
        }
    },

    saveLocalCart() {
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(this.state.orderCart));
    },

    setupShortcuts() {
        window.addEventListener('keydown', (e) => {
            if (e.altKey && (e.key === 'l' || e.key === 'L')) {
                e.preventDefault();
                window.location.href = 'login.html';
            }
            const modal = document.getElementById('productGalleryModal');
            if (modal && !modal.classList.contains('hidden')) {
                if (e.key === 'ArrowRight') this.stepGalleryPhoto(1);
                if (e.key === 'ArrowLeft') this.stepGalleryPhoto(-1);
                if (e.key === 'Escape') this.closeGalleryModal();
            }
        });
    },

    handleStealthLogoClick() {
        this.state.logoClicks += 1;
        if (this.state.logoTimer) clearTimeout(this.state.logoTimer);
        if (this.state.logoClicks >= 3) {
            this.state.logoClicks = 0;
            window.location.href = 'login.html';
            return;
        }
        this.state.logoTimer = setTimeout(() => { this.state.logoClicks = 0; }, 650);
    },

    renderAll() {
        document.getElementById('brandTitleDisplay').textContent = this.state.brand.name;
        document.getElementById('brandSubtitleDisplay').textContent = this.state.brand.subtitle;
        document.getElementById('catalogHeroTitle').textContent = this.state.brand.heroTitle;
        document.getElementById('footerBrandText').textContent = this.state.brand.name;

        this.renderSedeTabs();
        this.renderCategories();
        this.renderProducts();
        this.renderCartDrawer();
        lucide.createIcons();
    },

    renderSedeTabs() {
        const container = document.getElementById('catalogSedeTabs');
        const infoBar = document.getElementById('activeSedeInfoBar');
        const headerBadge = document.getElementById('activeSedeHeaderBadge');

        let html = `
            <button onclick="catalogApp.selectSede('ALL')" class="${this.state.selectedSedeId === 'ALL' ? 'neu-btn-accent' : 'neu-btn'} px-4 py-2 text-xs sm:text-sm font-bold shrink-0 flex items-center gap-2">
                <i data-lucide="globe" class="w-4 h-4"></i>
                <span>Todas las Sedes (${this.state.sedes.length})</span>
            </button>
        `;

        this.state.sedes.forEach(s => {
            const active = this.state.selectedSedeId === s.id;
            html += `
                <button onclick="catalogApp.selectSede('${s.id}')" class="${active ? 'neu-btn-accent' : 'neu-btn'} px-4 py-2 text-xs sm:text-sm font-bold shrink-0 flex items-center gap-2">
                    <i data-lucide="map-pin" class="w-3.5 h-3.5"></i>
                    <span class="font-display tracking-wide uppercase">${MireinaCore.escapeHtml(s.name)}</span>
                </button>
            `;
        });
        container.innerHTML = html;

        if (this.state.selectedSedeId === 'ALL') {
            infoBar.classList.add('hidden');
            headerBadge.textContent = `${this.state.sedes.length} Sedes Caracas`;
        } else {
            const sede = this.state.sedes.find(s => s.id === this.state.selectedSedeId);
            if (sede) {
                headerBadge.textContent = sede.name;
                infoBar.classList.remove('hidden');
                infoBar.innerHTML = `
                    <div class="reina-sede-banner p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div class="flex items-start sm:items-center gap-4">
                            <div class="w-12 h-12 rounded-full bg-white text-[#f50b4c] flex items-center justify-center shrink-0 shadow-md">
                                <i data-lucide="map-pin" class="w-6 h-6"></i>
                            </div>
                            <div>
                                <span class="text-[11px] font-mono uppercase tracking-widest text-white/90 font-bold block">Sede Seleccionada MI REINA COSMETICS</span>
                                <h4 class="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wide text-[#09090d] leading-none mt-0.5">${MireinaCore.escapeHtml(sede.name)}</h4>
                            </div>
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 max-w-2xl">
                            <div class="reina-black-box p-3 text-xs space-y-1">
                                <p class="font-semibold leading-snug">${MireinaCore.escapeHtml(sede.address)}</p>${sede.reference ? `<p class="text-[#ff4d7e] font-medium">Ref: ${MireinaCore.escapeHtml(sede.reference)}</p>` : ''}
                            </div>
                            <div class="reina-black-box p-3 text-xs flex flex-col justify-between gap-2">
                                <div>
                                    <span class="text-[10px] font-mono uppercase text-zinc-400 block">Horario de Atención</span>
                                    <p class="font-semibold mt-0.5">${MireinaCore.escapeHtml(sede.hours || 'Lun a Sáb')}</p>
                                </div>
                                    <button onclick="catalogApp.openWhatsAppForSede('${sede.id}', 'Hola MI REINA COSMETICS, estoy viendo su catálogo digital de (${MireinaCore.escapeHtml(sede.name)}) y deseo realizar una consulta.')" class="neu-btn-whatsapp py-2 px-3 text-xs font-bold flex items-center justify-center gap-1.5 w-full">
                                        ${WHATSAPP_SVG_ICON}
                                            <span>WhatsApp</span>
                                    </button>
                            </div>
                        </div>
                    </div>
                `;
            }
        }
    },

    selectSede(sedeId) {
        this.state.selectedSedeId = sedeId;
        this.state.visibleLimit = 24;
        this.renderAll();
    },

    getFilteredProducts() {
        const q = (document.getElementById('catalogSearchInput')?.value || '').trim().toLowerCase();
        const sortBy = document.getElementById('catalogSortSelect')?.value || 'available_first';

        const list = this.state.products.filter(p => {
            const availHere = this.isProductAvailableInCurrentView(p);

            // Si el cliente filtra una Sede específica y elige "Disponible", o si queremos mostrar solo los de esa sede
            if (this.state.selectedSedeId !== 'ALL' && this.state.stockFilter !== 'out' && !availHere) {
                return false;
            }
            if (this.state.selectedCategory !== 'ALL' && p.category !== this.state.selectedCategory) return false;
            if (this.state.stockFilter === 'available' && !availHere) return false;
            if (this.state.stockFilter === 'out' && availHere) return false;
            if (q && !`${p.name} ${p.sku} ${p.category} ${p.description || ''}`.toLowerCase().includes(q)) return false;
            return true;
        });

        list.sort((a, b) => {
            if (sortBy === 'available_first') {
                const aAvail = this.isProductAvailableInCurrentView(a) ? 1 : 0;
                const bAvail = this.isProductAvailableInCurrentView(b) ? 1 : 0;
                if (bAvail !== aAvail) return bAvail - aAvail;
                return (Number(b.sku) || 0) - (Number(a.sku) || 0);
            }
            if (sortBy === 'sku_desc') return (Number(b.sku) || 0) - (Number(a.sku) || 0);
            if (sortBy === 'price_asc') return a.price - b.price;
            if (sortBy === 'price_desc') return b.price - a.price;
            if (sortBy === 'name_asc') return a.name.localeCompare(b.name);
            return 0;
        });

        return list;
    },

    renderCategories() {
        const container = document.getElementById('catalogCategoryPills');
        const map = new Map();
        let totalInView = 0;

        this.state.products.forEach(p => {
            if (this.state.selectedSedeId !== 'ALL' && !this.isProductAvailableInCurrentView(p)) return;
            totalInView++;
            const c = p.category || 'General';
            map.set(c, (map.get(c) || 0) + 1);
        });

        let html = `
            <button onclick="catalogApp.selectCategory('ALL')" class="${this.state.selectedCategory === 'ALL' ? 'neu-btn-accent' : 'neu-btn'} px-3.5 py-1.5 text-xs font-bold shrink-0">
                Todas (${totalInView})
            </button>
        `;
        Array.from(map.entries()).forEach(([cat, count]) => {
            const active = this.state.selectedCategory === cat;
            html += `
                <button onclick="catalogApp.selectCategory('${MireinaCore.escapeHtml(cat)}')" class="${active ? 'neu-btn-accent' : 'neu-btn'} px-3.5 py-1.5 text-xs font-semibold shrink-0 whitespace-nowrap">
                    ${MireinaCore.escapeHtml(cat)} <span class="opacity-75 font-mono text-[11px]">(${count})</span>
                </button>
            `;
        });
        container.innerHTML = html;
    },

    selectCategory(cat) {
        this.state.selectedCategory = cat;
        this.state.visibleLimit = 24;
        this.renderCategories();
        this.renderProducts();
        lucide.createIcons();
    },

    setStockFilter(filter) {
        this.state.stockFilter = filter;
        this.state.visibleLimit = 24;
        ['All', 'Available', 'Out'].forEach(k => {
            const btn = document.getElementById('stockFilter' + k);
            if (btn) {
                btn.className = k.toLowerCase() === filter
                    ? 'flex-1 py-2 px-2.5 rounded-xl text-xs font-semibold transition-all neu-btn-accent'
                    : 'flex-1 py-2 px-2.5 rounded-xl text-xs font-semibold transition-all opacity-70 hover:opacity-100';
            }
        });
        this.renderProducts();
        lucide.createIcons();
    },

    handleFilterChange() {
        const input = document.getElementById('catalogSearchInput');
        document.getElementById('clearSearchBtn')?.classList.toggle('hidden', !input.value);
        this.state.visibleLimit = 24;
        this.renderProducts();
        lucide.createIcons();
    },

    clearSearch() {
        document.getElementById('catalogSearchInput').value = '';
        this.handleFilterChange();
    },

    loadMore() {
        this.state.visibleLimit += 24;
        this.renderProducts();
        lucide.createIcons();
    },

    renderProducts() {
        const grid = document.getElementById('catalogProductsGrid');
        const countLabel = document.getElementById('catalogCountLabel');
        const loadMoreBox = document.getElementById('catalogLoadMoreContainer');
        const loadMoreLabel = document.getElementById('catalogLoadMoreLabel');

        const filtered = this.getFilteredProducts();
        const availableTotal = filtered.filter(p => this.isProductAvailableInCurrentView(p)).length;
        countLabel.textContent = `Mostrando ${Math.min(filtered.length, this.state.visibleLimit)} de ${filtered.length} productos (${availableTotal} disponibles)`;

        if (!filtered.length) {
            grid.innerHTML = `
                <div class="col-span-full neu-card p-10 text-center space-y-3">
                    <p class="font-bold text-base">No hay productos disponibles con este filtro</p>
                    <button onclick="catalogApp.clearSearch(); catalogApp.selectCategory('ALL'); catalogApp.setStockFilter('all');" class="neu-btn px-4 py-2 text-xs font-bold text-accent">
                        Ver todos los productos
                    </button>
                </div>
            `;
            loadMoreBox.classList.add('hidden');
            return;
        }

        const visible = filtered.slice(0, this.state.visibleLimit);
        grid.innerHTML = visible.map(p => {
            const isAvailable = this.isProductAvailableInCurrentView(p);
            const coverPhoto = (p.photos && p.photos.length)
                ? p.photos[0]
                : MireinaCore.generateStudioSvgForProduct(p.name, p.sku, p.category);
            const photoCount = (p.photos && p.photos.length) ? p.photos.length : 1;
            const inCart = this.state.orderCart.find(item => String(item.sku) === String(p.sku));

            const prodSedeNames = this.state.sedes
                .filter(s => Array.isArray(p.sedes) && p.sedes.includes(s.id))
                .map(s => s.name);

            const sedeSummary = prodSedeNames.length === this.state.sedes.length
                ? 'Disponible en las 9 Sedes'
                : (prodSedeNames.length > 0 ? `Sedes: ${prodSedeNames.slice(0, 2).join(', ')}${prodSedeNames.length > 2 ? ` +${prodSedeNames.length - 2}` : ''}` : 'Sin sede asignada');

            return `
                <article class="neu-card neu-card-hover p-4 flex flex-col justify-between gap-3.5 relative ${!isAvailable ? 'opacity-80' : ''}">
                    <div onclick="catalogApp.openGalleryModal(${p.id})" class="neu-inset aspect-square rounded-2xl overflow-hidden relative cursor-pointer group bg-white/30">
                        <img src="${coverPhoto}" alt="${MireinaCore.escapeHtml(p.name)}" loading="lazy" decoding="async" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                        <div class="absolute top-2.5 left-2.5">
                            <span class="px-3 py-1 rounded-full text-[11px] font-bold shadow-sm ${isAvailable ? 'bg-emerald-500 text-white' : 'bg-[#09090d] text-rose-400 border border-rose-500/40'}">
                                ${isAvailable ? 'Disponible' : 'Agotado'}
                            </span>
                        </div>
                        <div class="absolute top-2.5 right-2.5">
                            <span class="px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold bg-[#09090d]/85 text-white">SKU #${MireinaCore.escapeHtml(p.sku)}</span>
                        </div>
                        ${photoCount > 1 ? `
                            <div class="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-bold bg-[#09090d]/85 text-white flex items-center gap-1">
                                <i data-lucide="images" class="w-3 h-3 text-[#f50b4c]"></i>
                                <span>${photoCount} fotos</span>
                            </div>
                        ` : ''}
                    </div>

                    <div class="space-y-1.5 flex-1 flex flex-col justify-between">
                        <div>
                            <span class="text-[10px] font-mono uppercase tracking-wider text-accent font-bold block">${MireinaCore.escapeHtml(p.category)}</span>
                            <h3 onclick="catalogApp.openGalleryModal(${p.id})" class="font-bold text-sm leading-snug line-clamp-2 cursor-pointer hover:text-accent transition-colors mt-0.5">${MireinaCore.escapeHtml(p.name)}</h3>
                            <p class="text-[11px] font-mono opacity-65 mt-1 truncate">${MireinaCore.escapeHtml(sedeSummary)}</p>
                        </div>

                        <div class="pt-2 flex items-center justify-between border-t border-slate-300/30">
                            <span class="text-lg sm:text-xl font-extrabold font-mono text-accent">$${Number(p.price).toFixed(2)}</span>
                            <button onclick="catalogApp.openGalleryModal(${p.id})" class="text-[11px] font-semibold underline opacity-75 hover:opacity-100">Ver detalles</button>
                        </div>
                    </div>

                    <div class="grid grid-cols-12 gap-2 pt-1">
                        <button onclick="catalogApp.addToOrderCart(${p.id}, 1)" ${!isAvailable ? 'disabled' : ''} class="col-span-9 ${inCart ? 'neu-btn border-accent-soft text-accent' : 'neu-btn-accent'} py-2.5 px-3 text-xs font-bold flex items-center justify-center gap-1.5">
                            <i data-lucide="${inCart ? 'check' : 'shopping-bag'}" class="w-3.5 h-3.5"></i>
                            <span>${!isAvailable ? 'Agotado' : (inCart ? `En Mi Pedido (${inCart.qty})` : 'Añadir al Pedido')}</span>
                        </button>
<button onclick="catalogApp.openSedeContactModal(${p.id})" class="col-span-3 neu-btn-whatsapp py-2.5 flex items-center justify-center" title="Consultar por WhatsApp">
    ${WHATSAPP_SVG_ICON}
</button>
                    </div>
                </article>
            `;
        }).join('');

        if (filtered.length > this.state.visibleLimit) {
            loadMoreBox.classList.remove('hidden');
            loadMoreLabel.textContent = `Mostrar más productos (${filtered.length - this.state.visibleLimit} restantes)`;
        } else {
            loadMoreBox.classList.add('hidden');
        }
    },

    openGalleryModal(productId) {
        const product = this.state.products.find(p => Number(p.id) === Number(productId));
        if (!product) return;

        this.state.galleryProductId = product.id;
        this.state.galleryPhotoIndex = 0;
        this.state.galleryZoomed = false;
        this.state.galleryModalQty = 1;

        const isAvailable = this.isProductAvailableInCurrentView(product);

        document.getElementById('galleryMainZoomContainer').classList.remove('zoomed');
        document.getElementById('gallerySkuBadge').textContent = `SKU #${product.sku}`;
        document.getElementById('galleryCategoryLabel').textContent = product.category;
        document.getElementById('galleryTitle').textContent = product.name;
        document.getElementById('galleryPrice').textContent = `$${Number(product.price).toFixed(2)}`;
        document.getElementById('galleryDescription').textContent = product.description || `Producto oficial MI REINA COSMETICS (SKU #${product.sku}).`;
        document.getElementById('galleryQtyValue').textContent = '1';

        const stockBadge = document.getElementById('galleryStockBadge');
        if (isAvailable) {
            stockBadge.textContent = 'Disponible';
            stockBadge.className = 'px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-600';
            document.getElementById('galleryAddToCartBtn').disabled = false;
        } else {
            stockBadge.textContent = 'Agotado';
            stockBadge.className = 'px-3 py-1 rounded-full text-xs font-bold bg-rose-500/20 text-rose-600';
            document.getElementById('galleryAddToCartBtn').disabled = true;
        }

        // Ocultamos cuotas como fue solicitado
        const installmentsEl = document.getElementById('galleryInstallmentsBadge');
        if (installmentsEl) installmentsEl.innerHTML = '';

        const sedesBadges = document.getElementById('gallerySedesBadges');
        const activeSedes = this.state.sedes.filter(s => Array.isArray(product.sedes) && product.sedes.includes(s.id));
        if (activeSedes.length) {
            sedesBadges.innerHTML = activeSedes.map(s => `<span class="px-2.5 py-1 rounded-lg text-[10px] font-bold neu-btn text-accent">${MireinaCore.escapeHtml(s.name)}</span>`).join('');
        } else {
            sedesBadges.innerHTML = `<span class="px-2.5 py-1 rounded-lg text-[11px] font-bold opacity-60">Agotado en sedes</span>`;
        }

        this.renderGalleryPhoto();
        document.getElementById('productGalleryModal').classList.remove('hidden');
        lucide.createIcons();
    },

    renderGalleryPhoto() {
        const product = this.state.products.find(p => Number(p.id) === Number(this.state.galleryProductId));
        if (!product) return;
        const photos = (product.photos && product.photos.length)
            ? product.photos
            : [MireinaCore.generateStudioSvgForProduct(product.name, product.sku, product.category)];

        const idx = Math.max(0, Math.min(this.state.galleryPhotoIndex, photos.length - 1));
        this.state.galleryPhotoIndex = idx;

        document.getElementById('galleryMainImage').src = photos[idx];
        document.getElementById('galleryPhotoCounter').textContent = `${idx + 1} / ${photos.length}`;
        document.getElementById('galleryPrevBtn').classList.toggle('hidden', photos.length <= 1);
        document.getElementById('galleryNextBtn').classList.toggle('hidden', photos.length <= 1);

        document.getElementById('galleryThumbnailsStrip').innerHTML = photos.map((src, i) => `
            <button type="button" onclick="catalogApp.selectGalleryPhoto(${i})" class="w-16 h-16 rounded-xl overflow-hidden shrink-0 border-2 transition-all ${i === idx ? 'border-[#f50b4c] scale-105 shadow-md' : 'border-transparent opacity-65 hover:opacity-100'}">
                <img src="${src}" class="w-full h-full object-cover" alt="Miniatura ${i + 1}" />
            </button>
        `).join('');
    },

    selectGalleryPhoto(i) {
        this.state.galleryPhotoIndex = i;
        this.state.galleryZoomed = false;
        document.getElementById('galleryMainZoomContainer').classList.remove('zoomed');
        this.renderGalleryPhoto();
    },

    stepGalleryPhoto(delta) {
        const product = this.state.products.find(p => Number(p.id) === Number(this.state.galleryProductId));
        if (!product || !product.photos || product.photos.length <= 1) return;
        const len = product.photos.length;
        this.state.galleryPhotoIndex = (this.state.galleryPhotoIndex + delta + len) % len;
        this.state.galleryZoomed = false;
        document.getElementById('galleryMainZoomContainer').classList.remove('zoomed');
        this.renderGalleryPhoto();
    },

    toggleGalleryZoom() {
        this.state.galleryZoomed = !this.state.galleryZoomed;
        document.getElementById('galleryMainZoomContainer').classList.toggle('zoomed', this.state.galleryZoomed);
    },

    closeGalleryModal() {
        document.getElementById('productGalleryModal').classList.add('hidden');
    },

    adjustModalQty(delta) {
        this.state.galleryModalQty = Math.max(1, Math.min(99, this.state.galleryModalQty + delta));
        document.getElementById('galleryQtyValue').textContent = String(this.state.galleryModalQty);
    },

    addModalProductToOrder() {
        if (!this.state.galleryProductId) return;
        this.addToOrderCart(this.state.galleryProductId, this.state.galleryModalQty);
        this.closeGalleryModal();
        this.toggleOrderDrawer(true);
    },

    askProductDirectlyOnWhatsApp() {
        const id = this.state.galleryProductId;
        this.closeGalleryModal();
        this.openSedeContactModal(id);
    },

    addToOrderCart(productId, qty = 1) {
        const product = this.state.products.find(p => Number(p.id) === Number(productId));
        if (!product || !this.isProductAvailableInCurrentView(product)) return;

        const existing = this.state.orderCart.find(i => String(i.sku) === String(product.sku));
        if (existing) {
            existing.qty += qty;
        } else {
            this.state.orderCart.push({
                productId: product.id,
                sku: product.sku,
                name: product.name,
                price: product.price,
                qty: qty,
                photo: (product.photos && product.photos[0]) || MireinaCore.generateStudioSvgForProduct(product.name, product.sku, product.category)
            });
        }
        this.saveLocalCart();
        this.renderCartDrawer();
        this.renderProducts();
        lucide.createIcons();
        MireinaCore.showToast(`Añadido a tu pedido: ${product.name}`, 'success');
    },

    updateCartQty(sku, delta) {
        const idx = this.state.orderCart.findIndex(i => String(i.sku) === String(sku));
        if (idx === -1) return;
        const next = this.state.orderCart[idx].qty + delta;
        if (next <= 0) this.state.orderCart.splice(idx, 1);
        else this.state.orderCart[idx].qty = next;

        this.saveLocalCart();
        this.renderCartDrawer();
        this.renderProducts();
        lucide.createIcons();
    },

    clearOrderCart() {
        this.state.orderCart = [];
        this.saveLocalCart();
        this.renderCartDrawer();
        this.renderProducts();
        lucide.createIcons();
    },

    toggleOrderDrawer(show) {
        document.getElementById('orderCartDrawerBackdrop').classList.toggle('hidden', !show);
        if (show) {
            this.renderCartDrawer();
            lucide.createIcons();
        }
    },

    renderCartDrawer() {
        const totalUnits = this.state.orderCart.reduce((a, b) => a + b.qty, 0);
        const totalUsd = this.state.orderCart.reduce((a, b) => a + (b.price * b.qty), 0);

        document.getElementById('orderCountBadge').textContent = String(totalUnits);
        document.getElementById('headerCartTotalBadge').textContent = `$${totalUsd.toFixed(2)}`;
        document.getElementById('orderDrawerItemsCount').textContent = `${totalUnits} artículo(s) en la lista`;
        document.getElementById('orderDrawerTotalUsd').textContent = `$${totalUsd.toFixed(2)}`;

        const select = document.getElementById('orderTargetSedeSelect');
        if (select) {
            select.innerHTML = this.state.sedes.map(s => `
                <option value="${s.id}" ${this.state.selectedSedeId === s.id ? 'selected' : ''}>
                    Sede ${MireinaCore.escapeHtml(s.name)} (${MireinaCore.escapeHtml(s.city)})
                </option>
            `).join('');
        }

        const container = document.getElementById('orderCartItemsContainer');
        if (!this.state.orderCart.length) {
            container.innerHTML = `
                <div class="neu-inset p-8 text-center rounded-2xl space-y-2 my-4">
                    <p class="text-sm font-bold">Tu lista de pedido está vacía</p>
                    <p class="text-xs opacity-65">Agrega productos del catálogo para enviar tu lista completa al WhatsApp de tu sede.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = this.state.orderCart.map(item => `
            <div class="neu-inset p-3 rounded-2xl flex items-center justify-between gap-3">
                <img src="${item.photo}" class="w-14 h-14 rounded-xl object-cover shrink-0" />
                <div class="flex-1 min-w-0">
                    <span class="text-[10px] font-mono opacity-65 block">SKU #${MireinaCore.escapeHtml(item.sku)}</span>
                    <h4 class="text-xs font-bold truncate">${MireinaCore.escapeHtml(item.name)}</h4>
                    <span class="text-xs font-mono font-extrabold text-accent">$${(item.price * item.qty).toFixed(2)}</span>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                    <button onclick="catalogApp.updateCartQty('${MireinaCore.escapeHtml(item.sku)}', -1)" class="neu-btn w-7 h-7 flex items-center justify-center text-xs font-bold">-</button>
                    <span class="font-mono text-xs font-bold w-5 text-center">${item.qty}</span>
                    <button onclick="catalogApp.updateCartQty('${MireinaCore.escapeHtml(item.sku)}', 1)" class="neu-btn w-7 h-7 flex items-center justify-center text-xs font-bold">+</button>
                </div>
            </div>
        `).join('');
    },

    sendOrderCartToWhatsApp() {
        if (!this.state.orderCart.length) {
            MireinaCore.showToast('Añade productos a tu pedido primero.', 'warning');
            return;
        }
        const sedeId = document.getElementById('orderTargetSedeSelect').value;
        const sede = this.state.sedes.find(s => s.id === sedeId) || this.state.sedes[0];
        const clientName = document.getElementById('orderClientName').value.trim();
        const clientNote = document.getElementById('orderClientNote').value.trim();
        const totalUsd = this.state.orderCart.reduce((a, b) => a + (b.price * b.qty), 0);

        const lines = [
            `Hola *${this.state.brand.name}*, quiero realizar el siguiente pedido desde el Catálogo Digital:`,
            ``
        ];
        if (clientName) lines.push(`*Cliente:* ${clientName}`);
        if (clientNote) lines.push(`*Nota:* ${clientNote}`);
        lines.push(``, `*LISTA DE PRODUCTOS:*`);

        this.state.orderCart.forEach((item, idx) => {
            lines.push(`${idx + 1}. *${item.name}* (SKU: ${item.sku})`);
            lines.push(`   Cant: ${item.qty} x $${Number(item.price).toFixed(2)} = *$${(item.price * item.qty).toFixed(2)}*`);
        });
        lines.push(``, `*TOTAL ESTIMADO: $${totalUsd.toFixed(2)} USD*`, `*SEDE ELEGIDA*: ${sede.name} (${sede.address})`);

        // 1. Abrir WhatsApp con el pedido armado
        this.openWhatsAppForSede(sede.id, lines.join('\n'));

        // 2. Limpiar automáticamente el carrito de compras después de enviar el pedido
        this.clearOrderCart();
        document.getElementById('orderClientName').value = '';
        document.getElementById('orderClientNote').value = '';
        this.toggleOrderDrawer(false);
        MireinaCore.showToast('¡Pedido enviado a WhatsApp! Tu carrito ha sido limpiado.', 'success');
    },

    openSedeContactModal(productId = null) {
        const prod = productId ? this.state.products.find(p => Number(p.id) === Number(productId)) : null;
        const contextBox = document.getElementById('sedeModalProductContext');
        if (prod) {
            contextBox.classList.remove('hidden');
            contextBox.textContent = `Consultando producto: ${prod.name} (SKU #${prod.sku}) — $${Number(prod.price).toFixed(2)} USD`;
        } else {
            contextBox.classList.add('hidden');
        }

        document.getElementById('sedeContactList').innerHTML = this.state.sedes.map(sede => {
            const msg = prod
                ? `Hola MI REINA COSMETICS, vi en el catálogo de (Sede ${sede.name}) el producto *${prod.name}* (SKU #${prod.sku} - $${Number(prod.price).toFixed(2)} USD) y quiero consultar su disponibilidad.`
                : `Hola MI REINA COSMETICS, estoy viendo el Catálogo Digital de (Sede ${sede.name}) y deseo realizar una consulta.`;

            return `
                <div class="reina-sede-banner p-4 flex flex-col justify-between gap-3">
                    <div class="flex items-center justify-between gap-2">
                        <div>
                            <span class="text-[10px] font-mono uppercase tracking-wider text-white/85 block">${MireinaCore.escapeHtml(sede.city)}</span>
                            <h4 class="font-display text-xl font-bold uppercase text-[#09090d] tracking-wide">${MireinaCore.escapeHtml(sede.name)}</h4>
                        </div>
                        <div class="w-9 h-9 rounded-full bg-white text-[#f50b4c] flex items-center justify-center shrink-0 shadow">
                            <i data-lucide="map-pin" class="w-5 h-5"></i>
                        </div>
                    </div>
                    <div class="reina-black-box p-3 text-xs space-y-1.5">
                        <p class="font-medium leading-snug">${MireinaCore.escapeHtml(sede.address)}</p>${sede.reference ? `<p class="text-[#ff4d7e] font-semibold">Punto de Referencia: ${MireinaCore.escapeHtml(sede.reference)}</p>` : ''}
                        <p class="text-zinc-300 font-mono text-[11px] pt-1 border-t border-white/10">${MireinaCore.escapeHtml(sede.hours || '')}</p>
                    </div>
<button onclick="catalogApp.openWhatsAppForSede('${sede.id}', \`${msg.replace(/`/g, '')}\`)" class="neu-btn-whatsapp w-full py-2.5 px-4 text-xs font-extrabold flex items-center justify-center gap-2">
    ${WHATSAPP_SVG_ICON}
    <span>Whatsapp</span>
</button>
                </div>
            `;
        }).join('');

        document.getElementById('sedeContactModal').classList.remove('hidden');
        lucide.createIcons();
    },

    closeSedeContactModal() {
        document.getElementById('sedeContactModal').classList.add('hidden');
    },

    openWhatsAppForSede(sedeId, message) {
        const sede = this.state.sedes.find(s => s.id === sedeId) || this.state.sedes[0];
        if (!sede) return;
        const phone = String(sede.phone).replace(/\D/g, '');
        window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
    },

    shareCurrentCatalog() {
        const url = new URL(window.location.href);
        if (this.state.selectedSedeId !== 'ALL') url.searchParams.set('sede', this.state.selectedSedeId);
        else url.searchParams.delete('sede');
        navigator.clipboard?.writeText(url.toString());
        MireinaCore.showToast('Enlace del catálogo copiado para compartir.', 'success');
    },

    toggleThemeModal(show) {
        document.getElementById('themeCustomizerModal').classList.toggle('hidden', !show);
    },

    setThemeSurface(surface) {
        this.state.brand.surface = surface;
        MireinaCore.applyTheme(this.state.brand.surface, this.state.brand.accent);
    },

    setThemeAccent(accent) {
        this.state.brand.accent = accent;
        MireinaCore.applyTheme(this.state.brand.surface, this.state.brand.accent);
    }
};

window.addEventListener('DOMContentLoaded', () => catalogApp.init());