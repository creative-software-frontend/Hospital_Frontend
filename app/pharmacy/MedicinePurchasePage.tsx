// app/pharmacy/MedicinePurchasePage.tsx
// Pharmacy Management → Medicine Purchase. Create batches (stock inbound) backed by /api/pharmacy/batches.

"use client";

import { useCallback, useEffect, useState } from "react";
import {
  FiEdit2,
  FiPlus,
  FiRefreshCcw,
  FiSearch,
  FiTrash2,
  FiX,
} from "react-icons/fi";
import {
  errorMessage,
  medicineApi,
  batchApi,
  type BatchRecord,
  type CreateBatchInput,
  type MedicineRecord,
  type PaginationMeta,
} from "@/app/lib/api";
import { checkMoney, checkText } from "@/app/lib/formValidation";
import { ToastViewport, type ToastItem, type ToastKind } from "@/app/patients/Toast";

const PAGE_SIZE = 10;

const INPUT_CLS =
  "w-full bg-[var(--bg)] border border-[var(--border)] rounded-xl px-3 py-2 text-xs font-semibold outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/15 text-[var(--text)]";
const LABEL_CLS = "block text-xs font-semibold text-[var(--muted)] mb-1";
const BTN_GHOST =
  "inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--primary-soft)]/20 text-[var(--muted)] hover:text-[var(--text)] transition-colors cursor-pointer";

interface FormState {
  medicineId: string;
  batchNo: string;
  purchasePrice: string;
  sellingPrice: string;
  quantity: string;
  expiryDate: string;
}

const EMPTY_FORM: FormState = {
  medicineId: "",
  batchNo: "",
  purchasePrice: "",
  sellingPrice: "",
  quantity: "",
  expiryDate: "",
};

interface FieldErrors {
  medicineId?: string;
  batchNo?: string;
  purchasePrice?: string;
  sellingPrice?: string;
  quantity?: string;
  expiryDate?: string;
}

