import { useEffect, useState } from "react";
import type { FormEvent } from "react";

import {
    BrowserRouter,
    Routes,
    Route,
    NavLink,
    Link,
    useParams,
    useSearchParams
} from "react-router-dom";

import {
    QueryClient,
    QueryClientProvider,
    useQuery,
    useMutation,
    useQueryClient
} from "@tanstack/react-query";

import {
    ShieldCheck,
    LayoutDashboard,
    Webhook,
    Activity,
    Sun,
    Moon,
    RefreshCw,
    ArrowUpRight,
    ArrowLeft,
    Plus,
    Search,
    CheckCircle2,
    Clock3,
    CircleX,
    Layers
} from "lucide-react";

import {
    api,
    EVENT_STATUSES,
    getEventName,
    formatDate,
    formatNumber,
    formatStatus
} from "./lib/api";

import type {
    EventDetail,
    EventStatus,
    WebhookEvent
} from "./lib/api";

import "./App.css";

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            refetchInterval: 5000,
            retry: 1,
            staleTime: 2000
        }
    }
});

// Shared UI

function StatusBadge({ status }: { status: string }) {
    return (
        <span className={`status-badge ${status.toLowerCase()}`}>
            <span className="status-dot" />
            {formatStatus(status)}
        </span>
    );
}

function Loading() {
    return (
        <div className="panel empty-state" role="status">
            <RefreshCw size={22} className="spin" />
            Loading data...
        </div>
    );
}

function ErrorState({
    message,
    onRetry
}: {
    message: string;
    onRetry?: () => void;
}) {
    return (
        <div className="panel empty-state" role="alert">
            <CircleX size={26} className="danger-text" />
            <strong>Unable to load data</strong>
            <span className="muted">{message}</span>

            {onRetry && (
                <button
                    className="secondary-button"
                    onClick={onRetry}
                >
                    <RefreshCw size={14} />
                    Try again
                </button>
            )}
        </div>
    );
}

function PageHeading({
    title,
    description
}: {
    title: string;
    description: string;
}) {
    return (
        <div>
            <h1>{title}</h1>
            <p className="page-description">{description}</p>
        </div>
    );
}

