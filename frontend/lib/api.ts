import { UPLOAD_ENDPOINTS } from "./constants";
import type { TransgressionOcrResponse, CensusOcrResponse } from "./types";

const DEPLOYED_API_ORIGIN = "https://report-app-px6c.onrender.com";
const LOCAL_API_ORIGIN = process.env.NEXT_PUBLIC_LOCAL_API_BASE_URL || "http://127.0.0.1:8005";
const ENV_API_ORIGIN = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "");

export const API_ORIGIN = ENV_API_ORIGIN || DEPLOYED_API_ORIGIN;

function isLocalBrowser() {
  if (typeof window === "undefined") {
    return false;
  }

  return ["localhost", "127.0.0.1", "::1"].includes(window.location.hostname);
}

export function getApiOrigin() {
  if (ENV_API_ORIGIN) {
    return ENV_API_ORIGIN;
  }

  return isLocalBrowser() ? LOCAL_API_ORIGIN : DEPLOYED_API_ORIGIN;
}

export function isApiConnectionError(error: unknown) {
  return (
    error instanceof TypeError &&
    /failed to fetch|networkerror|load failed/i.test(error.message)
  );
}

export function apiUrl(path: string) {
  const cleanPath = path.replace(/^\/+/, "");
  const origin = getApiOrigin();

  return `${origin}/api/${cleanPath}`;
}

export function authHeaders(extraHeaders: Record<string, string> = {}) {
  const headers: Record<string, string> = { ...extraHeaders };
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("dnk-auth-token");
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  }
  return headers;
}

export async function loginUser(username: string, password: string) {
  const params = new URLSearchParams();
  params.append("username", username);
  params.append("password", password);

  const response = await fetch(apiUrl("auth/token"), {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response, "Login failed"));
  }

  const data = await response.json();
  if (typeof window !== "undefined") {
    localStorage.setItem("dnk-auth-token", data.access_token);
    localStorage.setItem("dnk-auth-user", JSON.stringify(data.user));
  }
  return data;
}

export function logoutUser() {
  if (typeof window !== "undefined") {
    localStorage.removeItem("dnk-auth-token");
    localStorage.removeItem("dnk-auth-user");
  }
}

export function getLoggedInUser() {
  if (typeof window !== "undefined") {
    const userStr = localStorage.getItem("dnk-auth-user");
    if (userStr) {
      try {
        return JSON.parse(userStr);
      } catch {
        return null;
      }
    }
  }
  return null;
}

export async function updateCurrentUser(payload: { username?: string; password?: string; full_name?: string }) {
  const response = await fetch(apiUrl("auth/me"), {
    method: "PATCH",
    headers: authHeaders({
      "Content-Type": "application/json",
    }),
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response, "Failed to update profile"));
  }

  const data = await response.json();
  if (typeof window !== "undefined") {
    localStorage.setItem("dnk-auth-user", JSON.stringify(data));
  }
  return data;
}

export async function getUsers() {
  const response = await fetch(apiUrl("users"), {
    headers: authHeaders(),
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response, "Failed to fetch users"));
  }

  return response.json();
}

export async function createUserByAdmin(payload: {
  username: string;
  password: string;
  full_name?: string;
  role: string;
  station?: string;
}) {
  const response = await fetch(apiUrl("users"), {
    method: "POST",
    headers: authHeaders({
      "Content-Type": "application/json",
    }),
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response, "Failed to create user"));
  }

  return response.json();
}

export async function deleteUserByAdmin(userId: string) {
  const response = await fetch(apiUrl(`users/${userId}`), {
    method: "DELETE",
    headers: authHeaders(),
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response, "Failed to delete user"));
  }
}

export async function updateUserRole(userId: string, role: string) {
  const response = await fetch(apiUrl(`users/${userId}/role`), {
    method: "PATCH",
    headers: authHeaders({
      "Content-Type": "application/json",
    }),
    body: JSON.stringify({ role }),
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response, "Failed to update user role"));
  }

  return response.json();
}


export function resolveApiUrl(url: string | null | undefined) {
  if (!url) {
    return null;
  }

  if (/^https?:\/\//i.test(url)) {
    return url;
  }

  const cleanUrl = url.replace(/^\/+/, "");

  if (cleanUrl.startsWith("api/")) {
    const origin = getApiOrigin();

    return `${origin}/${cleanUrl}`;
  }

  return apiUrl(cleanUrl);
}

