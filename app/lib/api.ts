// app/lib/api.ts
// Typed client for the backend REST API. All calls go to the same-origin
// `/api` prefix (Next.js rewrites proxy it to the Express backend on :5000).
// Authentication rides on the backend's HTTP-only cookie, so we always send
// `credentials: "include"` and never read a token from JS.

export const API_BASE = "/api";

/* ---------------------------------------------------------------------------
 * Types (mirror the backend response shapes)
 * ------------------------------------------------------------------------- */

export interface ApiUser {
  id: number;
  email: string;
  username: string | null;
  name: string;
  status: string;
  branchId: number;
}

export interface MeResult {
  user: ApiUser;
  roles: string[];
}

export interface LoginResult {
  user: ApiUser;
  roles: string[];
  /** The account must set a new password before using the app. */
  mustChangePassword: boolean;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface BranchRef {
  id: number;
  name: string;
  code: string;
}

export type Gender = "MALE" | "FEMALE" | "OTHER";
export type BloodGroup =
  | "A_POS" | "A_NEG" | "B_POS" | "B_NEG"
  | "AB_POS" | "AB_NEG" | "O_POS" | "O_NEG";
export type MaritalStatus = "SINGLE" | "MARRIED" | "DIVORCED" | "WIDOWED";
export type PatientStatus = "active" | "inactive";

/** Mirrors backend `PATIENT_TYPE_VALUES` (patient.policy.ts). */
export type PatientType = "NEW" | "FOLLOWUP" | "REFERRAL" | "EMERGENCY";

/** Mirrors backend `GUARDIAN_REQUIREMENT_VALUES` (patient.policy.ts). */
export type GuardianRequirement = "NEVER" | "MINORS_ONLY" | "ALWAYS";

/** A single field match reported by the duplicate check. */
export interface DuplicateMatch {
  field: "nationalId" | "phone" | "email" | "nameWithDateOfBirth";
  label: string;
  patientCode: string;
  name: string;
  deleted: boolean;
}
export type Occupation =
  | "Business"
  | "Doctor"
  | "Engineer"
  | "Farmer"
  | "Government Service"
  | "Housewife"
  | "Laborer"
  | "Private Service"
  | "Retired"
  | "Student"
  | "Teacher"
  | "Unemployed"
  | "Other";

export interface PatientContact {
  id: number;
  name: string;
  relationship: string | null;
  phone: string | null;
  address: string | null;
  isPrimary: boolean;
}

export interface PatientListRecord {
  id: number;
  patientCode: string;
  patientType: PatientType;
  name: string;
  gender: Gender | null;
  dateOfBirth: string | null;
  bloodGroup: BloodGroup | null;
  phone: string | null;
  email: string | null;
  whatsapp: string | null;
  address: string | null;
  district: string | null;
  division: string | null;
  upazila: string | null;
  thana: string | null;
  maritalStatus: MaritalStatus | null;
  status: PatientStatus;
  branchId: number;
  createdAt: string;
  updatedAt: string;
  branch?: BranchRef;
  contacts: PatientContact[];
}

export interface PatientDetail extends PatientListRecord {
  nationalId: string | null;
  occupation: Occupation | null;
  photo: string | null;
  nidPhoto: string | null;
  deletedAt: string | null;
  createdById: number | null;
  updatedById: number | null;
  _count: {
    appointments: number;
    admissions: number;
    medicalRecords: number;
    prescriptions: number;
    labOrders: number;
    invoices: number;
    payments: number;
  };
}

export interface MedicineRecord {
  id: number;
  branchId: number;
  genericName: string;
  brandName: string | null;
  medicineCode: string;
  barcode: string | null;
  manufacturer: string | null;
  reorderLevel: number;
  status: string;
  totalStock?: number;
  isLowStock?: boolean;
}

export interface MedicineListResult {
  data: MedicineRecord[];
  pagination: PaginationMeta;
}

export interface MedicineListQuery {
  search?: string;
  page?: number;
  limit?: number;
}

export interface CreateMedicineInput {
  genericName: string;
  medicineCode: string;
  brandName?: string | null;
  barcode?: string | null;
  manufacturer?: string | null;
  reorderLevel?: number;
}

export const medicineApi = {
  list: (query: MedicineListQuery = {}) =>
    rawRequest<MedicineListResult>(
      `/pharmacy/medicines${qs({ ...query } as Record<string, string | number | boolean | null | undefined>)}`,
    ),
  create: (input: CreateMedicineInput) =>
    request<MedicineRecord>("/pharmacy/medicines", {
      method: "POST",
      body: JSON.stringify(input),
    }),
};

export interface BatchRecord {
  id: number;
  branchId: number;
  medicineId: number;
  batchNo: string;
  purchasePrice: string;
  sellingPrice: string;
  quantity: number;
  expiryDate: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  isExpired?: boolean;
  isExpiringSoon?: boolean;
  expiryAlertDays?: number;
}

export interface BatchListResult {
  data: BatchRecord[];
}

export interface CreateBatchInput {
  medicineId: number;
  batchNo: string;
  purchasePrice: number;
  sellingPrice: number;
  quantity: number;
  expiryDate: string; // ISO string
}

export interface CreateBatchResult {
  batch: BatchRecord;
  movement: {
    id: number;
    branchId: number;
    medicineId: number;
    batchId: number;
    movementType: string;
    quantity: number;
    unitPrice: string;
    referenceNo: string;
    notes: string | null;
    createdById: number;
    createdAt: string;
  };
}

export const batchApi = {
  list: (medicineId: number) =>
    rawRequest<BatchListResult>(`/pharmacy/medicines/${medicineId}/batches`),
  create: (input: CreateBatchInput) =>
    request<CreateBatchResult>("/pharmacy/batches", {
      method: "POST",
      body: JSON.stringify(input),
    }),
};

export interface PatientListResult {
  data: PatientListRecord[];
  pagination: PaginationMeta;
}

export interface PatientContactInput {
  name: string;
  relationship?: string | null;
  phone?: string | null;
  address?: string | null;
  isPrimary?: boolean;
}

export interface CreatePatientInput {
  name: string;
  /** When true, skips the branch's required contact / guardian rules for a minimal emergency intake. */
  forEmergency?: boolean;
  dateOfBirth?: string | null;
  gender?: Gender | null;
  bloodGroup?: BloodGroup | null;
  maritalStatus?: MaritalStatus | null;
  phone?: string | null;
  email?: string | null;
  whatsapp?: string | null;
  address?: string | null;
  district?: string | null;
  division?: string | null;
  upazila?: string | null;
  thana?: string | null;
  nationalId?: string | null;
  occupation?: Occupation | null;
  photo?: string | null;
  nidPhoto?: string | null;
  contacts?: PatientContactInput[];
  /** Only meaningful when the branch has autoGenerateId switched off. */
  patientCode?: string;
  /** Defaults to the branch's defaultPatientType when omitted. */
  patientType?: PatientType;
  /** Acknowledges an advisory (name + date of birth) duplicate match. */
  overrideDuplicate?: boolean;
}

export type UpdatePatientInput = Partial<
  // patientCode is immutable after creation, so it is not offered on update.
  Omit<CreatePatientInput, "contacts" | "patientCode" | "overrideDuplicate">
>;

export interface PatientListQuery {
  page?: number;
  limit?: number;
  search?: string;
  name?: string;
  phone?: string;
  email?: string;
  whatsapp?: string;
  gender?: Gender;
  bloodGroup?: BloodGroup;
  minAge?: number;
  maxAge?: number;
  status?: PatientStatus;
  branchId?: number;
  patientType?: string;
  createdFrom?: string;
  createdTo?: string;
}

/* ---------------------------------------------------------------------------
 * Users / Roles / Permissions (Settings → User & Role Management)
 * ------------------------------------------------------------------------- */

export type UserStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED" | "LOCKED";

export interface UserRoleRef {
  id: number;
  seederKey: string;
  name: string;
}

export interface UserRecord {
  id: number;
  name: string;
  email: string;
  username: string | null;
  phone: string | null;
  status: UserStatus;
  branchId: number;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  branch?: BranchRef;
  userRoles: { role: UserRoleRef }[];
}

export interface UserListResult {
  data: UserRecord[];
  pagination: PaginationMeta;
}

export interface UserListQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: UserStatus;
  branchId?: number;
  role?: string;
}

export interface CreateUserInput {
  name: string;
  email: string;
  username: string;
  password: string;
  phone?: string | null;
  branchId?: number;
  roleIds: number[];
}

export type UpdateUserInput = Partial<
  Omit<CreateUserInput, "password" | "branchId">
>;

export interface RolePermissionSummary {
  permission: {
    id: number;
    module: string;
    action: string;
    description: string | null;
  };
}

export interface RoleRecord {
  id: number;
  seederKey: string;
  name: string;
  description: string | null;
  status: string;
  rolePermissions: RolePermissionSummary[];
}

export interface PermissionModule {
  module: string;
  actions: { id: number; action: string; description: string | null }[];
}

/* ---------------------------------------------------------------------------
 * Errors
 * ------------------------------------------------------------------------- */

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, string> | null;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details =
      details && typeof details === "object"
        ? (details as Record<string, string>)
        : null;
  }
}

export class UnauthenticatedError extends ApiError {
  constructor(message = "Session expired. Please login again.") {
    super(401, "UNAUTHENTICATED", message);
    this.name = "UnauthenticatedError";
  }
}

export class ForbiddenError extends ApiError {
  constructor(message = "You do not have permission to perform this action") {
    super(403, "FORBIDDEN", message);
    this.name = "ForbiddenError";
  }
}

export class NotFoundError extends ApiError {
  constructor(message = "Resource not found") {
    super(404, "NOT_FOUND", message);
    this.name = "NotFoundError";
  }
}

export class ConflictError extends ApiError {
  /**
   * Raw `details` payload. The base class types `details` as a flat
   * `{ field: message }` map, but a 409 also carries structured data such as
   * the duplicate matches, so the original value is kept untyped here.
   */
  private readonly payload: unknown;

  /**
   * `details` carries whatever the server used to refuse the write — for a
   * duplicate patient check that is `{ matches: DuplicateMatch[] }`, for an
   * immutable field it is a flat `{ field: message }` map.
   */
  constructor(message: string, code = "CONFLICT", details?: unknown) {
    super(409, code, message, details);
    this.name = "ConflictError";
    this.payload = details ?? null;
  }

  /** Existing records the duplicate check matched on, if the server sent them. */
  get matches(): DuplicateMatch[] {
    const matches = (this.payload as { matches?: unknown } | null)?.matches;
    return Array.isArray(matches) ? (matches as DuplicateMatch[]) : [];
  }

  /** True when the server merely wants the match acknowledged before saving. */
  get requiresAcknowledgement(): boolean {
    return Boolean((this.payload as { requiresAcknowledgement?: unknown } | null)?.requiresAcknowledgement);
  }
}

export class BusinessRuleError extends ApiError {
  /** Flat `{ field: message }` map when the rule rejects one specific input. */
  readonly fieldErrors: Record<string, string>;

  constructor(message: string, details?: unknown) {
    super(422, "BUSINESS_RULE", message, details);
    this.name = "BusinessRuleError";
    this.fieldErrors = this.details ?? {};
  }
}

export class ValidationError extends ApiError {
  readonly fieldErrors: Record<string, string>;

  constructor(message: string, details?: unknown) {
    super(400, "VALIDATION_ERROR", message, details);
    this.name = "ValidationError";
    this.fieldErrors = this.details ?? {};
  }
}

function toApiError(status: number, code: string, message: string, details?: unknown): ApiError {
  switch (code) {
    case "UNAUTHENTICATED":
    case "TOKEN_EXPIRED":
    case "TOKEN_INVALID":
      return new UnauthenticatedError(message);
    case "FORBIDDEN":
      return new ForbiddenError(message);
    case "NOT_FOUND":
    case "RECORD_NOT_FOUND":
      return new NotFoundError(message);
    case "CONFLICT":
    case "UNIQUE_CONSTRAINT":
      return new ConflictError(message, code, details);
    case "BUSINESS_RULE":
      return new BusinessRuleError(message, details);
    case "VALIDATION_ERROR":
      return new ValidationError(message, details);
    case "MAINTENANCE_MODE":
      return new MaintenanceError(message, details);
    default:
      return new ApiError(status, code, message, details);
  }
}

export class MaintenanceError extends ApiError {
  constructor(message: string, details?: unknown) {
    super(503, "MAINTENANCE_MODE", message, details);
    this.name = "MaintenanceError";
  }
}

interface ErrorBody {
  success?: false;
  message?: string;
  code?: string;
  details?: unknown;
}

/* ---------------------------------------------------------------------------
 * Request helper
 * ------------------------------------------------------------------------- */

async function rawRequest<TBody>(path: string, init?: RequestInit): Promise<TBody> {
  let res: Response;
  const isFormData = typeof FormData !== "undefined" && init?.body instanceof FormData;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      credentials: "include",
      headers:
        init?.body && !isFormData
          ? { "Content-Type": "application/json", ...(init.headers ?? {}) }
          : init?.headers,
      ...init,
    });
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "Cannot reach the server. Is the backend running?");
  }

  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // non-JSON response (proxy error page, etc.)
  }

  if (!res.ok || (body && typeof body === "object" && (body as ErrorBody).success === false)) {
    const errBody = body as ErrorBody | null;
    const message = errBody?.message || `Request failed (${res.status})`;
    const code = errBody?.code || "ERROR";

    if (res.status === 503 && code === "MAINTENANCE_MODE") {
      if (typeof window !== "undefined" && !window.location.pathname.startsWith("/maintenance")) {
        window.location.href = "/maintenance";
      }
    }

    throw toApiError(res.status, code, message, errBody?.details);
  }

  return body as TBody;
}

/** Calls an endpoint whose body is `{ success: true, data: T }` and returns `data`. */
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const body = await rawRequest<{ data?: T }>(path, init);
  if (body.data === undefined) {
    throw new ApiError(0, "INVALID_RESPONSE", "Unexpected response from server");
  }
  return body.data;
}

function qs(params?: Record<string, string | number | boolean | null | undefined>): string {
  if (!params) return "";
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      sp.set(key, String(value));
    }
  }
  const q = sp.toString();
  return q ? `?${q}` : "";
}

/* ---------------------------------------------------------------------------
 * Binary download helper
 *
 * Returns the raw bytes (Blob) plus a filename taken from the server's
 * `Content-Disposition: attachment; filename="…"` header. Reuses the same
 * cookie-credentials and error-mapping rules as `rawRequest` so downloaded
 * files are real bytes, never a stubbed object.
 * ------------------------------------------------------------------------- */

export interface DownloadedFile {
  blob: Blob;
  fileName: string;
  fileSize: number;
}

