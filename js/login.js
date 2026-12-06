const loginApp = {
    async init() {
        lucide.createIcons();
        try {
            const { data } = await apiClient.get('?action=bootstrap');
            if (data.brand) {
                MireinaCore.applyTheme(data.brand.surface, data.brand.accent);
            }
            if (data.currentUser) {
                window.location.href = 'inventario.html';
            }
        } catch (err) {
            console.warn('Servidor API aún no inicializado:', err);
        }
    },

    async handleSubmit(e) {
        e.preventDefault();
        const errEl = document.getElementById('loginErrorMsg');
        const btn = document.getElementById('loginSubmitBtn');
        errEl.classList.add('hidden');
        btn.disabled = true;

        const username = document.getElementById('loginUsernameInput').value.trim();
        const password = document.getElementById('loginPasswordInput').value.trim();

        try {
            const { data } = await apiClient.post('?action=login', { username, password });
            if (data.ok) {
                if (data.token) {
                    localStorage.setItem('MI_REINA_ADMIN_TOKEN', data.token);
                }
                window.location.href = 'inventario.html';
            }
        } catch (err) {
            errEl.textContent = err.response?.data?.message || 'Credenciales inválidas o error de conexión con api.php';
            errEl.classList.remove('hidden');
            btn.disabled = false;
        }
    }
};

window.addEventListener('DOMContentLoaded', () => loginApp.init());