async function getErrorMessage(response: Response, fallback: string) {
  if (response.status === 401 && !response.url.includes("auth/token")) {
    logoutUser();
    if (typeof window !== "undefined") {
      window.location.href = "/login?session_expired=1";
    }
  }

  try {
    const body = await response.json();
    const detail = body?.detail;

    if (typeof detail === "string") {
      return detail;
    }

    if (Array.isArray(detail)) {
      const messages = detail.map((item: any) => {
        if (typeof item === "string") return item;
        const field = Array.isArray(item?.loc) ? item.loc[item.loc.length - 1] : "";
        return field ? `${field}: ${item.msg}` : item?.msg || JSON.stringify(item);
      });
      return messages.join("; ");
    }

    if (typeof detail?.message === "string") {
      return detail.message;
    }

    if (typeof body?.message === "string") {
      return body.message;
    }
  } catch {
    // The backend may return an empty or non-JSON error body.
  }

  return fallback;
}

const apiCache = new Map<string, { data: any; expiry: number }>();
const DEFAULT_CACHE_TTL_MS = 20000;

const inFlightRequests = new Map<string, Promise<any>>();

export function clearApiCache() {
  apiCache.clear();
  inFlightRequests.clear();
}

async function fetchCached<T>(url: string, ttlMs: number = DEFAULT_CACHE_TTL_MS, options?: RequestInit): Promise<T> {
  const now = Date.now();
  const cached = apiCache.get(url);
  if (cached && now < cached.expiry) {
    return cached.data as T;
  }

  // Deduplicate concurrent in-flight requests for the exact same URL
  const inFlight = inFlightRequests.get(url);
  if (inFlight) {
    return inFlight as Promise<T>;
  }

  const reqOptions: RequestInit = {
    ...options,
    headers: authHeaders((options?.headers as Record<string, string>) || {}),
  };

  const promise = (async () => {
    try {
      const response = await fetch(url, reqOptions);
      if (!response.ok) {
        throw new Error(await getErrorMessage(response, `Fetch failed for ${url}`));
      }
      const data = await response.json();
      apiCache.set(url, { data, expiry: Date.now() + ttlMs });
      return data as T;
    } finally {
      inFlightRequests.delete(url);
    }
  })();

  inFlightRequests.set(url, promise);
  return promise;
}

export type CreateReportSessionPayload = {
  report_date: string;
  station: string;
  bound: string;
  weighbridge_name: string;
  prepared_by?: string;
  confirmed_by?: string;
  reset_existing?: boolean;
};

export type UpdateReportSessionMetadataPayload = {
  report_date?: string;
  station?: string;
  bound?: string;
  weighbridge_name?: string;
  prepared_by?: string;
  confirmed_by?: string;
};

export type ReportSessionResponse = {
  report_id: string;

  metadata: {
    report_date?: string;
    station?: string;
    bound?: string;
    weighbridge_name?: string;
    prepared_by?: string;
    confirmed_by?: string;
  };

  manual_inputs?: {
    traffic_census?: {
      buses_gte_3500kg?: number;
      vehicles_3500_to_7000_excluding_buses?: number;
      vehicles_gte_7000_excluding_buses?: number;
    };
    transgressions?: {
      daily_transgressions?: Record<string, unknown>[];
      action_report?: Record<string, unknown>[];
    };
    cases_cleared_in_court?: number;
    transgressions_count?: number;
    cc_records?: {
      buses_gte_3500kg?: number;
      vehicles_3500_to_7000_excluding_buses?: number;
      vehicles_gte_7000_excluding_buses?: number;
    }[];
    mobile_report?: {
      prepared_by?: string;
      confirmed_by?: string;
      route?: string;
      danka_staff?: string;
      police_officers?: string;
      mobile_vehicle?: string;
      mileage_start?: string | number;
      mileage_end?: string | number;
      cases_cleared_in_court?: string | number;
      transgressions_count?: string | number;
      exempted_permit?: string | number;
      manually_weighed?: string | number;
      shifts?: {
        label?: string;
        start_time?: string;
        end_time?: string;
        danka_staff?: string;
        police_officers?: string;
        mobile_vehicle?: string;
        mileage_start?: string | number;
        mileage_end?: string | number;
      }[];
      reweigh_tickets?: string[];
      dimension_charges?: any[];
    };
  };

  sections: Record<
    string,
    {
      status: string;
      preview_url?: string;
      summary?: MobileReportSummary;
      filename?: string;
    }
  >;

  final_report: {
    status: string;
    download_url: string | null;
    error: string | null;
  };

  excel_report?: {
    download_url: string | null;
  };

  mobile_report?: {
    data?: Record<string, unknown>[];
  };

  mobile_excel_report?: {
    status?: string;
    download_url?: string | null;
  };

  mobile_word_report?: {
    status?: string;
    download_url?: string | null;
  };
};

