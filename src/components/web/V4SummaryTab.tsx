import { AlertTriangle, BarChart3, FileSpreadsheet } from 'lucide-react';
import {
  LOCAL_D1_BENCHMARK,
  LOCAL_D2_NOTE,
  V4_SUMMARY_ROWS,
} from '../../data/seedData.ts';
import { formatDecimalID, formatRupiah } from '../../utils/decisionEngine.ts';

export function V4SummaryTab() {
  const maxCost = Math.max(...V4_SUMMARY_ROWS.map((r) => r.totalCost));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-teal-800">
            Tab Ringkasan v4
          </p>
          <h2 className="text-2xl font-extrabold text-slate-900">
            Perbandingan D1-A, D1-B, D1-C &amp; Transparansi Dataset 2
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Ringkasan metrik biaya total, biaya per 100 sapi, recall, ROC AUC, dan ECE (kalibrasi)
            pada rasio biaya 10:1 (C_FN Rp500.000 : C_FP Rp50.000).
          </p>
        </div>
        <span className="rounded-full border border-amber-300 bg-amber-100 px-3 py-1 text-xs font-bold text-amber-950">
          Rujukan Eksperimen Lokal + Ringkasan v4
        </span>
      </div>

      {/* Highlight cards D1-A, D1-B, D1-C */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {V4_SUMMARY_ROWS.map((row) => (
          <article
            key={row.cohort}
            className={`rounded-2xl border-2 p-5 shadow-sm ${
              row.cohort === 'D1-C'
                ? 'border-teal-600 bg-teal-50/60'
                : 'border-slate-200 bg-white'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                  row.cohort === 'D1-C'
                    ? 'bg-teal-700 text-white'
                    : 'bg-slate-800 text-white'
                }`}
              >
                {row.cohort}
              </span>
              <span className="text-xs font-semibold text-slate-600">Ambang {row.threshold}</span>
            </div>
            <h3 className="mt-3 text-base font-extrabold text-slate-900">{row.title}</h3>
            <p className="text-xs font-semibold text-slate-700">{row.scenario}</p>

            <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                <p className="text-[11px] text-slate-600">Total Biaya</p>
                <p className="font-extrabold text-slate-900">{formatRupiah(row.totalCost)}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                <p className="text-[11px] text-slate-600">Biaya / 100 Sapi</p>
                <p className="font-extrabold text-slate-900">{formatRupiah(row.costPer100)}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                <p className="text-[11px] text-slate-600">Recall</p>
                <p className="font-extrabold text-teal-900">{(row.recall * 100).toFixed(1)}%</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                <p className="text-[11px] text-slate-600">AUC / ECE</p>
                <p className="font-extrabold text-slate-900">
                  {formatDecimalID(row.rocAuc, 3)} / {formatDecimalID(row.ece, 4)}
                </p>
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Table D1-A / D1-B / D1-C + Cost visual */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-teal-800" aria-hidden="true" />
          <h3 className="text-base font-extrabold text-slate-900">
            Tabel Ringkasan v4: D1-A, D1-B, D1-C
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                <th className="px-3 py-2.5 font-bold">Kode</th>
                <th className="px-3 py-2.5 font-bold">Skenario Model</th>
                <th className="px-3 py-2.5 text-right font-bold">Biaya Total</th>
                <th className="px-3 py-2.5 text-right font-bold">Biaya / 100</th>
                <th className="px-3 py-2.5 text-right font-bold">Recall</th>
                <th className="px-3 py-2.5 text-right font-bold">ROC AUC</th>
                <th className="px-3 py-2.5 text-right font-bold">ECE</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-900">
              {V4_SUMMARY_ROWS.map((row) => (
                <tr key={row.cohort} className={row.cohort === 'D1-C' ? 'bg-teal-50/50' : ''}>
                  <td className="px-3 py-2.5 font-extrabold">{row.cohort}</td>
                  <td className="px-3 py-2.5">
                    <p className="font-bold">{row.scenario}</p>
                    <p className="text-[11px] text-slate-600">{row.sourceNote}</p>
                  </td>
                  <td className="px-3 py-2.5 text-right font-bold">
                    {formatRupiah(row.totalCost)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-bold">
                    {formatRupiah(row.costPer100)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-bold text-teal-900">
                    {(row.recall * 100).toFixed(1)}%
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold">
                    {formatDecimalID(row.rocAuc, 3)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold">
                    {formatDecimalID(row.ece, 4)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Simple horizontal cost bars */}
        <div className="mt-4 space-y-2.5 rounded-xl bg-slate-50 p-4">
          <p className="text-xs font-bold text-slate-800">Visualisasi Biaya Total (Rasio 10:1)</p>
          {V4_SUMMARY_ROWS.map((row) => (
            <div key={row.cohort} className="space-y-1">
              <div className="flex justify-between text-xs font-semibold text-slate-800">
                <span>
                  {row.cohort} — {row.scenario}
                </span>
                <span>{formatRupiah(row.totalCost)}</span>
              </div>
              <div className="h-4 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className={`h-full rounded-full ${
                    row.cohort === 'D1-C' ? 'bg-teal-700' : 'bg-slate-600'
                  }`}
                  style={{ width: `${(row.totalCost / maxCost) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Dataset 2 Ceiling effect warning */}
      <section className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-5 text-amber-950">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-amber-800" aria-hidden="true" />
          <div className="space-y-1.5">
            <h3 className="text-base font-extrabold">
              Kejujuran Akademis — Efek Langit-Langit Dataset 2 (AUC = 1,0)
            </h3>
            <p className="text-sm leading-relaxed">{LOCAL_D2_NOTE.summary}</p>
            <p className="text-xs font-semibold">
              Rujukan file lokal: <code>hasil_d2/info_data.json</code> &amp;{' '}
              <code>hasil_d2/ringkasan_rasio_10.csv</code>.
            </p>
          </div>
        </div>
      </section>

      {/* Full local benchmark reference table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center gap-2">
          <FileSpreadsheet className="h-5 w-5 text-slate-700" aria-hidden="true" />
          <h3 className="text-base font-extrabold text-slate-900">
            Referensi Hasil Dataset 1 (hasil_d1/ringkasan_rasio_10.csv)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                <th className="px-3 py-2 font-bold">Model</th>
                <th className="px-3 py-2 text-right font-bold">Ambang</th>
                <th className="px-3 py-2 text-right font-bold">Recall</th>
                <th className="px-3 py-2 text-right font-bold">FN</th>
                <th className="px-3 py-2 text-right font-bold">FP</th>
                <th className="px-3 py-2 text-right font-bold">Total Biaya</th>
                <th className="px-3 py-2 text-right font-bold">ROC AUC</th>
                <th className="px-3 py-2 text-right font-bold">PR AUC</th>
                <th className="px-3 py-2 text-right font-bold">ECE</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-900">
              {LOCAL_D1_BENCHMARK.map((r) => (
                <tr key={r.model}>
                  <td className="px-3 py-2 font-bold">{r.model}</td>
                  <td className="px-3 py-2 text-right">{formatDecimalID(r.threshold, 3)}</td>
                  <td className="px-3 py-2 text-right">{(r.recall * 100).toFixed(1)}%</td>
                  <td className="px-3 py-2 text-right">{r.fn}</td>
                  <td className="px-3 py-2 text-right">{r.fp}</td>
                  <td className="px-3 py-2 text-right font-semibold">
                    {formatRupiah(r.totalCost)}
                  </td>
                  <td className="px-3 py-2 text-right">{formatDecimalID(r.rocAuc, 3)}</td>
                  <td className="px-3 py-2 text-right">{formatDecimalID(r.prAuc, 3)}</td>
                  <td className="px-3 py-2 text-right">{formatDecimalID(r.ece, 4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
