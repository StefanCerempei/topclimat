// Toate apelurile către backend trec pe aici.

// Implicit API-ul e pe același domeniu (/api). VITE_API_URL e necesar doar dacă e pe alt domeniu.
const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export class ApiError extends Error {
    constructor(message, status, data) {
        super(message);
        this.status = status;
        this.data = data;
    }
}

async function request(path, { method = 'GET', body, signal } = {}) {
    let res;
    try {
        res = await fetch(`${API_BASE}/api${path}`, {
            method,
            credentials: 'include', // trimite cookie-ul de sesiune
            signal,
            headers: body ? { 'Content-Type': 'application/json' } : undefined,
            body: body ? JSON.stringify(body) : undefined
        });
    } catch (err) {
        if (err?.name === 'AbortError') throw err;
        throw new ApiError('Nu pot contacta serverul. Verifică conexiunea.', 0);
    }
    // Dacă serverul API nu rulează, hostingul poate întoarce pagina HTML a site-ului în loc de JSON.
    const isJson = (res.headers.get('content-type') || '').includes('application/json');
    if (!isJson) throw new ApiError('Serviciul nu răspunde momentan. Încearcă din nou.', res.status);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(data.error || `Eroare (${res.status})`, res.status, data);
    return data;
}

const qs = (o) => {
    const s = new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== null)).toString();
    return s ? `?${s}` : '';
};

export const api = {
    site: () => request('/site'),
    services: () => request('/services'),
    products: (params, signal) => request(`/products${qs(params)}`, { signal }),
    product: (slug) => request(`/products/${encodeURIComponent(slug)}`),
    availability: (from, to) => request(`/availability${qs({ from, to })}`),
    createOrder: (payload) => request('/orders', { method: 'POST', body: payload }),
    createBooking: (payload) => request('/bookings', { method: 'POST', body: payload }),
    contact: (payload) => request('/contact', { method: 'POST', body: payload }),

    me: () => request('/auth/me'),
    login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),
    logout: () => request('/auth/logout', { method: 'POST' }),
    changePassword: (currentPassword, newPassword) => request('/auth/password', { method: 'POST', body: { currentPassword, newPassword } }),

    admin: {
        stats: () => request('/admin/stats'),
        orders: (params = {}) => request(`/admin/orders${qs(params)}`),
        order: (code) => request(`/admin/orders/${encodeURIComponent(code)}`),
        updateOrder: (code, body) => request(`/admin/orders/${encodeURIComponent(code)}`, { method: 'PATCH', body }),
        bookings: (params = {}) => request(`/admin/bookings${qs(params)}`),
        booking: (code) => request(`/admin/bookings/${encodeURIComponent(code)}`),
        updateBooking: (code, body) => request(`/admin/bookings/${encodeURIComponent(code)}`, { method: 'PATCH', body }),
        createBooking: (body) => request('/admin/bookings', { method: 'POST', body }),
        schedule: (from, to) => request(`/admin/schedule${qs({ from, to })}`),
        block: (day, slot, reason) => request('/admin/blocks', { method: 'POST', body: { day, slot, reason } }),
        unblock: (day, slot) => request('/admin/blocks', { method: 'DELETE', body: { day, slot } }),
        customers: (params = {}) => request(`/admin/customers${qs(params)}`),
        customer: (id) => request(`/admin/customers/${id}`),
        createCustomer: (body) => request('/admin/customers', { method: 'POST', body }),
        updateCustomer: (id, body) => request(`/admin/customers/${id}`, { method: 'PATCH', body }),
        addActivity: (id, kind, body) => request(`/admin/customers/${id}/activities`, { method: 'POST', body: { kind, body } }),
        products: () => request('/admin/products'),
        createProduct: (body) => request('/admin/products', { method: 'POST', body }),
        updateProduct: (id, body) => request(`/admin/products/${id}`, { method: 'PATCH', body }),
        technicians: () => request('/admin/technicians'),
        createTechnician: (body) => request('/admin/technicians', { method: 'POST', body }),
        updateTechnician: (id, body) => request(`/admin/technicians/${id}`, { method: 'PATCH', body }),
        deleteOrder: (code) => request(`/admin/orders/${encodeURIComponent(code)}`, { method: 'DELETE' }),
        deleteBooking: (code) => request(`/admin/bookings/${encodeURIComponent(code)}`, { method: 'DELETE' }),
        deleteCustomer: (id) => request(`/admin/customers/${id}`, { method: 'DELETE' }),
        deleteProduct: (id) => request(`/admin/products/${id}`, { method: 'DELETE' }),
        deleteTechnician: (id) => request(`/admin/technicians/${id}`, { method: 'DELETE' }),
        settings: () => request('/admin/settings'),
        saveSetting: (name, value) => request(`/admin/settings/${name}`, { method: 'PUT', body: value }),
        services: () => request('/admin/services'),
        createService: (body) => request('/admin/services', { method: 'POST', body }),
        updateService: (id, body) => request(`/admin/services/${id}`, { method: 'PATCH', body }),
        deleteService: (id) => request(`/admin/services/${id}`, { method: 'DELETE' }),
        users: () => request('/admin/users'),
        createUser: (body) => request('/admin/users', { method: 'POST', body }),
        deleteUser: (id) => request(`/admin/users/${id}`, { method: 'DELETE' })
    }
};

/** Încarcă o poză (octeții imaginii, nu JSON). Întoarce { id, url }. */
export async function uploadImage(blob) {
    let res;
    try {
        res = await fetch(`${API_BASE}/api/admin/images`, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': blob.type || 'image/jpeg' },
            body: blob
        });
    } catch {
        throw new ApiError('Nu pot contacta serverul. Verifică conexiunea.', 0);
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(data.error || `Încărcarea a eșuat (${res.status})`, res.status, data);
    return data;
}
