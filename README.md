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

The separate `cloudflare-preview/` build starts at the original caravan, plays the approved film, and shows 12 empty rig slots. This build has no sign-in, live records, private scenes, or save calls. It does not alter or install the Frappe app. Do not upload this repository root or the unbuilt `cloudflare-preview/` folder as static assets.

Use the prepared Direct Upload ZIP or build the upload folder with Node.js 22:

```sh
node cloudflare-preview/build.mjs /path/to/approved/preview/media /path/to/new/upload-folder
```

Use the checked `cloudflare-release/media/` directory for the current Worker release. The builder checks every derivative against the committed SHA-256 manifest before copying it. The source films, raw brand image, and private assets are not tracked here. The approved preview derivatives are tracked only in `cloudflare-release/`. Upload the resulting folder or ZIP its **contents** so `index.html` and `_headers` are at the archive root. Use Pages Direct Upload in the intended account and check the new site root on a desktop and a phone. The separate, linked `rig` Worker builds on `main` and reads `wrangler.jsonc` to deploy only the completed `cloudflare-release/` directory. Native ERPNext integration is a separate step with the locked pair and an authorized backend.

The static release contains only approved visitor-facing derivatives and assets. Do not add raw footage, protected scenes, credentials, or records to the release. Keep the media hashes current when updating the approved release; run the Node tests and a local Wrangler dry-run before publishing.

The landing uses short-keyframe encodes of the same approved landscape and portrait film, with the old video URLs retained. The branded screen stays up until the selected original film is verified, its full-detail terminal frame and 12 Hz scrub sequence are drawable, and the caravan artwork, fonts and glass layout are ready. The sharp scrub frames remain the same while moving, holding or releasing; touch uses no video seeks within the fixed viewport. The original opening and terminal remain unchanged. The visitor service worker caches the versioned film files and frame packs, never page HTML, sign-in, data, or APIs. If film bytes change, version the URL and update the media manifest and byte-length check. A browser may clear or refuse the cache, in which case media loads normally. Reduced-motion mode shows the still entrance, without video scrubbing or page turns.

Landing motion uses cached 12 fps sampling sheets derived from the same published MP4. The loader verifies both full assets and decodes the sheets before entry. The gesture reads the prepared frames directly without waiting for video seeks; the opening and terminal scenes use the full image. Releasing restores detail at the same film timestamp without advancing. No slide bytes come from private rig media.
