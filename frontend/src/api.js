const DEFAULT_API = "http://127.0.0.1:8000";
const STORAGE_KEY = "forecastiq_backend_url";

// The backend base URL is mutable at runtime (see setBackendUrl below)
// so the Settings tab can point the app at a different FastAPI server
// without a rebuild. It's seeded from localStorage so the choice
// survives a page refresh.
let API = (() => {
    if (typeof window === "undefined" || !window.localStorage) {
        return DEFAULT_API;
    }
    return window.localStorage.getItem(STORAGE_KEY) || DEFAULT_API;
})();

export function getBackendUrl() {
    return API;
}

export function setBackendUrl(url) {
    API = url;

    if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY, url);
    }
}

// Health check
export async function checkBackendStatus() {

    const response = await fetch(
        `${API}/api/health`
    );

    if (!response.ok) {
        return { connected: false };
    }

    const data = await response.json();

    return {
        connected: true,
        ...data
    };

}


// Login
export async function login(username, password) {

    const response = await fetch(
        `${API}/api/auth/login`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                username,
                password
            })
        }
    );

    if (!response.ok) {

        let detail = `HTTP ${response.status}`;

        try {
            const errorBody = await response.json();
            detail = errorBody.detail || detail;
        } catch {
            // non-JSON error body
        }

        throw new Error(detail);

    }

    return await response.json();

}

// Register
export async function register(data) {

    const response = await fetch(
        `${API}/api/auth/register`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(data)
        }
    );

    if (!response.ok) {

        let detail = `HTTP ${response.status}`;

        try {
            const errorBody = await response.json();
            detail = errorBody.detail || detail;
        } catch {
            // non-JSON error body
        }

        throw new Error(detail);

    }

    return await response.json();

}


// load datasets

export async function fetchDatasets() {

    const response = await fetch(
        `${API}/api/v1/data/datasets`
    );

    return await response.json();

}

// Real MySQL connection — tests credentials against the target table
// and saves the connection for future use if successful.

export async function connectDatabase(config) {

    const response = await fetch(
        `${API}/api/v1/data/connect-database`,
        {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(config)
        }
    );

    if (!response.ok) {

        let detail = `HTTP ${response.status}`;

        try {
            const errorBody = await response.json();
            detail = errorBody.detail || detail;
        } catch {
            // non-JSON error body
        }

        throw new Error(detail);

    }

    return await response.json();

}

// Real dataset details (rows, columns, type) — used by Settings'
// Database section instead of guessing at fields not on `database`.

export async function fetchDatasetDetails(datasetId) {

    const response = await fetch(
        `${API}/api/v1/data/datasets/${datasetId}`
    );

    if (!response.ok) {
        throw new Error("Unable to load dataset details");
    }

    return await response.json();

}

export async function deleteDataset(datasetId) {

    const response = await fetch(
        `${API}/api/v1/data/datasets/${datasetId}`,
        { method: "DELETE" }
    );

    if (!response.ok) {
        throw new Error("Unable to delete dataset");
    }

    return await response.json();

}

// Clears the real in-memory dataframe cache on the backend.

export async function clearDataframeCache() {

    const response = await fetch(
        `${API}/api/v1/data/cache/clear`,
        { method: "POST" }
    );

    if (!response.ok) {
        throw new Error("Unable to clear cache");
    }

    return await response.json();

}


// Dashboard

export async function fetchDashboardSummary(datasetId) {

    const response = await fetch(
        `${API}/api/v1/dashboard/summary/${datasetId}`
    );

    return await response.json();

}


// Forecast

export async function generateForecast(data) {

    const response = await fetch(
        `${API}/api/v1/models/forecast`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(data)
        }
    );

    return await response.json();

}

// AI QUERY

export async function askAI(datasetId, query) {

    const response = await fetch(
        `${API}/api/v1/nlp/query`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                datasetId: datasetId,
                question: query
            })
        }
    );

    if (!response.ok) {

        let detail = `HTTP ${response.status}`;

        try {
            const errorBody = await response.json();
            detail = errorBody.detail || detail;
        } catch {
            // non-JSON error body
        }

        throw new Error(`AI query failed: ${JSON.stringify(detail)}`);

    }

    return await response.json();

}

// Chat History

export async function fetchChatSessions() {

    const response = await fetch(
        `${API}/api/v1/chats/sessions`
    );

    return await response.json();

}


// send chat message

export async function sendChatMessage(sessionId, message) {

    const response = await fetch(
        `${API}/api/v1/chats/sessions/${sessionId}/message`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                content: message
            })
        }
    );

    if (!response.ok) {

        let detail = `HTTP ${response.status}`;

        try {
            const errorBody = await response.json();
            detail = errorBody.detail || errorBody.message || detail;
        } catch {
            // response wasn't JSON (e.g. HTML error page) — fall back
            // to just the status code above.
        }

        throw new Error(`Chat message failed: ${detail}`);

    }

    return await response.json();

}

// Create Chat Session