export function MedicinePurchasePage({ onBack }: { onBack?: () => void }) {
  // Medicine search for the dropdown
  const [medicines, setMedicines] = useState<MedicineRecord[]>([]);
  const [medLoading, setMedLoading] = useState(false);

  // Batch list
  const [batches, setBatches] = useState<BatchRecord[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);

  // Form
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<BatchRecord | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((kind: ToastKind, message: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, kind, message }]);
  }, []);
  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Load medicines for dropdown
  useEffect(() => {
    const timer = setTimeout(async () => {
      setMedLoading(true);
      try {
        const result = await medicineApi.list({ limit: 500, search: "" });
        setMedicines(result.data);
      } catch (err) {
        console.error("Failed to load medicines:", err);
      } finally {
        setMedLoading(false);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  // Load batches
  const load = useCallback(async () => {
    setLoading(true);
    try {
      // For now we load all batches by getting medicines first then their batches
      // In a real scenario, we'd have a dedicated endpoint
      const result = await medicineApi.list({
        page,
        limit: PAGE_SIZE,
        search: searchTerm || undefined,
      });
      // We need to fetch batches for each medicine - for simplicity, we'll show batches in the modal
      setLoading(false);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
      setLoading(false);
    }
  }, [page, searchTerm]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load, reloadKey]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchTerm(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const totalPages = pagination?.totalPages ?? 1;
  const safePage = Math.min(page, Math.max(1, totalPages));

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM });
    setFieldErrors({});
    setFormError("");
    setFormOpen(true);
  };

  const openEdit = (batch: BatchRecord) => {
    setEditing(batch);
    setForm({
      medicineId: String(batch.medicineId),
      batchNo: batch.batchNo,
      purchasePrice: batch.purchasePrice,
      sellingPrice: batch.sellingPrice,
      quantity: String(batch.quantity),
      expiryDate: batch.expiryDate.split("T")[0], // YYYY-MM-DD
    });
    setFieldErrors({});
    setFormError("");
    setFormOpen(true);
  };

  const closeForm = () => {
    if (saving) return;
    setFormOpen(false);
    setEditing(null);
  };

  const submit = async () => {
    const errors: FieldErrors = {};
    if (!form.medicineId) errors.medicineId = "Medicine is required.";

    if (!form.batchNo.trim()) errors.batchNo = "Batch number is required.";
    else if (checkText(form.batchNo, 100, "Batch number")) errors.batchNo = checkText(form.batchNo, 100, "Batch number");

    const purchasePriceError = checkMoney(form.purchasePrice, "Purchase Price");
    if (purchasePriceError) errors.purchasePrice = purchasePriceError;

    const sellingPriceError = checkMoney(form.sellingPrice, "Selling Price");
    if (sellingPriceError) errors.sellingPrice = sellingPriceError;

    const qty = Number(form.quantity);
    if (!Number.isInteger(qty) || qty <= 0) {
      errors.quantity = "Quantity must be a positive whole number.";
    }

    if (!form.expiryDate) errors.expiryDate = "Expiry date is required.";
    else {
      const exp = new Date(form.expiryDate);
      const now = new Date();
      now.setHours(0, 0, 0, 0);
      if (exp < now) errors.expiryDate = "Expiry date cannot be in the past.";
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    setFormError("");
    try {
      const input: CreateBatchInput = {
        medicineId: Number(form.medicineId),
        batchNo: form.batchNo.trim(),
        purchasePrice: Number(form.purchasePrice),
        sellingPrice: Number(form.sellingPrice),
        quantity: qty,
        expiryDate: new Date(form.expiryDate).toISOString(),
      };

      if (editing) {
        // Note: backend doesn't have update batch, so we'd need to handle differently
        // For now, we'll just show an error or create new
        notify("error", "Batch editing not supported. Please create a new batch.");
      } else {
        await batchApi.create(input);
        notify("success", `Batch "${input.batchNo}" added for ${medicines.find(m => m.id === input.medicineId)?.genericName ?? "medicine"}.`);
      }
      setFormOpen(false);
      setEditing(null);
      setPage(1);
      setSearchTerm("");
      setSearchInput("");
      setReloadKey((k) => k + 1);
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--primary)] hover:text-[var(--primary-dark)] transition-colors cursor-pointer"
        >
          ← Back to Pharmacy Management
        </button>
      )}

      <div className="card p-5 rounded-2xl border border-[var(--border)] shadow-sm">
        <span className="text-[10px] uppercase font-extrabold tracking-widest text-[var(--muted)]">
          Pharmacy Management
        </span>
        <h3 className="font-black text-xl text-[var(--primary-dark)] mt-0.5">Medicine Purchase</h3>
        <p className="text-xs text-[var(--muted)] mt-1.5 leading-relaxed max-w-3xl">
          Record medicine purchases (stock inbound). Each purchase creates a batch with quantity, prices, and expiry date.
        </p>
      </div>

      <div className="card p-5 rounded-2xl border border-[var(--border)] shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-extrabold text-[var(--text)]">Purchase Records (Batches)</h4>
            <p className="text-xs text-[var(--muted)]">
              {loading ? "Loading…" : "Select a medicine to view its batches"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)] w-3.5 h-3.5" />
              <input
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setPage(1);
                }}
                placeholder="Search medicine..."
                className="pl-9 w-64 max-w-full bg-[var(--bg)] border border-[var(--border)] rounded-xl px-3 py-2 text-xs font-semibold outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/15"
              />
            </div>
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className={BTN_GHOST}
              title="Refresh"
            >
              <FiRefreshCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white transition-all duration-200 active:scale-[0.98] cursor-pointer"
              style={{ background: "var(--primary)" }}
            >
              <FiPlus className="w-3.5 h-3.5" />
              Add Purchase
            </button>
          </div>
        </div>

        {error && <p className="text-sm alert-error">{error}</p>}

        {loading ? (
          <div className="py-10 text-center">
            <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-[var(--primary)]" />
          </div>
        ) : medicines.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border)] px-4 py-12 text-center">
            <p className="text-xs font-bold text-[var(--muted)]">
              No medicines found. Add medicines first from the Medicine page.
            </p>
          </div>
        ) : (
          // Medicine selector + batch list
          <div className="space-y-4">
            <div className="flex items-center gap-3 flex-wrap">
              <label className="text-xs font-semibold text-[var(--muted)]">Medicine:</label>
              <select
                value={form.medicineId}
                onChange={(e) => setForm(f => ({ ...f, medicineId: e.target.value }))}
                className="w-64 max-w-full bg-[var(--bg)] border border-[var(--border)] rounded-xl px-3 py-2 text-xs font-semibold outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/15 text-[var(--text)]"
              >
                <option value="">Select a medicine...</option>
                {medicines.map((m) => (
                  <option key={m.id} value={String(m.id)}>
                    {m.genericName} ({m.medicineCode}){m.brandName ? ` - ${m.brandName}` : ""}
                  </option>
                ))}
              </select>
            </div>

            {form.medicineId ? (
              <BatchList
                medicineId={Number(form.medicineId)}
                medicineName={medicines.find(m => m.id === Number(form.medicineId))?.genericName ?? ""}
                reloadKey={reloadKey}
                onEdit={openEdit}
              />
            ) : (
              <p className="text-xs text-[var(--muted)] py-4">Select a medicine above to view its purchase batches.</p>
            )}
          </div>
        )}
      </div>

      {formOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4 sm:p-6"
          onClick={() => !saving && closeForm()}
        >
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
          <div
            className="relative bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-2xl w-full max-w-lg flex flex-col max-h-[92vh] overflow-y-auto p-6 sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeForm}
              disabled={saving}
              className="absolute top-4 right-4 p-1.5 rounded-xl text-[var(--muted)] hover:bg-[var(--bg)] hover:text-[var(--text)] transition-colors disabled:opacity-50 cursor-pointer"
              aria-label="Close"
            >
              <FiX className="w-4 h-4" />
            </button>
            <span className="text-[10px] uppercase font-extrabold tracking-widest text-[var(--muted)]">
              Pharmacy Management
            </span>
            <h3 className="font-black text-xl text-[var(--primary-dark)] mt-0.5">
              {editing ? "Edit Batch" : "Add Purchase (New Batch)"}
            </h3>

            {formError && <div className="mt-4 alert-error text-xs">{formError}</div>}

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-3xl">
              <div>
                <label className={LABEL_CLS}>Medicine *</label>
                <select
                  value={form.medicineId}
                  onChange={(e) => setForm(f => ({ ...f, medicineId: e.target.value }))}
                  disabled={saving || !!editing}
                  className={INPUT_CLS}
                >
                  <option value="">Select medicine...</option>
                  {medicines.map((m) => (
                    <option key={m.id} value={String(m.id)}>
                      {m.genericName} ({m.medicineCode}){m.brandName ? ` - ${m.brandName}` : ""}
                    </option>
                  ))}
                </select>
                {fieldErrors.medicineId && <p className="text-[10px] font-bold text-rose-500 mt-1">{fieldErrors.medicineId}</p>}
              </div>

              <div>
                <label className={LABEL_CLS}>Batch Number *</label>
                <input
                  className={INPUT_CLS}
                  value={form.batchNo}
                  onChange={(e) => setForm(f => ({ ...f, batchNo: e.target.value }))}
                  disabled={saving || !!editing}
                  placeholder="e.g. BAT-001"
                />
                {fieldErrors.batchNo && <p className="text-[10px] font-bold text-rose-500 mt-1">{fieldErrors.batchNo}</p>}
              </div>

              <div>
                <label className={LABEL_CLS}>Purchase Price *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className={INPUT_CLS}
                  value={form.purchasePrice}
                  onChange={(e) => setForm(f => ({ ...f, purchasePrice: e.target.value }))}
                  disabled={saving}
                  placeholder="0.00"
                />
                {fieldErrors.purchasePrice && <p className="text-[10px] font-bold text-rose-500 mt-1">{fieldErrors.purchasePrice}</p>}
              </div>

              <div>
                <label className={LABEL_CLS}>Selling Price *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className={INPUT_CLS}
                  value={form.sellingPrice}
                  onChange={(e) => setForm(f => ({ ...f, sellingPrice: e.target.value }))}
                  disabled={saving}
                  placeholder="0.00"
                />
                {fieldErrors.sellingPrice && <p className="text-[10px] font-bold text-rose-500 mt-1">{fieldErrors.sellingPrice}</p>}
              </div>

              <div>
                <label className={LABEL_CLS}>Quantity *</label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  className={INPUT_CLS}
                  value={form.quantity}
                  onChange={(e) => setForm(f => ({ ...f, quantity: e.target.value }))}
                  disabled={saving}
                  placeholder="100"
                />
                {fieldErrors.quantity && <p className="text-[10px] font-bold text-rose-500 mt-1">{fieldErrors.quantity}</p>}
              </div>

              <div>
                <label className={LABEL_CLS}>Expiry Date *</label>
                <input
                  type="date"
                  className={INPUT_CLS}
                  value={form.expiryDate}
                  onChange={(e) => setForm(f => ({ ...f, expiryDate: e.target.value }))}
                  disabled={saving}
                  min={new Date().toISOString().split("T")[0]}
                />
                {fieldErrors.expiryDate && <p className="text-[10px] font-bold text-rose-500 mt-1">{fieldErrors.expiryDate}</p>}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                className="px-4 py-2.5 bg-[var(--bg)] hover:bg-[var(--primary-soft)]/20 border border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)] rounded-xl text-xs font-bold transition-colors disabled:opacity-60 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submit}
                disabled={saving}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-white transition-all duration-200 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
                style={{ background: "var(--primary)" }}
              >
                {saving ? "Saving…" : editing ? "Save changes" : "Add purchase"}
              </button>
            </div>
          </div>
        </div>
      )}

      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

