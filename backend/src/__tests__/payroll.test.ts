import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../lib/prisma", () => {
  const makeModel = () => ({
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    groupBy: vi.fn(),
  });
  const prismaClient = {
    employee: makeModel(),
    payrollRecord: makeModel(),
    hrSetting: makeModel(),
    $transaction: vi.fn(async (arg: unknown) => {
      if (typeof arg === "function") {
        return (arg as (tx: typeof prismaClient) => Promise<unknown>)(prismaClient);
      }
      throw new Error("unsupported $transaction signature");
    }),
  };
  return { prisma: prismaClient };
});

vi.mock("../utils/audit", () => ({
  writeAuditLog: vi.fn(async () => {}),
}));

const mockPrisma = (await import("../lib/prisma")).prisma as unknown as {
  employee: { findMany: ReturnType<typeof vi.fn> };
  payrollRecord: {
    findFirst: ReturnType<typeof vi.fn>;
    findMany: ReturnType<typeof vi.fn>;
    count: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    groupBy: ReturnType<typeof vi.fn>;
  };
  hrSetting: { findFirst: ReturnType<typeof vi.fn> };
  $transaction: ReturnType<typeof vi.fn>;
};

import * as payrollService from "../modules/payroll/payroll.service";
import {
  generatePayrollSchema,
  listPayrollQuerySchema,
  updatePayrollSchema,
} from "../modules/payroll/payroll.validation";

const superAdmin = {
  id: 1,
  email: "root@example.com",
  name: "Root",
  username: "root",
  branchId: 1,
  status: "ACTIVE",
  roles: [{ id: 1, seederKey: "SUPER_ADMIN", name: "Super Admin" }],
};

const otherBranchUser = {
  ...superAdmin,
  id: 2,
  branchId: 2,
  roles: [{ id: 11, seederKey: "EMPLOYEE", name: "Employee" }],
};

