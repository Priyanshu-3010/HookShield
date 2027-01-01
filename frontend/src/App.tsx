
import { useEffect, useState } from "react";
import type { FormEvent } from "react";

import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  Link,
  useParams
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
  getEventName,
  formatDate
} from "./lib/api";

import type { WebhookEvent } from "./lib/api";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchInterval: 5000,
      retry: 1
    }
  }
});

// Reusable status badge

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`status-badge ${status.toLowerCase()}`}>
      <span className="status-dot" />
      {status.toLowerCase()}
    </span>
  );
}

function Loading() {
  return (
    <div className="panel empty-state">
      <RefreshCw size={20} className="spin" />
      Loading data...
    </div>
  );
}

function ErrorState({ message }: { message: string }) {
  return (
    <div className="panel empty-state">
      <CircleX size={24} />
      <strong>Unable to load data</strong>
      <span>{message}</span>
    </div>
  );
}

// Webhook events table

function EventsTable({ events }: { events: WebhookEvent[] }) {
  if (!events.length) {
    return (
      <div className="empty-state">
        <Activity size={26} />
        <strong>No events found</strong>
        <span>Incoming webhook events will appear here.</span>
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
            <th></th>
          </tr>
        </thead>

        <tbody>
          {events.map(event => (
            <tr key={event.id}>
              <td>
                <Link
                  className="event-name"
                  to={`/events/${event.id}`}
                >
                  {getEventName(event.payload)}
                </Link>

                <span className="mono muted small">
                  {event.id.slice(0, 12)}
                </span>
              </td>

              <td>{event.endpoint.name}</td>

              <td>
                <StatusBadge status={event.status} />
              </td>

              <td>{event._count?.attempts ?? 0}</td>

              <td className="muted nowrap">
                {formatDate(event.createdAt)}
              </td>

              <td>
                <Link
                  to={`/events/${event.id}`}
                  aria-label="Inspect event"
                  className="icon-button"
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

// Overview page

function Overview() {
  const statsQuery = useQuery({
    queryKey: ["stats"],
    queryFn: api.getStats
  });

  const eventsQuery = useQuery({
    queryKey: ["events"],
    queryFn: api.getEvents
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
          "Check your backend connection."
        }
      />
    );
  }

  const stats = statsQuery.data;

  const metrics = [
    {
      label: "Total events",
      value: stats.totalEvents,
      icon: Layers,
      description: "All received webhooks"
    },
    {
      label: "Delivery rate",
      value: `${stats.successRate}%`,
      icon: CheckCircle2,
      description: `${stats.delivered} delivered events`
    },
    {
      label: "In progress",
      value:
        stats.pending +
        stats.processing +
        stats.retrying,
      icon: Clock3,
      description: `${stats.retrying} awaiting retry`
    },
    {
      label: "Failed events",
      value: stats.failed,
      icon: CircleX,
      description: "Terminal delivery failures"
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
      label: "Failed",
      value: stats.failed,
      color: "var(--danger)"
    }
  ];

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Overview</h1>
          <p>Monitor your webhook infrastructure.</p>
        </div>

        <Link to="/endpoints" className="primary-button">
          <Plus size={16} />
          Create endpoint
        </Link>
      </div>

      <div className="metrics-grid">
        {metrics.map(metric => (
          <div className="panel metric" key={metric.label}>
            <div className="metric-label">
              {metric.label}
              <metric.icon size={17} />
            </div>

            <div className="metric-value">
              {metric.value}
            </div>

            <span className="muted small">
              {metric.description}
            </span>
          </div>
        ))}
      </div>

      <section className="panel distribution-panel">
        <div className="section-heading">
          <div>
            <h2>Event distribution</h2>
            <p>Current delivery status across all events</p>
          </div>

          <span className="muted small">
            {stats.totalAttempts} delivery attempts
          </span>
        </div>

        <div className="distribution-bar">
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
            <div key={item.label} className="legend-item">
              <span
                className="legend-dot"
                style={{ background: item.color }}
              />

              <span className="muted">{item.label}</span>
              <strong>{item.value}</strong>
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="section-heading panel-heading">
          <div>
            <h2>Recent events</h2>
            <p>Latest activity across your endpoints</p>
          </div>

          <Link to="/events" className="text-link">
            View all <ArrowUpRight size={14} />
          </Link>
        </div>

        <EventsTable events={eventsQuery.data.slice(0, 8)} />
      </section>
    </>
  );
}

// Endpoints page

function Endpoints() {
  const client = useQueryClient();

  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [targetUrl, setTargetUrl] = useState("");

  const endpoints = useQuery({
    queryKey: ["endpoints"],
    queryFn: api.getEndpoints
  });

  const create = useMutation({
    mutationFn: api.createEndpoint,

    onSuccess: () => {
      void client.invalidateQueries({
        queryKey: ["endpoints"]
      });

      void client.invalidateQueries({
        queryKey: ["stats"]
      });

      setShowForm(false);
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
        <div>
          <h1>Endpoints</h1>
          <p>Manage your webhook destinations.</p>
        </div>

        <button
          className="primary-button"
          onClick={() => {
            create.reset();
            setShowForm(!showForm);
          }}
        >
          <Plus size={16} />
          New endpoint
        </button>
      </div>

      {showForm && (
        <form className="panel endpoint-form" onSubmit={handleSubmit}>
          <h2>Create endpoint</h2>

          <label htmlFor="endpoint-name">Endpoint name</label>

          <input
            id="endpoint-name"
            required
            value={name}
            onChange={event => setName(event.target.value)}
            placeholder="Order Service"
          />

          <label htmlFor="target-url">Destination URL</label>

          <input
            id="target-url"
            type="url"
            required
            value={targetUrl}
            onChange={event => setTargetUrl(event.target.value)}
            placeholder="http://127.0.0.1:4000/webhooks"
          />

          {create.isError && (
            <p className="error-text">
              {create.error.message}
            </p>
          )}

          <div className="form-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="primary-button"
              disabled={create.isPending}
            >
              {create.isPending ? "Creating..." : "Create endpoint"}
            </button>
          </div>
        </form>
      )}

      {endpoints.isPending ? (
        <Loading />
      ) : endpoints.isError ? (
        <ErrorState message={endpoints.error.message} />
      ) : (
        <section className="panel">
          <div className="section-heading panel-heading">
            <h2>All endpoints</h2>

            <span className="muted small">
              {endpoints.data.length} endpoints
            </span>
          </div>

          {endpoints.data.length === 0 ? (
            <div className="empty-state">
              No endpoints registered.
            </div>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Destination</th>
                    <th>Events</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>
                  {endpoints.data.map(endpoint => (
                    <tr key={endpoint.id}>
                      <td>
                        <strong>{endpoint.name}</strong>

                        <span className="mono muted small">
                          {endpoint.id.slice(0, 12)}
                        </span>
                      </td>

                      <td className="mono small">
                        {endpoint.targetUrl}
                      </td>

                      <td>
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

// Events page

function Events() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");

  const events = useQuery({
    queryKey: ["events"],
    queryFn: api.getEvents
  });

  const filtered = (events.data ?? []).filter(event => {
    const matchesSearch = [
      event.id,
      event.endpoint.name,
      getEventName(event.payload)
    ].some(value =>
      value.toLowerCase().includes(search.toLowerCase())
    );

    const matchesStatus =
      status === "ALL" || event.status === status;

    return matchesSearch && matchesStatus;
  });

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Events</h1>
          <p>Inspect incoming webhooks and delivery status.</p>
        </div>
      </div>

      <section className="panel">
        <div className="filter-bar">
          <div className="search-field">
            <Search size={17} />

            <input
              aria-label="Search events"
              placeholder="Search events..."
              value={search}
              onChange={event => setSearch(event.target.value)}
            />
          </div>

          <select
            aria-label="Filter by status"
            value={status}
            onChange={event => setStatus(event.target.value)}
          >
            {[
              "ALL",
              "PENDING",
              "PROCESSING",
              "RETRYING",
              "DELIVERED",
              "FAILED"
            ].map(value => (
              <option key={value} value={value}>
                {value === "ALL" ? "All statuses" : value}
              </option>
            ))}
          </select>

          <span className="muted small">
            {filtered.length} events
          </span>
        </div>

        {events.isPending ? (
          <Loading />
        ) : events.isError ? (
          <ErrorState message={events.error.message} />
        ) : (
          <EventsTable events={filtered} />
        )}
      </section>
    </>
  );
}

// Individual event and delivery attempts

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
    return <ErrorState message={query.error.message} />;
  }

  const event = query.data;

  return (
    <>
      <Link to="/events" className="text-link back-link">
        <ArrowLeft size={15} />
        All events
      </Link>

      <div className="page-heading">
        <div>
          <h1>{getEventName(event.payload)}</h1>
          <p className="mono">{event.id}</p>
        </div>

        <StatusBadge status={event.status} />
      </div>

      <section className="panel detail-panel">
        <h2>Event information</h2>

        <dl>
          <dt>Endpoint</dt>
          <dd>{event.endpoint.name}</dd>

          <dt>Destination</dt>
          <dd className="mono">{event.endpoint.targetUrl}</dd>

          <dt>Received at</dt>
          <dd>{formatDate(event.createdAt)}</dd>

          <dt>Delivery attempts</dt>
          <dd>{event.attempts.length}</dd>
        </dl>
      </section>

      <section className="panel">
        <div className="section-heading panel-heading">
          <h2>Delivery attempts</h2>
        </div>

        {event.attempts.length === 0 ? (
          <div className="empty-state">
            No delivery attempts recorded yet.
          </div>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Attempt</th>
                  <th>Result</th>
                  <th>Duration</th>
                  <th>Timestamp</th>
                </tr>
              </thead>

              <tbody>
                {event.attempts.map(attempt => (
                  <tr key={attempt.id}>
                    <td>#{attempt.attemptNumber}</td>

                    <td>
                      <StatusBadge
                        status={
                          attempt.errorMessage
                            ? "FAILED"
                            : "DELIVERED"
                        }
                      />

                      <span className="muted small">
                        {attempt.statusCode
                          ? `HTTP ${attempt.statusCode}`
                          : attempt.errorMessage ?? "—"}
                      </span>
                    </td>

                    <td>
                      {attempt.durationMs === null
                        ? "—"
                        : `${attempt.durationMs} ms`}
                    </td>

                    <td className="muted nowrap">
                      {formatDate(attempt.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="detail-grid">
        <section className="panel detail-panel">
          <h2>Payload</h2>
          <pre>{JSON.stringify(event.payload, null, 2)}</pre>
        </section>

        <section className="panel detail-panel">
          <h2>Request headers</h2>
          <pre>{JSON.stringify(event.headers, null, 2)}</pre>
        </section>
      </div>
    </>
  );
}

// Application layout and theme

function AppLayout() {
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const saved = localStorage.getItem("hookshield-theme");

    if (saved === "light" || saved === "dark") {
      return saved;
    }

    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  });

  const client = useQueryClient();


  // refresh functioning ke liye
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
        new Promise(resolve => setTimeout(resolve, 500))
      ]);

      setRefreshMessage("Updated");
    } catch {
      setRefreshMessage("Retry");
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    if (!refreshMessage) return;

    const timer = setTimeout(() => {
      setRefreshMessage("");
    }, 1500);

    return () => clearTimeout(timer);
  }, [refreshMessage]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("hookshield-theme", theme);
    document.title = "HookShield";
  }, [theme]);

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
            <ShieldCheck size={23} />
          </span>

          HookShield
        </Link>

        <div className="workspace-label">WORKSPACE</div>

        <nav>
          {navigation.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `nav-link ${isActive ? "active" : ""}`
              }
            >
              <item.icon size={18} strokeWidth={1.7} />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <span className="local-dot" />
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
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              title="Toggle theme"
              onClick={() =>
                setTheme(theme === "dark" ? "light" : "dark")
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

            <Route path="/endpoints" element={<Endpoints />} />

            <Route path="/events" element={<Events />} />

            <Route path="/events/:eventId" element={<EventDetails />} />

            <Route
              path="*"
              element={<ErrorState message="Page not found" />}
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