function EventsTable({ events }: { events: WebhookEvent[] }) {

    if (!events.length) {
        return (
            <div className="empty-state">
                <Activity size={28} />
                <strong>No events found</strong>
                <span className="muted">
                    Incoming webhooks will appear here.
                </span>
            </div>
        );
    }

    return (
        <div className="table-scroll">
            <table>
                <thead>
                    <tr>
                        <th>Event</th>
                        <th>Endpoint</th>
                        <th>Status</th>
                        <th>Attempts</th>
                        <th>Received at</th>
                        <th aria-label="Details"></th>
                    </tr>
                </thead>

                <tbody>
                    {events.map(event => (
                        <tr key={event.id}>
                            <td>
                                <Link
                                    className="table-title"
                                    to={`/events/${event.id}`}
                                >
                                    {getEventName(event.payload)}
                                </Link>

                                <span
                                    className="table-subtitle mono"
                                    title={event.id}
                                >
                                    {event.id.slice(0, 12)}
                                </span>
                            </td>

                            <td>{event.endpoint.name}</td>

                            <td>
                                <StatusBadge status={event.status} />
                            </td>

                            <td className="numeric">
                                {event._count?.attempts ?? 0}
                            </td>

                            <td className="muted nowrap">
                                {formatDate(event.createdAt)}
                            </td>

                            <td>
                                <Link
                                    className="icon-button"
                                    to={`/events/${event.id}`}
                                    aria-label={`Inspect event ${event.id}`}
                                    title="Inspect event"
                                >
                                    <ArrowUpRight size={16} />
                                </Link>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

// Overview

function Overview() {

    const statsQuery = useQuery({
        queryKey: ["stats"],
        queryFn: api.getStats
    });

    const eventsQuery = useQuery({
        queryKey: ["events", "recent"],
        queryFn: () => api.getEvents({ limit: 8 })
    });

    if (statsQuery.isPending || eventsQuery.isPending) {
        return <Loading />;
    }

    if (statsQuery.isError || eventsQuery.isError) {
        return (
            <ErrorState
                message={
                    statsQuery.error?.message ??
                    eventsQuery.error?.message ??
                    "Backend connection failed."
                }
                onRetry={() => {
                    void statsQuery.refetch();
                    void eventsQuery.refetch();
                }}
            />
        );
    }

    const stats = statsQuery.data;

    const metrics = [
        {
            label: "Total events",
            value: formatNumber(stats.totalEvents),
            detail: `${stats.endpoints} registered endpoints`,
            icon: Layers,
            to: "/events",
            tone: "neutral"
        },
        {
            label: "Delivery rate",
            value: `${stats.successRate}%`,
            detail: `${formatNumber(stats.delivered)} delivered`,
            icon: CheckCircle2,
            to: "/events?status=DELIVERED",
            tone: "success"
        },
        {
            label: "Awaiting approval",
            value: formatNumber(stats.awaitingApproval),
            detail: "Requires operator action",
            icon: ShieldCheck,
            to: "/events?status=AWAITING_APPROVAL",
            tone: "warning"
        },
        {
            label: "Failed events",
            value: formatNumber(stats.failed),
            detail: "Terminal delivery failures",
            icon: CircleX,
            to: "/events?status=FAILED",
            tone: "danger"
        }
    ];

    const distribution = [
        {
            label: "Delivered",
            value: stats.delivered,
            color: "var(--success)"
        },
        {
            label: "Pending",
            value: stats.pending,
            color: "var(--muted)"
        },
        {
            label: "Processing",
            value: stats.processing,
            color: "var(--info)"
        },
        {
            label: "Retrying",
            value: stats.retrying,
            color: "var(--warning)"
        },
        {
            label: "Awaiting approval",
            value: stats.awaitingApproval,
            color: "var(--approval)"
        },
        {
            label: "Failed",
            value: stats.failed,
            color: "var(--danger)"
        }
    ];

    return (
        <>
            <div className="page-heading">
                <PageHeading
                    title="Overview"
                    description="Monitor event delivery and reliability."
                />

                <Link
                    to="/endpoints?create=1"
                    className="primary-button"
                >
                    <Plus size={16} />
                    Create endpoint
                </Link>
            </div>

            {stats.awaitingApproval > 0 && (
                <div className="approval-notice">
                    <ShieldCheck size={21} />

                    <div>
                        <strong>
                            {stats.awaitingApproval} payment event{
                                stats.awaitingApproval === 1 ? "" : "s"
                            } awaiting approval
                        </strong>

                        <p>
                            Review the delivery history before
                            authorizing a retry.
                        </p>
                    </div>

                    <Link
                        to="/events?status=AWAITING_APPROVAL"
                        className="secondary-button"
                    >
                        Review events
                        <ArrowUpRight size={14} />
                    </Link>
                </div>
            )}

            <div className="metrics-grid">
                {metrics.map(metric => (
                    <Link
                        to={metric.to}
                        className="panel metric"
                        key={metric.label}
                    >
                        <div className="metric-header">
                            <span>{metric.label}</span>

                            <span className={`metric-icon ${metric.tone}`}>
                                <metric.icon size={18} />
                            </span>
                        </div>

                        <strong className="metric-value">
                            {metric.value}
                        </strong>

                        <div className="metric-footer">
                            <span>{metric.detail}</span>
                            <ArrowUpRight size={13} />
                        </div>
                    </Link>
                ))}
            </div>

            <section className="panel distribution-panel">
                <div className="section-heading">
                    <div>
                        <h2>Delivery distribution</h2>
                        <p className="muted">
                            Current status of all received events
                        </p>
                    </div>

                    <span className="muted small">
                        {formatNumber(stats.totalAttempts)} attempts
                    </span>
                </div>

                <div
                    className="distribution-bar"
                    aria-label="Event status distribution"
                >
                    {distribution.map(item => (
                        <div
                            key={item.label}
                            title={`${item.label}: ${item.value}`}
                            style={{
                                background: item.color,
                                width: stats.totalEvents
                                    ? `${item.value / stats.totalEvents * 100}%`
                                    : "0%"
                            }}
                        />
                    ))}
                </div>

                <div className="distribution-legend">
                    {distribution.map(item => (
                        <div
                            className="legend-item"
                            key={item.label}
                        >
                            <span
                                className="legend-dot"
                                style={{
                                    background: item.color
                                }}
                            />
                            <span>{item.label}</span>
                            <strong>{formatNumber(item.value)}</strong>
                        </div>
                    ))}
                </div>
            </section>

            <section className="panel">
                <div className="section-heading panel-heading">
                    <div>
                        <h2>Recent events</h2>
                        <p className="muted">
                            Latest incoming webhook activity
                        </p>
                    </div>

                    <Link to="/events" className="text-link">
                        View all
                        <ArrowUpRight size={14} />
                    </Link>
                </div>

                <EventsTable events={eventsQuery.data.items} />
            </section>
        </>
    );
}

// Endpoints

function Endpoints() {

    const client = useQueryClient();
    const [params, setParams] = useSearchParams();

    const [showForm, setShowForm] = useState(
        params.get("create") === "1"
    );

    const [name, setName] = useState("");
    const [targetUrl, setTargetUrl] = useState("");

    const endpoints = useQuery({
        queryKey: ["endpoints"],
        queryFn: api.getEndpoints
    });

    function closeForm() {
        setShowForm(false);
        setParams({}, { replace: true });
    }

    const create = useMutation({
        mutationFn: api.createEndpoint,

        onSuccess: () => {
            void client.invalidateQueries({
                queryKey: ["endpoints"]
            });

            void client.invalidateQueries({
                queryKey: ["stats"]
            });

            closeForm();
            setName("");
            setTargetUrl("");
        }
    });

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        create.mutate({
            name: name.trim(),
            targetUrl: targetUrl.trim()
        });
    }

    return (
        <>
            <div className="page-heading">
                <PageHeading
                    title="Endpoints"
                    description="Register and inspect webhook destinations."
                />

                <button
                    className="primary-button"
                    onClick={() => {
                        create.reset();
                        setShowForm(true);
                    }}
                >
                    <Plus size={16} />
                    New endpoint
                </button>
            </div>

            {showForm && (
                <form
                    className="panel form-panel"
                    onSubmit={handleSubmit}
                >
                    <div className="section-heading">
                        <div>
                            <h2>Create endpoint</h2>
                            <p className="muted">
                                Configure a destination for incoming events.
                            </p>
                        </div>
                    </div>

                    <label htmlFor="endpoint-name">
                        Endpoint name
                    </label>

                    <input
                        id="endpoint-name"
                        required
                        maxLength={100}
                        value={name}
                        onChange={event => setName(event.target.value)}
                        placeholder="Order Service"
                    />

                    <label htmlFor="target-url">
                        Destination URL
                    </label>

                    <input
                        id="target-url"
                        type="url"
                        required
                        value={targetUrl}
                        onChange={event => setTargetUrl(event.target.value)}
                        placeholder="http://127.0.0.1:4000/webhooks"
                    />

                    {create.isError && (
                        <p className="error-message" role="alert">
                            {create.error.message}
                        </p>
                    )}

                    <div className="form-actions">
                        <button
                            type="button"
                            className="secondary-button"
                            onClick={closeForm}
                        >
                            Cancel
                        </button>

                        <button
                            className="primary-button"
                            type="submit"
                            disabled={
                                create.isPending ||
                                !name.trim() ||
                                !targetUrl.trim()
                            }
                        >
                            {create.isPending
                                ? "Creating..."
                                : "Create endpoint"}
                        </button>
                    </div>
                </form>
            )}

            {endpoints.isPending ? (
                <Loading />
            ) : endpoints.isError ? (
                <ErrorState
                    message={endpoints.error.message}
                    onRetry={() => void endpoints.refetch()}
                />
            ) : (
                <section className="panel">
                    <div className="section-heading panel-heading">
                        <h2>Registered endpoints</h2>
                        <span className="muted small">
                            {endpoints.data.length} endpoints
                        </span>
                    </div>

                    {!endpoints.data.length ? (
                        <div className="empty-state">
                            <Webhook size={28} />
                            <strong>No endpoints registered</strong>
                        </div>
                    ) : (
                        <div className="table-scroll">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Name / ID</th>
                                        <th>Destination</th>
                                        <th>Events</th>
                                        <th>Status</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {endpoints.data.map(endpoint => (
                                        <tr key={endpoint.id}>
                                            <td>
                                                <strong>
                                                    {endpoint.name}
                                                </strong>

                                                <span className="table-subtitle mono">
                                                    {endpoint.id}
                                                </span>
                                            </td>

                                            <td className="mono small">
                                                {endpoint.targetUrl}
                                            </td>

                                            <td className="numeric">
                                                {endpoint._count?.events ?? 0}
                                            </td>

                                            <td>
                                                <StatusBadge
                                                    status={
                                                        endpoint.isActive
                                                            ? "ACTIVE"
                                                            : "INACTIVE"
                                                    }
                                                />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            )}
        </>
    );
}

// Searchable and paginated events

function Events() {

    const [params, setParams] = useSearchParams();

    const rawStatus = params.get("status") ?? "ALL";

    const status: EventStatus | "ALL" =
        EVENT_STATUSES.find(value => value === rawStatus) ?? "ALL";

    const search = params.get("search") ?? "";

    const rawPage = Number(params.get("page") ?? 1);

    const page = Number.isSafeInteger(rawPage) && rawPage > 0
        ? rawPage
        : 1;

    const events = useQuery({
        queryKey: ["events", page, status, search],
        queryFn: () => api.getEvents({
            page,
            limit: 20,
            status,
            search
        })
    });

    function updateFilter(key: string, value: string) {
        const next = new URLSearchParams(params);

        if (!value || value === "ALL") {
            next.delete(key);
        } else {
            next.set(key, value);
        }

        next.delete("page");

        setParams(next, { replace: true });
    }

    function changePage(value: number) {
        const next = new URLSearchParams(params);

        next.set("page", String(value));

        setParams(next);
    }

    return (
        <>
            <div className="page-heading">
                <PageHeading
                    title="Events"
                    description="Inspect incoming webhooks and their delivery history."
                />
            </div>

            <section className="panel">

                <div className="filter-bar">
                    <div className="search-field">
                        <Search size={17} />

                        <input
                            aria-label="Search webhook events"
                            placeholder="Search event, ID or endpoint..."
                            value={search}
                            maxLength={120}
                            onChange={event =>
                                updateFilter(
                                    "search",
                                    event.target.value
                                )
                            }
                        />
                    </div>

                    <select
                        aria-label="Filter by delivery status"
                        value={status}
                        onChange={event =>
                            updateFilter(
                                "status",
                                event.target.value
                            )
                        }
                    >
                        <option value="ALL">
                            All statuses
                        </option>

                        {EVENT_STATUSES.map(value => (
                            <option key={value} value={value}>
                                {formatStatus(value)}
                            </option>
                        ))}
                    </select>

                    <span className="muted small">
                        {events.data
                            ? `${formatNumber(events.data.total)} events`
                            : ""}
                    </span>
                </div>

                {events.isPending ? (
                    <Loading />
                ) : events.isError ? (
                    <ErrorState
                        message={events.error.message}
                        onRetry={() => void events.refetch()}
                    />
                ) : (
                    <>
                        <EventsTable events={events.data.items} />

                        <div className="pagination">
                            <span className="muted small">
                                Page {events.data.page} of{" "}
                                {events.data.pages}
                            </span>

                            <div className="pagination-actions">
                                <button
                                    className="secondary-button"
                                    disabled={page <= 1}
                                    onClick={() => changePage(page - 1)}
                                >
                                    Previous
                                </button>

                                <button
                                    className="secondary-button"
                                    disabled={page >= events.data.pages}
                                    onClick={() => changePage(page + 1)}
                                >
                                    Next
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </section>
        </>
    );
}

// Human payment approval

function PaymentApproval({ event }: { event: EventDetail }) {

    const client = useQueryClient();

    const [token, setToken] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");

    async function handleApproval(e: FormEvent<HTMLFormElement>) {

        e.preventDefault();

        if (!token.trim() || submitting) return;

        setSubmitting(true);
        setError("");

        try {

            const approvalToken = token.trim();

            setToken("");

            await api.approvePaymentRetry({
                id: event.id,
                token: approvalToken,
                expectedSendCount: event.paymentSendCount
            });

            await Promise.all([
                client.invalidateQueries({
                    queryKey: ["event", event.id]
                }),
                client.invalidateQueries({
                    queryKey: ["events"]
                }),
                client.invalidateQueries({
                    queryKey: ["stats"]
                })
            ]);

        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Approval failed"
            );
        } finally {
            setSubmitting(false);
        }
    }

    if (
        !Number.isSafeInteger(event.paymentSendCount) ||
        event.paymentSendCount < 1
    ) {
        return (
            <ErrorState message="Unable to verify payment attempt number." />
        );
    }

    return (
        <section className="panel approval-panel">

            <div className="section-heading">
                <div className="heading-with-icon">
                    <span className="approval-icon">
                        <ShieldCheck size={22} />
                    </span>

                    <div>
                        <h2>Payment retry approval</h2>
                        <p className="muted">
                            Operator authorization is required.
                        </p>
                    </div>
                </div>

                <StatusBadge status="AWAITING_APPROVAL" />
            </div>

            <div className="approval-context">

                <div>
                    <span>Reserved attempts</span>
                    <strong>{event.paymentSendCount}</strong>
                </div>

                <div>
                    <span>Approval scope</span>
                    <strong>
                        Attempt #{event.paymentSendCount + 1} only
                    </strong>
                </div>

                <div>
                    <span>Automatic retry</span>
                    <strong>Blocked</strong>
                </div>

            </div>

            <form className="approval-form" onSubmit={handleApproval}>

                <label htmlFor="approval-token">
                    Operator approval token
                </label>

                <input
                    id="approval-token"
                    type="password"
                    autoComplete="off"
                    placeholder="Enter approval token"
                    value={token}
                    onChange={e => setToken(e.target.value)}
                    required
                    disabled={submitting}
                />

                <p className="muted small">
                    Authorizing this payment permits one additional
                    delivery attempt.
                </p>

                {error && (
                    <p className="error-message" role="alert">
                        {error}
                    </p>
                )}

                <div className="form-actions">
                    <button
                        type="submit"
                        className="primary-button"
                        disabled={submitting || !token.trim()}
                    >
                        {submitting
                            ? <RefreshCw size={16} className="spin" />
                            : <ShieldCheck size={16} />}

                        {submitting
                            ? "Approving..."
                            : "Approve one retry"}
                    </button>
                </div>
            </form>
        </section>
    );
}

// Event detail and delivery history

function EventDetails() {

    const { eventId = "" } = useParams();

    const query = useQuery({
        queryKey: ["event", eventId],
        queryFn: () => api.getEvent(eventId),
        enabled: Boolean(eventId)
    });

    if (!eventId) {
        return <ErrorState message="Missing event ID" />;
    }

    if (query.isPending) return <Loading />;

    if (query.isError) {
        return (
            <ErrorState
                message={query.error.message}
                onRetry={() => void query.refetch()}
            />
        );
    }

    const event = query.data;

    const isPayment =
        getEventName(event.payload) === "payment.completed";

    return (
        <>
            <Link to="/events" className="text-link back-link">
                <ArrowLeft size={15} />
                All events
            </Link>

            <div className="page-heading">
                <div>
                    <h1>{getEventName(event.payload)}</h1>
                    <p className="page-description mono">
                        {event.id}
                    </p>
                </div>

                <StatusBadge status={event.status} />
            </div>

            {event.status === "AWAITING_APPROVAL" && (
                <PaymentApproval
                    key={`${event.id}:${event.paymentSendCount}`}
                    event={event}
                />
            )}

            <section className="panel detail-panel">
                <h2>Event information</h2>

                <dl className="event-info">
                    <div>
                        <dt>Endpoint</dt>
                        <dd>{event.endpoint.name}</dd>
                    </div>

                    <div>
                        <dt>Destination</dt>
                        <dd className="mono small">
                            {event.endpoint.targetUrl}
                        </dd>
                    </div>

                    <div>
                        <dt>Received at</dt>
                        <dd>{formatDate(event.createdAt)}</dd>
                    </div>

                    <div>
                        <dt>Recorded delivery attempts</dt>
                        <dd>{event.attempts.length}</dd>
                    </div>

                    {isPayment && (
                        <>
                            <div>
                                <dt>Payment send reservations</dt>
                                <dd>{event.paymentSendCount}</dd>
                            </div>

                            <div>
                                <dt>Last human approval</dt>
                                <dd>
                                    {event.paymentApprovedAt
                                        ? formatDate(
                                            event.paymentApprovedAt
                                        )
                                        : "Not approved yet"}
                                </dd>
                            </div>
                        </>
                    )}
                </dl>
            </section>

            <section className="panel">

                <div className="section-heading panel-heading">
                    <div>
                        <h2>Delivery history</h2>
                        <p className="muted">
                            Recorded HTTP requests and outcomes
                        </p>
                    </div>

                    <span className="muted small">
                        {event.attempts.length} attempts
                    </span>
                </div>

                {!event.attempts.length ? (
                    <div className="empty-state">
                        <Clock3 size={24} />
                        No delivery attempts recorded yet.
                    </div>
                ) : (
                    <div className="attempt-list">
                        {event.attempts.map(attempt => (

                            <article
                                className="attempt-row"
                                key={attempt.id}
                            >

                                <div className={
                                    attempt.errorMessage
                                        ? "attempt-icon failed"
                                        : "attempt-icon delivered"
                                }>
                                    {attempt.errorMessage
                                        ? <CircleX size={20} />
                                        : <CheckCircle2 size={20} />}
                                </div>

                                <div className="attempt-content">

                                    <div className="attempt-heading">
                                        <strong>
                                            Attempt #{attempt.attemptNumber}
                                        </strong>

                                        <StatusBadge
                                            status={
                                                attempt.errorMessage
                                                    ? "FAILED"
                                                    : "DELIVERED"
                                            }
                                        />
                                    </div>

                                    <div className="attempt-meta">
                                        <span>
                                            {attempt.statusCode
                                                ? `HTTP ${attempt.statusCode}`
                                                : "No HTTP response"}
                                        </span>

                                        <span>
                                            {attempt.durationMs === null
                                                ? "—"
                                                : `${attempt.durationMs} ms`}
                                        </span>

                                        <span>
                                            {formatDate(attempt.createdAt)}
                                        </span>
                                    </div>

                                    {attempt.errorMessage && (
                                        <p className="danger-text small">
                                            {attempt.errorMessage}
                                        </p>
                                    )}

                                    {attempt.responseBody && (
                                        <details>
                                            <summary>
                                                Response body
                                            </summary>

                                            <pre>
                                                {attempt.responseBody}
                                            </pre>
                                        </details>
                                    )}

                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </section>

            <div className="detail-grid">
                <section className="panel detail-panel">
                    <h2>Event payload</h2>
                    <pre>
                        {JSON.stringify(event.payload, null, 2)}
                    </pre>
                </section>

                <section className="panel detail-panel">
                    <h2>Request headers</h2>
                    <pre>
                        {JSON.stringify(event.headers, null, 2)}
                    </pre>
                </section>
            </div>
        </>
    );
}

// Application shell and themes

function AppLayout() {

    const client = useQueryClient();

    const [theme, setTheme] = useState<"light" | "dark">(() => {

        const saved = localStorage.getItem("hookshield-theme");

        if (saved === "light" || saved === "dark") {
            return saved;
        }

        return window.matchMedia(
            "(prefers-color-scheme: dark)"
        ).matches ? "dark" : "light";
    });

    const [refreshing, setRefreshing] = useState(false);
    const [refreshMessage, setRefreshMessage] = useState("");

    async function handleRefresh() {

        setRefreshing(true);
        setRefreshMessage("");

        try {
            await Promise.all([
                client.refetchQueries(
                    { type: "active" },
                    { throwOnError: true }
                ),
                new Promise(resolve => setTimeout(resolve, 450))
            ]);

            setRefreshMessage("Updated");
        } catch {
            setRefreshMessage("Retry");
        } finally {
            setRefreshing(false);
        }
    }

    useEffect(() => {

        document.documentElement.dataset.theme = theme;

        localStorage.setItem("hookshield-theme", theme);

        document.title = "HookShield";

    }, [theme]);

    useEffect(() => {

        if (!refreshMessage) return;

        const timer = setTimeout(
            () => setRefreshMessage(""),
            1600
        );

        return () => clearTimeout(timer);

    }, [refreshMessage]);

    const navigation = [
        {
            label: "Overview",
            to: "/",
            icon: LayoutDashboard
        },
        {
            label: "Endpoints",
            to: "/endpoints",
            icon: Webhook
        },
        {
            label: "Events",
            to: "/events",
            icon: Activity
        }
    ];

    return (
        <div className="app-shell">

            <aside className="sidebar">

                <Link to="/" className="brand">
                    <span className="brand-icon">
                        <ShieldCheck size={23} strokeWidth={1.9} />
                    </span>

                    <span>HookShield</span>
                </Link>

                <div className="workspace-label">
                    Workspace
                </div>

                <nav aria-label="Main navigation">
                    {navigation.map(item => (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            end={item.to === "/"}
                            className={({ isActive }) =>
                                `nav-link ${isActive ? "active" : ""}`
                            }
                        >
                            <item.icon size={18} strokeWidth={1.8} />
                            {item.label}
                        </NavLink>
                    ))}
                </nav>

                <div className="sidebar-footer">
                    <span className="environment-dot" />
                    Local development
                </div>

            </aside>

            <div className="main-shell">

                <header className="topbar">

                    <span className="topbar-title">
                        Webhook infrastructure
                    </span>

                    <div className="topbar-actions">
                        <button
                            className="secondary-button"
                            onClick={handleRefresh}
                            disabled={refreshing}
                        >
                            <RefreshCw
                                size={15}
                                className={refreshing ? "spin" : ""}
                            />

                            <span aria-live="polite">
                                {refreshing
                                    ? "Refreshing..."
                                    : refreshMessage || "Refresh"}
                            </span>
                        </button>

                        <button
                            className="icon-button theme-button"
                            aria-label={
                                theme === "dark"
                                    ? "Switch to light mode"
                                    : "Switch to dark mode"
                            }
                            title="Toggle appearance"
                            onClick={() =>
                                setTheme(
                                    theme === "dark"
                                        ? "light"
                                        : "dark"
                                )
                            }
                        >
                            {theme === "dark"
                                ? <Sun size={18} />
                                : <Moon size={18} />}
                        </button>
                    </div>

                </header>

                <main className="main-content">
                    <Routes>
                        <Route path="/" element={<Overview />} />

                        <Route
                            path="/endpoints"
                            element={<Endpoints />}
                        />

                        <Route path="/events" element={<Events />} />

                        <Route
                            path="/events/:eventId"
                            element={<EventDetails />}
                        />

                        <Route
                            path="*"
                            element={
                                <ErrorState message="Page not found" />
                            }
                        />
                    </Routes>
                </main>

            </div>
        </div>
    );
}

export default function App() {
    return (
        <QueryClientProvider client={queryClient}>
            <BrowserRouter>
                <AppLayout />
            </BrowserRouter>
        </QueryClientProvider>
    );
}