const ROW = {
  id: 12,
  branchId: 1,
  employeeId: 41,
  payrollMonth: "2026-11",
  basicSalary: "20000.00",
  allowances: "1000.00",
  overtimeHours: "8.00",
  overtimeRate: "2.00",
  overtimePay: "2000.00",
  grossSalary: "23000.00",
  deductions: "500.00",
  netSalary: "22500.00",
  status: "UNPAID",
  paidAt: null,
  paymentMethod: null,
  notes: null,
  createdByUserId: 1,
  deletedAt: null,
  createdAt: new Date("2026-11-01T10:00:00Z"),
  updatedAt: new Date("2026-11-01T10:00:00Z"),
  employee: { id: 41, name: "Nusrat", employeeCode: "EMP-000001" },
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("payroll validation", () => {
  it("accepts a valid YYYY-MM month", () => {
    expect(generatePayrollSchema.safeParse({ month: "2026-11" }).success).toBe(true);
  });

  it("rejects an impossible month", () => {
    expect(generatePayrollSchema.safeParse({ month: "2026-13" }).success).toBe(false);
  });

  it("rejects an unknown payment status", () => {
    expect(updatePayrollSchema.safeParse({ status: "VOID" }).success).toBe(false);
  });

  it("coerces page/limit in the list query", () => {
    const parsed = listPayrollQuerySchema.parse({ page: "2", limit: "10", status: "PAID" });
    expect(parsed).toMatchObject({ page: 2, limit: 10, status: "PAID" });
  });
});

describe("listPayrollRecords", () => {
  it("returns rows, pagination and a history-wide summary", async () => {
    mockPrisma.payrollRecord.findMany.mockResolvedValueOnce([ROW]);
    mockPrisma.payrollRecord.count.mockResolvedValueOnce(1);
    mockPrisma.payrollRecord.groupBy.mockResolvedValueOnce([
      { status: "UNPAID", _count: { _all: 3 }, _sum: { grossSalary: "69000", netSalary: "67500" } },
      { status: "PAID", _count: { _all: 2 }, _sum: { grossSalary: "46000", netSalary: "45000" } },
    ]);

    const result = await payrollService.listPayrollRecords(superAdmin, { month: "2026-11", page: 1, limit: 10 });

    expect(result.data).toHaveLength(1);
    expect(result.pagination).toMatchObject({ page: 1, total: 1, totalPages: 1 });
    expect(result.summary).toEqual({ total: 5, paid: 2, unpaid: 3, gross: "115000.00", net: "112500.00" });
    expect(mockPrisma.payrollRecord.findMany.mock.calls[0][0].where).toMatchObject({
      branchId: 1,
      payrollMonth: "2026-11",
      deletedAt: null,
    });
  });

  it("applies employee, status and search filters", async () => {
    mockPrisma.payrollRecord.findMany.mockResolvedValueOnce([]);
    mockPrisma.payrollRecord.count.mockResolvedValueOnce(0);
    mockPrisma.payrollRecord.groupBy.mockResolvedValueOnce([]);

    await payrollService.listPayrollRecords(superAdmin, {
      employeeId: 41,
      status: "PAID",
      search: "EMP-000001",
    });

    const where = mockPrisma.payrollRecord.findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({ employeeId: 41, status: "PAID" });
    expect(where.employee.is.OR).toHaveLength(2);
  });
});

describe("generatePayroll", () => {
  it("creates payslips from active salaries and the HR overtime rate, skipping existing rows", async () => {
    mockPrisma.hrSetting.findFirst.mockResolvedValueOnce({ overtimeRate: "1.50" });
    mockPrisma.employee.findMany.mockResolvedValueOnce([
      { id: 41, name: "Nusrat", basicSalary: "16000.00" },
      { id: 42, name: "Rahim", basicSalary: "20000.00" },
      { id: 43, name: "No Salary", basicSalary: null },
    ]);
    mockPrisma.payrollRecord.findMany.mockResolvedValueOnce([
      { id: 9, employeeId: 42, deletedAt: new Date("2026-10-01") },
    ]);
    mockPrisma.payrollRecord.update.mockResolvedValueOnce({ id: 9 });
    mockPrisma.payrollRecord.create.mockResolvedValueOnce({ id: 11 });
    mockPrisma.payrollRecord.findMany.mockResolvedValueOnce([]);

    const result = await payrollService.generatePayroll(superAdmin, { month: "2026-11" });

    expect(result).toMatchObject({ created: 1, restored: 1, skipped: 1 });
    expect(result.warnings).toEqual(["No Salary has no basic salary set"]);
    expect(mockPrisma.payrollRecord.create).toHaveBeenCalledTimes(1);
    expect(mockPrisma.payrollRecord.create.mock.calls[0][0].data).toMatchObject({
      employeeId: 41,
      payrollMonth: "2026-11",
      basicSalary: "16000.00",
      overtimeRate: "1.50",
      overtimePay: "0.00",
      grossSalary: "16000.00",
      netSalary: "16000.00",
      status: "UNPAID",
    });
    expect(mockPrisma.payrollRecord.update.mock.calls[0][0].data.deletedAt).toBeNull();
  });

  it("defaults the overtime rate to 1 when HR settings are absent", async () => {
    mockPrisma.hrSetting.findFirst.mockResolvedValueOnce(null);
    mockPrisma.employee.findMany.mockResolvedValueOnce([{ id: 50, name: "Karim", basicSalary: "16000.00" }]);
    mockPrisma.payrollRecord.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    mockPrisma.payrollRecord.create.mockResolvedValueOnce({ id: 20 });

    await payrollService.generatePayroll(superAdmin, { month: "2026-12" });

    expect(mockPrisma.payrollRecord.create.mock.calls[0][0].data.overtimeRate).toBe("1.00");
  });
});

describe("updatePayrollRecord", () => {
  it("recomputes gross/net and marks the slip paid", async () => {
    mockPrisma.payrollRecord.findFirst.mockResolvedValueOnce(ROW);
    mockPrisma.payrollRecord.update.mockResolvedValueOnce({ ...ROW, status: "PAID" });

    await payrollService.updatePayrollRecord(superAdmin, 12, {
      allowances: "2000",
      overtimeHours: "10",
      deductions: "1000",
      status: "PAID",
    });

    const data = mockPrisma.payrollRecord.update.mock.calls[0][0].data;
    expect(data).toMatchObject({
      allowances: "2000.00",
      overtimeHours: "10.00",
      deductions: "1000.00",
      overtimePay: "2500.00",
      grossSalary: "24500.00",
      netSalary: "23500.00",
      status: "PAID",
    });
    expect(data.paidAt).toBeInstanceOf(Date);
  });

  it("clears paidAt when set back to unpaid", async () => {
    mockPrisma.payrollRecord.findFirst.mockResolvedValueOnce({ ...ROW, status: "PAID" });
    mockPrisma.payrollRecord.update.mockResolvedValueOnce(ROW);

    await payrollService.updatePayrollRecord(superAdmin, 12, { status: "UNPAID" });
    expect(mockPrisma.payrollRecord.update.mock.calls[0][0].data.paidAt).toBeNull();
  });

  it("blocks cross-branch access", async () => {
    mockPrisma.payrollRecord.findFirst.mockResolvedValueOnce(ROW);
    await expect(payrollService.getPayrollRecord(otherBranchUser, 12)).rejects.toThrow(
      "You do not have permission to access this payroll record",
    );
  });

  it("reports a missing record", async () => {
    mockPrisma.payrollRecord.findFirst.mockResolvedValueOnce(null);
    await expect(payrollService.getPayrollRecord(superAdmin, 999)).rejects.toThrow("Payroll record not found");
  });
});

describe("deletePayrollRecord", () => {
  it("soft-deletes the payslip", async () => {
    mockPrisma.payrollRecord.findFirst.mockResolvedValueOnce(ROW);
    mockPrisma.payrollRecord.update.mockResolvedValueOnce(ROW);

    await payrollService.deletePayrollRecord(superAdmin, 12);

    const data = mockPrisma.payrollRecord.update.mock.calls[0][0].data;
    expect(data.deletedAt).toBeInstanceOf(Date);
  });
});
