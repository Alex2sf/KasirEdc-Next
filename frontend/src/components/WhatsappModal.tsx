'use client';

import { IconBrandWhatsapp, IconCheck, IconCopy } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { apiFetch } from '@/lib/api';
import { todayWibInput } from '@/lib/format';
import { Modal } from './Modal';
import { ErrorState, LoadingState } from './StateViews';

export function WhatsappModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [date, setDate] = useState(todayWibInput());
  const [copied, setCopied] = useState(false);

  const query = useQuery({
    queryKey: ['wa-summary', date],
    queryFn: () =>
      apiFetch<{ date: string; text: string }>(
        `/reports/whatsapp-summary?date=${encodeURIComponent(date)}`,
      ),
    enabled: open,
  });

  const handleCopy = async () => {
    if (!query.data?.text) return;
    await navigator.clipboard.writeText(query.data.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const waUrl = query.data?.text
    ? `https://wa.me/?text=${encodeURIComponent(query.data.text)}`
    : '#';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Laporan Harian WhatsApp"
      subtitle="Salin atau kirim langsung rekap saldo dan profit harian."
    >
      <div className="space-y-4">
        <div>
          <label
            htmlFor="wa-date"
            className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
          >
            Tanggal Laporan
          </label>
          <input
            id="wa-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        {query.isLoading && <LoadingState label="Menyiapkan teks laporan..." />}
        {query.isError && (
          <ErrorState
            message={
              query.error instanceof Error
                ? query.error.message
                : 'Gagal memuat laporan WhatsApp'
            }
            onRetry={() => query.refetch()}
          />
        )}

        {query.data && (
          <>
            <textarea
              readOnly
              rows={13}
              value={query.data.text}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            />
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                {copied ? (
                  <>
                    <IconCheck className="h-4 w-4 text-emerald-600" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <IconCopy className="h-4 w-4" />
                    <span>Salin Teks</span>
                  </>
                )}
              </button>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#15803D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#166534]"
              >
                <IconBrandWhatsapp className="h-4 w-4" />
                <span>Buka WhatsApp</span>
              </a>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
