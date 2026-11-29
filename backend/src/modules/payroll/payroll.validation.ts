import { z } from "zod";

export const PAYROLL_STATUSES = ["UNPAID", "PAID"] as const;

/** A month is stored as a plain YYYY-MM string so it is timezone-independent. */
export const payrollMonthSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Month must be in YYYY-MM format");

const optionalMoney = (maxDigits = 9) =>
  z
    .string()
    .trim()
    .regex(new RegExp(`^\\d{1,${maxDigits}}(\\.\\d{1,2})?$`), "Must be a valid amount (max 2 decimals)")
    .optional()
    .nullable()
    .or(z.literal("").transform(() => undefined));

const optionalNotes = z
  .string()
  .trim()
  .max(500, "Notes must be at most 500 characters")
  .optional()
  .nullable()
  .or(z.literal("").transform(() => undefined));

export const payrollIdParamSchema = z.object({
  id: z.coerce.number().int().positive("Invalid payroll id"),
});

export const listPayrollQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  month: payrollMonthSchema.optional().or(z.literal("").transform(() => undefined)),
  employeeId: z.coerce.number().int().positive().optional(),
  status: z.enum(PAYROLL_STATUSES).optional().or(z.literal("").transform(() => undefined)),
  search: z
    .string()
    .trim()
    .max(100)
    .optional()
    .or(z.literal("").transform(() => undefined)),
});

export const generatePayrollSchema = z.object({
  month: payrollMonthSchema,
});

export const updatePayrollSchema = z.object({
  allowances: optionalMoney().optional(),
  overtimeHours: optionalMoney(4).optional(),
  deductions: optionalMoney().optional(),
  notes: optionalNotes.optional(),
  status: z.enum(PAYROLL_STATUSES).optional(),
  paidAt: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/, "Paid at must be a date-time")
    .optional()
    .nullable()
    .or(z.literal("").transform(() => undefined)),
  paymentMethod: z
    .string()
    .trim()
    .max(50)
    .optional()
    .nullable()
    .or(z.literal("").transform(() => undefined)),
});

export type ListPayrollQuery = z.infer<typeof listPayrollQuerySchema>;
export type GeneratePayrollInput = z.infer<typeof generatePayrollSchema>;
export type UpdatePayrollInput = z.infer<typeof updatePayrollSchema>;
