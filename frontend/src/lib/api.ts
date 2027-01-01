export type EventStatus =
    | "PENDING"
    | "PROCESSING"
    | "RETRYING"
    | "DELIVERED"
    | "FAILED";

export interface DashboardStats {
    endpoints: number;
    totalEvents: number;
    totalAttempts: number;
    pending: number;
    processing: number;
    retrying: number;
    delivered: number;
    failed: number;
    successRate: number;
}

export interface Endpoint {
    id: string;
    name: string;
    targetUrl: string;
    isActive: boolean;
    createdAt: string;
    _count?: {
        events: number;
    };
}

export interface WebhookEvent {
    id: string;
    endpointId: string;
    payload: unknown;
    headers: unknown;
    status: EventStatus;
    createdAt: string;

    endpoint: {
        name: string;
        targetUrl: string;
    };

    _count?: {
        attempts: number;
    };
}

export interface DeliveryAttempt {
    id: string;
    attemptNumber: number;
    statusCode: number | null;
    responseBody: string | null;
    errorMessage: string | null;
    durationMs: number | null;
    createdAt: string;
}

export interface EventDetail extends WebhookEvent {
    attempts: DeliveryAttempt[];
}

async function request<T>(
    path: string,
    options?: RequestInit
): Promise<T> {
    const response = await fetch(`/api/v1${path}`, options);

    const result = await response.json();

    if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Request failed");
    }

    return result.data as T;
}

export const api = {
    getStats: () =>
        request<DashboardStats>("/dashboard/stats"),

    getEndpoints: () =>
        request<Endpoint[]>("/dashboard/endpoints"),

    getEvents: () =>
        request<WebhookEvent[]>("/dashboard/events"),

    getEvent: (id: string) =>
        request<EventDetail>(`/dashboard/events/${id}`),

    createEndpoint: (data: {
        name: string;
        targetUrl: string;
    }) =>
        request<Endpoint>("/endpoints", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(data)
        })
};

export function getEventName(payload: unknown): string {
    if (
        payload &&
        typeof payload === "object" &&
        "event" in payload &&
        typeof payload.event === "string"
    ) {
        return payload.event;
    }

    return "Webhook event";
}

export function formatDate(value: string): string {
    return new Date(value).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short"
    });
}