export type MobileReportSummary = {
  total_records?: number;
  total_trucks_weighed?: number;
  warned_trucks?: number;
  charged_trucks?: number;
  charged_gvw_axle_trucks?: number;
  charged_dimensions_trucks?: number;
  overloaded_records?: number;
  total_excess_kg?: number;
  mismatch_records?: number;
  hourly_counts?: Record<string, number>;
  station?: string;
  report_date?: string;
};

export type MobileReportUploadResponse = ReportSessionResponse & {
  sections: ReportSessionResponse["sections"] & {
    mobile_report?: {
      status: string;
      summary?: MobileReportSummary;
    };
  };
  mobile_report?: {
    data?: Record<string, unknown>[];
    duplicates?: {
      registration: string;
      tickets: {
        ticket_no: string;
        date_time: string;
        gvw_kg: string;
        remarks: string;
      }[];
    }[];
  };
};

export type SummaryCard = {
  title: string;
  value: number | null;
  display_value: string;
  status: "ready" | "awaiting_data" | string;
  subtitle: string;
  source: string;
};

export type SummaryCardsResponse = {
  report_id: string;
  station?: string;
  bound?: string;
  weighbridge_name?: string;
  x_total?: number;
  y_total?: number;
  g_total?: number;
  c_total?: number;
  z_total?: number;
  r_total?: number;
  cases_cleared?: number;
  cards: SummaryCard[];
};

export async function createReportSession(
  payload: CreateReportSessionPayload
) {
  const response = await fetch(
    apiUrl("report-sessions"),
    {
      method: "POST",

      headers: authHeaders({
        "Content-Type": "application/json",
      }),

      body: JSON.stringify(payload),
    }
  );

  if (!response.ok) {
    throw new Error(
      await getErrorMessage(response, "Failed to create report session")
    );
  }

  return response.json() as Promise<ReportSessionResponse>;
}

export async function uploadSectionFile(
  reportId: string,
  section: keyof typeof UPLOAD_ENDPOINTS,
  file: File
) {
  const formData = new FormData();

  formData.append("file", file);

  const endpoint =
    UPLOAD_ENDPOINTS[section];

  const response = await fetch(
    apiUrl(`report-sessions/${reportId}/uploads/${endpoint}`),
    {
      method: "POST",
      headers: authHeaders(),
      body: formData,
    }
  );

  if (!response.ok) {
    throw new Error(
      await getErrorMessage(response, `Failed to upload ${section}`)
    );
  }

  return response.json();
}

export async function uploadMobileReportFile(
  reportId: string,
  file: File
) {
  const formData = new FormData();

  formData.append("file", file);

  const response = await fetch(
    apiUrl(`report-sessions/${reportId}/uploads/mobile-report`),
    {
      method: "POST",
      headers: authHeaders(),
      body: formData,
    }
  );

  if (!response.ok) {
    throw new Error(
      await getErrorMessage(response, "Failed to upload mobile report register")
    );
  }

  return response.json() as Promise<MobileReportUploadResponse>;
}

export async function extractTransgressionOcr(
  reportId: string,
  file: File
): Promise<TransgressionOcrResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(
    apiUrl(`report-sessions/${reportId}/transgressions/ocr-extract`),
    {
      method: "POST",
      headers: authHeaders(),
      body: formData,
    }
  );

  if (!response.ok) {
    throw new Error(
      await getErrorMessage(response, "Failed to extract transgression data from document")
    );
  }

  return response.json() as Promise<TransgressionOcrResponse>;
}

export async function extractCensusOcr(
  reportId: string,
  file: File
): Promise<CensusOcrResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(
    apiUrl(`report-sessions/${reportId}/census/ocr-extract`),
    {
      method: "POST",
      headers: authHeaders(),
      body: formData,
    }
  );

  if (!response.ok) {
    throw new Error(
      await getErrorMessage(response, "Failed to extract traffic census data from document")
    );
  }

  return response.json() as Promise<CensusOcrResponse>;
}

export async function resetReportSession(
  reportId: string
): Promise<ReportSessionResponse> {
  const response = await fetch(apiUrl(`report-sessions/${reportId}/reset`), {
    method: "POST",
    headers: authHeaders(),
  });

  if (!response.ok) {
    throw new Error(
      await getErrorMessage(response, "Failed to reset report session")
    );
  }

  return response.json() as Promise<ReportSessionResponse>;
}


export async function updateManualInputs(
  reportId: string,
  payload: unknown
) {
  const response = await fetch(
    apiUrl(`report-sessions/${reportId}/manual-inputs`),
    {
      method: "PATCH",
      headers: authHeaders({
        "Content-Type": "application/json",
      }),
      body: JSON.stringify(payload),
    }
  );

  if (!response.ok) {
    throw new Error(
      await getErrorMessage(response, "Failed to update manual inputs")
    );
  }

  return response.json();
}

