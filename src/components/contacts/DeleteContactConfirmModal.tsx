'use client';

import React, { useEffect } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';

interface DeleteContactConfirmModalProps {
  open: boolean;
  contactName?: string;
  count?: number;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteContactConfirmModal({
  open,
  contactName,
  count = 1,
  onCancel,
  onConfirm,
}: DeleteContactConfirmModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  const isBulk = count > 1;
  const label = isBulk
    ? `${count} selected contacts`
    : contactName
    ? `"${contactName}"`
    : 'this contact';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-contact-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-[#0E1117]/95 border border-red-500/30 p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5 text-red-400" />
            </div>
            <div className="space-y-1">
              <h3
                id="delete-contact-title"
                className="text-sm font-semibold text-white"
              >
                {isBulk ? `Delete ${count} Contacts?` : 'Delete Contact?'}
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                This will permanently remove <strong className="text-slate-200">{label}</strong> from your directory. Linked inbox threads and past appointments remain intact.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/[0.06] cursor-pointer"
            aria-label="Close confirmation dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/[0.07]">
          <button
            type="button"
            onClick={onCancel}
            className="pd-btn-secondary px-3.5 py-2 rounded-xl text-xs font-medium text-slate-200 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {isBulk ? `Delete ${count} Contacts` : 'Confirm Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}