export async function createChatSession(datasetId){

    const response = await fetch(
        `${API}/api/v1/chats/sessions`,
        {
            method:"POST",
            headers:{
                "Content-Type":"application/json"
            },
            body:JSON.stringify({
                dataset_id:datasetId
            })
        }
    );

    if(!response.ok){
        throw new Error("Unable to create chat session");
    }

    return await response.json();

}

// Create a chat session linked to a specific forecast session instead
// of just a dataset — chats.py grounds these much more richly (model
// comparison, MAPE, hyperparameters, historical + forecast points).

export async function createForecastChatSession(forecastSessionId, title){

    const response = await fetch(
        `${API}/api/v1/chats/sessions`,
        {
            method:"POST",
            headers:{
                "Content-Type":"application/json"
            },
            body:JSON.stringify({
                forecast_session_id: forecastSessionId,
                title: title
            })
        }
    );

    if(!response.ok){
        throw new Error("Unable to create forecast chat session");
    }

    return await response.json();

}
// Forecast session history

export async function fetchForecastSessions() {

    const response = await fetch(
        `${API}/api/v1/models/sessions`
    );

    if (!response.ok) {
        throw new Error("Unable to fetch forecast sessions");
    }

    return await response.json();

}

// Single forecast session (full data — used for "View")

export async function fetchForecastSessionDetail(sessionId) {

    const response = await fetch(
        `${API}/api/v1/models/sessions/${sessionId}`
    );

    if (!response.ok) {
        throw new Error("Unable to fetch forecast session");
    }

    return await response.json();

}

// Delete a forecast session

export async function deleteForecastSession(sessionId) {

    const response = await fetch(
        `${API}/api/v1/models/sessions/${sessionId}`,
        { method: "DELETE" }
    );

    if (!response.ok) {
        throw new Error("Unable to delete forecast session");
    }

    return await response.json();

}

// Rename a forecast session — the backend PUT /sessions/{id} route
// already existed and already supports this; the frontend just never
// called it until now.

export async function renameForecastSession(sessionId, name) {

    const response = await fetch(
        `${API}/api/v1/models/sessions/${sessionId}`,
        {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name })
        }
    );

    if (!response.ok) {
        throw new Error("Unable to rename report");
    }

    return await response.json();

}

// Fine-tune an existing forecast session's model

export async function fineTuneForecast(sessionId) {

    const response = await fetch(
        `${API}/api/v1/models/sessions/${sessionId}/tune`,
        { method: "POST" }
    );

    if (!response.ok) {

        let detail = `HTTP ${response.status}`;

        try {
            const errorBody = await response.json();
            detail = errorBody.detail || detail;
        } catch {
            // non-JSON error body — fall back to status code
        }

        throw new Error(`Fine-tune failed: ${detail}`);

    }

    return await response.json();

}

// Real, backend-served CSV download for a forecast session (GET
// /sessions/{id}/export) — the file is generated server-side from the
// already-persisted forecast data, not built client-side.

export function getForecastExportUrl(sessionId) {
    return `${API}/api/v1/models/sessions/${sessionId}/export`;
}

// Saved Reports — a friendlier view over the same forecast sessions,
// not a separate store. See reports.py for why.

export async function fetchReports() {

    const response = await fetch(
        `${API}/api/v1/reports`
    );

    if (!response.ok) {
        throw new Error("Unable to load reports");
    }

    return await response.json();

}

export async function fetchReportStats() {

    const response = await fetch(
        `${API}/api/v1/reports/stats`
    );

    if (!response.ok) {
        throw new Error("Unable to load report statistics");
    }

    return await response.json();

}

export async function fetchReportDetail(reportId) {

    const response = await fetch(
        `${API}/api/v1/reports/${reportId}`
    );

    if (!response.ok) {
        throw new Error("Unable to load report detail");
    }

    return await response.json();

}

// Data Quality & Analytics — one real endpoint covering missing
// values, duplicates, correlation, and dataset stats, computed live
// from the actual dataset (replaces three old calls that hit
// /api/v1/analytics/missing|duplicates|correlation — none of which
// were ever registered as real backend routes).

export async function fetchDataQuality(datasetId) {

    const response = await fetch(
        `${API}/api/v1/analytics/quality/${datasetId}`
    );

    if (!response.ok) {

        let detail = `HTTP ${response.status}`;

        try {
            const errorBody = await response.json();
            detail = errorBody.detail || detail;
        } catch {
            // non-JSON error body — fall back to status code
        }

        throw new Error(`Unable to load data quality analytics: ${detail}`);

    }

    return await response.json();

}

// Activity History Logs

export async function fetchHistoryLogs(filters = {}) {

    const params = new URLSearchParams();

    if (filters.type && filters.type !== 'all') {
        params.set('type', filters.type);
    }

    if (filters.search) {
        params.set('search', filters.search);
    }

    const qs = params.toString();

    const response = await fetch(
        `${API}/api/v1/history/logs${qs ? `?${qs}` : ''}`
    );

    if (!response.ok) {
        throw new Error("Unable to fetch history logs");
    }

    return await response.json();

}