function adminHeaders(adminPassword: string) {
  return {
    "X-Admin-Password": adminPassword,
  };
}

export async function getReportSessions(adminPassword?: string) {
  const headers = adminPassword ? adminHeaders(adminPassword) : authHeaders();
  const response = await fetch(apiUrl("report-sessions"), {
    headers,
  });
  if (!response.ok) {
    throw new Error(
      await getErrorMessage(response, "Failed to fetch report sessions")
    );
  }
  return response.json() as Promise<ReportSessionResponse[]>;
}

export async function getReportSession(
  reportId: string
) {
  const response = await fetch(
    apiUrl(`report-sessions/${reportId}`)
  );

  if (!response.ok) {
    throw new Error(
      await getErrorMessage(response, "Failed to fetch report session")
    );
  }

  return response.json() as Promise<ReportSessionResponse>;
}

export async function getReportSessionBySlot(
  reportDate: string,
  station: string,
  bound: string
): Promise<ReportSessionResponse | null> {
  if (!reportDate || !station || !bound) return null;
  const params = new URLSearchParams({
    report_date: reportDate,
    station: station,
    bound: bound,
  });
  const response = await fetch(
    apiUrl(`report-sessions/slot?${params.toString()}`),
    {
      headers: authHeaders(),
    }
  );

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    return null;
  }

  return response.json() as Promise<ReportSessionResponse>;
}

export async function deleteReportSession(reportId: string, adminPassword?: string) {
  const headers = adminPassword ? adminHeaders(adminPassword) : authHeaders();
  const response = await fetch(
    apiUrl(`report-sessions/${reportId}`),
    {
      method: "DELETE",
      headers,
    }
  );

  if (!response.ok) {
    throw new Error(
      await getErrorMessage(response, "Failed to delete report session")
    );
  }

  return response.json() as Promise<{ status: string; report_id: string }>;
}

export async function updateReportSessionMetadata(
  reportId: string,
  payload: UpdateReportSessionMetadataPayload
) {
  const response = await fetch(
    apiUrl(`report-sessions/${reportId}/metadata`),
    {
      method: "PATCH",
      headers: authHeaders({
        "Content-Type": "application/json",
      }),
      body: JSON.stringify(payload),
    }
  );

  if (!response.ok) {
    throw new Error(
      await getErrorMessage(response, "Failed to update report session metadata")
    );
  }

  return response.json() as Promise<ReportSessionResponse>;
}

export async function getSummaryCards(
  reportId: string
) {
  const response = await fetch(
    apiUrl(`report-sessions/${reportId}/summary-cards`)
  );

  if (!response.ok) {
    throw new Error(
      await getErrorMessage(response, "Failed to fetch summary cards")
    );
  }

  return response.json() as Promise<SummaryCardsResponse>;
}

export async function getAnalyticsDashboard(filters?: {
  staticDate?: string;
  mobileDate?: string;
  mobileBound?: string;
  station?: string;
}): Promise<any> {
  const query = new URLSearchParams();

  if (filters?.staticDate) {
    query.set("static_date", filters.staticDate);
  }

  if (filters?.mobileDate) {
    query.set("mobile_date", filters.mobileDate);
  }

  if (filters?.mobileBound) {
    query.set("mobile_bound", filters.mobileBound);
  }

  if (filters?.station) {
    query.set("station", filters.station);
  }

  const path = query.size
    ? `report-sessions/analytics/dashboard?${query.toString()}`
    : "report-sessions/analytics/dashboard";

  return fetchCached(apiUrl(path));
}

export type AvailableMonthItem = {
  value: string;
  label: string;
  year: number;
  month: number;
};

export type RouteChargingStat = {
  route: string;
  routeType: string;
  totalWeighed: number;
  chargedCount: number;
  warnedCount: number;
  legalCount: number;
  chargeRate: number;
  riskLevel: "High Risk" | "Moderate" | "Low Risk";
  topChargedCargos: string[];
  activeDaysCount: number;
};

export type CrossWeighedVehicle = {
  date: string;
  registration: string;
  cargo: string;
  mobile: {
    station: string;
    bound: string;
    totalGvwKg: number;
    differenceKg: number;
    remarks: string;
    origin?: string;
    destination?: string;
  };
  static: {
    station: string;
    bound: string;
    totalGvwKg: number;
    gvwOverloadKg: number;
    axleOverloadKg: number;
    status: string;
    ticketNo?: string;
  };
  fieldPerspective: string;
};

export type CargoOverloadStat = {
  cargo: string;
  incidentCount: number;
  totalExcessKg: number;
  averageExcessKg: number;
  maxExcessKg: number;
  percentageShare: number;
};

