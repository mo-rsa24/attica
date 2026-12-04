/*
 * The link that opens one saved draft in the create workspace:
 * /events/new?draft=<positive draft id>&section=<panel section>.
 * Shared by My work, which writes it, and the workspace, which reads it.
 */

/** The sections EventPanel actually has, by the ids it uses. */
export const PANEL_SECTIONS = ['when', 'about', 'where', 'people', 'tickets'];

// Names a link may use for a section the panel holds under another id.
const SECTION_ALIASES = { artists: 'people', services: 'people', providers: 'people' };

/** The draft id a link names, or null when it names none. Only a plain positive integer counts. */
export function draftIdFromParam(value) {
  if (typeof value !== 'string' || !/^[1-9]\d{0,15}$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
}

/** The panel section a link asks for, or null when it asks for none the panel has. */
export function sectionFromParam(value) {
  if (typeof value !== 'string') return null;
  const key = value.trim().toLowerCase();
  if (PANEL_SECTIONS.includes(key)) return key;
  return Object.hasOwn(SECTION_ALIASES, key) ? SECTION_ALIASES[key] : null;
}

/** The workspace path for one draft, or null when the id is not a usable draft id. */
export function workspaceDraftPath(draftId, section) {
  if (!Number.isSafeInteger(draftId) || draftId < 1) return null;
  const params = new URLSearchParams({ draft: String(draftId) });
  const known = sectionFromParam(section);
  if (known) params.set('section', known);
  return `/events/new?${params.toString()}`;
}
