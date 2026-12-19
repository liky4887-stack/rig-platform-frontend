# Rig Platform frontend

The Arabic-first Rig Platform pages. The separate backend owns access, permissions, ERPNext, credentials, all real data and the protected film assets. This repo has no server or independent public deployment.

- `templates/`: Frappe templates for `/rig-platform` and `/rig-platform-animated`.
- `public/`: browser CSS, JS, SVG images and fonts mounted under `/assets/rig_platform/` by the backend.
- `tests/`: standalone tests. Run `node --test tests/js/*.test.js tests/*.test.mjs`.

Use the backend's frontend installer to mount an exact commit of this repo in a sibling checkout. Do not copy the source film, raw brand image, runtime fixture, database or credentials here. A loaded frontend does not grant access to any API.

## Same-origin contract

- Native `/login` gives a Frappe session. The server renders the animated template with authorized film flags and an optional track manifest/loading mark. It renders the legacy template's native CSRF token. UI actions do not manage credentials or issue tokens.
- `GET /api/method/rig_platform.animated_rigs.fleet` returns a Frappe `message` object with `status` (`available` or `restricted`), `rows` and `more`. `GET ...animated_rigs.record?rig=…` returns the permitted rig and grouped data. The backend checks each row and associated document before disclosure. An empty backend stays empty; no synthetic fallback is read.
- `GET ...animated_rigs.frame?name=…` and `GET ...animated_rigs.source_pack?name=…` are guarded, same-origin binary responses with `private, no-store`. The source loader verifies valid pack/frame structure before allowing tour scroll.
- Legacy `rig_platform.api.*` and `rig_platform.maintenance.*` remain same-origin. Writes keep the Frappe CSRF header and backend permissions. Backend-owned `/assets/rig_platform/data/{schedule,items}.json` are generated reference files, not part of the frontend release.

Test the two repositories together before changing the pinned frontend revision. Keep the previous revision available for rollback.

The private-preview visitor entry is `/rig-platform-entry`, an Arabic-first illustration with a keyboard-accessible caravan door. Credentials are posted only to Frappe's same-origin login endpoint; the UI does not store them. Desk keeps its native route and separate sign-in handling. The illustration is not protected film; film begins only after the usual native sign-in.
