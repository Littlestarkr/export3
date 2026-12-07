---
name: google-apps-script-deploy
description: Read, update, version, and redeploy Littlestar Google Apps Script projects (e.g., export-guide-apps-script.gs) via Google Apps Script REST API using OAuth environment variables without changing the live /exec Web App URL. Use whenever the user asks to inspect, edit, sync, or deploy Google Apps Script code.
---
# Google Apps Script Auto-Deploy

Use this skill to read, update, create a new version, and redeploy the user's Google Apps Script Web Apps via the official Apps Script REST API (`https://script.googleapis.com/v1/`).

## Saved OAuth Environment Variables
Never print, echo, log, or commit any of these values:
- `$GOOGLE_GAS_CLIENT_ID`
- `$GOOGLE_GAS_CLIENT_SECRET`
- `$GOOGLE_GAS_REFRESH_TOKEN_PROD` (permanent production refresh token; fallback: `$GOOGLE_GAS_REFRESH_TOKEN_V4`, `$GOOGLE_GAS_REFRESH_TOKEN`)

Required scopes (Google Cloud project in Production — no 7-day expiry):
- `https://www.googleapis.com/auth/script.projects`
- `https://www.googleapis.com/auth/script.deployments`

Required outbound domains (Claude Code web Cloud environment → Allowed domains):
- `oauth2.googleapis.com`
- `script.googleapis.com`

## Known Projects (Littlestar)
- **수출 가이드 저장** (`export-guide-apps-script.gs`)
  - Script ID: `1D8cKL2bIZvZVTThdU-ykSdA7I2IZfmSevXZXWBFKJEuh3frO0AQj_D4N`
  - Live Web App Deployment ID: `AKfycbw4X0zifJC896j7imvZxbblBC1wA-M0m3ZjB_G2I7MRQQ3yRS-TQdRFTzfnXnhKCtuxAA` (keeps `/exec` URL fixed)
  - Code file name in Apps Script project: `Code` (type `SERVER_JS`), plus manifest `appsscript` (type `JSON`)

## Safe Zero-Downtime Update & Redeploy Procedure
Always follow this exact 4-step sequence so `appsscript.json` is preserved and the live `/exec` Web App URL never changes:

1. **Refresh access token**:
   `POST https://oauth2.googleapis.com/token` with `application/x-www-form-urlencoded` body:
   `client_id=$GOOGLE_GAS_CLIENT_ID`, `client_secret=$GOOGLE_GAS_CLIENT_SECRET`, `refresh_token=$GOOGLE_GAS_REFRESH_TOKEN_PROD`, `grant_type=refresh_token`.
2. **Fetch current project files**:
   `GET https://script.googleapis.com/v1/projects/{scriptId}/content` so `appsscript` (`JSON`) and any other files are preserved verbatim.
3. **Update `Code` file**:
   `PUT https://script.googleapis.com/v1/projects/{scriptId}/content` sending back all existing files with `Code`'s `source` replaced by the new `.gs` file contents.
4. **Create a new version & update existing deployment**:
   - `POST https://script.googleapis.com/v1/projects/{scriptId}/versions` with `{"description": "<short change note>"}` → get `versionNumber`.
   - `PUT https://script.googleapis.com/v1/projects/{scriptId}/deployments/{deploymentId}` with:
     ```json
     {
       "deploymentConfig": {
         "scriptId": "<scriptId>",
         "versionNumber": <versionNumber>,
         "manifestFileName": "appsscript",
         "description": "<short change note>"
       }
     }
     ```
   - Verify the returned `deploymentId` matches the live `/exec` URL and confirm the new `versionNumber`.

## Safety Rules
- Never call `POST /deployments` (creating a brand-new Web App deployment) when updating an existing Web App — always `PUT` the existing `deploymentId` so `GUIDE_URL` / `/exec` URL stays identical.
- Validate `.gs` syntax before uploading (e.g., Node.js `vm.Script` check).
- If updating a different Apps Script project (e.g., `guestbook-apps-script.gs` or `notices-apps-script.gs`), ask the user for its Script ID first, inspect its existing deployments via `GET /v1/projects/{scriptId}/deployments`, and confirm which deployment ID matches the live site's URL before writing.
