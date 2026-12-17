import type { Request, Response } from "express";
import asyncHandler from "../../utils/asyncHandler.js";
import sendResponse from "../../utils/sendResponse.js";
import { ApiError } from "../../utils/ApiError.js";
import { listAuditActions } from "../auditLog/auditLog.service.js";
import superAdminService, { type Actor } from "./superAdmin.service.js";
import type {
  CreateAdminInput,
  ExportAuditLogsQuery,
  ListAuditLogsQuery,
  ListCategoriesQuery,
  ListEmployersQuery,
  ListUsersQuery,
  OverviewQuery,
  UpdateSettingsInput,
} from "./superAdmin.validation.js";

const actorOf = (req: Request): Actor => {
  if (!req.user) throw new ApiError(401, "Authentication required.");
  return req.user;
};

const query = <T>(res: Response) => res.locals.validatedQuery as T;
const id = (req: Request) => req.params.id as string;

class SuperAdminController {
  overview = asyncHandler(async (_req, res): Promise<void> => {
    const { days } = query<OverviewQuery>(res);
    sendResponse(res, 200, "Overview retrieved successfully.", await superAdminService.getOverview(days));
  });

  listUsers = asyncHandler(async (_req, res): Promise<void> => {
    const { users, counts, meta } = await superAdminService.listUsers(query<ListUsersQuery>(res));
    sendResponse(res, 200, "Users retrieved successfully.", { users, counts }, { ...meta });
  });

  createAdmin = asyncHandler(async (req, res): Promise<void> => {
    const user = await superAdminService.createAdmin(actorOf(req), req.body as CreateAdminInput, req.ip);
    sendResponse(res, 201, "Account created successfully.", user);
  });

  changeUserRole = asyncHandler(async (req, res): Promise<void> => {
    const user = await superAdminService.changeUserRole(actorOf(req), id(req), req.body.role, req.ip);
    sendResponse(res, 200, "Role updated successfully.", user);
  });

  changeUserStatus = asyncHandler(async (req, res): Promise<void> => {
    const user = await superAdminService.changeUserStatus(actorOf(req), id(req), req.body.status, req.ip);
    sendResponse(res, 200, "User status updated successfully.", user);
  });

  deleteUser = asyncHandler(async (req, res): Promise<void> => {
    await superAdminService.deleteUser(actorOf(req), id(req), req.ip);
    sendResponse(res, 200, "User deleted successfully.");
  });

  listEmployers = asyncHandler(async (_req, res): Promise<void> => {
    const { employers, counts, meta } = await superAdminService.listEmployers(
      query<ListEmployersQuery>(res),
    );
    sendResponse(res, 200, "Employers retrieved successfully.", { employers, counts }, { ...meta });
  });

  setEmployerStatus = asyncHandler(async (req, res): Promise<void> => {
    const employer = await superAdminService.setEmployerStatus(
      actorOf(req),
      id(req),
      req.body.status,
      req.body.reason,
      req.ip,
    );
    sendResponse(res, 200, "Employer status updated successfully.", employer);
  });

  deleteEmployer = asyncHandler(async (req, res): Promise<void> => {
    await superAdminService.deleteEmployer(actorOf(req), id(req), req.ip);
    sendResponse(res, 200, "Employer deleted successfully.");
  });

  listCategories = asyncHandler(async (_req, res): Promise<void> => {
    const { categories, counts, meta } = await superAdminService.listCategories(
      query<ListCategoriesQuery>(res),
    );
    sendResponse(res, 200, "Categories retrieved successfully.", { categories, counts }, { ...meta });
  });

  listAuditLogs = asyncHandler(async (_req, res): Promise<void> => {
    const { logs, meta } = await superAdminService.listAuditLogs(query<ListAuditLogsQuery>(res));
    sendResponse(res, 200, "Audit logs retrieved successfully.", logs, { ...meta });
  });

  auditActions = asyncHandler(async (_req, res): Promise<void> => {
    const actions = (await listAuditActions()).sort();
    sendResponse(res, 200, "Audit actions retrieved successfully.", actions);
  });

  exportAuditLogs = asyncHandler(async (_req, res): Promise<void> => {
    const csv = await superAdminService.exportAuditLogsCsv(query<ExportAuditLogsQuery>(res));
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="audit-logs-${new Date().toISOString().slice(0, 10)}.csv"`,
    );
    res.status(200).send(csv);
  });

  getSettings = asyncHandler(async (_req, res): Promise<void> => {
    sendResponse(res, 200, "Settings retrieved successfully.", await superAdminService.getSettings());
  });

  updateSettings = asyncHandler(async (req, res): Promise<void> => {
    const settings = await superAdminService.updateSettings(
      actorOf(req),
      req.body as UpdateSettingsInput,
      req.ip,
    );
    sendResponse(res, 200, "Settings updated successfully.", settings);
  });
}

export const superAdminController = new SuperAdminController();
export default superAdminController;
