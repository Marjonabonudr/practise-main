import axios from 'axios';

export const API = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
export const TOKEN_KEY = 'token';

// Sessiya tokeni shu yerda boshqariladi. Chiqishda faqat token o'chiriladi (mavzu kabi interfeys sozlamalari saqlanadi).
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => localStorage.setItem(TOKEN_KEY, t);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

// timeout 60s: Render bepul tarifida server uyg'onishi ~30-50 soniya olishi mumkin
const api = axios.create({ baseURL: API, timeout: 60000 });

api.interceptors.request.use((cfg) => {
  const t = getToken();
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    // Faqat kirgan foydalanuvchining tokeni eskirganda yoki akkaunt o'chirilganda chiqaramiz (login'dagi noto'g'ri parolda emas)
    if (err.response?.status === 401 && getToken()) {
      clearToken();
      window.location.hash = '';
      window.location.reload();
    }
    return Promise.reject(err);
  }
);

// Backend xatosini o'qiladigan matnga aylantiradi
export const errMsg = (err) => {
  const d = err.response?.data;
  if (typeof d === 'string') return d;
  if (d?.details?.length) return d.details.map((x) => x.message).join('\n');
  if (Array.isArray(d?.message)) return d.message.join('\n');
  if (!err.response) return 'Serverga ulanib bo‘lmadi (server uxlayotgan bo‘lishi mumkin, 1 daqiqadan so‘ng qayta urining)';
  return d?.message || err.message;
};

// CSV va boshqa fayllarni token bilan yuklab olish (oddiy <a href> token yubora olmaydi)
export const downloadFile = async (path, params, fallbackName) => {
  const res = await api.get(path, { params, responseType: 'blob' });
  const cd = res.headers['content-disposition'] || '';
  const name = /filename="?([^";]+)"?/i.exec(cd)?.[1] || fallbackName;
  const url = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

export default api;
