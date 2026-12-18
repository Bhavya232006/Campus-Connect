// Force use of Vite proxy (relative /api) - ignore any VITE_API_BASE_URL that points to old backend
// This ensures we always hit localhost:8082 via proxy instead of old 172.19.32.1:8081
const envApiUrl = import.meta.env.VITE_API_BASE_URL;
// Only use env URL if it's explicitly localhost:8082, otherwise use empty string for proxy
const BASE_URL = (envApiUrl && (envApiUrl.includes('localhost:8082') || envApiUrl.includes('127.0.0.1:8082'))) ? envApiUrl : "";
// Print base URL for local debugging (no external telemetry)
if (typeof window !== 'undefined') {
  console.debug("lib/api.ts BASE_URL:", { envApiUrl, BASE_URL });
}

/* ================================
   Helper: get Authorization header
================================ */
function getAuthHeaders() {
  const token = localStorage.getItem("token");

  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

/* ================================
   REGISTER
================================ */
export async function registerUser(user: {
  email: string;
  password: string;
  role: string;
}) {
  const url = `${BASE_URL}/api/auth/register`;
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(user),
    });

    if (!response.ok) {
      const status = response.status;
      const bodyText = await response.text();
      // try JSON parse for structured errors
      try {
        const json = JSON.parse(bodyText);
        const err: any = new Error(json.message || json.error || `Registration failed (${status})`);
        err.code = json.error || null;
        err.status = status;
        err.body = json;
        throw err;
      } catch (e) {
        const err: any = new Error(bodyText || `Registration failed (${status})`);
        err.status = status;
        err.body = bodyText;
        throw err;
      }
    }

    return response.json();
  } catch (err: any) {
    console.error("registerUser error", err);
    // Keep the thrown error shape consistent for callers
    throw err instanceof Error ? err : new Error(String(err));
  }
}

/* ================================
   LOGIN
================================ */
export async function loginUser(user: {
  email: string;
  password: string;
}) {
  const url = `${BASE_URL}/api/auth/login`;
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(user),
    });

    if (!response.ok) {
      const status = response.status;
      const bodyText = await response.text();
      try {
        const json = JSON.parse(bodyText);
        const err: any = new Error(json.message || json.error || `Login failed (${status})`);
        err.status = status;
        err.body = json;
        throw err;
      } catch (e) {
        const err: any = new Error(bodyText || `Login failed (${status})`);
        err.status = status;
        err.body = bodyText;
        throw err;
      }
    }

    return response.json(); // MUST return { email, role, token }
  } catch (err: any) {
    console.error("loginUser error", err);
    throw err instanceof Error ? err : new Error(String(err));
  }
}

/* ================================
   Generic helpers for tables (used by compatibility shim)
   NOTE: Build URLs using a helper so that misconfigured VITE_API_BASE_URL values
   that include extra path segments (eg. '/ready' or '/api') don't accidentally
   produce requests like '/api/ready/api/library' which would be interpreted by
   the server as a request to the 'ready' table.
================================ */

function buildApiUrl(path: string) {
  // If no BASE_URL configured, use relative API path (works with Vite proxy)
  if (!BASE_URL) return `/api/${path}`;
  try {
    const u = new URL(BASE_URL);
    // If BASE_URL contains a path segment (eg. '/ready' or '/api'), warn the developer
    if (u.pathname && u.pathname !== '' && u.pathname !== '/') {
      console.warn(`VITE_API_BASE_URL contains a path (${u.pathname}). Prefer using the origin only (eg. http://localhost:8082) to avoid routing issues.`);
    }
    // Use URL to resolve the path relative to BASE_URL — this replaces any extra path
    // segments that may already be present in BASE_URL and yields a correct absolute URL
    return new URL(`/api/${path}`, BASE_URL).toString();
  } catch (e) {
    // Fallback: join and strip trailing slashes
    console.warn('Failed to parse VITE_API_BASE_URL, falling back to string concatenation', e);
    return `${BASE_URL.replace(/\/+$/, '')}/api/${path}`;
  }
}

