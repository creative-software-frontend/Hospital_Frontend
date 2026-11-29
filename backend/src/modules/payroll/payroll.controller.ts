import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import { created, success } from "../../utils/apiResponse";
import * as service from "./payroll.service";
import type { ListPayrollQuery } from "./payroll.validation";

export const listPayrollRecords = asyncHandler(async (req: Request, res: Response) => {
  const result = await service.listPayrollRecords(req.user!, (req.validatedQuery ?? {}) as ListPayrollQuery);
  res.status(200).json({
    success: true,
    data: result.data,
    pagination: result.pagination,
    summary: result.summary,
  });
});

export const getPayrollRecord = asyncHandler(async (req: Request, res: Response) => {
  success(res, await service.getPayrollRecord(req.user!, Number(req.params.id)));
});

export const generatePayroll = asyncHandler(async (req: Request, res: Response) => {
  created(res, await service.generatePayroll(req.user!, req.body));
});

export const updatePayrollRecord = asyncHandler(async (req: Request, res: Response) => {
  success(res, await service.updatePayrollRecord(req.user!, Number(req.params.id), req.body));
});

export const deletePayrollRecord = asyncHandler(async (req: Request, res: Response) => {
  await service.deletePayrollRecord(req.user!, Number(req.params.id));
  success(res, { message: "Payroll record deleted" });
});
