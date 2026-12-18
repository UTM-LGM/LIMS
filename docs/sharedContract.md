# Shared API Contract — LIMS / SPTB

> **The single reference for frontend and backend developers.** If an endpoint, field, error code or rule is not here, it is not agreed yet.
> The machine-readable version is the OpenAPI document (`GET /openapi/v1.json`, Development only). This file adds the rules OpenAPI cannot express: flows, error codes, auth behaviour and decisions.
>
> **Rule:** every PR that adds or changes an endpoint updates this file in the same PR and adds a line to the [change log](#12-change-log).

| Status legend | Meaning |
|---|---|
| ✅ Live | Implemented, tested, on `main` or in an open PR (see change log) |
| 🟡 Planned | Agreed shape from the backend plan; may still change |

---

## 1. Environments

| What | Development | Notes |
|---|---|---|
| Database | SQL Server **LocalDB** `(localdb)\MSSQLLocalDB`, database `LIMS_Dev` | Decided: SQL Server in all environments |
| API (local) | `http://localhost:5189` | `dotnet run --project src/LIMS.API` in `backend/` |
| API (shared) | `https://<tunnel-id>-5189.<region>.devtunnels.ms` | Microsoft Dev Tunnels, see §1.1 |
| user-portal | `http://localhost:4200` | Customer |
| admin-portal | `http://localhost:4201` | UKA / unit admin, System Manager |
| lab-portal | `http://localhost:4202` | Operator, Supervisor, Signatory |
| OpenAPI | `{api}/openapi/v1.json` | Development only |
| Health | `{api}/health` | `Healthy` / `Unhealthy` (checks the database) |
| Dev emails | `backend/src/LIMS.API/App_Data/dev-mail/*.eml` | No real email in development. Open the `.eml` with Outlook |

**Frontend:** put the API base URL in each portal's environment config (`apiBaseUrl`). Use `http://localhost:5189` when the API runs on your machine, or the tunnel URL when it runs on a colleague's machine. CORS allows the three portal origins above.

### 1.1 Running the API through Dev Tunnels (backend developer)

Create a persistent tunnel once, so the URL does not change:

```powershell
devtunnel user login
devtunnel create lims-api --allow-anonymous
devtunnel port create lims-api -p 5189
```

Then, each time you share the API:

```powershell
devtunnel host lims-api
```

The URL is printed on start; share it with the frontend team. Tell the API its public URL, so links in emails point to the tunnel:

```powershell
dotnet user-secrets set "App:PublicApiUrl" "https://<tunnel-id>-5189.<region>.devtunnels.ms" --project src/LIMS.API
```

- `--allow-anonymous` makes the dev API reachable by anyone who has the URL. Only host it while you need it, and never put real customer data in the dev database.
- Frontend: send the header **`X-Tunnel-Skip-AntiPhishing-Page: true`** on every API call through a tunnel. This stops Dev Tunnels from returning its browser warning page instead of JSON. The header is harmless against `localhost`, so add it in the HTTP interceptor unconditionally.
- Optional but recommended: give the API a stable JWT key so tokens survive restarts. Without one, everyone is signed out whenever the API restarts:
  ```powershell
  dotnet user-secrets set "Auth:Jwt:SigningKey" "<any random string of 32+ characters>" --project src/LIMS.API
  ```

### 1.2 Seeded development data

| Data | Value | How |
|---|---|---|
| Service units | `1` G-TACR, `2` UPKS, `3` UKJK, `4` UKTP | In the migration (all environments) |
| Roles | Customer, Admin, Operator, Supervisor, Signatory, SystemManager | In the migration (all environments) |
| System Manager | `sysadmin@lgm.gov.my` (roles SystemManager + Admin, all units) | Created at first Development start. The password is "emailed" to the dev-mail folder and must be changed at first login |
| MyLesen | Real LGM MyLesen API (`MyLesen:Mode = Http`). Test licence: `U/06/12750` (GM NABIELA TRADING) | Tests and offline work use `MyLesen:Mode = Stub`: `U/06/12750`, `U/04/08921` |

---

## 2. Conventions

| Topic | Rule |
|---|---|
| Base path | `/api/v1/...`. Breaking changes need `/api/v2` |
| JSON | `camelCase` properties; `null` is sent, not omitted |
| Enums | Strings, e.g., `"userType": "Customer"` |
| Dates/times | ISO 8601 with offset, always UTC from the server: `"2026-12-07T08:10:43.572+00:00"`. Date-only fields (later) use `"2026-12-07"` |
| IDs | Users: GUID strings. Reference/master data (units, …): integers. Business references (quotation no. etc.) are strings — see §9 |
| Auth header | `Authorization: Bearer <accessToken>` |
| Success codes | `200` with body · `201` created (with `Location` header) · `202` accepted, no body · `204` no body |
| Lists | Plain JSON array for now. 🟡 From B2: paged lists return `{ "items": [], "page": 1, "pageSize": 20, "totalCount": 0 }` and accept `?page=&pageSize=&sort=field,-field2` |
| Rate limiting | Endpoints marked **RL** allow 10 requests/minute per IP, then `429` with code `rate_limited` |

### 2.1 Errors

Every error is an RFC 7807 problem (`Content-Type: application/problem+json`) with a stable **`code`**. Switch on `code`, never on `title` or `detail`. `detail` is a human-readable English message you may show as-is.

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.2",
  "title": "Unauthorized",
  "status": 401,
  "detail": "Incorrect email or password.",
  "code": "invalid_credentials",
  "traceId": "00-…"
}
```

Field errors (status `400`) add `errors`, keyed by the **camelCase** request field (nested: `items[0].qty`). The key `""` means the error is not tied to one field:

```json
{
  "title": "One or more fields are invalid.",
  "status": 400,
  "detail": "One or more fields are invalid.",
  "code": "validation_failed",
  "errors": {
    "email": ["'Email' is not a valid email address."],
    "countryIso": ["'Country Iso' must be 2 characters in length. You entered 8 characters."]
  }
}
```

Status codes used: `400` validation/business rule · `401` not signed in, bad credentials or expired session · `403` signed in but not allowed · `404` not found · `409` conflict/duplicate · `423` account locked · `429` rate limited · `500` unexpected (code absent; report the `traceId`).

---

## 3. Authentication & authorisation

### 3.1 Tokens

| Token | Lifetime | Where the frontend keeps it |
|---|---|---|
| `accessToken` (JWT, HS256) | 15 minutes | Memory, plus `sessionStorage` if you want it to survive a page reload |
| `refreshToken` (opaque string) | 1 day; **30 days** with `rememberMe: true` | `localStorage` only when *Remember me* is ticked, otherwise `sessionStorage` |

- Both tokens come back from login, refresh and change-password as an [`AuthResponse`](#authresponse).
- **Rotation:** every `POST /auth/refresh` returns a *new* refresh token. The old one stops working, so always store the newest.
- **Replay protection:** presenting an already-used refresh token is treated as theft and **ends every session of that user**. Run only one refresh at a time per portal (share one in-flight refresh promise in the interceptor). A 30-second grace window covers two tabs refreshing at once.
- **Interceptor recipe:** on `401` from any endpoint other than `/auth/*`, call `/auth/refresh` once and retry the request. If refresh also returns `401` (`invalid_refresh_token`), clear the tokens and go to the login page.
- Role or unit changes made by a System Manager take effect at the user's next refresh (within 15 minutes). Deactivating a user ends their sessions immediately.

### 3.2 Access-token claims

| Claim | Example | Use in the frontend |
|---|---|---|
| `sub` | `"1fd9d4bf-…"` | User ID |
| `email` | `"aisyah@example.com"` | |
| `name` | `"aisyah@example.com"` or staff ID | User ID shown in the header (URS 5.1 "Displays the logged-in user ID") |
| `given_name`, `family_name` | `"Aisyah"`, `"Rahman"` | |
| `user_type` | `"Customer"` / `"Staff"` | Which portal may use it |
| `role` | `"Admin"` (repeated if several) | Route guards, menu visibility |
| `unit` | `"1"` (repeated) | Staff only: units the user may act on |
| `pwd_change` | `"true"` | Present only while a password change is pending |

Decode the JWT only for display and routing. **Authorisation is always enforced by the API**, and `GET /auth/me` is the source of truth.

### 3.3 Roles and portals

| Role | Portal | Notes |
|---|---|---|
| `Customer` | user-portal | Self-registered |
| `Admin` | admin-portal | UKA / unit admin; scoped to their units |
| `Operator`, `Supervisor`, `Signatory` | lab-portal | Scoped to their units |
| `SystemManager` | admin-portal (utilities area, UI not built yet) | Manages staff accounts and, later, master data |

Staff can hold several roles. Customers use `POST /auth/login` only; staff use `POST /auth/staff/login` only. Using the other endpoint returns `invalid_credentials`.

### 3.4 Password change pending

After signing in with a **system-issued password** (new staff account, or a forgot-password temporary password), `mustChangePassword` is `true` and the token carries `pwd_change`. Until the password is changed, every endpoint returns **`403`**, except:

- `GET /auth/me`
- `POST /auth/change-password`
- `POST /auth/logout`

The portal must route straight to a *Change password* screen when `mustChangePassword` is `true`. This screen does not exist yet in any portal.

### 3.5 Password, lockout, CAPTCHA

- **Password policy:** at least 8 characters, with at least one upper-case letter, one lower-case letter and one digit; symbols allowed but not required. The register page currently checks length only, so align its client-side check. The server is authoritative: errors come back under `errors.password` (register) or `errors.newPassword` (change password), with code `password_rejected`.
- **Lockout:** 5 wrong passwords lock the account for 15 minutes (`423 account_locked`). Unknown emails get the same `401 invalid_credentials` as a wrong password.
- **reCAPTCHA v2:** required on **customer login only** (`recaptchaToken` = the widget response). Development uses Google's public **test keys**, so any token passes. **Site key** for the widget: `6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI` (already in `login.ts`). The production site key and secret are still needed from LGM.

---

## 4. Endpoint catalogue

**Auth column:** `—` anonymous · `User` any signed-in user (pending password change allowed) · `Customer` / `Staff` / `SystemManager` that role, with no password change pending.

| Method & path | Auth | Status | Purpose | Used by (screen) |
|---|---|---|---|---|
| `GET /health` | — | ✅ | API + DB health | ops |
| `GET /api/v1/units` | — | ✅ | Active service units | dropdowns |
| `POST /api/v1/auth/register` | — · RL | ✅ | Customer self-registration | user-portal `/register` |
| `GET /api/v1/auth/verify-email` | — | ✅ | Link in the verification email → redirect | email |
| `POST /api/v1/auth/verify-email` | — | ✅ | Same, for a frontend page | (optional page) |
| `POST /api/v1/auth/resend-verification` | — · RL | ✅ | Re-send the verification email | user-portal `/login` |
| `POST /api/v1/auth/login` | — · RL | ✅ | Customer login | user-portal `/login` |
| `POST /api/v1/auth/staff/login` | — · RL | ✅ | Staff login | admin-portal `/login`, lab-portal `/login` |
| `POST /api/v1/auth/refresh` | — | ✅ | New tokens from a refresh token | interceptor |
| `POST /api/v1/auth/logout` | — | ✅ | Revoke a refresh token | all portals |
| `POST /api/v1/auth/forgot-password` | — · RL | ✅ | Email a temporary password | user-portal `/forgot-password` |
| `POST /api/v1/auth/change-password` | User | ✅ | Change password | *change-password screen (to build)* |
| `GET /api/v1/auth/me` | User | ✅ | Current user, roles, units, profile | all portals after login |
| `GET /api/v1/mylesen/{licenceNo}` | — · RL | ✅ | Pre-fill the company details on registration from MyLesen | user-portal `/register` (step 1) |
| `GET /api/v1/admin/staff` | SystemManager | ✅ | List staff accounts | *utilities (to build)* |
| `GET /api/v1/admin/staff/{id}` | SystemManager | ✅ | One staff account | *utilities* |
| `POST /api/v1/admin/staff` | SystemManager | ✅ | Create staff account | *utilities* |
| `PUT /api/v1/admin/staff/{id}` | SystemManager | ✅ | Update names, roles, units, active flag | *utilities* |

🟡 **Planned (shapes to be added here when built):**

| Milestone | Endpoints |
|---|---|
| B2 Catalogue | `GET service-types`, `GET test-item-types`, `GET catalogue?serviceType=&itemType=&parameter=&method=&page=`, System Manager CRUD under `admin/catalogue`, `admin/lookups`, `admin/settings` |
| B3 Inquiry → Quotation | `POST/GET inquiries`, `POST inquiries/{no}/decline`, `POST inquiries/{no}/quote`, `POST quotations/preview`, `POST/GET quotations`, `GET quotations/{no}/pdf`, `POST quotations/{no}/email` |
| B4 Registration | `POST/GET requests`, `POST requests/{ref}/documents`, `GET requests/{ref}/requisition-pdf`, `POST requests/{ref}/accept / decline / report-ref / acknowledge / cancel`, `GET requests/{ref}/label-pdf`, `GET companies?search=`, `GET companies/{id}/ageing` |
| B5 Billing | `POST requests/{ref}/invoice`, `POST invoices/{no}/send / reminder / resend`, `GET invoices`, `GET my/invoices`, `GET invoices/{no}/pdf`, `POST payments/epg/initiate`, `POST payments/epg/callback`, `POST payments/bank-transfer`, `POST payments/{id}/verify`, `GET email-log`, `POST refunds`, `GET distribution/queue`, `POST requests/{ref}/distribute` |
| B6 Lab | `GET lab/service-requests`, `POST lab/service-requests/{ref}/review / assign`, `GET lab/operators?testMethod=`, `GET lab/tasks?state=`, `POST lab/tasks/{id}/accept / start / hold / complete / cancel / deviations`, `GET report-templates`, `POST reports/{ref}/files / generate / submit-for-approval / approve / reassign / issue`, `GET reports/{ref}/download / versions` |
| B7 Status & dashboards | `GET status/{ref}`, `GET status?tab=&lab=`, `GET notifications`, `POST notifications/{id}/resolve`, `GET dashboard/tat`, `GET dashboard/analytics`, `POST/GET amendments`, `POST amendments/{no}/accept / decline`, SignalR hub `/hubs/notifications` |
| B8 Exports | `GET exports/{dataset}?format=csv|xlsx|pdf`, `POST scheduled-reports`, `GET audit?entity=&id=` |

---

## 5. Auth endpoints in detail

### `POST /api/v1/auth/register`

Customer self-registration (URS 4.1.1). Creates the account and emails a verification link. The customer **cannot sign in until the email is verified**.

```json
{
  "firstName": "Aisyah",
  "lastName": "Rahman",
  "email": "aisyah@example.com",
  "password": "Rubber2026x",
  "countryIso": "MY",
  "dialCode": "+60",
  "contactNumber": "12-345 6789",
  "company": "Contoh Sdn Bhd",
  "addressLine1": "Lot 1, Jalan Getah",
  "addressLine2": null,
  "postcode": "47000",
  "city": "Sungai Buloh",
  "state": "Selangor",
  "myLesenId": null
}
```

| Field | Rule |
|---|---|
| `firstName`, `lastName` | required, ≤ 100 |
| `email` | required, valid, ≤ 256, unique (case-insensitive) |
| `password` | required; policy in §3.5 (`confirmPassword` is checked client-side only, don't send it) |
| `countryIso` | required, ISO 3166-1 alpha-2 (`selectedIso` on the form); stored upper-case. `MY` = local customer, anything else = overseas (USD + handling charge later) |
| `dialCode` | required, `+` and 1–4 digits |
| `contactNumber` | required, ≤ 20, digits, spaces, `-` |
| `company`, `addressLine1` | required, ≤ 200 |
| `addressLine2` | optional, ≤ 200 |
| `postcode` ≤ 20, `city` ≤ 100, `state` ≤ 100 | required |
| `myLesenId` | optional, ≤ 50; send it when the form was filled from MyLesen |

**201**

```json
{ "userId": "1fd9d4bf-c6e4-40f7-36eb-08df543996c6", "email": "aisyah@example.com", "verificationEmailSent": true }
```

Show "Check your email to activate your account". If `verificationEmailSent` is `false`, offer *Resend verification email*.
**Errors:** `400 validation_failed` · `400 password_rejected` · `409 email_already_registered` · `429 rate_limited`

### `GET /api/v1/auth/verify-email?userId=…&token=…`

This is the link in the email; the frontend never calls it. It redirects (`302`) to:

- `{user-portal}/login?emailVerified=true`: show "Email verified, please sign in".
- `{user-portal}/login?emailVerified=false`: show "Link invalid or expired" plus *Resend verification email*.

Tokens expire after 1 day. Verifying an already-verified account counts as success.

### `POST /api/v1/auth/verify-email`

Optional alternative if a frontend page wants to handle the link itself. Body `{ "userId": "…", "token": "…" }` → `204`, or `400 invalid_verification_token`.

### `POST /api/v1/auth/resend-verification`

Body `{ "email": "…" }` → always **`202`**. Nothing is sent if the account doesn't exist or is already verified, and the response doesn't reveal which. RL.

### `POST /api/v1/auth/login` — customers

```json
{ "email": "aisyah@example.com", "password": "Rubber2026x", "recaptchaToken": "<widget response>", "rememberMe": false }
```

**200** → [`AuthResponse`](#authresponse). Then, if `mustChangePassword` is `true`, go to *Change password*; otherwise go to `/portal/inquiry` (or the requested page).

| Error | Status | Show |
|---|---|---|
| `captcha_failed` | 400 | "CAPTCHA verification failed" — reset the widget |
| `invalid_credentials` | 401 | "Incorrect email or password" |
| `email_not_verified` | 403 | Message + *Resend verification email* button |
| `account_inactive` | 403 | "Account deactivated, contact BKPT" |
| `account_locked` | 423 | `detail` (contains the unlock time, UTC) |
| `rate_limited` | 429 | "Too many attempts, wait a minute" |

### `POST /api/v1/auth/staff/login` — admin-portal and lab-portal

```json
{ "login": "sysadmin@lgm.gov.my", "password": "…", "rememberMe": false }
```

`login` is the LGM email **or** the staff ID (the admin form's *Staff ID / Email* field). There is no CAPTCHA. Errors are the same as customer login, except there is no `captcha_failed` and no `email_not_verified`. After login, check `user.roles` to decide whether this user belongs in the portal they are using (e.g., lab-portal requires Operator, Supervisor or Signatory) and show "No access to this portal" otherwise.

### `POST /api/v1/auth/refresh`

`{ "refreshToken": "…" }` → **200** `AuthResponse`, or `401 invalid_refresh_token` (expired, revoked or replayed: send the user to login). See §3.1.

### `POST /api/v1/auth/logout`

`{ "refreshToken": "…" }` → always `204`. Then discard both tokens locally.

### `POST /api/v1/auth/forgot-password`

`{ "email": "…" }` → always **`202`** (same for unknown emails). URS 4.1.2: the system emails a **temporary password**, valid for **30 minutes**.

- The current password **keeps working** until the temporary one is used. This means nobody can lock a customer out by requesting resets.
- Signing in with the temporary password returns `mustChangePassword: true` (§3.4).
- Unverified customer accounts get no email; they must verify first.
- Works for customers and staff.

The page's success message should read: "If the email is registered, a temporary password has been sent."

### `POST /api/v1/auth/change-password` — `User`

```json
{ "currentPassword": "…", "newPassword": "…" }
```

**200** → a new `AuthResponse`, with `mustChangePassword: false`. **Replace both stored tokens with these.** All other sessions of this user are signed out.
**Errors:** `400 validation_failed` with `errors.currentPassword` (wrong current password) or `errors.newPassword` (same as current) · `400 password_rejected` with `errors.newPassword`.

### `GET /api/v1/auth/me` — `User`

**200** → [`MeResponse`](#meresponse). Call it after login and on app start (when a stored refresh token exists) to rebuild the session.

### `GET /api/v1/mylesen/{licenceNo}` — RL

Pre-fills the **company** part of the register form (URS 4.1.1, "Search by MyLesen No."). The backend calls the LGM MyLesen API
(`https://api02.lgm.gov.my/API_Mylesen2201/api/Bancian/GetLicense/{licenceNo}`); the portals never call MyLesen directly.

**Licence number:** e.g. `U/06/12750`. Letters, digits, `/` and `-`, at most 50. The slashes may be sent as-is
(`/api/v1/mylesen/U/06/12750`) or encoded (`/api/v1/mylesen/U%2F06%2F12750`, which is what `encodeURIComponent` gives).

**200** → [`MyLesenRecord`](#mylesenrecord), company fields only, named like the register request:

```json
{
  "myLesenId": "U/06/12750",
  "company": "GM NABIELA TRADING",
  "addressLine1": "Unit Teknologi Maklumat, Tingkat 1",
  "addressLine2": "Bangunan Getah Asli",
  "postcode": "50450",
  "city": "Kuala Lumpur",
  "state": "Kuala Lumpur",
  "countryIso": "MY",
  "fullAddress": "UNIT TEKNOLOGI MAKLUMAT, TINGKAT 1, BANGUNAN GETAH ASLI, 50450 KUALA LUMPUR, WILAYAH PERSEKUTUAN"
}
```

- MyLesen holds the address as **one string**. `fullAddress` is that string unchanged; the other address fields are the backend's
  best-effort split of it (5-digit postcode + city, then state, the rest as lines 1 and 2). Keep the fields **editable** so the
  customer can correct them.
- `state` uses the Malaysian names: Johor, Kedah, Kelantan, Melaka, Negeri Sembilan, Pahang, Pulau Pinang, Perak, Perlis,
  Sabah, Sarawak, Selangor, Terengganu, Kuala Lumpur, Labuan, Putrajaya. It may be `""` when the address has none.
  Match it to the form's state list case-insensitively and leave the dropdown empty if there is no match.
- `company` is returned as MyLesen stores it (usually upper case).
- MyLesen has **no contact person, email or phone**: step 2 of the form is always filled in by the customer.
- Send `myLesenId` in `POST /auth/register` when the company was filled from MyLesen.

| Status | `code` | When | UI |
|---|---|---|---|
| 404 | `mylesen_not_found` | No such licence, or the number is not in licence format | "No company details found for this MyLesen No." and let them type manually |
| 503 | `mylesen_unavailable` | MyLesen is down, timed out (10 s) or returned an error | "MyLesen is not available right now" and let them type manually |
| 429 | — | Rate limit (10/min per IP) | Ask them to wait a minute |

---

## 6. Staff administration (System Manager)

### `POST /api/v1/admin/staff`

```json
{
  "email": "nur.hidayah@lgm.gov.my",
  "firstName": "Nur",
  "lastName": "Hidayah",
  "staffId": "S12345",
  "roles": ["Supervisor"],
  "unitIds": [2]
}
```

| Field | Rule |
|---|---|
| `email` | Must be in an allowed staff domain (`lgm.gov.my`), unique |
| `staffId` | Optional; letters, digits, `.`, `_`, `-`, ≤ 50; unique. When given, it is the user ID for staff login |
| `roles` | ≥ 1 of `Admin`, `Operator`, `Supervisor`, `Signatory`, `SystemManager` |
| `unitIds` | IDs from `GET /api/v1/units`; may be empty |

**201** → [`StaffDto`](#staffdto). The user ID and a system-generated password are emailed to the staff member, who must change the password at first login.
**Errors:** `400 validation_failed` · `400 staff_email_domain_not_allowed` · `400 unknown_service_unit` · `409 email_already_registered` · `409 staff_id_taken`

### `PUT /api/v1/admin/staff/{id}`

```json
{ "firstName": "Nur", "lastName": "Hidayah", "roles": ["Supervisor", "Signatory"], "unitIds": [2, 4], "isActive": true }
```

**200** → `StaffDto`. Replaces roles and units. `isActive: false` deactivates the account and signs it out everywhere. Email and staff ID cannot be changed.
**Errors:** as create, plus `404 not_found` and `409 last_system_manager` (at least one active System Manager must remain).

### `GET /api/v1/admin/staff`, `GET /api/v1/admin/staff/{id}`

→ `StaffDto[]` (sorted by name), or one `StaffDto` / `404 not_found`.

---

## 7. Shared models

### AuthResponse

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIs…",
  "accessTokenExpiresAt": "2026-12-07T08:26:43+00:00",
  "refreshToken": "q1o3n8…",
  "refreshTokenExpiresAt": "2026-12-08T08:11:43+00:00",
  "mustChangePassword": false,
  "user": { "…": "MeResponse" }
}
```

### MeResponse

```json
{
  "id": "1fd9d4bf-c6e4-40f7-36eb-08df543996c6",
  "userName": "aisyah@example.com",
  "email": "aisyah@example.com",
  "firstName": "Aisyah",
  "lastName": "Rahman",
  "userType": "Customer",
  "roles": ["Customer"],
  "units": [],
  "mustChangePassword": false,
  "isOverseas": false,
  "profile": {
    "myLesenId": null,
    "company": "Contoh Sdn Bhd",
    "addressLine1": "Lot 1, Jalan Getah",
    "addressLine2": null,
    "postcode": "47000",
    "city": "Sungai Buloh",
    "state": "Selangor",
    "countryIso": "MY",
    "dialCode": "+60",
    "contactNumber": "12-345 6789"
  }
}
```

- `userType`: `"Customer"` | `"Staff"`.
- `units`: `[{ "id": 1, "code": "G-TACR", "name": "G-TACR" }]`, staff only.
- `profile`: `null` for staff.
- `isOverseas` decides MYR vs USD + handling charge (URS 5.1.2) and is always `false` for staff.
- `userName` is what the header shows as "User ID".

### StaffDto

```json
{
  "id": "40771488-…", "email": "nur.hidayah@lgm.gov.my", "staffId": "S12345",
  "firstName": "Nur", "lastName": "Hidayah",
  "roles": ["Signatory", "Supervisor"],
  "units": [{ "id": 2, "code": "UPKS", "name": "UPKS" }, { "id": 4, "code": "UKTP", "name": "UKTP" }],
  "isActive": true, "mustChangePassword": true, "lastLoginAt": null
}
```

### UnitDto — `GET /api/v1/units`

```json
[{ "id": 1, "code": "G-TACR", "name": "G-TACR" }, { "id": 3, "code": "UKJK", "name": "UKJK" }]
```

Unit full names are placeholders until BKPT confirms them.

### MyLesenRecord

| Field | Type | Notes |
|---|---|---|
| `myLesenId` | string | Licence number as MyLesen stores it, e.g. `U/06/12750` |
| `company` | string | Company name (usually upper case) |
| `addressLine1` | string | Split from `fullAddress` |
| `addressLine2` | string \| null | Split from `fullAddress` |
| `postcode` | string | 5 digits, or `""` if none was found |
| `city` | string | Title case, or `""` |
| `state` | string | Malaysian state name (see the endpoint), or `""` |
| `countryIso` | string | Always `MY` |
| `fullAddress` | string | The address exactly as MyLesen returned it |

---

## 8. Error codes

| Code | Status | Where | Meaning |
|---|---|---|---|
| `validation_failed` | 400 | any body | See `errors` |
| `password_rejected` | 400 | register, change-password | Password policy not met; see `errors` |
| `captcha_failed` | 400 | customer login | reCAPTCHA token missing or rejected |
| `invalid_verification_token` | 400 | verify-email (POST) | Bad or expired link |
| `staff_email_domain_not_allowed` | 400 | staff create | Not an LGM email |
| `unknown_service_unit` | 400 | staff create/update | Unit ID doesn't exist |
| `invalid_credentials` | 401 | logins | Wrong email/ID or password, or wrong portal |
| `invalid_refresh_token` | 401 | refresh | Sign in again |
| `email_not_verified` | 403 | customer login | Offer resend |
| `account_inactive` | 403 | logins | Deactivated |
| `not_found` | 404 | staff get/update, me | |
| `mylesen_not_found` | 404 | MyLesen lookup | No licence, or not in licence format |
| `email_already_registered` | 409 | register, staff create | |
| `staff_id_taken` | 409 | staff create | |
| `last_system_manager` | 409 | staff update | Can't remove the last active System Manager |
| `account_locked` | 423 | logins | Wait 15 minutes |
| `mylesen_unavailable` | 503 | MyLesen lookup | MyLesen down or timed out; enter details manually |
| `rate_limited` | 429 | endpoints marked RL | Wait a minute |

A `401` or `403` problem **without a `code`** comes from the authorisation layer. `401` means no or expired access token (refresh, then retry). `403` means either the role is wrong or a password change is pending (check `mustChangePassword`).

---

## 9. Shared vocabulary (from the frontend handover; used from B3 onwards)

**Request lifecycle — display steps** shown by every Status screen:
`Request Received` → `Awaiting Payment` → `Test Item Received` → `Awaiting Testing Queue` → `Testing in Progress` → `Report Issued` (+ `Cancel`, staff only).
The backend has finer internal statuses that map onto these; the mapping will be added here in B4. ⚠ The order of payment vs. sample receipt is still to be confirmed by BKPT.

**Reference number formats** (current mock data; ⚠ to be confirmed with UKA before B3):

| Reference | Example |
|---|---|
| Inquiry | `INQ-MRB-2026-0142` |
| Quotation | `G-TACR/MAAS/2026/098` |
| Registration / test item | `LGM2026-REQ001` |
| Report / certificate | `AGR/RF/2607/0424-0426` |
| Invoice | `INV-LGM-2026-00412` vs `RIV2601756` ⚠ two formats — pick one |
| Test report | `TR-GTACR-2026-0891` |
| Amendment | `AMD-2026-019` |

---

## 10. Frontend to-do for B1 (switching auth from mock to live)

✅ **Done in `feat/frontend-auth`** (all items below). Shared code lives in `frontend/projects/shared-ui` (`AuthService`, `limsAuthInterceptor`, `authGuard`/`guestGuard`/`signedInGuard`, `StaffLogin`, `ChangePassword`); each portal sets its API origin in `src/environments/environment.ts`.

1. `shared-ui`: `apiBaseUrl` config, an auth service (token storage per §3.1, refresh, logout), an HTTP interceptor (Bearer header, `X-Tunnel-Skip-AntiPhishing-Page`, 401 → refresh → retry), route guards by role and `mustChangePassword`, a `ProblemDetails` → form-error helper using `errors` keys.
2. **user-portal register:** send the fields in §5; map `errors.*` onto the form; align the client password rule with §3.5; wire *Search by MyLesen ID* to the MyLesen endpoint; after `201`, show "check your email".
3. **user-portal login:** remove the *Continue with MyLesen Account* button (D10); send `recaptchaToken`; handle `?emailVerified=true|false`; handle the error table in §5 (resend-verification button for `email_not_verified`).
4. **forgot-password:** call the endpoint; neutral success message (§5).
5. **New: change-password screen** in all three portals (§3.4).
6. **admin-portal / lab-portal login:** `POST /auth/staff/login` with `login` = *Staff ID / Email*; check roles for the portal.
7. Header user ID and logout in all portal layouts (`GET /auth/me`, `POST /auth/logout`).

---

## 11. Decisions and deviations from the URS

| # | Topic | Decision | Why / status |
|---|---|---|---|
| D1 | Database | **SQL Server**; LocalDB for development | Decided by the team (2026-12-07) |
| D2 | Dev hosting | API runs locally and is shared through **Microsoft Dev Tunnels** | Decided by the team (2026-12-07) |
| D3 | Customer password | Customer **chooses** the password at registration; email ownership is proven by a verification link | ✅ Confirmed 2026-12-07. Replaces URS 4.1.1 "user ID and password are emailed" |
| D4 | User ID | Customer email is both the **user ID and the user name**, unique across all accounts (case-insensitive). Staff user ID = staff ID (or email) | ✅ Confirmed 2026-12-07. No separate customer user ID (replaces URS 4.1.2). A second registration with the same email returns `409 email_already_registered` |
| D5 | Forgot password | Temporary password emailed (URS 4.1.2), valid 30 min, old password keeps working until it is used, change forced | Prevents others from locking a customer out |
| D6 | CAPTCHA | Customer login only, as in the UI. Register, forgot-password and MyLesen are rate-limited instead | Revisit if spam registrations appear |
| D7 | MyLesen lookup | Used **only on the register form**, so a customer can register under their company: the MyLesen ID pre-fills the company details. Anonymous and rate-limited. Backed by the real LGM MyLesen API, which returns company name + one-line address only | ✅ Purpose confirmed 2026-12-07. ✅ Real integration 2026-12-17: company fields only, rate limiting kept so guessing numbers can't scrape company records |
| D8 | Staff accounts | Created by a System Manager; must use an `@lgm.gov.my` email | URS 4.1. SSO with LGM Microsoft 365 can replace staff passwords later without changing the portal contract (still JWT) |
| D9 | Refresh tokens | Returned in the JSON body (not cookies) | Cookies don't work reliably across `localhost` portals and a tunnel domain. Revisit for production if API and portals share a domain |
| D10 | MyLesen login | **No login with MyLesen.** Customers always sign in with email + password (§5) | ✅ Confirmed 2026-12-07. The "Continue with MyLesen Account" button on the user-portal login page must be removed |

---

## 12. Change log

| Date | PR / branch | Change |
|---|---|---|
| 2026-12-07 | `chore/backend-foundation` ([#2](https://github.com/UTM-LGM/LIMS/pull/2)) | B0: `GET /health`, `GET /api/v1/units`, ProblemDetails errors, CORS for 4200–4202, OpenAPI |
| 2026-12-07 | `feat/auth` | B1: all `/api/v1/auth/*` endpoints, `/api/v1/admin/staff`, `/api/v1/mylesen/{id}` (stub), roles, JWT + refresh tokens, rate limiting, dev seed, Dev Tunnels support. This contract created |
| 2026-12-07 | `chore/confirm-auth-decisions` | Confirmed D3, D4 and D7 (purpose); added D10 (no MyLesen login). No endpoint changes |
| 2026-12-07 | `feat/frontend-auth` | Frontend: all three portals use the live auth endpoints (§10 done). No endpoint changes |
| 2026-12-17 | `feat/mylesen-integration` | **Breaking:** `GET /api/v1/mylesen/{licenceNo}` now calls the real MyLesen API. `MyLesenRecord` lost `firstName`, `lastName`, `email`, `dialCode`, `contactNumber`; gained `fullAddress`. Licence numbers with `/` accepted. New `503 mylesen_unavailable` |
| 2026-12-18 | `feat/frontend-mylesen-lookup` | Frontend: user-portal `/register` uses the real MyLesen lookup and sends `myLesenId` on register. Note for backend: `/mylesen/U%2F06%2F12750` answers with a 307 redirect that has no CORS headers, so the portal sends the slashes unencoded. No endpoint changes |