function parseDownloadFileName(disposition: string | null): string | null {
  if (!disposition) return null;
  const utf = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
  if (utf?.[1]) {
    try {
      return decodeURIComponent(utf[1]);
    } catch {
      /* fall through to plain filename */
    }
  }
  const plain = /filename="([^"]+)"/.exec(disposition) ?? /filename=([^;\s]+)/.exec(disposition);
  if (plain?.[1]) {
    try {
      return decodeURIComponent(plain[1]);
    } catch {
      return plain[1];
    }
  }
  return null;
}

async function downloadFile(path: string): Promise<DownloadedFile> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      credentials: "include",
    });
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "Cannot reach the server. Is the backend running?");
  }

  if (!res.ok) {
    let errBody: ErrorBody | null = null;
    try {
      errBody = (await res.json()) as ErrorBody | null;
    } catch {
      // non-JSON error page
    }
    throw toApiError(
      res.status,
      errBody?.code || "ERROR",
      errBody?.message || `Request failed (${res.status})`,
      errBody?.details,
    );
  }

  const blob = await res.blob();
  const fileName = parseDownloadFileName(res.headers.get("Content-Disposition")) ?? "hospital_backup.sql";
  return { blob, fileName, fileSize: Number(res.headers.get("Content-Length") ?? blob.size) || blob.size };
}

/* ---------------------------------------------------------------------------
 * Auth endpoints
 * ------------------------------------------------------------------------- */

export interface TwoFactorStatus {
  /** Global switch in Settings -> Security. */
  globallyEnabled: boolean;
  /** This account has completed enrollment. */
  enrolled: boolean;
  /** A secret was issued but not yet confirmed. */
  pending: boolean;
  recoveryCodesRemaining: number;
}

export interface TwoFactorSetup {
  secret: string;
  otpauthUrl: string;
}

export interface UserSessionRow {
  id: number;
  ipAddress: string | null;
  userAgent: string | null;
  deviceId: string | null;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
}