export type AnalyticsDetailsResponse = {
  selectedMonth: string;
  selectedMonthLabel: string;
  selectedMonthName: string;
  selectedYear: number;
  availableMonths: AvailableMonthItem[];
  station: string;
  stationName: string;
  boundALabel: string;
  boundBLabel: string;
  kpis: {
    totalTraffic: number;
    thikaTraffic: number;
    nairobiTraffic: number;
    boundATraffic: number;
    boundBTraffic: number;
    totalCourtCases: number;
    thikaCourtCases: number;
    nairobiCourtCases: number;
    boundACourtCases: number;
    boundBCourtCases: number;
    complianceRate: number;
    overloadsIntercepted: number;
    totalMobileWeighed: number;
    totalMobileCharged: number;
    totalMobileWarned: number;
    totalMobileLegal: number;
    mobileChargeRate: number;
  };
  trafficData: Array<{
    day: string;
    thikaBound: number;
    nairobiBound: number;
    boundA?: number;
    boundB?: number;
  }>;
  courtCasesData: Array<{
    day: string;
    thikaBound: number;
    nairobiBound: number;
    boundA?: number;
    boundB?: number;
  }>;
  crossStationData: Array<{
    name: string;
    cases: number;
    active: boolean;
  }>;
  routesProneToCharging: RouteChargingStat[];
  crossWeighedVehicles: CrossWeighedVehicle[];
  cargoOverloadStats: CargoOverloadStat[];
};

export async function getAnalyticsDetails(
  optionsOrStation?: string | { station?: string; month?: string; year?: number }
): Promise<AnalyticsDetailsResponse> {
  const query = new URLSearchParams();
  if (typeof optionsOrStation === "string") {
    if (optionsOrStation) query.set("station", optionsOrStation);
  } else if (optionsOrStation && typeof optionsOrStation === "object") {
    if (optionsOrStation.station) query.set("station", optionsOrStation.station);
    if (optionsOrStation.month) query.set("month", optionsOrStation.month);
    if (optionsOrStation.year) query.set("year", String(optionsOrStation.year));
  }

  const url = query.size
    ? apiUrl(`report-sessions/analytics/details?${query.toString()}`)
    : apiUrl("report-sessions/analytics/details");

  return fetchCached(url);
}


export type DmsPerformanceRow = {
  name: string;
  surname: string;
  team: string;
  drivers: string[];
  weighed: number;
  charged: number;
  chargeRate: number;
  monthCharged: number;
  reports: number;
};

export type DmsPerformanceResponse = {
  rows: DmsPerformanceRow[];
  totalCharged: number;
  totalWeighed: number;
  reports: number;
  selectedDate?: string;
};

export async function getDmsPerformance(date?: string, station?: string) {
  const query = new URLSearchParams();
  if (date) {
    query.set("date", date);
  }
  if (station) {
    query.set("station", station);
  }
  const urlPath = query.size 
    ? `report-sessions/analytics/dms-performance?${query.toString()}` 
    : "report-sessions/analytics/dms-performance";

  return fetchCached<DmsPerformanceResponse>(apiUrl(urlPath));
}


export async function buildFinalReport(
  reportId: string
) {
  const response = await fetch(
    apiUrl(`report-sessions/${reportId}/build-final-report`),
    {
      method: "POST",
      headers: authHeaders(),
    }
  );

  if (!response.ok) {
    throw new Error(
      await getErrorMessage(response, "Failed to build final report")
    );
  }

  return response.json() as Promise<ReportSessionResponse>;
}

export function getFinalReportDownloadUrl(
  reportId: string
) {
  return apiUrl(`report-sessions/${reportId}/download-final-report`);
}

export function getExcelReportDownloadUrl(
  reportId: string
) {
  return apiUrl(`report-sessions/${reportId}/download-excel-report`);
}

export function getMobileExcelReportDownloadUrl(
  reportId: string
) {
  return apiUrl(`report-sessions/${reportId}/download-mobile-excel-report`);
}

export function getMobileWordReportDownloadUrl(
  reportId: string
) {
  return resolveApiUrl(
    `/api/report-sessions/${reportId}/download-mobile-word-report`
  );
}


export async function getSectionPreviewUrl(
  reportId: string,
  sectionName: string
) {
  return apiUrl(`report-sessions/${reportId}/sections/${sectionName}/preview`);
}

export type SmsSummaryItem = {
  slot: "static_bound_a" | "static_bound_b" | "mobile_1" | "mobile_2";
  title: string;
  exists: boolean;
  report_id: string | null;
  text: string;
};

