const token = () => localStorage.getItem('token');
export async function api(path, options = {}) {
  const res = await fetch(path, { ...options, headers: { 'Content-Type': 'application/json', ...(token() ? { Authorization: `Bearer ${token()}` } : {}), ...(options.headers || {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { if (res.status === 401 && token()) { localStorage.removeItem('token'); localStorage.removeItem('user'); window.location.reload(); } throw new Error(data?.error?.message || 'Request failed'); }
  return data;
}
export const formatPrice = (paise) => paise === 0 ? 'Free' : `₹${(paise / 100).toFixed(2)}`;
