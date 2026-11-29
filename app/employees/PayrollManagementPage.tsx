"use client";

// Human Resource Management → Payroll Management.
// Monthly payroll run: generate one payslip per active employee from the
// stored basic salary and the branch HR overtime rate, adjust allowances /
// deductions / overtime, mark paid, browse history and export CSV.

import { useCallback, useEffect, useRef, useState } from "react";
import {
  FiCheck,
  FiDownload,
  FiEdit2,
  FiFileText,
  FiPlus,
  FiRefreshCcw,
  FiTrash2,
  FiX,
} from "react-icons/fi";
import {
  employeeApi,
  payrollApi,
  errorMessage,
  type EmployeeRecord,
  type PayrollRecord,
  type PayrollStatus,
  type PayrollSummary,
  type PaginationMeta,
} from "@/app/lib/api";
import { checkMoney } from "@/app/lib/formValidation";
import { ConfirmDialog } from "@/app/patients/ConfirmDialog";
import { ToastViewport, type ToastItem } from "@/app/patients/Toast";

const PAGE_SIZE = 10;
const INPUT_CLS =
  "h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 text-xs text-[var(--text)] outline-none focus:border-[var(--primary)]";
const BTN_CLS =
  "inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed";

const EMPTY_SUMMARY: PayrollSummary = { total: 0, paid: 0, unpaid: 0, gross: "0.00", net: "0.00" };
const EMPTY_PAGINATION: PaginationMeta = { page: 1, limit: PAGE_SIZE, total: 0, totalPages: 1 };

interface EditForm {
  allowances: string;
  overtimeHours: string;
  deductions: string;
  notes: string;
  paymentMethod: string;
  status: PayrollStatus;
}

const editFormFrom = (row: PayrollRecord): EditForm => ({
  allowances: row.allowances,
  overtimeHours: row.overtimeHours,
  deductions: row.deductions,
  notes: row.notes ?? "",
  paymentMethod: row.paymentMethod ?? "",
  status: row.status,
});

const num = (value: string): number => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