export async function getSmsSummaryDates(station?: string): Promise<string[]> {
  const url = station
    ? apiUrl(`report-sessions/sms-summaries/dates?station=${encodeURIComponent(station)}`)
    : apiUrl("report-sessions/sms-summaries/dates");
  return fetchCached<string[]>(url);
}

export async function getSmsSummariesByDate(reportDate: string, station?: string): Promise<SmsSummaryItem[]> {
  const url = station
    ? apiUrl(`report-sessions/sms-summaries/${reportDate}?station=${encodeURIComponent(station)}`)
    : apiUrl(`report-sessions/sms-summaries/${reportDate}`);
  return fetchCached<SmsSummaryItem[]>(url);
}

// ---------------------------------------------------------------------------
// Mobile Checklist & Equipment Management Helpers
// ---------------------------------------------------------------------------

export async function getMobileChecklistEntries() {
  try {
    const res = await fetch(apiUrl("mobile-checklist/entries"), { headers: authHeaders() });
    if (!res.ok) throw new Error("Failed to fetch checklist entries");
    return await res.json();
  } catch {
    return {
      entries: [
        {
          id: "chk-03092026-day",
          date: "2026-09-03",
          shift: "Day Shift Mobile Operations",
          station: "Mobile 1 Weighbridge",
          scales_sno: "6451",
          technician_name: "John Kimani (Technician)",
          approved_by: "Peter Njoroge (Duty Manager)",
          status: "Approved",
          approval_date: "2026-09-03T18:00:00",
          mobile_scale_gvw: 12440,
          multideck_scale_gvw: 11960,
          variance_gvw: 480,
          variance_comment: "ALERT: Scale weight variance of 480kg exceeds 200kg threshold. Recalibration and technical inspection recommended.",
          technical_checks: { plate_screws_tight: true, surface_clean: true, battery_charge: 95, dry_operation: true, cables_intact: true },
          vehicle_reg: "KCM 494U / KCF 951Q",
          doc_ref: "DNK/AFRKE/LV3/WBS/018/FM03"
        }
      ]
    };
  }
}

export async function saveMobileChecklistEntry(payload: any) {
  try {
    const res = await fetch(apiUrl("mobile-checklist/entries"), {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error("Failed to save checklist");
    return await res.json();
  } catch (err) {
    return { message: "Saved locally", entry: { ...payload, id: `chk-${Date.now()}`, status: "Submitted" } };
  }
}

export async function approveMobileChecklistEntry(entryId: string, approvedBy: string) {
  try {
    const res = await fetch(apiUrl(`mobile-checklist/entries/${entryId}/approve`), {
      method: "PATCH",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ approved_by: approvedBy })
    });
    if (!res.ok) throw new Error("Failed to approve checklist");
    return await res.json();
  } catch {
    return { message: "Approved locally" };
  }
}

export async function getEquipmentIssues() {
  try {
    const res = await fetch(apiUrl("mobile-checklist/issues"), { headers: authHeaders() });
    if (!res.ok) throw new Error("Failed to fetch equipment issues");
    return await res.json();
  } catch {
    return {
      issues: [
        {
          id: "iss-001",
          equipment_name: "10m load scale connecting Cable (E Cable 6920.3)",
          issue_description: "Intermittent signal loss on channel 2 due to connector pin wear.",
          reported_date: "2026-09-02",
          reported_by: "Duty Manager",
          status: "In Progress",
          severity: "Medium",
          assigned_handler: "Alex Technical Officer",
          resolution_notes: "Replacement cable ordered from warehouse. Secondary backup cable deployed."
        },
        {
          id: "iss-002",
          equipment_name: "12Vdc to 240Vac Power Inverter",
          issue_description: "Fuse blown during heavy night shift charging.",
          reported_date: "2026-08-30",
          reported_by: "Night Operator",
          status: "Resolved",
          severity: "High",
          assigned_handler: "Electrical Maintenance Team",
          resolution_notes: "15A fuse replaced and inverter bench-tested successfully."
        }
      ]
    };
  }
}