// Separate component for batch list to allow independent reloading
function BatchList({
  medicineId,
  medicineName,
  reloadKey,
  onEdit,
}: {
  medicineId: number;
  medicineName: string;
  reloadKey: number;
  onEdit: (batch: BatchRecord) => void;
}) {
  const [batches, setBatches] = useState<BatchRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((kind: ToastKind, message: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, kind, message }]);
  }, []);
  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const result = await batchApi.list(medicineId);
        setBatches(result.data);
        setError("");
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        setLoading(false);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [medicineId, reloadKey]);

  return (
    <div className="space-y-3">
      {error && <p className="text-sm alert-error">{error}</p>}

      <div className="flex items-center justify-between">
        <h5 className="text-xs font-bold text-[var(--text)]">Batches for {medicineName}</h5>
        <span className="text-[10px] font-bold text-[var(--muted)]">
          {batches.length} batch{batches.length !== 1 ? "es" : ""}
        </span>
      </div>

      {loading ? (
        <div className="py-6 text-center">
          <div className="inline-block animate-spin rounded-full h-5 w-5 border-b-2 border-[var(--primary)]" />
        </div>
      ) : batches.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border)] px-4 py-8 text-center">
          <p className="text-xs font-bold text-[var(--muted)]">No batches for this medicine yet.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[var(--border)]">
          <table className="min-w-[720px] w-full">
            <thead>
              <tr className="bg-[var(--bg)]">
                {["ID", "Batch No", "Purchase Price", "Selling Price", "Qty", "Expiry", "Status", "Actions"].map((col) => (
                  <th
                    key={col}
                    className="text-left text-[11px] font-bold text-[var(--muted)] px-3 py-3 border-b border-[var(--border)] whitespace-nowrap"
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {batches.map((batch) => (
                <tr key={batch.id} className="hover:bg-[var(--primary-soft)]/10 transition-colors">
                  <td className="text-[12px] font-bold text-[var(--muted)] px-3 py-3 border-b border-[var(--border)]">
                    #{batch.id}
                  </td>
                  <td className="text-[12px] font-bold text-[var(--text)] px-3 py-3 border-b border-[var(--border)]">
                    {batch.batchNo}
                  </td>
                  <td className="text-[12px] text-[var(--text)] px-3 py-3 border-b border-[var(--border)] whitespace-nowrap">
                    {Number(batch.purchasePrice).toFixed(2)}
                  </td>
                  <td className="text-[12px] text-[var(--text)] px-3 py-3 border-b border-[var(--border)] whitespace-nowrap">
                    {Number(batch.sellingPrice).toFixed(2)}
                  </td>
                  <td className="text-[12px] font-semibold text-[var(--text)] px-3 py-3 border-b border-[var(--border)] whitespace-nowrap">
                    {batch.quantity}
                  </td>
                  <td className="text-[12px] text-[var(--text)] px-3 py-3 border-b border-[var(--border)] whitespace-nowrap">
                    {batch.expiryDate ? new Date(batch.expiryDate).toLocaleDateString() : "—"}
                  </td>
                  <td className="px-3 py-3 border-b border-[var(--border)]">
                    <span
                      className={`inline-flex rounded-full px-2 py-1 text-[10px] font-extrabold ${
                        batch.isExpired
                          ? "bg-rose-50 text-rose-700 border border-rose-200"
                          : batch.isExpiringSoon
                          ? "bg-amber-50 text-amber-700 border border-amber-200"
                          : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      }`}
                    >
                      {batch.isExpired ? "Expired" : batch.isExpiringSoon ? "Expiring Soon" : "Active"}
                    </span>
                  </td>
                  <td className="px-3 py-3 border-b border-[var(--border)]">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEdit(batch)}
                        className="p-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--primary-dark)] hover:border-[var(--primary)] transition-colors cursor-pointer"
                        title="Edit batch"
                      >
                        <FiEdit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        className="p-2 rounded-lg border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors cursor-pointer"
                        title="Delete batch"
                        onClick={() => {
                          if (window.confirm(`Delete batch "${batch.batchNo}"?`)) {
                            notify("error", "Batch deletion not implemented in backend yet.");
                          }
                        }}
                      >
                        <FiTrash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}