export interface LoginAttemptRow {
  id: number;
  success: boolean;
  reason: string;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface PasswordPolicy {
  minLength: number;
  requireUppercase: boolean;
  requireLowercase: boolean;
  requireNumber: boolean;
  requireSymbol: boolean;
  historyCount: number;
  expiryDays: number;
}

export const authApi = {
  login: (identifier: string, password: string, twoFactor?: { code?: string; recoveryCode?: string }) =>
    request<LoginResult>("/auth/login", {
      method: "POST",
      body: JSON.stringify({
        identifier,
        password,
        ...(twoFactor?.code ? { twoFactorCode: twoFactor.code } : {}),
        ...(twoFactor?.recoveryCode ? { recoveryCode: twoFactor.recoveryCode } : {}),
      }),
    }),

  me: () => request<MeResult>("/auth/me"),

  logout: () =>
    request<{ message?: string }>("/auth/logout", { method: "POST" }),

  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ message?: string }>("/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  passwordPolicy: () => request<PasswordPolicy>("/auth/password-policy"),

  twoFactorStatus: () => request<TwoFactorStatus>("/auth/2fa/status"),

  twoFactorSetup: () =>
    request<TwoFactorSetup>("/auth/2fa/setup", { method: "POST" }),

  twoFactorConfirm: (code: string) =>
    request<{ recoveryCodes: string[] }>("/auth/2fa/confirm", {
      method: "POST",
      body: JSON.stringify({ code }),
    }),

  twoFactorDisable: (currentPassword: string, code?: string) =>
    request<{ message?: string }>("/auth/2fa/disable", {
      method: "POST",
      body: JSON.stringify({ currentPassword, ...(code ? { code } : {}) }),
    }),

  regenerateRecoveryCodes: () =>
    request<{ recoveryCodes: string[] }>("/auth/2fa/recovery-codes", { method: "POST" }),

  sessions: () => request<UserSessionRow[]>("/auth/sessions"),

  revokeSessions: (sessionId?: number) =>
    request<{ message?: string; data: { revoked: number } }>("/auth/sessions/revoke", {
      method: "POST",
      body: JSON.stringify(sessionId ? { sessionId } : {}),
    }),

  loginAttempts: () => request<LoginAttemptRow[]>("/auth/login-attempts"),
};

/* ---------------------------------------------------------------------------
 * Users endpoints (Settings → User & Role Management)
 * ------------------------------------------------------------------------- */

export const userApi = {
  list: (query: UserListQuery = {}) =>
    request<UserListResult>(
      `/users${qs({ ...query } as Record<string, string | number | boolean | null | undefined>)}`,
    ),

  get: (id: number) => request<{ user: UserRecord }>(`/users/${id}`),

  create: (input: CreateUserInput) =>
    request<{ message: string }>("/users", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  update: (id: number, input: UpdateUserInput) =>
    request<{ user: UserRecord }>(`/users/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),

  updateStatus: (id: number, status: UserStatus) =>
    request<{ user: UserRecord }>(`/users/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
};

/* ---------------------------------------------------------------------------
 * Roles endpoints
 * ------------------------------------------------------------------------- */

export const roleApi = {
  list: (status?: "ACTIVE" | "INACTIVE") =>
    request<{ roles: RoleRecord[] }>(
      `/roles${qs(status ? { status } : {})}`,
    ),

  updatePermissions: (id: number, permissionIds: number[]) =>
    request<{ role: RoleRecord }>(`/roles/${id}/permissions`, {
      method: "PUT",
      body: JSON.stringify({ permissionIds }),
    }),
};

/* ---------------------------------------------------------------------------
 * Permissions endpoints
 * ------------------------------------------------------------------------- */

export const permissionApi = {
  list: (module?: string) =>
    request<{ modules: PermissionModule[] }>(
      `/permissions${qs(module ? { module } : {})}`,
    ),
};

/* ---------------------------------------------------------------------------
 * Super Admin endpoints (real dashboard statistics — SUPER_ADMIN only)
 * ------------------------------------------------------------------------- */

export interface AuditActorEvent {
  id: number;
  module: string;
  action: string;
  tableName: string | null;
  recordId: string | null;
  ipAddress: string | null;
  createdAt: string;
  branch: { id: number; name: string } | null;
  user: { id: number; name: string; email: string } | null;
}

export interface SuperAdminStats {
  summary: {
    branches: { total: number; active: number };
    users: { total: number; active: number; locked: number; suspended: number };
    patients: number;
    doctors: number;
    departments: number;
    services: number;
    roles: number;
  };
  activity: {
    loginsToday: number;
    activeUsersLast7Days: number;
    auditEventsTotal: number;
  };
  breakdown: {
    usersByStatus: { status: string; count: number }[];
    usersByBranch: { branchId: number; branchName: string | null; count: number }[];
    patientsByBranch: { branchId: number; branchName: string | null; count: number }[];
  };
  recentActivity: AuditActorEvent[];
  generatedAt: string;
  live: boolean;
}

export const superAdminApi = {
  stats: () => request<{ stats: SuperAdminStats }>("/superadmin/stats"),
};

/* ---------------------------------------------------------------------------
 * Audit endpoint (list/filter/paginate + CSV export)
 * ------------------------------------------------------------------------- */

export interface AuditLogRecord {
  id: number;
  userId: number | null;
  branchId: number;
  module: string;
  action: string;
  tableName: string | null;
  recordId: string | null;
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  user: { id: number; name: string; email: string } | null;
  branch: { id: number; name: string; code: string } | null;
}

export interface AuditListResult {
  data: AuditLogRecord[];
  pagination: PaginationMeta;
}

export interface AuditListQuery {
  page?: number;
  limit?: number;
  module?: string;
  action?: string;
  userId?: number;
  branchId?: number;
  from?: string;
  to?: string;
}

export const auditApi = {
  list: (query: AuditListQuery = {}) =>
    rawRequest<AuditListResult>(
      `/audit${qs({ ...query } as Record<string, string | number | boolean | null | undefined>)}`,
    ),
};

/* ---------------------------------------------------------------------------
 * Patient endpoints
 * ------------------------------------------------------------------------- */

/* ---------------------------------------------------------------------------
 * Patient history (read-only clinical timeline)
 * ------------------------------------------------------------------------- */

/** Shared doctor reference used by the history timeline rows. */
export interface PatientHistoryDoctorRef {
  id: number;
  doctorCode: string | null;
  name: string;
  specialization?: string | null;
}

export interface PatientHistorySummary {
  id: number;
  branchId: number;
  patientCode: string;
  name: string;
  phone: string | null;
  gender: Gender | null;
  dateOfBirth: string | null;
  bloodGroup: BloodGroup | null;
  status: PatientStatus;
}

export interface PatientHistoryAppointment {
  id: number;
  appointmentNumber: string;
  /** ISO timestamp. */
  appointmentDate: string;
  /** "HH:MM". */
  startTime: string;
  /** "HH:MM". */
  endTime: string;
  status: AppointmentStatus;
  shift: string | null;
  reason: string | null;
  notes: string | null;
  doctorFee: string | null;
  paymentMode: string | null;
  createdAt: string;
  doctor: PatientHistoryDoctorRef | null;
}

export interface PatientHistoryVisit {
  id: number;
  visitNumber: string;
  /** OPD | IPD | EMERGENCY | FOLLOWUP */
  visitType: string | null;
  chiefComplaint: string | null;
  history: string | null;
  examination: string | null;
  notes: string | null;
  status: string;
  createdAt: string;
  doctor: PatientHistoryDoctorRef | null;
  _count: { prescriptions: number; labOrders: number; diagnoses: number };
}

export type AdmissionStatus = "ADMITTED" | "TRANSFERRED" | "DISCHARGED" | "CANCELLED";

export interface PatientHistoryAdmission {
  id: number;
  admissionNumber: string;
  admissionDate: string;
  expectedDischargeDate: string | null;
  dischargeDate: string | null;
  status: AdmissionStatus;
  reason: string | null;
  notes: string | null;
  doctor: { id: number; doctorCode: string | null; name: string } | null;
  bedDefinition: { id: number; name: string } | null;
}

export interface PatientHistoryResult {
  patient: PatientHistorySummary;
  appointments: PatientHistoryAppointment[];
  visits: PatientHistoryVisit[];
  admissions: PatientHistoryAdmission[];
}

/* ---------------------------------------------------------------------------
 * Previous treatment records (fully nested consultation visits)
 * ------------------------------------------------------------------------- */

export interface TreatmentRecordDiagnosis {
  id: number;
  isPrimary: boolean;
  notes: string | null;
  diagnosis: {
    id: number;
    code: string;
    name: string;
    category: { name: string } | null;
  } | null;
}

export interface TreatmentRecordPrescriptionItem {
  id: number;
  dosage: string | null;
  frequency: string | null;
  duration: string | null;
  instruction: string | null;
  quantity: number | null;
  route: string | null;
  medicine: {
    id: number;
    medicineCode: string;
    genericName: string;
    brandName: string | null;
  } | null;
}

export interface TreatmentRecordPrescription {
  id: number;
  prescriptionNumber: string;
  status: string;
  notes: string | null;
  createdAt: string;
  items: TreatmentRecordPrescriptionItem[];
}

export interface TreatmentRecordLabItem {
  id: number;
  status: string;
  price: string | null;
  labTest: {
    id: number;
    testCode: string;
    testName: string;
    sampleType: string | null;
  } | null;
}

export interface TreatmentRecordLabOrder {
  id: number;
  orderNumber: string;
  status: string;
  priority: string | null;
  notes: string | null;
  createdAt: string;
  items: TreatmentRecordLabItem[];
}

export interface TreatmentRecord {
  id: number;
  visitNumber: string;
  /** OPD | IPD | EMERGENCY | FOLLOWUP */
  visitType: string | null;
  chiefComplaint: string | null;
  history: string | null;
  examination: string | null;
  notes: string | null;
  /** Free-form vitals captured by the doctor (bp, pulse, temperature, ...). */
  vitals: Record<string, unknown> | null;
  status: string;
  createdAt: string;
  updatedAt: string;
  doctor: PatientHistoryDoctorRef | null;
  appointment: { id: number; appointmentNumber: string } | null;
  diagnoses: TreatmentRecordDiagnosis[];
  prescriptions: TreatmentRecordPrescription[];
  labOrders: TreatmentRecordLabOrder[];
}

export interface TreatmentRecordListResult {
  data: TreatmentRecord[];
  pagination: PaginationMeta;
  patient: PatientHistorySummary;
}

export interface TreatmentRecordListQuery {
  page?: number;
  limit?: number;
  visitType?: string;
  /** Free text over complaint, diagnosis name, visit number and doctor name. */
  search?: string;
}

/* ---------------------------------------------------------------------------
 * Visit history (compact ledger of every encounter)
 * ------------------------------------------------------------------------- */

export interface PatientVisitRecord {
  id: number;
  visitNumber: string;
  visitType: string | null;
  status: string;
  chiefComplaint: string | null;
  createdAt: string;
  doctor: PatientHistoryDoctorRef | null;
  appointment: { id: number; appointmentNumber: string } | null;
  _count: { diagnoses: number; prescriptions: number; labOrders: number };
}

export interface PatientVisitSummary {
  total: number;
  /** `OPD` / `FOLLOWUP` / `IPD` / `EMERGENCY` / `OTHER` → count. */
  byType: Record<string, number>;
  lastVisitAt: string | null;
  doctorCount: number;
}

export interface PatientVisitListResult {
  data: PatientVisitRecord[];
  pagination: PaginationMeta;
  patient: PatientHistorySummary;
  summary: PatientVisitSummary;
}

export interface PatientVisitListQuery {
  page?: number;
  limit?: number;
  visitType?: string;
  /** Inclusive `YYYY-MM-DD` day range. */
  from?: string;
  to?: string;
  /** Free text over visit number, doctor, complaint and diagnosis. */
  search?: string;
}

/* ---------------------------------------------------------------------------
 * Patient documents (uploaded scans: NID, passport, referral letter, ...)
 * ------------------------------------------------------------------------- */

export interface PatientDocumentRecord {
  id: number;
  title: string;
  /** Public URL under /api/uploads/documents — open in a new tab. */
  fileUrl: string;
  fileName: string | null;
  mimeType: string | null;
  fileSize: number | null;
  notes: string | null;
  createdAt: string;
  documentType: { id: number; name: string; code: string } | null;
  uploadedBy: { id: number; name: string } | null;
}

export interface CreatePatientDocumentInput {
  title: string;
  fileUrl: string;
  /** Master Data `document_types` code (NID, PP, BC, ...). */
  documentType?: string;
  fileName?: string;
  mimeType?: string;
  fileSize?: number;
  notes?: string;
}

export const patientApi = {
  list: (query: PatientListQuery = {}) =>
    rawRequest<PatientListResult>(
      `/patients${qs({ ...query } as Record<string, string | number | boolean | null | undefined>)}`,
    ),

  get: (id: number) => request<{ patient: PatientDetail }>(`/patients/${id}`),

  /**
   * Merged clinical timeline (appointments + consultation visits + IPD
   * admissions), newest first. Server limits each collection to 100 rows.
   */
  history: (id: number) => request<PatientHistoryResult>(`/patients/${id}/history`),

  /**
   * Past consultations with their full clinical payload (diagnoses, prescribed
   * medicines, lab tests, vitals), newest first and paginated.
   */
  treatmentRecords: (id: number, query: TreatmentRecordListQuery = {}) =>
    rawRequest<TreatmentRecordListResult>(
      `/patients/${id}/treatment-records${qs({ ...query } as Record<string, string | number | boolean | null | undefined>)}`,
    ),

  /**
   * Compact visit ledger: every encounter for the patient, newest first, with
   * day-range / type / free-text filters plus a whole-history summary.
   */
  visits: (id: number, query: PatientVisitListQuery = {}) =>
    rawRequest<PatientVisitListResult>(
      `/patients/${id}/visits${qs({ ...query } as Record<string, string | number | boolean | null | undefined>)}`,
    ),

  /**
   * Registration settings for the branch the caller will register into.
   * Guarded by `patient:create`, not `patientSetting:read`, so the create form
   * can learn whether it must render a manual ID field.
   */
  configuration: (branchId?: number) =>
    request<{ configuration: PatientRegistrationConfig }>(
      `/patients/configuration${qs(branchId ? { branchId } : {})}`,
    ),


  create: (input: CreatePatientInput) =>
    request<{
      patient: {
        id: number;
        branchId: number;
        patientCode: string;
        patientType: PatientType;
        name: string;
        /** Advisory matches the user acknowledged before saving. */
        duplicateWarnings: DuplicateMatch[];
      };
    }>("/patients", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  update: (id: number, input: UpdatePatientInput) =>
    request<{ patient: PatientDetail }>(`/patients/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),

  updateStatus: (id: number, status: PatientStatus) =>
    request<{ patient: { id: number; status: PatientStatus } }>(`/patients/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),

  remove: (id: number) =>
    request<{ message: string }>(`/patients/${id}`, { method: "DELETE" }),
};

/* ---------------------------------------------------------------------------
 * Patient contact endpoints
 * ------------------------------------------------------------------------- */

export const contactApi = {
  list: (patientId: number) =>
    request<{ contacts: PatientContact[] }>(`/patients/${patientId}/contacts`),

  create: (patientId: number, input: PatientContactInput) =>
    request<{ contact: PatientContact }>(`/patients/${patientId}/contacts`, {
      method: "POST",
      body: JSON.stringify(input),
    }),

  update: (patientId: number, contactId: number, input: Partial<PatientContactInput>) =>
    request<{ contact: PatientContact }>(`/patients/${patientId}/contacts/${contactId}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),

  remove: (patientId: number, contactId: number) =>
    request<{ message: string }>(`/patients/${patientId}/contacts/${contactId}`, {
      method: "DELETE",
    }),
};

/**
 * Uploaded patient files (NID scan, referral letter, insurance card, ...).
 * The binary goes through `uploadApi.file(file, "document")` first; these
 * endpoints persist the returned URL plus its metadata.
 */
export const patientDocumentApi = {
  list: (patientId: number) =>
    request<{ documents: PatientDocumentRecord[] }>(`/patients/${patientId}/documents`),

  create: (patientId: number, input: CreatePatientDocumentInput) =>
    request<{ document: PatientDocumentRecord }>(`/patients/${patientId}/documents`, {
      method: "POST",
      body: JSON.stringify(input),
    }),

  remove: (patientId: number, documentId: number) =>
    request<{ message: string }>(`/patients/${patientId}/documents/${documentId}`, {
      method: "DELETE",
    }),
};

/* ---------------------------------------------------------------------------
 * Branches (Settings → Branch Settings)
 * ------------------------------------------------------------------------- */

export type BranchStatus = "active" | "inactive";

export interface BranchRecord {
  id: number;
  name: string;
  code: string;
  registrationNo: string | null;
  address: string | null;
  city: string | null;
  district: string | null;
  division: string | null;
  country: string | null;
  phone: string | null;
  email: string | null;
  logo: string | null;
  timezone: string | null;
  currency: string | null;
  status: BranchStatus;
  createdAt: string;
  updatedAt: string;
  _count?: {
    users: number;
    departments: number;
    patients: number;
  };
}

export interface BranchListResult {
  data: BranchRecord[];
  pagination: PaginationMeta;
}

export interface BranchListQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: BranchStatus;
}

export type UpdateBranchInput = Partial<
  Omit<BranchRecord, "id" | "code" | "createdAt" | "updatedAt" | "_count">
>;

export type CreateBranchInput = {
  name: string;
  code?: string;
  registrationNo?: string | null;
  address?: string | null;
  city?: string | null;
  district?: string | null;
  division?: string | null;
  country?: string | null;
  phone?: string | null;
  email?: string | null;
  timezone?: string | null;
  currency?: string | null;
  status?: BranchStatus;
};

export const branchApi = {
  list: (query: BranchListQuery = {}) =>
    rawRequest<BranchListResult>(
      `/branches${qs({ ...query } as Record<string, string | number | boolean | null | undefined>)}`,
    ),

  get: (id: number) => request<{ branch: BranchRecord }>(`/branches/${id}`),

  nextCode: () => request<{ code: string }>(`/branches/next-code`),

  create: (input: CreateBranchInput) =>
    request<{ branch: BranchRecord }>(`/branches`, {
      method: "POST",
      body: JSON.stringify(input),
    }),

  update: (id: number, input: UpdateBranchInput) =>
    request<{ branch: BranchRecord }>(`/branches/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
};

/* ---------------------------------------------------------------------------
 * Settings (Settings → General / Security)
 * ------------------------------------------------------------------------- */

export interface SystemSetting {
  id: number;
  branchId: number | null;
  settingGroup: string;
  settingKey: string;
  settingValue: string | null;
  dataType: string | null;
  isEncrypted: boolean;
  status: "active" | "inactive";
  createdAt: string;
  updatedAt: string;
}

export interface SecuritySetting {
  id: number;
  passwordMinLength: number;
  passwordExpiryDays: number;
  maxLoginAttempts: number;
  sessionTimeout: number;
  twoFactorEnabled: boolean;
  ipRestrictionEnabled: boolean;
  deviceRestrictionEnabled: boolean;
  auditLogEnabled: boolean;
  passwordRequireUppercase: boolean;
  passwordRequireLowercase: boolean;
  passwordRequireNumber: boolean;
  passwordRequireSymbol: boolean;
  passwordHistoryCount: number;
  lockoutDurationMinutes: number;
  allowedIpRanges: string | null;
  maxConcurrentSessions: number;
  status: "active" | "inactive";
  updatedAt: string;
}

export type UpdateSecurityInput = Partial<
  Omit<SecuritySetting, "id" | "status" | "updatedAt">
>;

export interface PatientSetting {
  id: number;
  branchId: number;
  patientIdPrefix: string;
  autoGenerateId: boolean;
  defaultPatientType: string;
  requireGuardian: GuardianRequirement;
  duplicateDetection: boolean;
  phoneRequired: boolean;
  emailRequired: boolean;
  whatsappRequired: boolean;
  status: "active" | "inactive";
  updatedAt: string;
}

export type UpdatePatientSettingInput = Partial<
  Omit<PatientSetting, "id" | "branchId" | "status" | "updatedAt">
>;

/**
 * The subset of Patient Setting the patient create form needs to render itself.
 * Returned by `GET /patients/configuration`.
 */
export interface PatientRegistrationConfig {
  autoGenerateId: boolean;
  patientIdPrefix: string;
  defaultPatientType: PatientType;
  requireGuardian: GuardianRequirement;
  duplicateDetection: boolean;
}

/* -- Clinical settings (Settings → Clinical Settings) ---------------------- */

export interface OpdSetting {
  id: number;
  branchId: number;
  registrationFee: string | null;
  consultationFee: string | null;
  followupDays: number;
  appointmentDuration: number;
  queueEnabled: boolean;
  prescriptionEnabled: boolean;
  status: "active" | "inactive";
}

export type UpdateOpdSettingInput = {
  registrationFee?: string | null;
  consultationFee?: string | null;
  followupDays?: number;
  appointmentDuration?: number;
  queueEnabled?: boolean;
  prescriptionEnabled?: boolean;
  status?: "active" | "inactive";
};

export interface IpdSetting {
  id: number;
  branchId: number;
  admissionFee: string | null;
  dischargeFee: string | null;
  bedCharge: string | null;
  nursingCharge: string | null;
  serviceCharge: string | null;
  status: "active" | "inactive";
}

export type UpdateIpdSettingInput = {
  admissionFee?: string | null;
  dischargeFee?: string | null;
  bedCharge?: string | null;
  nursingCharge?: string | null;
  serviceCharge?: string | null;
  status?: "active" | "inactive";
};

export interface PrescriptionSetting {
  id: number;
  branchId: number;
  showPatientHistory: boolean;
  showDiagnosis: boolean;
  showMedicine: boolean;
  showDosage: boolean;
  showInstruction: boolean;
  showDoctorSignature: boolean;
  showQrCode: boolean;
  status: "active" | "inactive";
}

export const PRESCRIPTION_OPTION_CATEGORIES = [
  "ILLNESS",
  "DURATION",
  "BP",
  "TEMPERATURE",
  "PULSE",
  "RESPIRATION",
  "SPO2",
  "WEIGHT",
  "FREQUENCY",
  "INSTRUCTION",
  "ADVICE",
  "ACTIVITY_LEVEL",
  "PAST_HISTORY",
  "DRUG_HISTORY",
  "INVESTIGATIONS",
  "DIAGNOSIS",
  "TREATMENT_PLAN",
  "OPERATION_NOTES",
  "PHYSIOTHERAPY",
  "NEXT_PLANS",
  "HOSPITALIZATIONS",
] as const;

export type PrescriptionOptionCategory = (typeof PRESCRIPTION_OPTION_CATEGORIES)[number];

export interface PrescriptionOptionRecord {
  id: number;
  label: string;
}

export type PrescriptionOptionsByCategory = Record<
  PrescriptionOptionCategory,
  PrescriptionOptionRecord[]
>;

export interface CreatePrescriptionOptionInput {
  category: PrescriptionOptionCategory;
  label: string;
  sortOrder?: number;
}

export type UpdatePrescriptionSettingInput = {
  showPatientHistory?: boolean;
  showDiagnosis?: boolean;
  showMedicine?: boolean;
  showDosage?: boolean;
  showInstruction?: boolean;
  showDoctorSignature?: boolean;
  showQrCode?: boolean;
  status?: "active" | "inactive";
};

export interface PharmacySetting {
  id: number;
  branchId: number;
  taxPercent: string | null;
  defaultDiscount: string | null;
  expiryAlertDays: number;
  lowStockAlert: boolean;
  barcodeEnabled: boolean;
  batchEnabled: boolean;
  status: "active" | "inactive";
}

export type UpdatePharmacySettingInput = {
  taxPercent?: string | null;
  defaultDiscount?: string | null;
  expiryAlertDays?: number;
  lowStockAlert?: boolean;
  barcodeEnabled?: boolean;
  batchEnabled?: boolean;
  status?: "active" | "inactive";
};

export interface LabSetting {
  id: number;
  branchId: number;
  sampleTrackingEnabled: boolean;
  barcodeEnabled: boolean;
  onlineReportEnabled: boolean;
  reportApprovalRequired: boolean;
  defaultReportTemplate: string | null;
  status: "active" | "inactive";
}

export type UpdateLabSettingInput = {
  sampleTrackingEnabled?: boolean;
  barcodeEnabled?: boolean;
  onlineReportEnabled?: boolean;
  reportApprovalRequired?: boolean;
  defaultReportTemplate?: string | null;
  status?: "active" | "inactive";
};

export interface BillingSetting {
  id: number;
  branchId: number;
  invoicePrefix: string;
  invoiceStartNumber: number;
  receiptPrefix: string;
  taxPercent: string | null;
  serviceChargePercent: string | null;
  discountEnabled: boolean;
  partialPaymentEnabled: boolean;
  refundEnabled: boolean;
  duePaymentEnabled: boolean;
  status: "active" | "inactive";
}

export type UpdateBillingSettingInput = {
  invoicePrefix?: string;
  invoiceStartNumber?: number;
  receiptPrefix?: string;
  taxPercent?: string | null;
  serviceChargePercent?: string | null;
  discountEnabled?: boolean;
  partialPaymentEnabled?: boolean;
  refundEnabled?: boolean;
  duePaymentEnabled?: boolean;
  status?: "active" | "inactive";
};

export const TRIAL_BALANCE_FREQUENCIES = [
  "daily",
  "weekly",
  "monthly",
  "quarterly",
  "yearly",
] as const;

export type TrialBalanceFrequency = (typeof TRIAL_BALANCE_FREQUENCIES)[number];

export interface AccountingSetting {
  id: number;
  branchId: number;
  fiscalYear: string;
  baseCurrency: string;
  chartOfAccounts: string;
  autoPostToLedger: boolean;
  trialBalanceFrequency: TrialBalanceFrequency;
  voucherEnabled: boolean;
  status: "active" | "inactive";
}

export type UpdateAccountingSettingInput = {
  fiscalYear?: string;
  baseCurrency?: string;
  chartOfAccounts?: string;
  autoPostToLedger?: boolean;
  trialBalanceFrequency?: TrialBalanceFrequency;
  voucherEnabled?: boolean;
  status?: "active" | "inactive";
};

export const PAYROLL_CYCLES = ["weekly", "biweekly", "monthly"] as const;

export type PayrollCycle = (typeof PAYROLL_CYCLES)[number];

export interface HrSetting {
  id: number;
  branchId: number;
  payrollCycle: PayrollCycle;
  salaryDisbursementDay: number;
  annualLeaveDays: number;
  overtimeRate: string | null;
  status: "active" | "inactive";
}

export type UpdateHrSettingInput = {
  payrollCycle?: PayrollCycle;
  salaryDisbursementDay?: number;
  annualLeaveDays?: number;
  overtimeRate?: string | null;
  status?: "active" | "inactive";
};

export interface InventorySetting {
  id: number;
  branchId: number;
  trackMedicalEquipment: boolean;
  assetBarcode: boolean;
  lowStockAlert: boolean;
  autoReorder: boolean;
  stockTransferApproval: boolean;
  status: "active" | "inactive";
}

export type UpdateInventorySettingInput = {
  trackMedicalEquipment?: boolean;
  assetBarcode?: boolean;
  lowStockAlert?: boolean;
  autoReorder?: boolean;
  stockTransferApproval?: boolean;
  status?: "active" | "inactive";
};

export interface NotificationSetting {
  id: number;
  branchId: number;
  smsEnabled: boolean;
  emailEnabled: boolean;
  whatsappEnabled: boolean;
  appointmentNotification: boolean;
  billingNotification: boolean;
  labNotification: boolean;
  followupNotification: boolean;
  paymentNotification: boolean;
  status: "active" | "inactive";
}

export type UpdateNotificationSettingInput = {
  smsEnabled?: boolean;
  emailEnabled?: boolean;
  whatsappEnabled?: boolean;
  appointmentNotification?: boolean;
  billingNotification?: boolean;
  labNotification?: boolean;
  followupNotification?: boolean;
  paymentNotification?: boolean;
  status?: "active" | "inactive";
};

export const PRINT_DOCUMENT_TYPES = [
  "prescription",
  "invoice",
  "discharge_certificate",
  "lab_report",
  "admission_form",
  "employee_id_card",
] as const;

export type PrintDocumentType = (typeof PRINT_DOCUMENT_TYPES)[number];

export const PRINT_DOCUMENT_TYPE_LABELS: Record<PrintDocumentType, string> = {
  prescription: "Prescription",
  invoice: "Invoice / Bill",
  discharge_certificate: "Discharge Certificate",
  lab_report: "Lab Report",
  admission_form: "Admission Form",
  employee_id_card: "Employee ID Card",
};

export const PRINT_TEMPLATE_SIZES: Record<PrintDocumentType, string> = {
  prescription: "A4",
  invoice: "Thermal 80mm",
  discharge_certificate: "A4",
  lab_report: "A4",
  admission_form: "A4",
  employee_id_card: "CR80",
};

export interface PrintTemplate {
  id: number;
  branchId: number;
  documentType: PrintDocumentType;
  templateName: string;
  header: string | null;
  footer: string | null;
  logo: string | null;
  signature: string | null;
  templateContent: string | null;
  status: "active" | "inactive";
}

export type CreatePrintTemplateInput = {
  documentType: PrintDocumentType;
  templateName: string;
  header?: string | null;
  footer?: string | null;
  logo?: string | null;
  signature?: string | null;
  templateContent?: string | null;
  status?: "active" | "inactive";
};

export type UpdatePrintTemplateInput = Partial<CreatePrintTemplateInput>;

export const INTEGRATION_TYPES = ["sms", "payment", "email", "lab", "other"] as const;

export type IntegrationType = (typeof INTEGRATION_TYPES)[number];

export const INTEGRATION_TYPE_LABELS: Record<IntegrationType, string> = {
  sms: "SMS Gateway",
  payment: "Online Payment",
  email: "Email Service",
  lab: "Lab Interface",
  other: "Other",
};

export interface Integration {
  id: number;
  branchId: number;
  integrationType: IntegrationType;
  providerName: string;
  apiUrl: string | null;
  apiKeyMasked: string | null;
  hasSecretKey: boolean;
  configuration: Record<string, unknown> | null;
  status: "active" | "inactive";
}

export type CreateIntegrationInput = {
  integrationType: IntegrationType;
  providerName: string;
  apiUrl?: string | null;
  apiKey?: string | null;
  secretKey?: string | null;
  configuration?: Record<string, unknown>;
  status?: "active" | "inactive";
};

export type UpdateIntegrationInput = Partial<CreateIntegrationInput>;

export interface IntegrationTestResult {
  success: boolean;
  /** True when a live request was actually made; false when only stored config exists. */
  verified: boolean;
  message: string;
  latencyMs: number;
}

export const BACKUP_TYPES = ["full", "incremental"] as const;
export const BACKUP_FREQUENCIES = ["hourly", "daily", "weekly", "monthly"] as const;
export const STORAGE_TYPES = ["local", "cloud", "cloud_local"] as const;

export type BackupType = (typeof BACKUP_TYPES)[number];
export type BackupFrequency = (typeof BACKUP_FREQUENCIES)[number];
export type StorageType = (typeof STORAGE_TYPES)[number];

export const BACKUP_TYPE_LABELS: Record<BackupType, string> = {
  full: "Full",
  incremental: "Incremental",
};

export const BACKUP_FREQUENCY_LABELS: Record<BackupFrequency, string> = {
  hourly: "Hourly",
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
};

export const STORAGE_TYPE_LABELS: Record<StorageType, string> = {
  local: "Local only",
  cloud: "Cloud only",
  cloud_local: "Cloud + Local",
};

export interface BackupSetting {
  id: number;
  backupType: BackupType;
  frequency: BackupFrequency;
  storageType: StorageType;
  storagePath: string | null;
  retentionDays: number;
  encryptionEnabled: boolean;
  lastScheduledRunAt?: string | null;
  status: "active" | "inactive";
}

export interface BackupOverview {
  backupSetting: BackupSetting;
  lastBackup: BackupLog | null;
  storageDir: string;
  mysqldumpAvailable: boolean;
  mysqldumpVersion: string | null;
  mysqldumpBinary: string;
  nextScheduledRunAt: string | null;
}

export type UpdateBackupSettingInput = {
  backupType?: BackupType;
  frequency?: BackupFrequency;
  storageType?: StorageType;
  storagePath?: string | null;
  retentionDays?: number;
  encryptionEnabled?: boolean;
  status?: "active" | "inactive";
};

export interface BackupLog {
  id: number;
  backupType: BackupType;
  fileName: string | null;
  fileSize: number | null;
  storageLocation: string | null;
  startedAt: string;
  completedAt: string | null;
  status: "running" | "completed" | "failed";
  errorMessage: string | null;
}

export const REPORT_TYPES = [
  "collection",
  "patient_stats",
  "doctor_performance",
  "pharmacy_sales",
  "lab_income",
  "financial",
  "management",
] as const;

export type ReportType = (typeof REPORT_TYPES)[number];

export const REPORT_TYPE_LABELS: Record<ReportType, string> = {
  collection: "Daily Collection",
  patient_stats: "Patient Statistics",
  doctor_performance: "Doctor Performance",
  pharmacy_sales: "Pharmacy Sales",
  lab_income: "Lab Income",
  financial: "Financial (P&L / Balance Sheet)",
  management: "Management Dashboard",
};

export interface ReportSetting {
  id: number;
  branchId: number;
  reportName: string;
  reportType: ReportType;
  templateId: number | null;
  template: { id: number; documentType: PrintDocumentType; templateName: string } | null;
  showLogo: boolean;
  showHeader: boolean;
  showFooter: boolean;
  showSignature: boolean;
  exportPdf: boolean;
  exportExcel: boolean;
  status: "active" | "inactive";
}

export type CreateReportSettingInput = {
  reportName: string;
  reportType: ReportType;
  templateId?: number | null;
  showLogo?: boolean;
  showHeader?: boolean;
  showFooter?: boolean;
  showSignature?: boolean;
  exportPdf?: boolean;
  exportExcel?: boolean;
  status?: "active" | "inactive";
};

export type UpdateReportSettingInput = Partial<CreateReportSettingInput>;

export const MASTER_DATA_CATEGORIES = [
  "visit_types",
  "blood_groups",
  "payment_methods",
  "document_types",
  "relationships",
  "divisions",
  "districts",
  "upazilas",
  "unions",
] as const;

export type MasterDataCategory = (typeof MASTER_DATA_CATEGORIES)[number];

export const MASTER_DATA_CATEGORY_LABELS: Record<MasterDataCategory, string> = {
  visit_types: "Visit Types",
  blood_groups: "Blood Groups",
  payment_methods: "Payment Methods",
  document_types: "Document Types",
  relationships: "Relationships",
  divisions: "Divisions",
  districts: "Districts",
  upazilas: "Upazilas",
  unions: "Unions",
};

export const MASTER_DATA_CATEGORY_EXAMPLES: Record<MasterDataCategory, string> = {
  visit_types: "New, Follow-up, Emergency",
  blood_groups: "A+, B-, O+, AB+",
  payment_methods: "Cash, Card, bKash, Rocket",
  document_types: "Prescription, Lab Report, X-Ray",
  relationships: "Father, Mother, Spouse",
  divisions: "Dhaka, Chattogram, Rajshahi",
  districts: "Dhaka, Gazipur, Narayanganj",
  upazilas: "Savar, Dhamrai, Rupganj",
  unions: "Dhamrai, Kafrul, Keraniganj",
};

/**
 * The address categories are a hierarchy, so each one below the top level is
 * selected under a parent. Mirrors ADDRESS_CATEGORY_PARENT in the backend
 * setting.validation.ts; a value of null means the category is top level.
 */
/** The four address levels that make up the Bangladesh cascade. */
export const ADDRESS_CATEGORIES: readonly MasterDataCategory[] = [
  "divisions",
  "districts",
  "upazilas",
  "unions",
];

/**
 * The categories the Master Data screen manages. The address levels above are
 * imported from SQL and deliberately left out: they are never listed or edited on
 * the website, only read for the address dropdowns.
 */
export const MASTER_DATA_EDITABLE_CATEGORIES: readonly MasterDataCategory[] =
  MASTER_DATA_CATEGORIES.filter((category) => !ADDRESS_CATEGORIES.includes(category));

export const MASTER_DATA_CATEGORY_PARENT: Record<MasterDataCategory, MasterDataCategory | null> = {
  visit_types: null,
  blood_groups: null,
  payment_methods: null,
  document_types: null,
  relationships: null,
  divisions: null,
  districts: "divisions",
  upazilas: "districts",
  unions: "upazilas",
};

export interface MasterDataItem {
  id: number;
  branchId: number;
  category: MasterDataCategory;
  label: string;
  code: string | null;
  parentCode: string | null;
  sortOrder: number;
  status: "active" | "inactive";
  /** Bengali name, populated for the address hierarchy and null elsewhere. */
  bnName: string | null;
  lat: number | null;
  lon: number | null;
  url: string | null;
}

export type CreateMasterDataInput = {
  category: MasterDataCategory;
  label: string;
  code?: string | null;
  parentCode?: string | null;
  sortOrder?: number;
  status?: "active" | "inactive";
};

export type UpdateMasterDataInput = Partial<CreateMasterDataInput>;

/**
 * A resolved dropdown entry. `fallback` is true when the backend had to serve
 * the built-in enum instead of master data (e.g. the category is empty).
 */
export interface MasterDataOption {
  code: string;
  label: string;
  sortOrder: number;
  fallback: boolean;
}

/** One level of the Bangladesh address cascade. */
export interface AddressChoice {
  code: string;
  label: string;
  /** Bengali name from the national dataset; absent for app-owned categories. */
  bnName: string | null;
}

/**
 * The upazila level doubles as the thana: the published dataset has no separate
 * metropolitan thanas, so every locality is an upazila.
 */
export interface AddressLocality extends AddressChoice {
  type: "upazila";
}

/** Renders a stored address the way it is displayed across the app. */
export function formatAddress(p: {
  address?: string | null;
  upazila?: string | null;
  thana?: string | null;
  district?: string | null;
  division?: string | null;
}): string {
  const parts = [
    p.address,
    p.thana || p.upazila,
    p.district,
    // Division is redundant next to a district, so it only fills the gap when
    // the record has no district.
    p.district ? null : p.division,
  ].filter((v): v is string => Boolean(v && v.trim()));
  return parts.join(", ") || "—";
}

export interface LocalizationSetting {
  id: number;
  branchId: number;
  language: string;
  currency: string;
  currencySymbol: string;
  dateFormat: string;
  timeFormat: "12h" | "24h";
  timezone: string;
  numberFormat: string | null;
  weekStartDay: number;
}

export type UpdateLocalizationInput = {
  language?: string;
  currency?: string;
  currencySymbol?: string;
  dateFormat?: string;
  timeFormat?: "12h" | "24h";
  timezone?: string;
  numberFormat?: string | null;
  weekStartDay?: number;
};

export const LOCALIZATION_LANGUAGES = ["English", "Bangla", "Arabic", "Hindi", "French", "Spanish"];

export const LOCALIZATION_CURRENCIES = [
  { code: "BDT", label: "Bangladeshi Taka", symbol: "৳" },
  { code: "USD", label: "US Dollar", symbol: "$" },
  { code: "GBP", label: "British Pound", symbol: "£" },
  { code: "EUR", label: "Euro", symbol: "€" },
  { code: "INR", label: "Indian Rupee", symbol: "₹" },
  { code: "SAR", label: "Saudi Riyal", symbol: "﷼" },
];

export const LOCALIZATION_DATE_FORMATS = [
  "DD-MM-YYYY",
  "DD/MM/YYYY",
  "MM-DD-YYYY",
  "MM/DD/YYYY",
  "YYYY-MM-DD",
  "DD MMM YYYY",
];

export const LOCALIZATION_TIMEZONES = [
  "Asia/Dhaka",
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Karachi",
  "Europe/London",
  "America/New_York",
  "UTC",
];

export const LOCALIZATION_WEEK_DAYS: Record<number, string> = {
  0: "Sunday",
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
  6: "Saturday",
};

export interface SystemMaintenance {
  id: number;
  maintenanceMode: boolean;
  cacheEnabled: boolean;
  lastCacheClear: string | null;
  systemVersion: string | null;
  lastUpdate: string | null;
  databaseOptimization: string | null;
  status: "active" | "inactive";
  uptimeSeconds?: number;
  dbHealth?: string;
}

export type UpdateSystemMaintenanceInput = {
  maintenanceMode?: boolean;
  cacheEnabled?: boolean;
  systemVersion?: string | null;
  status?: "active" | "inactive";
};

export const settingsApi = {
  system: {
    list: (branchId?: number) =>
      request<{ settings: SystemSetting[] }>(
        `/settings/system${qs(branchId ? { branchId } : {})}`,
      ),
    upsert: (input: {
      settingGroup: string;
      settingKey: string;
      settingValue?: string | null;
      dataType?: string | null;
      isEncrypted?: boolean;
      status?: "active" | "inactive";
    }) =>
      request<{ setting: SystemSetting }>("/settings/system", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    remove: (id: number) =>
      request<{ message: string }>(`/settings/system/${id}`, { method: "DELETE" }),
    /** Opens a file under /public in the OS file manager (development only). */
    revealPath: (path: string) =>
      request<{ revealed: { folder: string; file: string | null } }>(
        "/settings/system/reveal-path",
        { method: "POST", body: JSON.stringify({ path }) },
      ),
  },
  security: {
    get: () => request<{ security: SecuritySetting }>("/settings/security"),
    update: (input: UpdateSecurityInput) =>
      request<{ security: SecuritySetting }>("/settings/security", {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
  },
  patient: {
    get: () => request<{ patientSetting: PatientSetting }>("/settings/patient"),
    update: (input: UpdatePatientSettingInput) =>
      request<{ patientSetting: PatientSetting }>("/settings/patient", {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
  },
  opd: {
    get: () => request<{ opdSetting: OpdSetting }>("/settings/opd"),
    update: (input: UpdateOpdSettingInput) =>
      request<{ opdSetting: OpdSetting }>("/settings/opd", {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
  },
  ipd: {
    get: () => request<{ ipdSetting: IpdSetting }>("/settings/ipd"),
    update: (input: UpdateIpdSettingInput) =>
      request<{ ipdSetting: IpdSetting }>("/settings/ipd", {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
  },
  prescription: {
    get: () => request<{ prescriptionSetting: PrescriptionSetting }>("/settings/prescription"),
    update: (input: UpdatePrescriptionSettingInput) =>
      request<{ prescriptionSetting: PrescriptionSetting }>("/settings/prescription", {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
  },
  prescriptionOptions: {
    list: () =>
      request<{
        options: PrescriptionOptionsByCategory;
        categories: PrescriptionOptionCategory[];
      }>("/settings/prescription-options"),
    create: (input: CreatePrescriptionOptionInput) =>
      request<{
        option: PrescriptionOptionRecord & {
          category: PrescriptionOptionCategory;
          sortOrder: number;
        };
      }>("/settings/prescription-options", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    remove: (id: number) =>
      request<{ message: string }>(`/settings/prescription-options/${id}`, {
        method: "DELETE",
      }),
  },
  pharmacy: {
    get: () => request<{ pharmacySetting: PharmacySetting }>("/settings/pharmacy"),
    update: (input: UpdatePharmacySettingInput) =>
      request<{ pharmacySetting: PharmacySetting }>("/settings/pharmacy", {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
  },
  lab: {
    get: () => request<{ labSetting: LabSetting }>("/settings/lab"),
    update: (input: UpdateLabSettingInput) =>
      request<{ labSetting: LabSetting }>("/settings/lab", {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
  },
  billing: {
    get: () => request<{ billingSetting: BillingSetting }>("/settings/billing"),
    update: (input: UpdateBillingSettingInput) =>
      request<{ billingSetting: BillingSetting }>("/settings/billing", {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
  },
  accounting: {
    get: () => request<{ accountingSetting: AccountingSetting }>("/settings/accounting"),
    update: (input: UpdateAccountingSettingInput) =>
      request<{ accountingSetting: AccountingSetting }>("/settings/accounting", {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
  },
  hr: {
    get: () => request<{ hrSetting: HrSetting }>("/settings/hr"),
    update: (input: UpdateHrSettingInput) =>
      request<{ hrSetting: HrSetting }>("/settings/hr", {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
  },
  inventory: {
    get: () => request<{ inventorySetting: InventorySetting }>("/settings/inventory"),
    update: (input: UpdateInventorySettingInput) =>
      request<{ inventorySetting: InventorySetting }>("/settings/inventory", {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
  },
  notification: {
    get: () => request<{ notificationSetting: NotificationSetting }>("/settings/notification"),
    update: (input: UpdateNotificationSettingInput) =>
      request<{ notificationSetting: NotificationSetting }>("/settings/notification", {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
  },
  print: {
    list: () => request<{ templates: PrintTemplate[] }>("/settings/print-templates"),
    create: (input: CreatePrintTemplateInput) =>
      request<{ template: PrintTemplate }>("/settings/print-templates", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    update: (id: number, input: UpdatePrintTemplateInput) =>
      request<{ template: PrintTemplate }>(`/settings/print-templates/${id}`, {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    remove: (id: number) =>
      request<{ message: string }>(`/settings/print-templates/${id}`, { method: "DELETE" }),
  },
  integrations: {
    list: () => request<{ integrations: Integration[] }>("/settings/integrations"),
    create: (input: CreateIntegrationInput) =>
      request<{ integration: Integration }>("/settings/integrations", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    update: (id: number, input: UpdateIntegrationInput) =>
      request<{ integration: Integration }>(`/settings/integrations/${id}`, {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    remove: (id: number) =>
      request<{ message: string }>(`/settings/integrations/${id}`, { method: "DELETE" }),
    test: (id: number) =>
      request<{ result: IntegrationTestResult }>(`/settings/integrations/${id}/test`, {
        method: "POST",
      }),
  },
  backup: {
    get: () =>
      request<BackupOverview>("/settings/backup"),
    update: (input: UpdateBackupSettingInput) =>
      request<{ backupSetting: BackupSetting }>("/settings/backup", {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    history: () => request<{ backups: BackupLog[] }>("/settings/backup/history"),
    run: () => request<{ backup: BackupLog }>("/settings/backup/run", { method: "POST" }),
    removeLog: (id: number) =>
      request<{ message: string }>(`/settings/backup/history/${id}`, { method: "DELETE" }),
    download: (id: number) => downloadFile(`/settings/backup/history/${id}/download`),
    clear: () =>
      request<{ message: string; deleted: number }>("/settings/backup/history", {
        method: "DELETE",
      }),
  },
  reports: {
    list: () => request<{ reports: ReportSetting[] }>("/settings/reports"),
    create: (input: CreateReportSettingInput) =>
      request<{ report: ReportSetting }>("/settings/reports", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    update: (id: number, input: UpdateReportSettingInput) =>
      request<{ report: ReportSetting }>(`/settings/reports/${id}`, {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    remove: (id: number) =>
      request<{ message: string }>(`/settings/reports/${id}`, { method: "DELETE" }),
  },
  masterData: {
    list: (category?: MasterDataCategory) =>
      request<{ items: MasterDataItem[] }>(
        `/settings/master-data${qs(category ? { category } : {})}`,
      ),
    create: (input: CreateMasterDataInput) =>
      request<{ item: MasterDataItem }>("/settings/master-data", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    update: (category: MasterDataCategory, id: number, input: UpdateMasterDataInput) =>
      request<{ item: MasterDataItem }>(`/settings/master-data/${category}/${id}`, {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
      remove: (category: MasterDataCategory, id: number) =>
        request<{ message: string }>(`/settings/master-data/${category}/${id}`, { method: "DELETE" }),
      options: (category: MasterDataCategory) =>
        request<{ category: string; options: MasterDataOption[] }>(
          `/settings/master-data/options/${category}`,
        ),
    },
    address: {
      divisions: () => request<{ items: AddressChoice[] }>("/settings/address/divisions"),
      districts: (division?: string) =>
        request<{ items: AddressChoice[] }>(
          `/settings/address/districts${qs(division ? { division } : {})}`,
        ),
      localities: (district?: string) =>
        request<{ items: AddressLocality[] }>(
          `/settings/address/localities${qs(district ? { district } : {})}`,
        ),
      unions: (upazila?: string) =>
        request<{ items: AddressChoice[] }>(
          `/settings/address/unions${qs(upazila ? { upazila } : {})}`,
        ),
    },
  localization: {
    get: () => request<{ localization: LocalizationSetting }>("/settings/localization"),
    update: (input: UpdateLocalizationInput) =>
      request<{ localization: LocalizationSetting }>("/settings/localization", {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
  },
  systemMaintenance: {
    get: () => request<{ maintenance: SystemMaintenance }>("/settings/system-maintenance"),
    update: (input: UpdateSystemMaintenanceInput) =>
      request<{ maintenance: SystemMaintenance }>("/settings/system-maintenance", {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    clearCache: () =>
      request<{ maintenance: SystemMaintenance }>("/settings/system-maintenance/cache-clear", {
        method: "POST",
      }),
    optimize: () =>
      request<{ maintenance: SystemMaintenance }>("/settings/system-maintenance/optimize", {
        method: "POST",
      }),
  },
};

/* ---------------------------------------------------------------------------
 * Hospital configuration (Settings → Hospital Configuration)
 * Departments / Doctors / Services
 * ------------------------------------------------------------------------- */

export type ActiveStatus = "active" | "inactive";

export interface DepartmentRecord {
  id: number;
  branchId: number;
  name: string;
  code: string;
  description: string | null;
  departmentType: string | null;
  status: ActiveStatus;
  createdAt: string;
  updatedAt: string;
  _count?: { doctors: number; services: number; employees: number };
}

export interface DepartmentListResult {
  data: DepartmentRecord[];
  pagination: PaginationMeta;
}

export interface DepartmentListQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: ActiveStatus;
  departmentType?: string;
}

export interface CreateDepartmentInput {
  name: string;
  code: string;
  description?: string | null;
  departmentType?: string | null;
  status?: ActiveStatus;
}

export type UpdateDepartmentInput = Partial<
  Omit<CreateDepartmentInput, "code">
>;

export interface DoctorRecord {
  id: number;
  userId: number | null;
  branchId: number;
  departmentId: number | null;
  doctorCode: string;
  name: string;
  specialization: string | null;
  qualification: string | null;
  bmdcRegistrationNo: string | null;
  nationalId: string | null;
  whatsapp: string | null;
  joiningDate: string | null;
  gender: Gender | null;
  dateOfBirth: string | null;
  maritalStatus: MaritalStatus | null;
  bloodGroup: BloodGroup | null;
  photo: string | null;
  nidPhoto: string | null;
  signature: string | null;
  cv: string | null;
  phone: string | null;
  email: string | null;
  permanentAddress: string | null;
  presentAddress: string | null;
  division: string | null;
  district: string | null;
  upazila: string | null;
  thana: string | null;
  consultationFee: string | null;
  followupFee: string | null;
  emergencyFee: string | null;
  commissionType: string | null;
  commissionValue: string | null;
  status: ActiveStatus;
  createdAt: string;
  updatedAt: string;
  department?: { id: number; name: string; code: string } | null;
}

export interface DoctorPerformanceRow {
  doctorId: number;
  doctorCode: string;
  name: string;
  specialization: string | null;
  commissionType: string | null;
  commissionValue: string | null;
  appointmentsTotal: number;
  completed: number;
  cancelled: number;
  noShow: number;
  checkedIn: number;
  inConsultation: number;
  consultations: number;
  revenue: number;
  commissionEarned: number;
}

export interface DoctorListResult {
  data: DoctorRecord[];
  pagination: PaginationMeta;
}

export interface DoctorScheduleRecord {
  id: number;
  branchId: number;
  doctorId: number;
  dayOfWeek: number;
  startTime: string | null;
  endTime: string | null;
  roomId: number | null;
  appointmentLimit: number;
  status: ActiveStatus;
  doctor?: { id: number; name: string; doctorCode: string };
  room?: { id: number; name: string } | null;
}

export interface DoctorScheduleListQuery {
  page?: number;
  limit?: number;
  doctorId?: number;
}

export interface CreateDoctorScheduleInput {
  doctorId: number;
  dayOfWeek: number;
  startTime?: string | null;
  endTime?: string | null;
  roomId?: number | null;
  appointmentLimit?: number;
  status?: ActiveStatus;
}

export interface UpdateDoctorScheduleInput {
  dayOfWeek?: number;
  startTime?: string | null;
  endTime?: string | null;
  roomId?: number | null;
  appointmentLimit?: number;
  status?: ActiveStatus;
}

export interface ReplaceDoctorScheduleInput {
  slots: Array<{
    dayOfWeek: number;
    startTime?: string | null;
    endTime?: string | null;
    roomId?: number | null;
    appointmentLimit?: number;
    status?: ActiveStatus;
  }>;
}

export const doctorScheduleApi = {
  list: (query: DoctorScheduleListQuery = {}) =>
    rawRequest<{ data: DoctorScheduleRecord[]; pagination: PaginationMeta }>(
      `/doctor-schedules${qs({ ...query } as Record<string, string | number | boolean | null | undefined>)}`,
    ),
  get: (id: number) => request<DoctorScheduleRecord>(`/doctor-schedules/${id}`),
  forDoctor: (doctorId: number) =>
    request<DoctorScheduleRecord[]>(`/doctor-schedules/doctor/${doctorId}`),
  create: (input: CreateDoctorScheduleInput) =>
    request<DoctorScheduleRecord>("/doctor-schedules", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  update: (id: number, input: UpdateDoctorScheduleInput) =>
    request<DoctorScheduleRecord>(`/doctor-schedules/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  remove: (id: number) =>
    request<{ message: string }>(`/doctor-schedules/${id}`, { method: "DELETE" }),
  replace: (doctorId: number, input: ReplaceDoctorScheduleInput) =>
    request<DoctorScheduleRecord[]>(`/doctor-schedules/doctor/${doctorId}`, {
      method: "PUT",
      body: JSON.stringify(input),
    }),
};

export interface DoctorAttendanceRecord {
  id: number;
  branchId: number;
  doctorId: number;
  date: string;
  status: "PRESENT" | "ABSENT" | "LATE" | "HALF_DAY" | "ON_LEAVE";
  checkInTime: string | null;
  checkOutTime: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  doctor?: { id: number; name: string; doctorCode: string };
}

export interface DoctorAttendanceListQuery {
  page?: number;
  limit?: number;
  doctorId?: number;
  date?: string;
  from?: string;
  to?: string;
  status?: "PRESENT" | "ABSENT" | "LATE" | "HALF_DAY" | "ON_LEAVE";
}

export interface CreateDoctorAttendanceInput {
  doctorId: number;
  date: string;
  status?: "PRESENT" | "ABSENT" | "LATE" | "HALF_DAY" | "ON_LEAVE";
  checkInTime?: string | null;
  checkOutTime?: string | null;
  notes?: string | null;
}

export interface UpdateDoctorAttendanceInput {
  status?: "PRESENT" | "ABSENT" | "LATE" | "HALF_DAY" | "ON_LEAVE";
  checkInTime?: string | null;
  checkOutTime?: string | null;
  notes?: string | null;
}

export interface BulkDoctorAttendanceInput {
  date: string;
  entries: Array<{
    doctorId: number;
    status: "PRESENT" | "ABSENT" | "LATE" | "HALF_DAY" | "ON_LEAVE";
    checkInTime?: string | null;
    checkOutTime?: string | null;
    notes?: string | null;
  }>;
}

export const doctorAttendanceApi = {
  list: (query: DoctorAttendanceListQuery = {}) =>
    rawRequest<{ data: DoctorAttendanceRecord[]; pagination: PaginationMeta }>(
      `/doctor-attendances${qs({ ...query } as Record<string, string | number | boolean | null | undefined>)}`,
    ),
  get: (id: number) => request<DoctorAttendanceRecord>(`/doctor-attendances/${id}`),
  forDate: (date: string) =>
    request<Array<{ doctor: { id: number; name: string; doctorCode: string }; attendance: DoctorAttendanceRecord | null }>>(
      `/doctor-attendances/for-date?date=${encodeURIComponent(date)}`,
    ),
  create: (input: CreateDoctorAttendanceInput) =>
    request<DoctorAttendanceRecord>("/doctor-attendances", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  update: (id: number, input: UpdateDoctorAttendanceInput) =>
    request<DoctorAttendanceRecord>(`/doctor-attendances/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  remove: (id: number) =>
    request<{ message: string }>(`/doctor-attendances/${id}`, { method: "DELETE" }),
  bulk: (input: BulkDoctorAttendanceInput) =>
    request<DoctorAttendanceRecord[]>("/doctor-attendances/bulk", {
      method: "POST",
      body: JSON.stringify(input),
    }),
};

export type EmployeeAttendanceStatus = "PRESENT" | "ABSENT" | "LATE" | "HALF_DAY" | "ON_LEAVE";

export interface EmployeeAttendanceRecord {
  id: number;
  branchId: number;
  employeeId: number;
  date: string;
  status: EmployeeAttendanceStatus;
  checkInTime: string | null;
  checkOutTime: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  employee?: { id: number; name: string; employeeCode: string };
}

export interface EmployeeAttendanceListQuery {
  page?: number;
  limit?: number;
  employeeId?: number;
  date?: string;
  from?: string;
  to?: string;
  status?: EmployeeAttendanceStatus;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export interface CreateEmployeeAttendanceInput {
  employeeId: number;
  date: string;
  status?: EmployeeAttendanceStatus;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  notes?: string | null;
}

export interface UpdateEmployeeAttendanceInput {
  status?: EmployeeAttendanceStatus;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  notes?: string | null;
}

export interface BulkEmployeeAttendanceInput {
  date: string;
  entries: Array<{
    employeeId: number;
    status: EmployeeAttendanceStatus;
    checkInTime?: string | null;
    checkOutTime?: string | null;
    notes?: string | null;
  }>;
}

export const employeeAttendanceApi = {
  list: (query: EmployeeAttendanceListQuery = {}) =>
    rawRequest<{ data: EmployeeAttendanceRecord[]; pagination: PaginationMeta }>(
      `/employee-attendances${qs({ ...query } as Record<string, string | number | boolean | null | undefined>)}`,
    ),
  get: (id: number) => request<EmployeeAttendanceRecord>(`/employee-attendances/${id}`),
  forDate: (date: string) =>
    request<Array<{ employee: { id: number; name: string; employeeCode: string }; attendance: EmployeeAttendanceRecord | null }>>(
      `/employee-attendances/for-date?date=${encodeURIComponent(date)}`,
    ),
  create: (input: CreateEmployeeAttendanceInput) =>
    request<EmployeeAttendanceRecord>("/employee-attendances", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  update: (id: number, input: UpdateEmployeeAttendanceInput) =>
    request<EmployeeAttendanceRecord>(`/employee-attendances/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  remove: (id: number) =>
    request<{ message: string }>(`/employee-attendances/${id}`, { method: "DELETE" }),
  bulk: (input: BulkEmployeeAttendanceInput) =>
    request<EmployeeAttendanceRecord[]>("/employee-attendances/bulk", {
      method: "POST",
      body: JSON.stringify(input),
    }),
};

export interface EmployeeEvaluationRecord {
  id: number;
  branchId: number;
  employeeId: number;
  evaluatorId: number | null;
  date: string;
  rating: number;
  comments: string | null;
  status: "active" | "inactive";
  createdAt: string;
  updatedAt: string;
  employee?: { id: number; name: string; employeeCode: string };
  evaluator?: { id: number; name: string } | null;
}

export interface EmployeeEvaluationListQuery {
  page?: number;
  limit?: number;
  employeeId?: number;
  from?: string;
  to?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export interface CreateEmployeeEvaluationInput {
  employeeId: number;
  date: string;
  rating?: number;
  comments?: string | null;
  status?: "active" | "inactive";
}

export interface UpdateEmployeeEvaluationInput {
  rating?: number;
  comments?: string | null;
  status?: "active" | "inactive";
}

export const employeeEvaluationApi = {
  list: (query: EmployeeEvaluationListQuery = {}) =>
    rawRequest<{ data: EmployeeEvaluationRecord[]; pagination: PaginationMeta }>(
      `/employee-evaluations${qs({ ...query } as Record<string, string | number | boolean | null | undefined>)}`,
    ),
  get: (id: number) => request<EmployeeEvaluationRecord>(`/employee-evaluations/${id}`),
  create: (input: CreateEmployeeEvaluationInput) =>
    request<EmployeeEvaluationRecord>("/employee-evaluations", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  update: (id: number, input: UpdateEmployeeEvaluationInput) =>
    request<EmployeeEvaluationRecord>(`/employee-evaluations/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  remove: (id: number) =>
    request<{ message: string }>(`/employee-evaluations/${id}`, { method: "DELETE" }),
};

export interface NursingNoteRecord {
  id: number;
  branchId: number;
  patientId: number;
  nurseId: number;
  admissionId: number | null;
  noteType: string;
  note: string;
  observedAt: string;
  createdAt: string;
  updatedAt: string;
  patient: { id: number; name: string; patientCode: string };
  nurse: { id: number; name: string; nurseCode: string };
  admission: { id: number; admissionNumber: string; status: string } | null;
}

export interface NursingNoteListQuery {
  page?: number;
  limit?: number;
  patientId?: number;
  nurseId?: number;
  search?: string;
}

export interface CreateNursingNoteInput {
  patientId: number;
  nurseId: number;
  admissionId?: number | null;
  noteType: string;
  note: string;
  observedAt?: string | null;
}

export type UpdateNursingNoteInput = Partial<Omit<CreateNursingNoteInput, "patientId" | "nurseId">>;

export const nursingNoteApi = {
  list: (query: NursingNoteListQuery = {}) =>
    rawRequest<{ data: NursingNoteRecord[]; pagination: PaginationMeta }>(
      `/nursing-notes${qs(query as Record<string, string | number | boolean | null | undefined>)}`,
    ),
  get: (id: number) => request<NursingNoteRecord>(`/nursing-notes/${id}`),
  create: (input: CreateNursingNoteInput) =>
    request<NursingNoteRecord>("/nursing-notes", { method: "POST", body: JSON.stringify(input) }),
  update: (id: number, input: UpdateNursingNoteInput) =>
    request<NursingNoteRecord>(`/nursing-notes/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
  remove: (id: number) =>
    request<{ message: string }>(`/nursing-notes/${id}`, { method: "DELETE" }),
};

/* ---------------------------------------------------------------------------
 * Patient Monitoring — bedside vitals (Nursing Management)
 * ------------------------------------------------------------------------- */

export interface PatientVitalRecord {
  id: number;
  branchId: number;
  patientId: number;
  nurseId: number | null;
  admissionId: number | null;
  recordedAt: string;
  temperature: string | null;
  pulse: number | null;
  systolic: number | null;
  diastolic: number | null;
  respiratoryRate: number | null;
  spo2: number | null;
  bloodSugar: string | null;
  weight: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  patient: { id: number; name: string; patientCode: string };
  nurse: { id: number; name: string; nurseCode: string } | null;
  admission: { id: number; admissionNumber: string; status: string } | null;
  createdBy: { id: number; name: string } | null;
  /** Human-readable out-of-range labels, e.g. ["Temperature high", "SpO2 low"]. */
  flags: string[];
  abnormal: boolean;
}

export interface PatientVitalSummary {
  total: number;
  abnormalCount: number;
  latest: PatientVitalRecord | null;
}

export interface PatientVitalListResult {
  data: PatientVitalRecord[];
  pagination: PaginationMeta;
  summary: PatientVitalSummary | null;
}

export interface PatientVitalListQuery {
  page?: number;
  limit?: number;
  patientId?: number;
  /** YYYY-MM-DD (local day bounds). */
  from?: string;
  to?: string;
}

export interface CreatePatientVitalInput {
  patientId: number;
  nurseId?: number | null;
  admissionId?: number | null;
  recordedAt?: string | null;
  temperature?: number;
  pulse?: number;
  systolic?: number;
  diastolic?: number;
  respiratoryRate?: number;
  spo2?: number;
  bloodSugar?: number;
  weight?: number;
  notes?: string | null;
}

export type UpdatePatientVitalInput = Partial<Omit<CreatePatientVitalInput, "patientId">>;

export const patientVitalApi = {
  list: (query: PatientVitalListQuery = {}) =>
    rawRequest<PatientVitalListResult>(
      `/patient-vitals${qs(query as Record<string, string | number | boolean | null | undefined>)}`,
    ),
  get: (id: number) => request<PatientVitalRecord>(`/patient-vitals/${id}`),
  create: (input: CreatePatientVitalInput) =>
    request<PatientVitalRecord>("/patient-vitals", { method: "POST", body: JSON.stringify(input) }),
  update: (id: number, input: UpdatePatientVitalInput) =>
    request<PatientVitalRecord>(`/patient-vitals/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  remove: (id: number) =>
    request<{ message: string }>(`/patient-vitals/${id}`, { method: "DELETE" }),
};

/* ---------------------------------------------------------------------------
 * Medication Tracking — nursing dose log (Nursing Management)
 * ------------------------------------------------------------------------- */

export const MEDICATION_ADMINISTRATION_STATUSES = ["GIVEN", "HELD", "REFUSED", "MISSED"] as const;
export type MedicationAdministrationStatusValue = (typeof MEDICATION_ADMINISTRATION_STATUSES)[number];

export interface MedicationAdministrationPrescribedMedicine {
  prescriptionId: number;
  prescriptionNumber: string;
  prescriptionStatus: string;
  itemId: number;
  medicineId: number;
  medicineName: string;
  medicineCode: string | null;
  dosage: string | null;
  frequency: string | null;
  duration: string | null;
  instruction: string | null;
  route: string | null;
  quantity: number | null;
}

export interface MedicationAdministrationRecord {
  id: number;
  branchId: number;
  patientId: number;
  prescriptionItemId: number | null;
  medicineId: number | null;
  nurseId: number | null;
  admissionId: number | null;
  medicineName: string;
  dosage: string | null;
  route: string | null;
  administeredAt: string;
  status: MedicationAdministrationStatusValue;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: { id: number; name: string } | null;
  patient: { id: number; name: string; patientCode: string };
  nurse: { id: number; name: string; nurseCode: string } | null;
  admission: { id: number; admissionNumber: string; status: string } | null;
  prescriptionItem: {
    id: number;
    medicineId: number;
    medicine: { id: number; genericName: string; brandName: string | null; medicineCode: string };
  } | null;
}

export interface MedicationAdministrationSummary {
  total: number;
  given: number;
  held: number;
  refused: number;
  missed: number;
  lastGivenAt: string | null;
}

export interface MedicationAdministrationListResult {
  data: MedicationAdministrationRecord[];
  pagination: PaginationMeta;
  summary: MedicationAdministrationSummary | null;
}

export interface MedicationAdministrationListQuery {
  page?: number;
  limit?: number;
  patientId?: number;
  status?: MedicationAdministrationStatusValue;
  from?: string;
  to?: string;
}

export interface CreateMedicationAdministrationInput {
  patientId: number;
  nurseId?: number | null;
  admissionId?: number | null;
  prescriptionItemId?: number | null;
  medicineId?: number | null;
  medicineName?: string | null;
  dosage?: string | null;
  route?: string | null;
  status?: MedicationAdministrationStatusValue;
  administeredAt?: string | null;
  notes?: string | null;
}

export type UpdateMedicationAdministrationInput = Partial<Omit<CreateMedicationAdministrationInput, "patientId">>;

export const medicationAdministrationApi = {
  list: (query: MedicationAdministrationListQuery = {}) =>
    rawRequest<MedicationAdministrationListResult>(
      `/medication-administrations${qs(query as Record<string, string | number | boolean | null | undefined>)}`,
    ),
  prescribed: (patientId: number, status?: string) =>
    rawRequest<MedicationAdministrationPrescribedListResult>(`/medication-administrations/prescribed${qs({ patientId, status })}`),
  get: (id: number) => request<MedicationAdministrationRecord>(`/medication-administrations/${id}`),
  create: (input: CreateMedicationAdministrationInput) =>
    request<MedicationAdministrationRecord>("/medication-administrations", { method: "POST", body: JSON.stringify(input) }),
  update: (id: number, input: UpdateMedicationAdministrationInput) =>
    request<MedicationAdministrationRecord>(`/medication-administrations/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  remove: (id: number) =>
    request<{ message: string }>(`/medication-administrations/${id}`, { method: "DELETE" }),
};

export interface MedicationAdministrationPrescribedListResult {
  success: boolean;
  data: MedicationAdministrationPrescribedMedicine[];
  patient: { id: number; name: string; patientCode: string };
}

export interface DoctorListQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: ActiveStatus;
  departmentId?: number;
}
export interface CreateDoctorInput {
  name: string;
  departmentId?: number | null;
  specialization?: string | null;
  qualification?: string | null;
  bmdcRegistrationNo?: string | null;
  nationalId?: string | null;
  whatsapp?: string | null;
  joiningDate?: string | null;
  gender?: Gender | null;
  dateOfBirth?: string | null;
  maritalStatus?: MaritalStatus | null;
  bloodGroup?: BloodGroup | null;
  photo?: string | null;
  nidPhoto?: string | null;
  signature?: string | null;
  cv?: string | null;
  phone?: string | null;
  email?: string | null;
  permanentAddress?: string | null;
  presentAddress?: string | null;
  division?: string | null;
  district?: string | null;
  upazila?: string | null;
  thana?: string | null;
  consultationFee?: string | null;
  followupFee?: string | null;
  emergencyFee?: string | null;
  commissionType?: "PERCENT" | "FIXED" | null;
  commissionValue?: string | null;
  status?: ActiveStatus;
  /** A login account is always created; password is required on create. */
  password?: string;
  confirmPassword?: string;
}

export type UpdateDoctorInput = Partial<CreateDoctorInput>;

export interface NurseRecord {
  id: number;
  userId: number | null;
  branchId: number;
  departmentId: number | null;
  shiftTypeId: number | null;
  nurseCode: string;
  name: string;
  qualification: string | null;
  joiningDate: string | null;
  gender: Gender | null;
  dateOfBirth: string | null;
  maritalStatus: MaritalStatus | null;
  bloodGroup: BloodGroup | null;
  photo: string | null;
  nidPhoto: string | null;
  signature: string | null;
  cv: string | null;
  phone: string | null;
  email: string | null;
  permanentAddress: string | null;
  presentAddress: string | null;
  division: string | null;
  district: string | null;
  upazila: string | null;
  thana: string | null;
  status: ActiveStatus;
  createdAt: string;
  updatedAt: string;
  department?: { id: number; name: string; code: string } | null;
  shiftType?: { id: number; name: string } | null;
}

export interface NurseListResult {
  data: NurseRecord[];
  pagination: PaginationMeta;
}

export interface NurseListQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: ActiveStatus;
  departmentId?: number;
  shiftTypeId?: number;
}

export interface CreateNurseInput {
  name: string;
  departmentId?: number | null;
  shiftTypeId?: number | null;
  qualification?: string | null;
  joiningDate?: string | null;
  gender?: Gender | null;
  dateOfBirth?: string | null;
  maritalStatus?: MaritalStatus | null;
  bloodGroup?: BloodGroup | null;
  photo?: string | null;
  nidPhoto?: string | null;
  signature?: string | null;
  cv?: string | null;
  phone?: string | null;
  email?: string | null;
  permanentAddress?: string | null;
  presentAddress?: string | null;
  division?: string | null;
  district?: string | null;
  upazila?: string | null;
  thana?: string | null;
  password?: string;
  confirmPassword?: string;
  status?: ActiveStatus;
}

export type UpdateNurseInput = Partial<CreateNurseInput>;

export interface ShiftTypeRecord {
  id: number;
  name: string;
  startTime: string | null;
  endTime: string | null;
  graceMinutes: number;
  status: string;
}

export interface CreateShiftTypeInput {
  name: string;
  startTime?: string | null;
  endTime?: string | null;
  graceMinutes?: number;
  status?: ActiveStatus;
}

export type UpdateShiftTypeInput = Partial<CreateShiftTypeInput>;

export const shiftTypeApi = {
  list: (query: { search?: string; status?: ActiveStatus } = {}) =>
    request<{ shiftTypes: ShiftTypeRecord[] }>(
      `/shift-types${qs(query as Record<string, string | number | boolean | null | undefined>)}`,
    ),
  create: (input: CreateShiftTypeInput) =>
    request<{ shiftType: ShiftTypeRecord }>("/shift-types", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  update: (id: number, input: UpdateShiftTypeInput) =>
    request<{ shiftType: ShiftTypeRecord }>(`/shift-types/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
};

export type LeaveTypeStatus = "active" | "inactive";

export interface LeaveTypeRecord {
  id: number;
  name: string;
  daysAllowed: number;
  paid: boolean;
  status: LeaveTypeStatus;
}

export interface CreateLeaveTypeInput {
  name: string;
  daysAllowed?: number;
  paid?: boolean;
  status?: LeaveTypeStatus;
}

export type UpdateLeaveTypeInput = Partial<CreateLeaveTypeInput>;

export const leaveTypeApi = {
  list: (query: { search?: string; status?: LeaveTypeStatus } = {}) =>
    request<{ leaveTypes: LeaveTypeRecord[] }>(
      `/leave-types${qs(query as Record<string, string | number | boolean | null | undefined>)}`,
    ),
  get: (id: number) => request<{ leaveType: LeaveTypeRecord }>(`/leave-types/${id}`),
  create: (input: CreateLeaveTypeInput) =>
    request<{ leaveType: LeaveTypeRecord }>("/leave-types", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  update: (id: number, input: UpdateLeaveTypeInput) =>
    request<{ leaveType: LeaveTypeRecord }>(`/leave-types/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  remove: (id: number) =>
    request<{ message: string }>(`/leave-types/${id}`, { method: "DELETE" }),
};

export interface ServiceCategoryRecord {
  id: number;
  name: string;
  description: string | null;
}

export interface ServiceRecord {
  id: number;
  branchId: number;
  departmentId: number | null;
  categoryId: number | null;
  serviceCode: string;
  name: string;
  description: string | null;
  price: string | null;
  taxPercent: string | null;
  discountAllowed: boolean;
  status: ActiveStatus;
  createdAt: string;
  updatedAt: string;
  department?: { id: number; name: string; code: string } | null;
  category?: { id: number; name: string } | null;
}

export interface ServiceListResult {
  data: ServiceRecord[];
  pagination: PaginationMeta;
}

export interface ServiceListQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: ActiveStatus;
  departmentId?: number;
  categoryId?: number;
}

export interface CreateServiceInput {
  name: string;
  departmentId?: number | null;
  categoryId?: number | null;
  description?: string | null;
  price?: string | null;
  taxPercent?: string | null;
  discountAllowed?: boolean;
  status?: ActiveStatus;
}

export type UpdateServiceInput = Partial<CreateServiceInput>;

export interface ChamberRecord {
  id: number;
  branchId: number;
  name: string;
  code: string;
  location: string | null;
  description: string | null;
  doctorId: number | null;
  status: ActiveStatus;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  branch?: { id: number; name: string; code: string; city: string | null } | null;
  doctor?: { id: number; name: string; doctorCode: string } | null;
  _count?: { schedules: number };
}

export interface ChamberListQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: ActiveStatus;
  doctorId?: number;
}

export interface CreateChamberInput {
  name: string;
  branchId?: number;
  location?: string | null;
  description?: string | null;
  doctorId?: number | null;
  status?: ActiveStatus;
}

export type UpdateChamberInput = Partial<Omit<CreateChamberInput, "code">>;

export const chamberApi = {
  list: (query: ChamberListQuery = {}) =>
    rawRequest<ChamberListResult>(
      `/chambers${qs({ ...query } as Record<string, string | number | boolean | null | undefined>)}`,
    ),
  get: (id: number) => request<ChamberRecord>(`/chambers/${id}`),
  create: (input: CreateChamberInput) =>
    request<ChamberRecord>("/chambers", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  update: (id: number, input: UpdateChamberInput) =>
    request<ChamberRecord>(`/chambers/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  remove: (id: number) =>
    request<{ message: string }>(`/chambers/${id}`, { method: "DELETE" }),
};

export interface ChamberListResult {
  data: ChamberRecord[];
  pagination: PaginationMeta;
}

export interface ChamberScheduleRecord {
  id: number;
  chamberId: number;
  branchId: number;
  doctorId: number;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  status: ActiveStatus;
  doctor: { id: number; name: string; doctorCode: string };
}

export interface ReplaceChamberScheduleInput {
  slots: Array<{
    doctorId: number;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
  }>;
}

export const chamberScheduleApi = {
  list: (chamberId: number) =>
    request<ChamberScheduleRecord[]>(`/chambers/${chamberId}/schedules`),
  replace: (chamberId: number, input: ReplaceChamberScheduleInput) =>
    request<ChamberScheduleRecord[]>(`/chambers/${chamberId}/schedules`, {
      method: "PUT",
      body: JSON.stringify(input),
    }),
};

export const departmentApi = {
  list: (query: DepartmentListQuery = {}) =>
    rawRequest<DepartmentListResult>(
      `/departments${qs({ ...query } as Record<string, string | number | boolean | null | undefined>)}`,
    ),
  get: (id: number) => request<{ department: DepartmentRecord }>(`/departments/${id}`),
  create: (input: CreateDepartmentInput) =>
    request<{ department: DepartmentRecord }>("/departments", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  update: (id: number, input: UpdateDepartmentInput) =>
    request<{ department: DepartmentRecord }>(`/departments/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
};

export const doctorApi = {
  list: (query: DoctorListQuery = {}) =>
    rawRequest<DoctorListResult>(
      `/doctors${qs({ ...query } as Record<string, string | number | boolean | null | undefined>)}`,
    ),
  get: (id: number) => request<{ doctor: DoctorRecord }>(`/doctors/${id}`),
  create: (input: CreateDoctorInput) =>
    request<{ doctor: DoctorRecord }>("/doctors", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  update: (id: number, input: UpdateDoctorInput) =>
    request<{ doctor: DoctorRecord }>(`/doctors/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  performanceReport: (query: { from?: string; to?: string } = {}) =>
    request<DoctorPerformanceRow[]>(
      `/doctors/performance-report${qs({ ...query } as Record<string, string | number | boolean | null | undefined>)}`,
    ),
};

export const nurseApi = {
  list: (query: NurseListQuery = {}) =>
    rawRequest<NurseListResult>(
      `/nurses${qs({ ...query } as Record<string, string | number | boolean | null | undefined>)}`,
    ),
  get: (id: number) => request<{ nurse: NurseRecord }>(`/nurses/${id}`),
  shiftTypes: () => request<{ shiftTypes: ShiftTypeRecord[] }>("/nurses/shift-types"),
  create: (input: CreateNurseInput) =>
    request<{ nurse: NurseRecord }>("/nurses", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  update: (id: number, input: UpdateNurseInput) =>
    request<{ nurse: NurseRecord }>(`/nurses/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
};

export interface EmployeeReference {
  employeeTypes: { id: number; name: string }[];
  designations: { id: number; name: string }[];
}

export interface EmployeeRecord {
  id: number;
  userId: number | null;
  branchId: number;
  employeeTypeId: number | null;
  designationId: number | null;
  departmentId: number | null;
  name: string;
  employeeCode: string;
  phone: string | null;
  email: string | null;
  gender: Gender | null;
  dateOfBirth: string | null;
  maritalStatus: MaritalStatus | null;
  bloodGroup: BloodGroup | null;
  photo: string | null;
  permanentAddress: string | null;
  presentAddress: string | null;
  hireDate: string | null;
  basicSalary: string | null;
  status: ActiveStatus;
  createdAt: string;
  updatedAt: string;
  department?: { id: number; name: string; code: string } | null;
  designation?: { id: number; name: string } | null;
  employeeType?: { id: number; name: string } | null;
}

export interface EmployeeListResult {
  data: EmployeeRecord[];
  pagination: PaginationMeta;
}

export interface EmployeeListQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: ActiveStatus;
  departmentId?: number;
  designationId?: number;
}

export interface CreateEmployeeInput {
  name: string;
  departmentId?: number | null;
  designationId?: number | null;
  employeeTypeId?: number | null;
  hireDate?: string | null;
  basicSalary?: string | null;
  gender?: Gender | null;
  dateOfBirth?: string | null;
  maritalStatus?: MaritalStatus | null;
  bloodGroup?: BloodGroup | null;
  photo?: string | null;
  phone?: string | null;
  email?: string | null;
  permanentAddress?: string | null;
  presentAddress?: string | null;
  password?: string;
  confirmPassword?: string;
  status?: ActiveStatus;
}

export type UpdateEmployeeInput = Partial<CreateEmployeeInput>;

export const employeeApi = {
  list: (query: EmployeeListQuery = {}) =>
    rawRequest<EmployeeListResult>(
      `/employees${qs({ ...query } as Record<string, string | number | boolean | null | undefined>)}`,
    ),
  get: (id: number) => request<{ employee: EmployeeRecord }>(`/employees/${id}`),
  nextCode: () => request<{ code: string }>("/employees/next-code"),
  references: () => request<EmployeeReference>("/employees/references"),
  create: (input: CreateEmployeeInput) =>
    request<{ employee: EmployeeRecord }>("/employees", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  update: (id: number, input: UpdateEmployeeInput) =>
    request<{ employee: EmployeeRecord }>(`/employees/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
};

export type PayrollStatus = "UNPAID" | "PAID";

export interface PayrollEmployeeRef {
  id: number;
  name: string;
  employeeCode: string;
  designation?: { id: number; name: string } | null;
  department?: { id: number; name: string } | null;
}

export interface PayrollRecord {
  id: number;
  branchId: number;
  employeeId: number;
  payrollMonth: string;
  basicSalary: string;
  allowances: string;
  overtimeHours: string;
  overtimeRate: string;
  overtimePay: string;
  grossSalary: string;
  deductions: string;
  netSalary: string;
  status: PayrollStatus;
  paidAt: string | null;
  paymentMethod: string | null;
  notes: string | null;
  createdByUserId: number | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  employee: PayrollEmployeeRef;
  createdBy?: { id: number; name: string } | null;
}

export interface PayrollSummary {
  total: number;
  paid: number;
  unpaid: number;
  gross: string;
  net: string;
}

export interface PayrollListResult {
  data: PayrollRecord[];
  pagination: PaginationMeta;
  summary: PayrollSummary;
}

export interface PayrollListQuery {
  page?: number;
  limit?: number;
  month?: string;
  employeeId?: number;
  status?: PayrollStatus;
  search?: string;
}

export interface GeneratePayrollResult {
  created: number;
  restored: number;
  skipped: number;
  warnings: string[];
  records: PayrollRecord[];
}

export interface UpdatePayrollInput {
  allowances?: string;
  overtimeHours?: string;
  deductions?: string;
  notes?: string | null;
  status?: PayrollStatus;
  paidAt?: string | null;
  paymentMethod?: string | null;
}

export const payrollApi = {
  list: (query: PayrollListQuery = {}) =>
    rawRequest<PayrollListResult>(
      `/payroll${qs({ ...query } as Record<string, string | number | boolean | null | undefined>)}`,
    ),
  get: (id: number) => request<PayrollRecord>(`/payroll/${id}`),
  generate: (month: string) =>
    request<GeneratePayrollResult>("/payroll/generate", {
      method: "POST",
      body: JSON.stringify({ month }),
    }),
  update: (id: number, input: UpdatePayrollInput) =>
    request<PayrollRecord>(`/payroll/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  remove: (id: number) =>
    request<{ message: string }>(`/payroll/${id}`, { method: "DELETE" }),
};

export type UploadKind = "photo" | "signature" | "cv" | "document";

export interface UploadedFile {
  url: string;
  kind: UploadKind;
  originalName: string;
  size: number;
  mimeType: string;
}

/**
 * Uploads a single attachment (photo, signature or CV). Sent as multipart so the
 * browser sets the boundary itself; the backend stores it under /api/uploads and
 * returns the public URL to persist on the record.
 */
export const uploadApi = {
  file: (file: File, kind: UploadKind) => {
    const form = new FormData();
    form.append("kind", kind);
    form.append("file", file);
    return request<UploadedFile>("/uploads", { method: "POST", body: form });
  },
};

export const serviceApi = {
  list: (query: ServiceListQuery = {}) =>
    rawRequest<ServiceListResult>(
      `/services${qs({ ...query } as Record<string, string | number | boolean | null | undefined>)}`,
    ),
  get: (id: number) => request<{ service: ServiceRecord }>(`/services/${id}`),
  categories: () =>
    request<{ categories: ServiceCategoryRecord[] }>("/services/categories"),
  create: (input: CreateServiceInput) =>
    request<{ service: ServiceRecord }>("/services", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  update: (id: number, input: UpdateServiceInput) =>
    request<{ service: ServiceRecord }>(`/services/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
};

/* ---------------------------------------------------------------------------
 * Bed & Ward setup lists (SUPER_ADMIN only, branch-scoped)
 * ------------------------------------------------------------------------- */

export type BedWardKind =
  | "floors"
  | "bed-types"
  | "bed-groups"
  | "bed-statuses"
  | "beds";

/** Bed occupancy on the bed board, mirrors the backend BedOccupancyStatus enum. */
export type BedOccupancyStatus = "AVAILABLE" | "OCCUPIED" | "UNUSED";

export interface BedWardRef {
  id: number;
  name: string;
  floor?: BedWardRef | null;
}

export interface BedWardItem {
  id: number;
  branchId: number;
  name: string;
  description?: string | null;
  color?: string | null;
  floorId?: number;
  bedTypeId?: number;
  bedGroupId?: number;
  status?: BedOccupancyStatus;
  floor?: BedWardRef | null;
  bedType?: BedWardRef | null;
  bedGroup?: BedWardRef | null;
  createdAt: string;
  updatedAt: string;
}

export interface BedWardListResult {
  data: BedWardItem[];
  pagination: PaginationMeta;
}

export interface BedWardListQuery {
  page?: number;
  limit?: number;
  search?: string;
  branchId?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export interface CreateBedWardInput {
  branchId: number;
  name: string;
  description?: string | null;
  color?: string | null;
  floorId?: number;
  bedTypeId?: number;
  bedGroupId?: number;
  status?: BedOccupancyStatus;
}

export type UpdateBedWardInput = Partial<Omit<CreateBedWardInput, "branchId">>;

export const bedWardApi = {
  list: (kind: BedWardKind, query: BedWardListQuery = {}) =>
    rawRequest<BedWardListResult>(
      `/bed-ward/${kind}${qs({ ...query } as Record<string, string | number | boolean | null | undefined>)}`,
    ),
  get: (kind: BedWardKind, id: number) =>
    request<{ item: BedWardItem }>(`/bed-ward/${kind}/${id}`),
  create: (kind: BedWardKind, input: CreateBedWardInput) =>
    request<{ item: BedWardItem }>(`/bed-ward/${kind}`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  update: (kind: BedWardKind, id: number, input: UpdateBedWardInput) =>
    request<{ item: BedWardItem }>(`/bed-ward/${kind}/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
};

/* ---------------------------------------------------------------------------
 * Bed board (read-only overview for the top-bar bed icon)
 * ------------------------------------------------------------------------- */

export interface BedBoardBed {
  id: number;
  name: string;
  status: BedOccupancyStatus;
  bedType: { id: number; name: string };
}

export interface BedBoardWard {
  id: number;
  name: string;
  color: string | null;
  total: number;
  available: number;
  occupied: number;
  unused: number;
  beds: BedBoardBed[];
}

export interface BedBoardFloor {
  id: number;
  name: string;
  wardCount: number;
  total: number;
  available: number;
  occupied: number;
  unused: number;
  wards: BedBoardWard[];
}

export interface BedBoardSummary {
  total: number;
  available: number;
  occupied: number;
  unused: number;
  occupiedPercent: number;
}

export interface BedBoard {
  branchId: number;
  summary: BedBoardSummary;
  floors: BedBoardFloor[];
}

export const bedBoardApi = {
  get: (branchId?: number) =>
    request<{ board: BedBoard }>(`/bed-board${qs(branchId ? { branchId } : {})}`),
};

/* ---------------------------------------------------------------------------
 * OPD Appointments (Appointment Management feature)
 * ------------------------------------------------------------------------- */

/** Mirrors backend `AppointmentStatus`. */
export type AppointmentStatus =
  | "SCHEDULED"
  | "CHECKED_IN"
  | "IN_CONSULTATION"
  | "COMPLETED"
  | "CANCELLED"
  | "NO_SHOW";

/** Mirrors backend `visitType`. */
export type AppointmentVisitType = "OPD" | "FOLLOWUP";

export interface AppointmentPatientRef {
  id: number;
  patientCode: string;
  name: string;
  phone: string | null;
}

export interface AppointmentDoctorRef {
  id: number;
  doctorCode: string;
  name: string;
  specialization: string | null;
}

export interface AppointmentRecord {
  id: number;
  appointmentNumber: string;
  branchId: number;
  patientId: number;
  doctorId: number;
  chamberId: number | null;
  /** ISO timestamp; render with `formatDate()`. */
  appointmentDate: string;
  /** "HH:MM" string. */
  startTime: string;
  /** "HH:MM" string. */
  endTime: string;
  status: AppointmentStatus;
  doctorFee: string | null;
  shift: string | null;
  appointmentPriority: "LOW" | "NORMAL" | "HIGH";
  discountPercentage: string | null;
  liveConsultant: boolean;
  paymentMode: string | null;
  message: string | null;
  alternateAddress: string | null;
  reason: string | null;
  notes: string | null;
  createdAt: string;
  patient: AppointmentPatientRef;
  doctor: AppointmentDoctorRef;
}

export interface AppointmentListResult {
  data: AppointmentRecord[];
  pagination: PaginationMeta;
}

export interface AppointmentListQuery {
  /** `YYYY-MM-DD`; filters to a single day. */
  date?: string;
  doctorId?: number;
  patientId?: number;
  status?: AppointmentStatus;
  page?: number;
  limit?: number;
}

export interface CreateAppointmentInput {
  patientId: number;
  doctorId: number;
  chamberId: number;
  /** `YYYY-MM-DD` (date) or ISO datetime. */
  appointmentDate: string;
  startTime: string;
  endTime: string;
  doctorFee?: string | null;
  shift?: string | null;
  appointmentPriority?: "LOW" | "NORMAL" | "HIGH";
  discountPercentage?: string | null;
  liveConsultant?: boolean;
  paymentMode?: string | null;
  message?: string | null;
  alternateAddress?: string | null;
  reason?: string | null;
  notes?: string | null;
  visitType?: AppointmentVisitType;
}

export interface UpdateAppointmentInput {
  status?: AppointmentStatus;
  reason?: string | null;
  notes?: string | null;
}

/** PATCH returns only the changed identity/status fields, not the full record. */
export interface AppointmentStatusUpdateResult {
  id: number;
  status: AppointmentStatus;
  updatedAt: string;
}

export const appointmentApi = {
  list: (query: AppointmentListQuery = {}) =>
    rawRequest<AppointmentListResult>(
      `/opd/appointments${qs({ ...query } as Record<string, string | number | boolean | null | undefined>)}`,
    ),
  create: (input: CreateAppointmentInput) =>
    request<AppointmentRecord>("/opd/appointments", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  update: (id: number, input: UpdateAppointmentInput) =>
    request<AppointmentStatusUpdateResult>(`/opd/appointments/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
};

/* ---------------------------------------------------------------------------
 * Bed Transfer (Nursing Management → Bed & Ward Management → Bed Transfer)
 * ------------------------------------------------------------------------- */

export interface BedTransferRecord {
  id: number;
  branchId: number;
  patientId: number;
  admissionId: number;
  fromBedId: number;
  toBedId: number;
  transferDate: string;
  reason: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  patient: { id: number; name: string; patientCode: string };
  admission: { id: number; admissionNumber: string; status: string };
  fromBedDefinition: { id: number; name: string; status: string };
  toBedDefinition: { id: number; name: string; status: string };
  createdBy: { id: number; name: string } | null;
}

export interface BedTransferListResult {
  data: BedTransferRecord[];
  pagination: PaginationMeta;
}

export interface BedTransferListQuery {
  page?: number;
  limit?: number;
  patientId?: number;
  admissionId?: number;
  fromDate?: string;
  toDate?: string;
}

export interface CreateBedTransferInput {
  patientId: number;
  admissionId?: number | null;
  fromBedId: number;
  toBedId: number;
  transferDate?: string | null;
  reason?: string | null;
  notes?: string | null;
}

export interface UpdateBedTransferInput {
  reason?: string | null;
  notes?: string | null;
}

export const bedTransferApi = {
  list: (query: BedTransferListQuery = {}) =>
    rawRequest<BedTransferListResult>(
      `/bed-transfers${qs({ ...query } as Record<string, string | number | boolean | null | undefined>)}`,
    ),
  get: (id: number) => request<BedTransferRecord>(`/bed-transfers/${id}`),
  create: (input: CreateBedTransferInput) =>
    request<BedTransferRecord>("/bed-transfers", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  update: (id: number, input: UpdateBedTransferInput) =>
    request<BedTransferRecord>(`/bed-transfers/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  remove: (id: number) =>
    request<{ message: string }>(`/bed-transfers/${id}`, { method: "DELETE" }),
};

/* ---------------------------------------------------------------------------
 * Admissions (IPD) — used by Bed Transfer to find admitted patients
 * ------------------------------------------------------------------------- */

export interface AdmissionRecord {
  id: number;
  branchId: number;
  patientId: number;
  doctorId: number | null;
  admissionNumber: string;
  admissionDate: string;
  expectedDischargeDate: string | null;
  dischargeDate: string | null;
  status: AdmissionStatus;
  reason: string | null;
  notes: string | null;
  invoiceId: number | null;
  createdById: number | null;
  updatedById: number | null;
  createdAt: string;
  updatedAt: string;
  patient: { id: number; name: string; patientCode: string };
  doctor: { id: number; name: string } | null;
  bedDefinition: { id: number; name: string } | null;
}

export interface AdmissionListResult {
  data: AdmissionRecord[];
  pagination: PaginationMeta;
}

export interface AdmissionListQuery {
  page?: number;
  limit?: number;
  patientId?: number;
  status?: AdmissionStatus;
  search?: string;
}

export const admissionApi = {
  list: (query: AdmissionListQuery = {}) =>
    rawRequest<AdmissionListResult>(
      `/ipd/admissions${qs({ ...query } as Record<string, string | number | boolean | null | undefined>)}`,
    ),
};

/* ---------------------------------------------------------------------------
 * Suppliers (legacy `suppliers` table, shared across branches)
 * ------------------------------------------------------------------------- */

export interface SupplierRecord {
  id: number;
  name: string;
  mobile: string | null;
  address: string | null;
  balance: number | null;
  status: ActiveStatus;
  shop: number;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface SupplierListQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: ActiveStatus;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export interface SupplierListResult {
  data: SupplierRecord[];
  pagination: PaginationMeta;
}

export interface CreateSupplierInput {
  name: string;
  mobile?: string | null;
  address?: string | null;
  balance?: number | null;
  status?: ActiveStatus;
  shop?: number;
}

export type UpdateSupplierInput = Partial<CreateSupplierInput>;

export const supplierApi = {
  list: (query: SupplierListQuery = {}) =>
    rawRequest<SupplierListResult>(
      `/suppliers${qs({ ...query } as Record<string, string | number | boolean | null | undefined>)}`,
    ),
  get: (id: number) => request<SupplierRecord>(`/suppliers/${id}`),
  create: (input: CreateSupplierInput) =>
    request<SupplierRecord>("/suppliers", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  update: (id: number, input: UpdateSupplierInput) =>
    request<SupplierRecord>(`/suppliers/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  remove: (id: number) =>
    request<{ id: number; name: string; message: string }>(`/suppliers/${id}`, {
      method: "DELETE",
    }),
};

/* ---------------------------------------------------------------------------
 * Prescriptions (Prescription Management)
 * ------------------------------------------------------------------------- */

/** Mirrors backend `PrescriptionStatus`. */
export type PrescriptionStatus =
  | "ACTIVE"
  | "PARTIALLY_DISPENSED"
  | "DISPENSED"
  | "CANCELLED";

export interface PrescriptionItemRecord {
  id: number;
  medicineId: number;
  dosage: string | null;
  frequency: string | null;
  duration: string | null;
  instruction: string | null;
  quantity: number | null;
  route: string | null;
  medicine: {
    id: number;
    medicineCode: string;
    genericName: string;
    brandName: string | null;
    barcode?: string | null;
  };
}

export interface PrescriptionDetailComplaint {
  name: string;
  duration?: string | null;
}

export interface PrescriptionDetailVital {
  label: string;
  value: string;
}

export interface PrescriptionDetails {
  complaints?: PrescriptionDetailComplaint[] | null;
  vitals?: PrescriptionDetailVital[] | null;
  advice?: string | null;
  followUp?: string | null;
  referTo?: string | null;
  ACTIVITY_LEVEL?: string[] | null;
  PAST_HISTORY?: string[] | null;
  DRUG_HISTORY?: string[] | null;
  INVESTIGATIONS?: string[] | null;
  DIAGNOSIS?: string[] | null;
  TREATMENT_PLAN?: string[] | null;
  OPERATION_NOTES?: string[] | null;
  PHYSIOTHERAPY?: string[] | null;
  NEXT_PLANS?: string[] | null;
  HOSPITALIZATIONS?: string[] | null;
}

export interface PrescriptionRecord {
  id: number;
  branchId: number;
  patientId: number;
  doctorId: number;
  medicalRecordId: number | null;
  prescriptionNumber: string;
  status: PrescriptionStatus;
  notes: string | null;
  details?: PrescriptionDetails | null;
  createdById: number | null;
  createdAt: string;
  updatedAt: string;
  patient: {
    id: number;
    patientCode: string;
    name: string;
    gender: string | null;
    dateOfBirth: string | null;
    phone: string | null;
    whatsapp: string | null;
    email?: string | null;
  };
  doctor: {
    id: number;
    doctorCode: string;
    name: string;
    specialization: string | null;
    qualification?: string | null;
    bmdcRegistrationNo?: string | null;
    phone?: string | null;
    email?: string | null;
    signature: string | null;
  };
  medicalRecord?: {
    id: number;
    visitNumber: string;
    visitType: string;
    chiefComplaint: string | null;
    examination: string | null;
    vitals: unknown;
    createdAt: string;
  } | null;
  items: PrescriptionItemRecord[];
}

export interface PrescriptionListRow {
  id: number;
  prescriptionNumber: string;
  status: PrescriptionStatus;
  createdAt: string;
  updatedAt: string;
  patient: { id: number; patientCode: string; name: string; email?: string | null };
  doctor: { id: number; name: string };
  items: {
    id: number;
    medicineId: number;
    medicine: {
      id: number;
      medicineCode: string;
      genericName: string;
      brandName: string | null;
    };
  }[];
}

export interface PrescriptionListResult {
  data: PrescriptionListRow[];
  pagination: PaginationMeta;
}

export interface PrescriptionListQuery {
  page?: number;
  limit?: number;
  patientId?: number;
  doctorId?: number;
  status?: PrescriptionStatus;
  search?: string;
}

export interface CreatePrescriptionItemInput {
  medicineId: number;
  dosage?: string | null;
  frequency?: string | null;
  duration?: string | null;
  instruction?: string | null;
  quantity?: number | null;
  route?: string | null;
}

export interface CreatePrescriptionInput {
  patientId: number;
  doctorId: number;
  medicalRecordId?: number | null;
  notes?: string | null;
  details?: PrescriptionDetails | null;
  items: CreatePrescriptionItemInput[];
}

export const prescriptionApi = {
  list: (query: PrescriptionListQuery = {}) =>
    rawRequest<PrescriptionListResult>(
      `/prescriptions${qs({ ...query } as Record<string, string | number | boolean | null | undefined>)}`,
    ),
  get: (id: number) => request<PrescriptionRecord>(`/prescriptions/${id}`),
  create: (input: CreatePrescriptionInput) =>
    request<PrescriptionRecord>("/prescriptions", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  cancel: (id: number) =>
    request<PrescriptionRecord>(`/prescriptions/${id}/cancel`, { method: "PATCH" }),
};

/* ---------------------------------------------------------------------------
 * Shared error/date helpers
 * ------------------------------------------------------------------------- */

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err instanceof ValidationError) {
      const first = Object.values(err.fieldErrors)[0];
      return first ? first : err.message;
    }
    return err.message;
  }
  return "Something went wrong. Please try again.";
}

/**
 * Formats an ISO date string as YYYY-MM-DD (backend send/receive format).
 */
export function toDateInput(value: string | null | undefined): string {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  // Use local time parts so the input matches what the user sees.
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function calcAge(dob: string | null | undefined): string {
  if (!dob) return "—";
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return "—";
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age -= 1;
  return String(Math.max(0, age));
}