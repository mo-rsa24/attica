# Offline account compatibility fixture

Run from the repository root with existing dependencies (no install):

```sh
NODE_PATH=/home/molef/Work/attica/frontend/node_modules node frontend/tests/offline/account-compatibility/check.cjs
```

The fixture bundles the production `src/App.jsx` unchanged and mounts it inside a
real React Router `MemoryRouter`. It does not copy or reconstruct route declarations.
The dashboard aliases, ProfileRedirect, Profile, VendorProfileEdit, Logout and
PostCreate are real production components. Other App leaves (including destination
pages and navbar), event creation context, auth and useAxios are fixture doubles.
MUI, React and React Router are real. The stable mocked logout clears synthetic
auth state; no production authentication module is loaded.

There is no server or page navigation to an external origin: HTML and the bundle
are injected into an empty page. Browser context networking is offline, all routed
requests abort, service workers are blocked, and CSP denies connections. Fetch is
a fail-closed synthetic stub; XHR, sockets, event streams, workers and beacons are
blocked. Unexpected fetch/API calls or browser requests fail assertions. Only a
synthetic vendor GET is accepted; no submissions are made. Dependencies are read
from NODE_PATH; generated bundles use a temporary directory removed on exit.

## Assertions and current verification status

On 2026-11-30, all 15 runtime cases passed in the independent offline run, with no browser network attempts. The initial run timed out because the fixture expected an empty mock marker to be visible; checking that it mounted corrected the fixture. No application code changed.

| Case | Runtime assertion verified offline |
| --- | --- |
| `/dashboard/artist` | Real alias replaces route with `/provider-dashboard`; mocked provider destination mounts. |
| `/dashboard/service` | Same replacement through real service alias. |
| `/dashboard/venue` | Same replacement through real venue alias. |
| `/profile`, direct ID | Replaces with `/artists/9903`, mounts artist destination double, performs no lookup. |
| `/profile`, fallback | Empty lookup, rejected lookup, or missing user ID reaches `/profile/edit`; missing ID performs no lookup. |
| `/profile`, lookup result | Array and paginated synthetic results reach corresponding artist destinations; exact lookup URL and user filter checked. |
| `/me` | Remains `/me`, renders real Profile with synthetic email and no fetch. Notes-only compatibility coverage; no alias introduced. |
| `/profile/update` | Remains distinct, renders real VendorProfileEdit populated by exactly one synthetic GET. Notes-only coverage; saving is not exercised. |
| `/logout` | Calls mocked logout exactly once and mounts login destination after synthetic auth clears. Real accounts and production logout are never used. |
| Public wildcard | Unknown path replaces with `/login`, mounting login double. |
| Authenticated wildcard | Unknown path replaces with `/`, mounting home double. |
| `/post/create` | App route mounts real PostCreate; typing an unsent draft makes no fetch. Submission, upload and persistence are outside scope. |

Destination page internals, production authentication, backend responses,
BrowserRouter/browser-history integration, visual styling and security behavior
are not verified. This fixture checks intended routing compatibility only. It
changes no application code, redirects, gates or permissions.
