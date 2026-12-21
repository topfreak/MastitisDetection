# SIGAP Mastitis v4 — Implementation Plan

> **For agentic workers:** Executed inline via `superpowers:executing-plans` + lightweight TDD (`superpowers:test-driven-development`).

**Goal:** Build a zero-cost, frontend-only React + TypeScript + Vite + Tailwind CSS + Lucide React decision-support prototype (`SIGAP Mastitis v4`) for Kelompok 3 — AMIKOM, supporting both `Mode Kandang (Mobile)` (`M1`–`M4`) and `Mode Klinik/Kantor (Web)` (`W4` & `Tab Ringkasan v4`) with `localStorage` persistence (`sigap_mastitis_v4_state_v1`), CSV export, push alarm simulation, and strict academic honesty & Indonesian plain-language guidelines.

**Architecture:** Clean state-driven SPA without paid backend. Pure domain logic (validation, risk scoring, threshold classification, natural-frequency phrasing, 30-day cost simulation `C_FN * FN + C_FP * FP`, reason generation without raw SHAP numbers, CSV generation) lives in `src/utils/decisionEngine.ts` with zero UI dependencies so it can be unit-tested directly with Node's built-in test runner (`node --test` / `tsx`). Seed data and verified local `hasil_d1`/`hasil_d2` reference summaries live in `src/data/seedData.ts`. Persistence is isolated in `src/utils/storage.ts`.

**Tech Stack:** React 19, TypeScript, Vite, Tailwind CSS v4 (or v3 compatible PostCSS setup), Lucide React, Node built-in test runner (`tsx` + `node:assert`). Zero runtime backend, deployable free on Vercel (`vercel.json`).

## Global Constraints

- Persistence key: `sigap_mastitis_v4_state_v1`
- Persistent header badge: `Simulasi / Data Contoh v4`
- Mandatory disclaimer: model terlatih Dataset 2 memiliki efek langit-langit (`AUC = 1,0`); demonstrasi alur peringatan risiko saja, bukan diagnosis klinis (keputusan akhir pada CMT & dokter hewan).
- Required UI phrases: `Perlu cek CMT segera`, `Perlu cek CMT`, `Tidak perlu tindakan`, `Lengkapi data`.
- Forbidden UI phrases: `Sapi sakit`, `Positif mastitis`, `Alarm salah`, `Prediksi keliru`, raw SHAP values on main reason bars (e.g. `SHAP Milk_Conductivity +0,42`).
- Mobile accessibility: natural frequency (`Sekitar X dari 10 sapi dengan kondisi serupa...`), max 3 qualitative reason bars without raw numbers, full-width primary CTA `>= 56px`, touch targets `>= 48px`, contrast `>= 4.5:1`, no swipe gestures for important actions.
- Seed cows v4: `S01` (36.6, 21.5, 5.10, 6.62), `S02` (36.8, 20.2, 5.95, 6.70), `C0693` (37.4, 15.2, 5.38, 6.75), `S04` (37.3, 16.8, 5.20, 6.66), `S05` (38.1, 12.4, 6.60, 6.95).
- Threshold presets v4: `RF@tuned 0.240`, `LightGBM@tuned 0.145`, `Bayes 0.091`, `Default 0.500`. Default costs: `C_FN = 500000`, `C_FP = 50000`.

## Review Focus

1. Empty, NaN, non-numeric, or out-of-range milk input values (`suhu 30–42 °C`, `produksi 0–40 L`, `EC 2–10 mS/cm`, `pH 6–7.5`) must return `Lengkapi data` and never corrupt herd state.
2. Threshold classification when `activeThreshold` changes (e.g., `0.50` vs `0.091`): `M1` must hide `Tidak perlu tindakan` cows dynamically, while `Kawanan` still lists all cows.
3. Cost calculation `C_FN * FN + C_FP * FP` when `C_FN` or `C_FP` is zero or adjusted interactively must stay finite, non-negative, and compare `0.50` vs active threshold accurately.
4. CSV export must properly escape commas, quotes, and newlines (RFC 4180) and avoid forbidden terms in exported labels.
5. Forbidden language audit across all `src/` UI files must return 0 matches for `Sapi sakit`, `Positif mastitis`, `Alarm salah`, `Prediksi keliru`, and raw `SHAP` numbers on reason bars.

## File-by-File Plan

