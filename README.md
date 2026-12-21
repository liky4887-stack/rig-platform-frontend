# Rig Platform frontend

The Arabic-first Rig Platform pages. The separate backend owns access, permissions, ERPNext, credentials, all real data and the protected film assets. The inspectable site has a separate static Worker release; it does not run the backend.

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

## Cloudflare Pages Direct Upload preview

The separate `cloudflare-preview/` build serves the original animated tour at `/` and shows 12 empty rig slots in the records preview. The old `/rig-platform-animated` and `/rig-platform-entry` addresses redirect to `/` without loading a separate landing or film. The linked Worker keeps the tour public, with password sign-in only for the empty records preview. No live ERPNext records, private scenes, or save calls are linked. A standalone static upload never grants access to the records preview. It does not alter or install the Frappe app. Do not upload this repository root or the unbuilt `cloudflare-preview/` folder as static assets.

Use the prepared Direct Upload ZIP or build the upload folder with Node.js 22:

```sh
node cloudflare-preview/build.mjs /path/to/approved/preview/media /path/to/new/upload-folder
```

Use the checked `cloudflare-release/media/` directory for the current Worker release. The builder checks every derivative against the committed SHA-256 manifest before copying it. The source films, raw brand image, and private assets are not tracked here. The approved preview derivatives are tracked only in `cloudflare-release/`. Upload the resulting folder or ZIP its **contents** so `index.html`, `_headers`, and `_redirects` are at the archive root. Use Pages Direct Upload in the intended account and check the new site root on a desktop and a phone. The separate, linked `rig` Worker builds on `main` and reads `wrangler.jsonc` to deploy only the completed `cloudflare-release/` directory. Native ERPNext integration is a separate step with the locked pair and an authorized backend.

The static release contains only approved visitor-facing derivatives and assets. Do not add raw footage, protected scenes, credentials, or records to the release. Keep the media hashes current when updating the approved release; run the Node tests and a local Wrangler dry-run before publishing.

The retired caravan landing source remains in `cloudflare-preview/index.html` for history and is no longer emitted as a public page. Its standalone media are unchanged, so a tab already open on the previous release can finish. Its implementation uses short-keyframe encodes of the same approved landscape and portrait film, with the old video URLs retained. The branded screen stays up until the selected original film is verified, its full-detail terminal frame and 12 Hz scrub sequence are drawable, and the caravan artwork, fonts and glass layout are ready. The sharp scrub frames remain the same while moving, holding or releasing; touch uses no video seeks within the fixed viewport. The original opening and terminal remain unchanged. The visitor service worker caches the versioned film files and frame packs, never page HTML, sign-in, data, or APIs. If film bytes change, version the URL and update the media manifest and byte-length check. A browser may clear or refuse the cache, in which case media loads normally. Reduced-motion mode shows the still entrance, without video scrubbing or page turns.

### Public tour and private records preview

The records button and legacy bookmarks show sign-in first; the twelve cards and individual previews are fetched only after server authorization. The Worker denies access by default until the `rig` project has encrypted secrets `RIG_RECORDS_PASSWORD` (a unique, generated password, 20–128 characters) and `RIG_RECORDS_SESSION_KEY` (independent generated 32-byte key expressed as 64 hexadecimal characters); never use GitHub, plaintext variables, `.dev.vars` in production, or chat to share these values. The shared preview session uses a short-lived secure cookie. Changing the password or signing key invalidates existing sessions. The login endpoint uses Cloudflare's approximate per-location attempt limiter; it does not replace per-user ERPNext identity and permissions when real records are connected.
