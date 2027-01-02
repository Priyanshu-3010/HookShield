export const EVENT_STATUSES = [
    "PENDING",
    "PROCESSING",
    "RETRYING",
    "DELIVERED",
    "FAILED",
    "AWAITING_APPROVAL"
] as const;

export type EventStatus = typeof EVENT_STATUSES[number];

export interface DashboardStats {
    endpoints: number;
    totalEvents: number;
    totalAttempts: number;
    pending: number;
    processing: number;
    retrying: number;
    delivered: number;
    failed: number;
    awaitingApproval: number;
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
    paymentSendCount: number;
    paymentApprovedAt: string | null;
}

interface Pagination {
    page: number;
    limit: number;
    total: number;
    pages: number;
}

export interface EventPage extends Pagination {
    items: WebhookEvent[];
}

interface ApiResponse<T> {
    success: boolean;
    message?: string;
    data?: T;
    pagination?: Pagination;
}

async function requestEnvelope<T>(
    path: string,
    options?: RequestInit
): Promise<ApiResponse<T>> {

    const response = await fetch(`/api/v1${path}`, options);

    let result: ApiResponse<T>;

    try {
        result = await response.json();
    } catch {
        throw new Error(
            `Invalid server response (${response.status})`
        );
    }

    if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Request failed");
    }

    return result;
}

async function request<T>(
    path: string,
    options?: RequestInit
): Promise<T> {
    const result = await requestEnvelope<T>(path, options);
    return result.data as T;
}

export const api = {

    getStats: () =>
        request<DashboardStats>("/dashboard/stats"),

    getEndpoints: () =>
        request<Endpoint[]>("/dashboard/endpoints"),

    getEvents: async (options: {
        page?: number;
        limit?: number;
        search?: string;
        status?: EventStatus | "ALL";
    } = {}): Promise<EventPage> => {

        const params = new URLSearchParams({
            page: String(options.page ?? 1),
            limit: String(options.limit ?? 20),
            search: options.search ?? "",
            status: options.status ?? "ALL"
        });

        const result = await requestEnvelope<WebhookEvent[]>(
            `/dashboard/events?${params.toString()}`
        );

        if (!result.pagination) {
            throw new Error("Missing pagination data");
        }

        return {
            items: result.data ?? [],
            ...result.pagination
        };
    },

    getEvent: (id: string) =>
        request<EventDetail>(
            `/dashboard/events/${encodeURIComponent(id)}`
        ),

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
        }),

    approvePaymentRetry: (data: {
        id: string;
        token: string;
        expectedSendCount: number;
    }) =>
        request<void>(
            `/payments/${encodeURIComponent(data.id)}/approve-retry`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "X-Payment-Approval": data.token
                },
                body: JSON.stringify({
                    expectedSendCount: data.expectedSendCount
                })
            }
        )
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
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "—";
    }

    return date.toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short"
    });
}

export function formatNumber(value: number): string {
    return new Intl.NumberFormat("en-US").format(value);
}

export function formatStatus(status: string): string {
    const value = status.toLowerCase().replace(/_/g, " ");

    return value.charAt(0).toUpperCase() + value.slice(1);
}
