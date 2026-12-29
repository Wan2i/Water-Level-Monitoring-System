// src/services/api.ts
const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000/api";
const DEVICE_ID = 1;

export interface Reading {
    id?: number;
    water_level: number;
    recorded_at: string;
    distance?: number;
    water_level_percent?: number;
    rain_sensor_value?: number;
    rain_condition?: string | null;
    status?: string | null;
}

export interface Prediction {
    id: number;
    predicted_water_level: number;
    predicted_time: string;
    predicted_risk: "Low" | "Medium" | "High";
}

export interface Device {
    id: number;
    name: string;
    location_name: string | null;
    installation_type: string | null;
    is_active: boolean;
    is_online: boolean;
    last_seen: string | null;
    latest_reading: Reading | null;
}

export interface DeviceSummary {
    device: Device;
    period_start: string;
    period_end: string;
    reading_count: number;
    average_water_level: number | null;
    minimum_water_level: number | null;
    maximum_water_level: number | null;
}

export interface Alert {
    id: number;
    device_id: number;
    device_name: string | null;
    severity: string | null;
    water_level: number;
    triggered_at: string;
}

export interface AlertQuery {
    deviceId?: number;
    page?: number;
    perPage?: number;
    severity?: "Critical" | "Warning";
    search?: string;
}

export interface AlertNotificationRequest {
    area: string;
    message: string;
}

export interface PaginationMeta {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
}

export interface PaginatedResponse<T> {
    data: T[];
    meta: PaginationMeta;
}

export interface ReadingQuery {
    from?: string;
    to?: string;
    limit?: number;
}

async function request<T>(path: string, method: "GET" | "POST" = "GET"): Promise<T> {
    const res = await fetch(`${API_URL}${path}`, { method, headers: { Accept: "application/json" } });
    const body = await res.json().catch(() => null);

    if (!res.ok) throw new Error(body?.message ?? `Request failed (${res.status})`);

    return body.data as T;
}

async function requestPaginated<T>(path: string): Promise<PaginatedResponse<T>> {
    const res = await fetch(`${API_URL}${path}`, { headers: { Accept: "application/json" } });
    const body = await res.json().catch(() => null);

    if (!res.ok) throw new Error(body?.message ?? `Request failed (${res.status})`);
    if (!Array.isArray(body?.data) || !body?.meta) {
        throw new Error("The server returned an invalid paginated response.");
    }

    return { data: body.data as T[], meta: body.meta as PaginationMeta };
}

export const getDevices = () =>
    request<Device[]>("/devices");

export const getDeviceSummary = (deviceId: number) =>
    request<DeviceSummary>(`/devices/${deviceId}/summary`);

export const getDeviceReadings = (deviceId: number, query: ReadingQuery = {}) => {
    const params = new URLSearchParams({
        limit: String(query.limit ?? 1000),
    });

    if (query.from) params.set("from", query.from);
    if (query.to) params.set("to", query.to);

    return request<Reading[]>(`/devices/${deviceId}/readings?${params}`);
};

export const getReadings = (limit = 6) =>
    getDeviceReadings(DEVICE_ID, { limit });

export const getAlerts = (deviceId: number, perPage = 5) =>
    request<Alert[]>(`/alerts?device_id=${deviceId}&per_page=${perPage}`);

export const getAlertPage = (query: AlertQuery = {}) => {
    const params = new URLSearchParams({
        page: String(query.page ?? 1),
        per_page: String(query.perPage ?? 10),
    });

    if (query.deviceId !== undefined) params.set("device_id", String(query.deviceId));
    if (query.severity) params.set("severity", query.severity);
    if (query.search?.trim()) params.set("search", query.search.trim());

    return requestPaginated<Alert>(`/alerts?${params}`);
};

export const sendAlertNotification = async (
    alertId: number,
    payload: AlertNotificationRequest,
): Promise<void> => {
    const res = await fetch(`${API_URL}/alerts/${alertId}/notify`, {
        method: "POST",
        headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
    });
    const body = await res.json().catch(() => null);

    if (!res.ok) throw new Error(body?.message ?? `Notification request failed (${res.status})`);
    if (body?.sent !== true) throw new Error("The evacuation notification was not sent.");
};

export const getSentAlertIds = async (): Promise<number[]> => {
    const res = await fetch(`${API_URL}/alert-notifications`, {
        headers: { Accept: "application/json" },
    });
    const body = await res.json().catch(() => null);

    if (!res.ok) throw new Error(body?.message ?? `Request failed (${res.status})`);
    if (!Array.isArray(body)) throw new Error("The server returned an invalid notification status response.");

    const alertIds = body.map(Number);
    if (alertIds.some((id) => !Number.isSafeInteger(id) || id < 1)) {
        throw new Error("The server returned an invalid alert identifier.");
    }

    return alertIds;
};

export const getAcknowledgedAlertCount = async (): Promise<number> => {
    const res = await fetch(`${API_URL}/alert-notifications/acknowledged-count`, {
        headers: { Accept: "application/json" },
    });
    const body = await res.json().catch(() => null);

    if (!res.ok) throw new Error(body?.message ?? `Request failed (${res.status})`);
    if (!Number.isSafeInteger(body?.count) || body.count < 0) {
        throw new Error("The server returned an invalid acknowledged alert count.");
    }

    return body.count;
};

export const createPredictions = () =>
    request<Prediction[]>(`/devices/${DEVICE_ID}/predictions`, "POST");