const money = (value: string): string => `৳${num(value).toLocaleString("en-BD", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function computePreview(basic: string, rate: string, form: EditForm) {
  const base = num(basic);
  const overtime = Math.round(num(form.overtimeHours) * (base / 160) * num(rate) * 100) / 100;
  const gross = Math.round((base + num(form.allowances) + overtime) * 100) / 100;
  const net = Math.round((gross - num(form.deductions)) * 100) / 100;
  return { overtime, gross, net };
}

function currentMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(value: string): string {
  const [year, month] = value.split("-");
  const names = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return `${names[Number(month) - 1] ?? month} ${year}`;
}

function formatDateTime(value: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleString();
}

function csvCell(value: string | number | null | undefined): string {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export function PayrollManagementPage({ onBack }: { onBack?: () => void }) {
  const [month, setMonth] = useState(currentMonth);
  const [rows, setRows] = useState<PayrollRecord[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>(EMPTY_PAGINATION);
  const [summary, setSummary] = useState<PayrollSummary>(EMPTY_SUMMARY);
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [employeeFilter, setEmployeeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastId = useRef(0);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<EditForm | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [slipId, setSlipId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const notify = useCallback((kind: ToastItem["kind"], message: string) => {
    toastId.current += 1;
    setToasts((prev) => [...prev.slice(-3), { id: toastId.current, kind, message }]);
  }, []);

  useEffect(() => {
    let alive = true;
    const timer = setTimeout(async () => {
      try {
        const result = await employeeApi.list({ limit: 100, status: "active" });
        if (alive) setEmployees(result.data);
      } catch {
        // The filter simply stays empty if the employee list cannot be loaded.
      }
    }, 0);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    let alive = true;
    const timer = setTimeout(async () => {
      if (!alive) return;
      setLoading(true);
      setError("");
      try {
        const result = await payrollApi.list({
          month,
          page,
          limit: PAGE_SIZE,
          ...(employeeFilter ? { employeeId: Number(employeeFilter) } : {}),
          ...(statusFilter ? { status: statusFilter as PayrollStatus } : {}),
          ...(search.trim() ? { search: search.trim() } : {}),
        });
        if (!alive) return;
        setRows(result.data);
        setPagination(result.pagination);
        setSummary(result.summary);
      } catch (err) {
        if (alive) setError(errorMessage(err));
      } finally {
        if (alive) setLoading(false);
      }
    }, 0);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [month, page, employeeFilter, statusFilter, search, reloadKey]);

  const reload = () => setReloadKey((key) => key + 1);

  const resetFilters = () => {
    setEmployeeFilter("");
    setStatusFilter("");
    setSearch("");
    setPage(1);
  };

  const handleGenerate = async () => {
    setGenerating(true);
    setError("");
    try {
      const result = await payrollApi.generate(month);
      notify(
        "success",
        `Payroll generated: ${result.created} created, ${result.restored} restored, ${result.skipped} skipped.`,
      );
      if (result.warnings.length) notify("error", result.warnings[0]);
      setPage(1);
      reload();
    } catch (err) {
      notify("error", errorMessage(err));
    } finally {
      setGenerating(false);
    }
  };

  const handleMarkPaid = async (row: PayrollRecord) => {
    setBusyId(row.id);
    try {
      await payrollApi.update(row.id, { status: row.status === "PAID" ? "UNPAID" : "PAID" });
      notify("success", row.status === "PAID" ? `${row.employee.name} marked unpaid.` : `${row.employee.name} marked paid.`);
      reload();
    } catch (err) {
      notify("error", errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const startEdit = (row: PayrollRecord) => {
    setEditingId(row.id);
    setEditForm(editFormFrom(row));
  };

  const saveEdit = async (row: PayrollRecord) => {
    if (!editForm) return;
    for (const [field, label] of [
      ["allowances", "Allowances"],
      ["overtimeHours", "Overtime hours"],
      ["deductions", "Deductions"],
    ] as const) {
      const issue = checkMoney(editForm[field], label);
      if (issue) {
        notify("error", issue);
        return;
      }
    }
    setBusyId(row.id);
    try {
      await payrollApi.update(row.id, {
        allowances: editForm.allowances || "0",
        overtimeHours: editForm.overtimeHours || "0",
        deductions: editForm.deductions || "0",
        notes: editForm.notes || null,
        paymentMethod: editForm.paymentMethod || null,
        status: editForm.status,
      });
      notify("success", `Payslip saved for ${row.employee.name}.`);
      setEditingId(null);
      setEditForm(null);
      reload();
    } catch (err) {
      notify("error", errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (deleteId === null) return;
    setBusyId(deleteId);
    try {
      await payrollApi.remove(deleteId);
      notify("success", "Payslip removed.");
      setDeleteId(null);
      reload();
    } catch (err) {
      notify("error", errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleExport = async () => {
    try {
      const result = await payrollApi.list({
        month,
        ...(employeeFilter ? { employeeId: Number(employeeFilter) } : {}),
        ...(statusFilter ? { status: statusFilter as PayrollStatus } : {}),
        ...(search.trim() ? { search: search.trim() } : {}),
        page: 1,
        limit: 100,
      });
      const header = [
        "Month", "Employee Code", "Employee", "Basic Salary", "Allowances", "Overtime Hours",
        "Overtime Rate", "Overtime Pay", "Gross Salary", "Deductions", "Net Salary", "Status", "Paid At", "Notes",
      ];
      const lines = result.data.map((row) =>
        [
          row.payrollMonth, row.employee.employeeCode, row.employee.name, row.basicSalary, row.allowances,
          row.overtimeHours, row.overtimeRate, row.overtimePay, row.grossSalary, row.deductions,
          row.netSalary, row.status, row.paidAt, row.notes,
        ].map(csvCell).join(","),
      );
      const blob = new Blob([[header.map(csvCell).join(","), ...lines].join("\r\n")], {
        type: "text/csv;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `payroll-${month}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      notify("success", `Exported ${result.data.length} payslips.`);
    } catch (err) {
      notify("error", errorMessage(err));
    }
  };

  const slip = rows.find((row) => row.id === slipId) ?? null;
  const hasFilters = Boolean(employeeFilter || statusFilter || search.trim());

  return (
    <div className="space-y-6">
      {onBack && (
        <button
          onClick={onBack}
          className="text-xs font-bold text-[var(--primary)] hover:text-[var(--primary-dark)] cursor-pointer"
        >
          ← Back to Human Resource Management
        </button>
      )}

      <div className="card p-5 rounded-2xl border border-[var(--border)] shadow-sm">
        <span className="text-[10px] uppercase font-extrabold tracking-widest text-[var(--muted)]">
          Human Resource Management
        </span>
        <h3 className="font-black text-xl text-[var(--primary-dark)] mt-0.5">Payroll Management</h3>
        <p className="text-xs text-[var(--muted)] mt-1">
          Generate a monthly run for active employees, adjust each payslip, mark it paid and export the ledger.
        </p>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-[minmax(0,12rem)_auto] gap-3 items-end max-w-3xl">
          <div>
            <label htmlFor="payroll-month" className="block text-[10px] font-bold uppercase text-[var(--muted)] mb-1">
              Payroll month
            </label>
            <input
              id="payroll-month"
              type="month"
              value={month}
              onChange={(e) => {
                setMonth(e.target.value);
                setPage(1);
              }}
              className={INPUT_CLS}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating || !month}
              className={`${BTN_CLS} bg-[var(--primary)] text-white hover:bg-[var(--primary-dark)]`}
            >
              {generating ? <span className="animate-spin rounded-full h-3 w-3 border-b-2 border-white" /> : <FiPlus />}
              {generating ? "Generating…" : "Generate payroll"}
            </button>
            <button
              type="button"
              onClick={handleExport}
              className={`${BTN_CLS} border border-[var(--border)] bg-[var(--card)] text-[var(--muted)] hover:text-[var(--text)]`}
            >
              <FiDownload /> Export CSV
            </button>
          </div>
        </div>
      </div>

      {error && <div className="alert-error" role="alert">{error}</div>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "Payslips", value: String(summary.total), tone: "text-[var(--primary-dark)]" },
          { label: "Paid", value: String(summary.paid), tone: "text-emerald-600" },
          { label: "Unpaid", value: String(summary.unpaid), tone: "text-amber-600" },
          { label: "Net payroll", value: money(summary.net), tone: "text-[var(--primary-dark)]" },
        ].map((tile) => (
          <div key={tile.label} className="card rounded-xl border border-[var(--border)] px-4 py-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">{tile.label}</p>
            <p className={`text-lg font-black ${tile.tone}`}>{tile.value}</p>
          </div>
        ))}
      </div>

      <div className="card p-5 rounded-2xl border border-[var(--border)] shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-black text-[var(--primary-dark)]">Payslips · {monthLabel(month)}</h4>
            <p className="text-[11px] text-[var(--muted)]">
              Gross {money(summary.gross)} · Net {money(summary.net)} (all matching records)
            </p>
          </div>
          <div className="flex gap-2">
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className={`${BTN_CLS} text-[var(--muted)] hover:text-[var(--text)]`}
              >
                <FiX /> Clear
              </button>
            )}
            <button
              type="button"
              onClick={reload}
              className={`${BTN_CLS} border border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)]`}
            >
              <FiRefreshCcw /> Refresh
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-[minmax(0,14rem)_9rem_minmax(0,12rem)] gap-3">
          <div>
            <label htmlFor="payroll-employee" className="block text-[10px] font-bold uppercase text-[var(--muted)] mb-1">
              Employee
            </label>
            <select
              id="payroll-employee"
              value={employeeFilter}
              onChange={(e) => {
                setEmployeeFilter(e.target.value);
                setPage(1);
              }}
              className={INPUT_CLS}
            >
              <option value="">All employees</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>{emp.name} ({emp.employeeCode})</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="payroll-status" className="block text-[10px] font-bold uppercase text-[var(--muted)] mb-1">
              Status
            </label>
            <select
              id="payroll-status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className={INPUT_CLS}
            >
              <option value="">All</option>
              <option value="UNPAID">Unpaid</option>
              <option value="PAID">Paid</option>
            </select>
          </div>
          <div>
            <label htmlFor="payroll-search" className="block text-[10px] font-bold uppercase text-[var(--muted)] mb-1">
              Search
            </label>
            <input
              id="payroll-search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Name or employee code"
              className={INPUT_CLS}
            />
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {loading ? (
            <div className="flex justify-center py-10">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-[var(--primary)]" />
            </div>
          ) : rows.length === 0 ? (
            <p className="text-center text-xs text-[var(--muted)] py-10">
              {hasFilters
                ? "No payslips match these filters."
                : "No payslips generated for this month yet. Choose Generate payroll."}
            </p>
          ) : (
            rows.map((row) => {
              const isEditing = editingId === row.id;
              const form = isEditing && editForm ? editForm : null;
              const totals = form ? computePreview(row.basicSalary, row.overtimeRate, form) : null;
              return (
                <div key={row.id} className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 sm:p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[var(--text)]">{row.employee.name}</span>
                        <span className="text-[10px] font-bold text-[var(--muted)]">{row.employee.employeeCode}</span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[9px] font-black uppercase ${
                            row.status === "PAID"
                              ? "bg-emerald-50 text-emerald-600 border-emerald-200"
                              : "bg-amber-50 text-amber-600 border-amber-200"
                          }`}
                        >
                          {row.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--muted)]">
                        {row.employee.designation?.name ?? "—"}
                        {row.employee.department?.name ? ` · ${row.employee.department.name}` : ""}
                        {" · Basic "}
                        {money(row.basicSalary)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setSlipId(row.id)}
                        className={`${BTN_CLS} text-[var(--primary)] hover:bg-[var(--primary-soft)]`}
                      >
                        <FiFileText /> Payslip
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMarkPaid(row)}
                        disabled={busyId === row.id}
                        className={`${BTN_CLS} border border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)]`}
                      >
                        <FiCheck /> {row.status === "PAID" ? "Unmark" : "Mark paid"}
                      </button>
                      <button
                        type="button"
                        onClick={() => (isEditing ? (setEditingId(null), setEditForm(null)) : startEdit(row))}
                        className={`${BTN_CLS} border border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)]`}
                      >
                        <FiEdit2 /> {isEditing ? "Cancel" : "Edit"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteId(row.id)}
                        className={`${BTN_CLS} text-rose-500 hover:bg-rose-50`}
                        aria-label={`Delete payslip for ${row.employee.name}`}
                      >
                        <FiTrash2 />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                    <div className="rounded-lg bg-[var(--card)] border border-[var(--border)] px-3 py-2">
                      <span className="block text-[9px] font-bold uppercase text-[var(--muted)]">Allowances</span>
                      <span className="font-bold">{money(row.allowances)}</span>
                    </div>
                    <div className="rounded-lg bg-[var(--card)] border border-[var(--border)] px-3 py-2">
                      <span className="block text-[9px] font-bold uppercase text-[var(--muted)]">Overtime</span>
                      <span className="font-bold">
                        {row.overtimeHours} h · {money(row.overtimePay)}
                      </span>
                    </div>
                    <div className="rounded-lg bg-[var(--card)] border border-[var(--border)] px-3 py-2">
                      <span className="block text-[9px] font-bold uppercase text-[var(--muted)]">Deductions</span>
                      <span className="font-bold">{money(row.deductions)}</span>
                    </div>
                    <div className="rounded-lg bg-[var(--card)] border border-[var(--border)] px-3 py-2">
                      <span className="block text-[9px] font-bold uppercase text-[var(--muted)]">Net salary</span>
                      <span className="font-black text-[var(--primary-dark)]">{money(row.netSalary)}</span>
                    </div>
                  </div>

                  {isEditing && form && (
                    <div className="mt-3 pt-3 border-t border-[var(--border)]">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-3xl">
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-[var(--muted)] mb-1">
                            Allowances
                          </label>
                          <input
                            value={form.allowances}
                            onChange={(e) => setEditForm({ ...form, allowances: e.target.value })}
                            className={INPUT_CLS}
                            inputMode="decimal"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-[var(--muted)] mb-1">
                            Overtime hours
                          </label>
                          <input
                            value={form.overtimeHours}
                            onChange={(e) => setEditForm({ ...form, overtimeHours: e.target.value })}
                            className={INPUT_CLS}
                            inputMode="decimal"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-[var(--muted)] mb-1">
                            Deductions
                          </label>
                          <input
                            value={form.deductions}
                            onChange={(e) => setEditForm({ ...form, deductions: e.target.value })}
                            className={INPUT_CLS}
                            inputMode="decimal"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-[var(--muted)] mb-1">
                            Status
                          </label>
                          <select
                            value={form.status}
                            onChange={(e) => setEditForm({ ...form, status: e.target.value as PayrollStatus })}
                            className={INPUT_CLS}
                          >
                            <option value="UNPAID">Unpaid</option>
                            <option value="PAID">Paid</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-[var(--muted)] mb-1">
                            Payment method
                          </label>
                          <input
                            value={form.paymentMethod}
                            onChange={(e) => setEditForm({ ...form, paymentMethod: e.target.value })}
                            placeholder="Cash / Bank / Mobile banking"
                            className={INPUT_CLS}
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-[var(--muted)] mb-1">
                            Notes
                          </label>
                          <input
                            value={form.notes}
                            onChange={(e) => setEditForm({ ...form, notes: e.target.value })}
                            className={INPUT_CLS}
                          />
                        </div>
                      </div>
                      <p className="mt-2 text-[11px] text-[var(--muted)]">
                        Overtime rate {row.overtimeRate}× · Overtime pay{" "}
                        {totals ? totals.overtime.toFixed(2) : "0.00"} · Gross{" "}
                        {totals ? totals.gross.toFixed(2) : "0.00"} · Net{" "}
                        {totals ? totals.net.toFixed(2) : "0.00"}
                      </p>
                      <div className="mt-3 flex gap-2">
                        <button
                          type="button"
                          onClick={() => saveEdit(row)}
                          disabled={busyId === row.id}
                          className={`${BTN_CLS} bg-[var(--primary)] text-white hover:bg-[var(--primary-dark)]`}
                        >
                          {busyId === row.id ? "Saving…" : "Save payslip"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {pagination.totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between text-[11px] text-[var(--muted)]">
            <span>
              Page {pagination.page} of {pagination.totalPages} · {pagination.total} payslips
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className={`${BTN_CLS} border border-[var(--border)] disabled:opacity-40`}
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className={`${BTN_CLS} border border-[var(--border)] disabled:opacity-40`}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {slip && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" onClick={() => setSlipId(null)}>
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
          <div
            className="relative w-full max-w-lg rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-2xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSlipId(null)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-[var(--muted)] hover:bg-[var(--bg)]"
              aria-label="Close payslip"
            >
              <FiX />
            </button>
            <span className="text-[10px] uppercase font-extrabold tracking-widest text-[var(--muted)]">
              Payslip
            </span>
            <h4 className="text-lg font-black text-[var(--primary-dark)]">{slip.employee.name}</h4>
            <p className="text-[11px] text-[var(--muted)]">
              {slip.employee.employeeCode} · {monthLabel(slip.payrollMonth)} · {slip.status}
            </p>
            <div className="mt-5 space-y-2 text-xs">
              {[
                ["Basic salary", slip.basicSalary],
                ["Allowances", slip.allowances],
                [`Overtime (${slip.overtimeHours} h × ${slip.overtimeRate})`, slip.overtimePay],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between border-b border-[var(--border)] pb-1.5">
                  <span className="text-[var(--muted)]">{label}</span>
                  <span className="font-bold">{money(value)}</span>
                </div>
              ))}
              <div className="flex justify-between pt-1">
                <span className="font-bold">Gross salary</span>
                <span className="font-black">{money(slip.grossSalary)}</span>
              </div>
              <div className="flex justify-between border-b border-[var(--border)] pb-1.5">
                <span className="text-[var(--muted)]">Deductions</span>
                <span className="font-bold text-rose-500">− {money(slip.deductions)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="font-black text-[var(--primary-dark)]">Net salary</span>
                <span className="font-black text-[var(--primary-dark)]">{money(slip.netSalary)}</span>
              </div>
            </div>
            <p className="mt-4 text-[11px] text-[var(--muted)]">
              Paid at: {formatDateTime(slip.paidAt)} · Method: {slip.paymentMethod ?? "—"}
            </p>
            {slip.notes && <p className="mt-1 text-[11px] text-[var(--muted)]">Notes: {slip.notes}</p>}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={deleteId !== null}
        title="Delete payslip"
        message="This payslip will be removed from the payroll ledger."
        confirmLabel="Delete"
        danger
        loading={busyId !== null}
        onConfirm={handleDelete}
        onClose={() => setDeleteId(null)}
      />
      <ToastViewport toasts={toasts} onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))} />
    </div>
  );
}