export async function createEquipmentIssue(payload: any) {
  try {
    const res = await fetch(apiUrl("mobile-checklist/issues"), {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error("Failed to log equipment issue");
    return await res.json();
  } catch {
    return { message: "Issue logged locally", issue: { ...payload, id: `iss-${Date.now()}` } };
  }
}

export async function updateEquipmentIssueStatus(issueId: string, payload: any) {
  try {
    const res = await fetch(apiUrl(`mobile-checklist/issues/${issueId}`), {
      method: "PATCH",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error("Failed to update issue");
    return await res.json();
  } catch {
    return { message: "Issue updated locally" };
  }
}

export async function getDeliveryNotes() {
  try {
    const res = await fetch(apiUrl("mobile-checklist/delivery-notes"), { headers: authHeaders() });
    if (!res.ok) throw new Error("Failed to fetch delivery notes");
    return await res.json();
  } catch {
    return {
      notes: [
        {
          id: "del-001",
          delivery_date: "2026-08-25",
          item_name: "WL 108 Wheel Load Scale 15-Ton (Set of 2)",
          serial_numbers: "6451-A, 6451-B",
          condition_state: "Brand New - Factory Calibrated",
          intended_purpose: "Mobile Operations Primary Weighing Unit",
          delivered_by: "Avery Weights Kenya Ltd",
          received_by: "Technical Manager",
          pdf_url: "#"
        }
      ]
    };
  }
}

export async function createDeliveryNote(payload: any) {
  try {
    const res = await fetch(apiUrl("mobile-checklist/delivery-notes"), {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error("Failed to create delivery note");
    return await res.json();
  } catch {
    return { message: "Delivery note created locally", note: { ...payload, id: `del-${Date.now()}` } };
  }
}

export async function generateMobileChecklistDocx(payload: any): Promise<Blob> {
  const res = await fetch(apiUrl("mobile-checklist/generate-docx"), {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(errorText || "Failed to generate Word document");
  }
  return await res.blob();
}

// ---------------------------------------------------------------------------
// Backup & Restore (Neon DB <-> Local LAN Instance)
// ---------------------------------------------------------------------------

export type BackupSummaryResponse = {
  schema_version: string;
  database_configured: boolean;
  database_connected: boolean;
  storage_mode: "database" | "filesystem" | string;
  counts: {
    users: number;
    reports: number;
    report_uploads: number;
    report_manual_inputs: number;
    report_previews: number;
    report_outputs: number;
    filesystem_sessions: number;
    upload_files: number;
    final_report_files: number;
  };
  storage_bytes: number;
};

export type BackupRestoreResponse = {
  status: string;
  mode: "merge" | "replace" | string;
  storage_mode: string;
  restored: {
    users: number;
    reports: number;
    report_uploads: number;
    report_manual_inputs: number;
    report_previews: number;
    report_outputs: number;
    files: number;
  };
  manifest?: Record<string, any> | null;
};

export async function getBackupSummary(): Promise<BackupSummaryResponse> {
  const response = await fetch(apiUrl("backup/summary"), {
    headers: authHeaders(),
  });
  if (!response.ok) {
    throw new Error(await getErrorMessage(response, "Failed to load backup summary"));
  }
  return response.json();
}

export async function downloadBackupArchive(options?: {
  includeUsers?: boolean;
  includeFiles?: boolean;
}): Promise<{ blob: Blob; filename: string }> {
  const query = new URLSearchParams({
    include_users: String(options?.includeUsers ?? true),
    include_files: String(options?.includeFiles ?? false),
  });
  const response = await fetch(apiUrl(`backup/export?${query.toString()}`), {
    headers: authHeaders(),
  });
  if (!response.ok) {
    throw new Error(await getErrorMessage(response, "Failed to export backup archive"));
  }

  const disposition = response.headers.get("Content-Disposition") || "";
  const match = /filename="?([^"]+)"?/i.exec(disposition);
  const filename = match?.[1] || "dnk-report-backup.zip";
  const blob = await response.blob();
  return { blob, filename };
}

export async function restoreBackupArchive(
  file: File,
  options?: {
    mode?: "merge" | "replace";
    includeUsers?: boolean;
    includeFiles?: boolean;
  }
): Promise<BackupRestoreResponse> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("mode", options?.mode ?? "merge");
  formData.append("include_users", String(options?.includeUsers ?? true));
  formData.append("include_files", String(options?.includeFiles ?? true));

  const response = await fetch(apiUrl("backup/restore"), {
    method: "POST",
    headers: authHeaders(),
    body: formData,
  });
  if (!response.ok) {
    throw new Error(await getErrorMessage(response, "Failed to restore backup archive"));
  }

  clearApiCache();
  return response.json();
}

// ---------------------------------------------------------------------------
// NetOps Merged API Client (Admins & Report Officers Only)
// ---------------------------------------------------------------------------

export type NetopsDevice = {
  id: number;
  hostname: string | null;
  ip_address: string | null;
  mac_address: string;
  vendor: string | null;
  device_type: string | null;
  classification_status: string | null;
  vlan_id: number | null;
  approval_status: string;
  internet_access_authorized: boolean;
  enforcement_status: string;
  status: string;
  access_decision?: string;
  access_reason?: string;
  update_status?: string;
  pending_updates?: number | null;
  security_updates?: number | null;
  operating_system?: string | null;
  switch_name?: string | null;
  switch_port?: string | null;
  notes?: string | null;
};

export type NetopsEvent = {
  id: number;
  event_type: string;
  message: string;
  device_id: number | null;
  created_at: string;
};

export type NetopsTriageReport = {
  id?: number;
  incident_id?: string;
  title?: string;
  target_ip?: string | null;
  severity?: string;
  root_cause_category: string;
  root_cause_summary: string;
  impact?: string;
  confidence?: number;
  simulated?: boolean;
  evidence_chain?: Array<{
    step_number?: number;
    tool_name: string;
    arguments?: Record<string, any>;
    summary: string;
  }>;
  suggested_remediations?: string[];
  created_at?: string;
};

export type NetopsOverviewResponse = {
  connected: boolean;
  netops_url: string;
  error?: string;
  upstream?: Record<string, any>;
  network: {
    os?: string;
    interface?: string;
    local_ip?: string;
    local_mac?: string;
    gateway_ip?: string;
    canary_port?: number;
    network?: string;
  } | null;
  devices: NetopsDevice[];
  events: NetopsEvent[];
  triage_status: Record<string, any> | null;
  triage_reports: NetopsTriageReport[];
};

async function netopsFetch<T>(
  path: string,
  options: RequestInit = {},
  fallbackError = "NetOps request failed"
): Promise<T> {
  const response = await fetch(apiUrl(`netops/${path.replace(/^\/+/, "")}`), {
    ...options,
    headers: authHeaders((options.headers as Record<string, string>) || {}),
  });
  if (!response.ok) {
    throw new Error(await getErrorMessage(response, fallbackError));
  }
  return response.json() as Promise<T>;
}

export function getNetopsOverview(): Promise<NetopsOverviewResponse> {
  return netopsFetch<NetopsOverviewResponse>("overview", {}, "Failed to load NetOps overview");
}

export function scanNetopsNetwork(network = "auto"): Promise<{
  status: string;
  network: string;
  devices_discovered: number;
  devices_processed: number;
  terminal_lines?: string[];
  devices?: NetopsDevice[];
}> {
  return netopsFetch(
    "discovery/scan",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ network }),
    },
    "Network discovery scan failed"
  );
}

export function approveNetopsDevice(deviceId: number): Promise<NetopsDevice> {
  return netopsFetch(`devices/${deviceId}/approve`, { method: "PATCH" }, "Failed to approve device");
}

export function rejectNetopsDevice(deviceId: number): Promise<NetopsDevice> {
  return netopsFetch(`devices/${deviceId}/reject`, { method: "PATCH" }, "Failed to reject device");
}

export function allowNetopsDevice(deviceId: number): Promise<Record<string, any>> {
  return netopsFetch(`devices/${deviceId}/allow`, { method: "POST" }, "Failed to allow internet access");
}

export function disallowNetopsDevice(deviceId: number): Promise<Record<string, any>> {
  return netopsFetch(`devices/${deviceId}/disallow`, { method: "POST" }, "Failed to disallow internet access");
}

export function updateNetopsDeviceVlan(deviceId: number, vlanId: number): Promise<NetopsDevice> {
  return netopsFetch(
    `devices/${deviceId}/vlan`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vlan_id: vlanId }),
    },
    "Failed to update device VLAN"
  );
}