1. **Project scaffold & Vercel config**
   - `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `vercel.json`, `README.md`, `src/index.css`
2. **Types**
   - `src/types/mastitis.ts` — domain interfaces (`CowRecord`, `MilkReading`, `CMTRecord`, `CMTScore`, `QuarterKey`, `ThresholdPreset`, `AuditLogEntry`, `AppState`, `SyncStatus`, `ViewMode`, `MobileTab`, `WebTab`)
3. **Decision Engine (TDD)**
   - `src/utils/__tests__/decisionEngine.test.ts` — failing unit tests first (validation of 4 milk values, risk scoring & classification vs `0.50`, 30-day cost `C_FN * FN + C_FP * FP`, natural frequency & max 3 qualitative reasons without raw numbers, alarm summary prioritizing `C0693`, CSV export escaping)
   - `src/utils/decisionEngine.ts` — pure implementation
4. **Seed Data & Storage**
   - `src/data/seedData.ts` — seed v4 (`S01`, `S02`, `C0693`, `S04`, `S05`), 7-day trend histories, initial CMT history, initial audit log, v4 presets, verified `hasil_d1` / `hasil_d2` benchmark reference + clearly labeled `Simulasi / Data Contoh v4` summary rows (`D1-A`, `D1-B`, `D1-C`)
   - `src/utils/storage.ts` — `localStorage` load/save/reset under `sigap_mastitis_v4_state_v1`
5. **Shell, TopBar & Alarm Notification**
   - `src/components/TopBar.tsx` — persistent `Simulasi / Data Contoh v4` badge, disclaimer strip, mode switcher, sync toggle (`Tersinkron`/`Menunggu`/`Gagal`), `Notifikasi`, `Ekspor CSV`, `Reset`
   - `src/components/NotificationDrawer.tsx` — push gabungan (`C0693 perlu cek CMT segera` + ringkasan), `Buka detail` (to `M2`), `Ingatkan nanti` (+12 jam)
6. **Mode Kandang (Mobile Frame: `M1`–`M4` + `Kawanan` + `Riwayat`)**
   - `src/components/mobile/MobileShell.tsx` — responsive phone frame on desktop, full viewport on mobile, bottom nav 4 tabs (`Hari Ini`, `Kawanan`, `Input`, `Riwayat`) with `>= 48px` targets
   - `src/components/mobile/M1TodayView.tsx` — summary counts, `PERLU DICEK` sorted by risk (excluding `Tidak perlu tindakan`), `SUDAH DICEK`
   - `src/components/mobile/M2CowDetailView.tsx` — banner + natural frequency, max 3 qualitative `Mengapa?` bars, SVG `Tren 7 hari` chart with normal band & metric toggle, CMT history, full-width `>= 56px` `Catat hasil CMT` CTA
   - `src/components/mobile/M3DailyInputView.tsx` — presets (`S01`, `S02`, `C0693`, `S04`, `S05`), 4 milk inputs with range hints, `Lengkapi data` validation, save to queue
   - `src/components/mobile/M4CmtFormView.tsx` — `Semua kuartir negatif`, 4 quarter score pickers (`Neg`, `Trace`, `1`, `2`, `3`), follow-up (`Pantau`/`Hubungi dokter hewan`), optional note, `>= 56px` save button
   - `src/components/mobile/HerdAndHistoryViews.tsx` — `Kawanan` (all cows incl. `Tidak perlu tindakan`) & `Riwayat` (readings + CMT logs + queue status)
7. **Mode Klinik/Kantor (Web Dashboard)**
   - `src/components/web/W4ThresholdSettingsView.tsx` — `C_FN`/`C_FP` inputs, slider `0.01–0.90` with `0.50` & `0.091` markers, v4 presets, reactive 30-day simulation (`0,50` vs `aktif`) + SVG cost comparison chart, `Diubah oleh`, `Simpan dan catat perubahan`, `Audit Log` table
   - `src/components/web/V4SummaryTab.tsx` — `D1-A`, `D1-B`, `D1-C` table (total cost, cost/100 cows, recall, AUC, ECE), explicit ceiling-effect note for Dataset 2 (`AUC = 1,0`), plus verified local `hasil_d1` & `hasil_d2` benchmark reference table
   - `src/components/web/WebDashboard.tsx` — tab container (`W4`, `Ringkasan v4`, `Kawanan & Antrean`)
8. **App Entry & Verification**
   - `src/App.tsx`, `src/main.tsx`
   - Run forbidden-phrase audit, `node --test` / `tsx`, `npx tsc --noEmit`, `npm run build`.