export async function getTable(table: string, query?: Record<string, any>){
  const params = new URLSearchParams();
  if(query){
    Object.entries(query).forEach(([k,v])=>{
      if(Array.isArray(v)) v.forEach(x=>params.append(k,String(x))); else params.set(k,String(v));
    });
  }
  const url = `${buildApiUrl(table)}${params.toString() ? `?${params.toString()}` : ''}`;
  try {
    const res = await fetch(url, { method: 'GET', headers: getAuthHeaders() });
    if (!res.ok) {
      const bodyText = await res.text();
      console.error(`GET ${url} returned ${res.status}:`, bodyText);
      let message = bodyText;
      try { const json = JSON.parse(bodyText); message = json.detail || json.error || json.message || bodyText; } catch (_) {}
      return { data: null, error: { message, url, status: res.status, body: bodyText } };
    }
    return { data: await res.json(), error: null };
  } catch (err: any) {
    return { data: null, error: { message: `Network error contacting ${url}: ${err.message || err}`, url } };
  }
}

export async function getMySchedule(email: string, role: string) {
  const url = buildApiUrl(`timetable/my-schedule?email=${encodeURIComponent(email)}&role=${encodeURIComponent(role)}`);
  try {
    const res = await fetch(url, { method: 'GET', headers: getAuthHeaders() });
    if (!res.ok) {
      const bodyText = await res.text();
      console.error(`GET ${url} returned ${res.status}:`, bodyText);
      let message = bodyText;
      try { const json = JSON.parse(bodyText); message = json.detail || json.error || json.message || bodyText; } catch (_) {}
      return { data: null, error: { message, url, status: res.status, body: bodyText } };
    }
    return { data: await res.json(), error: null };
  } catch (err: any) {
    return { data: null, error: { message: `Network error contacting ${url}: ${err.message || err}`, url } };
  }
}

export async function postTable(table: string, body: any){
  const url = buildApiUrl(table);
  try {
    const res = await fetch(url, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(body) });
    if (!res.ok) {
      const bodyText = await res.text();
      console.error(`POST ${url} returned ${res.status}:`, bodyText);
      let message = bodyText;
      try { const json = JSON.parse(bodyText); message = json.detail || json.error || json.message || bodyText; } catch (_) {}
      return { data: null, error: { message, url, status: res.status, body: bodyText } };
    }
    return { data: await res.json(), error: null };
  } catch (err: any) {
    return { data: null, error: { message: `Network error contacting ${url}: ${err.message || err}`, url } };
  }
}

export async function putTable(table: string, id: string | null, body: any, filters?: Record<string, any>){
  const url = id ? buildApiUrl(`${table}/${id}`) : buildApiUrl(table);
  try {
    const res = await fetch(url, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(filters ? { filters, ...body } : body),
    });
    if (!res.ok) {
      const bodyText = await res.text();
      console.error(`PUT ${url} returned ${res.status}:`, bodyText);
      let message = bodyText;
      try { 
        const json = JSON.parse(bodyText); 
        message = json.detail || json.error || json.message || bodyText; 
      } catch (_) {}
      return { data: null, error: { message, url, status: res.status, body: bodyText } };
    }
    return { data: await res.json(), error: null };
  } catch (err: any) {
    return { data: null, error: { message: `Network error contacting ${url}: ${err.message || err}`, url } };
  }
}

export async function deleteTable(table: string, id: string | null, filters?: Record<string, any>){
  const url = id ? buildApiUrl(`${table}/${id}`) : buildApiUrl(table);
  try {
    const res = await fetch(url, {
      method: 'DELETE',
      headers: getAuthHeaders(),
      body: filters ? JSON.stringify({ filters }) : undefined,
    });
    if (!res.ok) return { data: null, error: { message: await res.text(), url } };
    return { data: await res.json(), error: null };
  } catch (err: any) {
    return { data: null, error: { message: `Network error contacting ${url}: ${err.message || err}`, url } };
  }
}

/* ================================
   EXAMPLE: PROTECTED API CALL
================================ */
export async function getDashboardData() {
  const response = await fetch(`${BASE_URL}/api/dashboard`, {
    method: "GET",
    headers: getAuthHeaders(),
  });

  if (!response.ok) {
    throw new Error("Unauthorized");
  }

  return response.json();
}