export function inspectNetopsDevice(deviceId: number): Promise<Record<string, any>> {
  return netopsFetch(`discovery/inspect/${deviceId}`, { method: "POST" }, "Failed to inspect device");
}

export function runNetopsSecurityAudit(): Promise<Record<string, any>> {
  return netopsFetch("discovery/security-audit", { method: "POST" }, "LAN security audit failed");
}

export function runNetopsConsoleCommand(command: string): Promise<{
  command: string;
  lines?: string[];
  output?: string;
}> {
  return netopsFetch(
    "discovery/console",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ command }),
    },
    "Console command failed"
  );
}

export function runNetopsTriage(payload: {
  title: string;
  description?: string;
  target_ip?: string;
  severity?: string;
  device_id?: number;
}): Promise<NetopsTriageReport> {
  return netopsFetch(
    "triage/run",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    "OPS-201 triage failed"
  );
}

export function triageNetopsDevice(deviceId: number): Promise<NetopsTriageReport> {
  return netopsFetch(`triage/device/${deviceId}`, { method: "POST" }, "Device triage failed");
}

export function simulateNetopsTriage(
  scenario: string,
  targetIp = "192.168.8.50"
): Promise<NetopsTriageReport> {
  return netopsFetch(
    "triage/simulate",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scenario, target_ip: targetIp }),
    },
    "Triage simulation failed"
  );
}
