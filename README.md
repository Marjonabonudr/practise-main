# Algoritm amaliyot monitoringi — frontend

React 19 + Vite. Uch rol: **koordinator**, **mentor**, **amaliyotchi** (rolga mos ekranlar). Faqat o‘zbek lotin interfeysi.
Backend: `amaliyot-back` (alohida repozitoriy). Rol qo‘llanmasi: `docs/ROLE_GUIDE.md` (backend repozitoriyda).

## Ishga tushirish
```bash
npm install
cp .env.example .env     # VITE_API_URL=http://localhost:3000/api
npm run dev              # ishlab chiqish
npm run build            # dist/ — statik hostingga
```

## Muhim
- **Marshrutlash:** ichki sahifalar `#/…` (hash), shuning uchun yangilash va bevosita havolalar ishlaydi. Taklif va parol tiklash havolalari (`/register?token=…`, `/reset-password?token=…`) uchun statik hostingda **hamma yo‘lni `index.html` ga yo‘naltirish** kerak: Render → Redirects/Rewrites: `/*` → `/index.html` (Rewrite); Netlify uchun `public/_redirects` tayyor.
- **Sessiya:** token `localStorage` (`token`) da; chiqishda faqat token o‘chiriladi. Boshqa saqlash faqat interfeys sozlamasi (`theme`). Rol serverdan olinadi (`/users/me`).
- Sana va vaqt serverdan (Asia/Tashkent).

## Testlar (haqiqiy backend bilan)
```bash
# backend ishlayotgan bo‘lsin va koordinator mavjud bo‘lsin
VITE_API_URL=http://localhost:3300/api E2E_COORD_EMAIL=… E2E_COORD_PASSWORD=… npx vitest run
```
`src/__tests__/e2e.test.jsx` — Q4 oqimi (4 ishtirokchi), Q5 baholash, tuzatish so‘rovi, koordinator paneli va kartochkasi, rol xavfsizligi. Lint: `npm run lint`.

## Tuzilma
```
src/
  api.js                 token, axios, xato matni, fayl yuklash
  lib/format.js, ui.jsx  yorliqlar, formatlash, umumiy komponentlar (Toast, FormModal, Pager, Tabs…)
  pages/RoleShell.jsx    umumiy karkas (menyu, eslatmalar soni, hash-marshrut)
  pages/coordinator/     Boshqaruv paneli, O‘quvchilar, Kompaniyalar, Audit, Sozlamalar
  pages/mentor/          Bosh ekran, Amaliyotchilar
  pages/intern/          Bosh ekran, qaydlar, hisobotlar, reja
  pages/shared/          PlacementView (kartochka), forms, Problems, Notifications
```
