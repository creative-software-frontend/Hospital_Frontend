import { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { AuthorizationError, NotFoundError } from "../../errors/ApiError";
import { writeAuditLog } from "../../utils/audit";
import { parsePagination, buildPaginationMeta } from "../../utils/pagination";
import type { AuthUser } from "../../types/auth";
import type { GeneratePayrollInput, ListPayrollQuery, UpdatePayrollInput } from "./payroll.validation";

const PAYROLL_SELECT: Prisma.PayrollRecordSelect = {
  id: true,
  branchId: true,
  employeeId: true,
  payrollMonth: true,
  basicSalary: true,
  allowances: true,
  overtimeHours: true,
  overtimeRate: true,
  overtimePay: true,
  grossSalary: true,
  deductions: true,
  netSalary: true,
  status: true,
  paidAt: true,
  paymentMethod: true,
  notes: true,
  createdByUserId: true,
  deletedAt: true,
  createdAt: true,
  updatedAt: true,
  employee: {
    select: {
      id: true,
      name: true,
      employeeCode: true,
      designation: { select: { id: true, name: true } },
      department: { select: { id: true, name: true } },
    },
  },
  createdBy: { select: { id: true, name: true } },
};

const ACCESS_SELECT: Prisma.PayrollRecordSelect = {
  id: true,
  branchId: true,
  deletedAt: true,
  basicSalary: true,
  allowances: true,
  overtimeHours: true,
  overtimeRate: true,
  deductions: true,
  status: true,
};

function isSuperAdmin(user: AuthUser): boolean {
  return user.roles.some((r) => r.seederKey === "SUPER_ADMIN");
}

function toNumber(value: unknown): number {
  if (value === null || value === undefined || value === "") return 0;
  const n = Number(typeof value === "object" && "toString" in value ? value.toString() : value);
  return Number.isFinite(n) ? n : 0;
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function amount(value: number): string {
  return round2(value).toFixed(2);
}

/** Overtime is paid at `hours x (basic / 160) x branch overtimeRate`. */
function computeAmounts(basic: number, allowances: number, hours: number, rate: number, deductions: number) {
  const overtimePay = round2(hours * (basic / 160) * rate);
  const grossSalary = round2(basic + allowances + overtimePay);
  const netSalary = round2(grossSalary - deductions);
  return {
    overtimePay: amount(overtimePay),
    grossSalary: amount(grossSalary),
    netSalary: amount(netSalary),
  };
}

async function resolveBranchId(actor: AuthUser): Promise<number> {
  return actor.branchId;
}

async function getOvertimeRate(branchId: number): Promise<number> {
  const setting = await prisma.hrSetting.findFirst({
    where: { branchId },
    orderBy: { id: "asc" },
    select: { overtimeRate: true },
  });
  const rate = toNumber(setting?.overtimeRate);
  return rate > 0 ? rate : 1;
}

async function getAccessiblePayroll(actor: AuthUser, id: number) {
  const row = await prisma.payrollRecord.findFirst({ where: { id }, select: ACCESS_SELECT });
  if (!row || row.deletedAt) throw new NotFoundError("Payroll record not found");
  if (!isSuperAdmin(actor) && actor.branchId !== row.branchId) {
    throw new AuthorizationError("You do not have permission to access this payroll record");
  }
  return row;
}

export async function listPayrollRecords(actor: AuthUser, query: ListPayrollQuery) {
  const { page, limit } = parsePagination(query as Record<string, unknown>);
  const branchId = await resolveBranchId(actor);

  const where: Prisma.PayrollRecordWhereInput = { branchId, deletedAt: null };
  if (query.month) where.payrollMonth = query.month;
  if (query.employeeId) where.employeeId = query.employeeId;
  if (query.status) where.status = query.status;
  if (query.search) {
    where.employee = {
      is: {
        OR: [
          { name: { contains: query.search } },
          { employeeCode: { contains: query.search } },
        ],
      },
    };
  }

  const summaryWhere: Prisma.PayrollRecordWhereInput = {
    branchId,
    deletedAt: null,
    ...(query.month ? { payrollMonth: query.month } : {}),
  };

  const [rows, total, grouped] = await Promise.all([
    prisma.payrollRecord.findMany({
      where,
      select: PAYROLL_SELECT,
      orderBy: [{ payrollMonth: "desc" }, { employeeId: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.payrollRecord.count({ where }),
    prisma.payrollRecord.groupBy({
      by: ["status"],
      where: summaryWhere,
      _count: { _all: true },
      _sum: { grossSalary: true, netSalary: true },
    }),
  ]);

  const paid = grouped.find((g) => g.status === "PAID")?._count._all ?? 0;
  const unpaid = grouped.find((g) => g.status === "UNPAID")?._count._all ?? 0;
  const summary = {
    total: paid + unpaid,
    paid,
    unpaid,
    gross: amount(grouped.reduce((sum, g) => sum + toNumber(g._sum.grossSalary), 0)),
    net: amount(grouped.reduce((sum, g) => sum + toNumber(g._sum.netSalary), 0)),
  };

  return { data: rows, pagination: buildPaginationMeta(page, limit, total), summary };
}

export async function getPayrollRecord(actor: AuthUser, id: number) {
  await getAccessiblePayroll(actor, id);
  return prisma.payrollRecord.findUnique({ where: { id }, select: PAYROLL_SELECT });
}

/**
 * Creates one payslip per active employee for the requested month. Existing
 * active rows are left untouched (idempotent); soft-deleted rows are restored
 * with a fresh snapshot. The overtime multiplier is read from HR settings at
 * generation time and stored on every row so later changes cannot rewrite
 * historical payslips.
 */
export async function generatePayroll(actor: AuthUser, input: GeneratePayrollInput) {
  const branchId = await resolveBranchId(actor);
  const rate = await getOvertimeRate(branchId);

  const result = await prisma.$transaction(async (tx) => {
    const [employees, existing] = await Promise.all([
      tx.employee.findMany({
        where: { branchId, deletedAt: null, status: "active" },
        select: { id: true, name: true, basicSalary: true },
        orderBy: { name: "asc" },
      }),
      tx.payrollRecord.findMany({
        where: { branchId, payrollMonth: input.month },
        select: { id: true, employeeId: true, deletedAt: true },
      }),
    ]);

    const byEmployee = new Map(existing.map((row) => [row.employeeId, row]));
    let created = 0;
    let restored = 0;
    let skipped = 0;
    const warnings: string[] = [];

    for (const employee of employees) {
      const basic = toNumber(employee.basicSalary);
      if (basic <= 0) {
        skipped += 1;
        warnings.push(`${employee.name} has no basic salary set`);
        continue;
      }
      const previous = byEmployee.get(employee.id);
      const values = {
        branchId,
        employeeId: employee.id,
        payrollMonth: input.month,
        basicSalary: amount(basic),
        allowances: "0.00",
        overtimeHours: "0.00",
        overtimeRate: rate.toFixed(2),
        ...computeAmounts(basic, 0, 0, rate, 0),
        status: "UNPAID",
        paidAt: null,
        paymentMethod: null,
        notes: null,
        createdByUserId: actor.id,
      };

      if (previous && !previous.deletedAt) {
        skipped += 1;
        continue;
      }
      if (previous) {
        await tx.payrollRecord.update({
          where: { id: previous.id },
          data: { ...values, deletedAt: null },
        });
        restored += 1;
      } else {
        await tx.payrollRecord.create({ data: values });
        created += 1;
      }
    }

    return { created, restored, skipped, warnings };
  });

  const records = await prisma.payrollRecord.findMany({
    where: { branchId, payrollMonth: input.month, deletedAt: null },
    select: PAYROLL_SELECT,
    orderBy: { employeeId: "asc" },
  });

  await writeAuditLog({
    module: "payrollRecord",
    action: "generate",
    tableName: "PayrollRecord",
    recordId: input.month,
    newValues: { ...result, rate },
    user: actor,
    branchId,
  });

  return { ...result, records };
}

export async function updatePayrollRecord(actor: AuthUser, id: number, input: UpdatePayrollInput) {
  const current = await getAccessiblePayroll(actor, id);

  const allowances = input.allowances !== undefined ? toNumber(input.allowances) : toNumber(current.allowances);
  const overtimeHours = input.overtimeHours !== undefined ? toNumber(input.overtimeHours) : toNumber(current.overtimeHours);
  const deductions = input.deductions !== undefined ? toNumber(input.deductions) : toNumber(current.deductions);
  const computed = computeAmounts(
    toNumber(current.basicSalary),
    allowances,
    overtimeHours,
    toNumber(current.overtimeRate),
    deductions,
  );

  const status = input.status ?? current.status;
  let paidAt: Date | null | undefined;
  if (status === "PAID") {
    paidAt = input.paidAt !== undefined ? new Date(input.paidAt as string) : new Date();
  } else if (status === "UNPAID") {
    paidAt = null;
  }

  const updated = await prisma.payrollRecord.update({
    where: { id },
    data: {
      allowances: amount(allowances),
      overtimeHours: amount(overtimeHours),
      deductions: amount(deductions),
      ...computed,
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      ...(input.paymentMethod !== undefined ? { paymentMethod: input.paymentMethod } : {}),
      ...(status !== current.status ? { status } : {}),
      ...(paidAt !== undefined ? { paidAt } : {}),
    },
    select: PAYROLL_SELECT,
  });

  await writeAuditLog({
    module: "payrollRecord",
    action: status === "PAID" && current.status !== "PAID" ? "markPaid" : "update",
    tableName: "PayrollRecord",
    recordId: String(id),
    newValues: { ...input, ...computed, status },
    user: actor,
    branchId: current.branchId,
  });

  return updated;
}

export async function deletePayrollRecord(actor: AuthUser, id: number) {
  const current = await getAccessiblePayroll(actor, id);
  await prisma.payrollRecord.update({ where: { id }, data: { deletedAt: new Date() } });

  await writeAuditLog({
    module: "payrollRecord",
    action: "delete",
    tableName: "PayrollRecord",
    recordId: String(id),
    user: actor,
    branchId: current.branchId,
  });
}
