/*
 * The four scheduling endpoints the Availability page uses, with the field names
 * the Django serializers in backend/main/scheduling/serializers.py accept:
 *   resources/              MarketplaceResourceSerializer
 *   resource-policies/      ResourcePolicySerializer
 *   availability-rules/     AvailabilityRuleSerializer
 *   availability-exceptions/ AvailabilityExceptionSerializer
 * The list endpoints for policies, rules and exceptions return every record the
 * signed-in owner has and ignore a ?resource= filter, so callers filter by resource.
 */

export const PATHS = {
  resources: '/api/scheduling/resources/',
  policies: '/api/scheduling/resource-policies/',
  rules: '/api/scheduling/availability-rules/',
  exceptions: '/api/scheduling/availability-exceptions/',
};

export class ApiError extends Error {
  constructor(status, data, message) {
    super(message || `Request failed (${status})`);
    this.status = status;
    this.data = data;
  }
}

export async function apiRequest(path, token, { method = 'GET', body } = {}) {
  const headers = { Authorization: `Bearer ${token}` };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, null, 'Could not reach Attica. Check your connection and try again.');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

/** A list endpoint's records, following DRF pages if the API ever paginates. */
export async function listAll(path, token) {
  const records = [];
  let next = path;
  for (let page = 0; next && page < 50; page += 1) {
    const data = await apiRequest(next, token);
    if (Array.isArray(data)) return records.concat(data);
    if (!data || !Array.isArray(data.results)) {
      throw new ApiError(200, data, 'The server sent an answer this page does not understand.');
    }
    records.push(...data.results);
    if (!data.next) break;
    const url = new URL(data.next, window.location.origin);
    next = `${url.pathname}${url.search}`;
  }
  return records;
}

function firstMessage(value) {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(firstMessage).filter(Boolean).join(' ');
  if (value && typeof value === 'object') return Object.values(value).map(firstMessage).filter(Boolean).join(' ');
  return '';
}

/** Turns an ApiError into one sentence, naming fields by the labels the page shows. */
export function describeError(error, labels = {}, fallback = 'Something went wrong.') {
  if (!(error instanceof ApiError)) return fallback;
  if (error.status === 0) return error.message;
  if (error.status === 401) return 'Your session has ended. Log in again to save changes.';
  const data = error.data;
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    if (typeof data.detail === 'string') return data.detail;
    const parts = Object.entries(data).map(([field, value]) => {
      const message = firstMessage(value);
      if (!message) return '';
      if (field === 'non_field_errors') return message;
      return `${labels[field] || field.replace(/_/g, ' ')}: ${message}`;
    }).filter(Boolean);
    if (parts.length) return parts.join(' ');
  }
  if (error.status === 403) return 'You do not have permission to change this.';
  if (error.status === 404) return 'This record no longer exists. Reload the page to see the current state.';
  if (error.status >= 500) return `${fallback} The server had a problem (${error.status}).`;
  return error.message && error.status === 200 ? error.message : `${fallback} (${error.status})`;
}
