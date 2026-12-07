# Frontend Summary — Backend Developer Reference

> State of `main` at commit `b839129` (2026-12-01). Source of requirements: *URS — Integrated Technical Services System (ITSS / SPTB), BKPT, LGM*.
> All screens below are **UI wireframes with hard-coded mock data**. No screen calls an API yet; this document lists what each screen expects so the backend can be designed to fit.

## 1. What changed in the frontend

| Commit | Scope |
|---|---|
| `424abae` | user-portal layout and public routes |
| `6a934ec` | Register, login (reCAPTCHA), forgot password |
| `25ea7ed` | Public pages + customer inquiry / test lookup |
| `1bb0c1b` | Customer quotation review/print, requisition form, payment, status, dashboard (URS 5.1–5.5) |
| `5980cba` | admin-portal app shell, login, layout |
| `57ca82b` | Admin inquiry, registration, sticker, invoice, payment, status, dashboard (URS 6.1–6.5) |
| `b839129` | New **lab-portal** app: service request, testing, report/certificate, status, dashboard (URS 7.1–7.5) |

Backend (`backend/Program.cs`) is still the .NET template — nothing has been built server-side.

## 2. Applications and routes

| App | Dev URL | Routes |
|---|---|---|
| `user-portal` (customer) | `ng serve user-portal --port 4200` | Public: `/`, `/about`, `/products`, `/contact`, `/register`, `/login`, `/forgot-password` · Portal: `/portal/inquiry`, `/portal/registration`, `/portal/payment`, `/portal/status`, `/portal/dashboard` |
| `admin-portal` (UKA / unit admin) | `ng serve admin-portal --port 4201` | `/login`, `/`, `/inquiry`, `/registration`, `/payment`, `/status`, `/dashboard` |
| `lab-portal` (operator / supervisor / signatory) | `ng serve lab-portal --port 4202` | `/login`, `/`, `/service-request`, `/testing`, `/report-certificate`, `/status`, `/dashboard` |

CORS will need to allow all three origins in development.

## 3. Authentication expected by the UI

| Portal | Fields | Notes |
|---|---|---|
| Customer register | firstName, lastName, email, country (ISO), dialCode, contactNumber, company, address lines, postcode, city, state | "Search by MyLesen ID" auto-fills the form (URS 4.1.1). Email verification required. User ID + password are emailed after registration. |
| Customer login | email/user ID, password, reCAPTCHA token, rememberMe | reCAPTCHA v2 (currently Google **test** site key). Token must be verified server-side. "Login with MyLesen" button exists. |
| Forgot password | email (URS also lists User ID) | System generates a new password and emails it. |
| Admin / Lab login | `@lgm.gov.my` email + password | Internal staff only. |

Roles needed: `Customer`, `Admin` (per service unit), `Operator`, `Supervisor`, `Signatory/Manager`, `SystemManager`. Overseas vs Malaysian customer must be known at login (drives currency and handling charge).

## 4. Shared lifecycle status

Used by all three Status screens (customer screen omits `Cancel`):

```
Request Received → Awaiting Payment → Test Item Received → Awaiting Testing Queue → Testing in Progress → Report Issued
                                                                                                        ↘ Cancel
```

Badge colours: yellow = Awaiting Payment, blue = Testing in Progress, green = Report Issued. Status screens expect a `lastUpdated` timestamp and "live" refresh (consider SignalR or polling).

## 5. Data the screens use (candidate entities)

Field names below are the ones used in the TypeScript models today. They are duplicated per portal; once the API exists they should move to `shared-ui`.

**Test catalogue** — `id, parameter, testMethod, sampleType, chargeRM, chargeUSD`. Filtered by service tab (Testing & Calib., Product Cert, Proficiency Testing, Reference Material, Lab Inspectorate, Consultancy) and test item type. The full catalogue is URS section 3.1.3; the UI only has a few sample rows.

**Inquiry** — `inquiryNo, inquiryDate, registeredUserId, customerName, companyName, email, address, requestedScope, attachmentName, status ('Pending Review' | 'Quoted (In-Scope)' | 'Declined (Out of Scope)')`. Created when the customer picks "Others" / out-of-scope items.

**Quotation** — header `attn, email, telephone, addressLine1..4, useProfileAddress, termsAgreed`, `quotationNo`, `quotationDate`; lines `parameter, testMethod, chargeRM/chargeUSD or unitPriceRM, qty`. Overseas customers: USD + USD 25 handling charge line; Malaysian: RM, no handling charge. Needs print/PDF and "email quotation".

**Registration / requisition** — `referenceNo, company, contactPerson, email, date, refPoNo, telNo, hpNo, serviceUrgency ('URGENT'|'NORMAL'), testType ('PHYSICAL'|'CHEMICAL'|'CALIBRATION'), testParameterMethod, sampleDescription` + lot number, uploaded documents (Proof of Payment, PO, Borang UKA7), AWB number. Requisition PDF must embed a QR/barcode of the reference number.

**Admin registration** — company profile `company, address, email, attention, aging { less10, days11to20, days21to30, over30 }`; request lines `serviceParameter, testMethod, unitPrice, quantity, testItemDescription`; assigned laboratory, material/parameter, request category (Commercial / Research-MRB); actions Accept/Decline, Generate Invoice, Send Invoice, Acknowledge, Print Label (sticker), Update, Cancel.

**Invoice / payment** — `invoiceNo, labRefNo, testReportNo, invoiceDate, sstApplicable, items[] { testParameter, testMethod, quantity, unitPriceRM }`. SST 8% when applicable. Payment methods: LGM ePG or bank transfer (customer uploads proof, admin confirms).

**Admin payment monitoring** — `invoiceRef, invoiceDate, companyName, reportCertRefNo, registrationNo, laboratory, totalBillAmount, statusBilling ('Paid'|'Pending'), ageingStatus, paymentDate, defaultEmail`; new-payment queue with `distributed` flag; email log `timestamp, invoiceRef, recipient, actionType ('Payment Reminder'|'Resend Invoice')`. "Distribute" sets status to *Awaiting Testing Queue* and routes to the lab supervisor.

**Lab service request** — `registrationNo, reportCertRefNo, typeOfTesting, testItemDescription, dateDistributed, isExpressTerm, reviewDecision ('Accept'|'Reject'), remarks, assignedOperatorId`. Operator list: `id, name, competencyScope, availabilityStatus ('Available'|'On Leave (e-Cuti)'|'Outstation Claim (eKlaim)')`.

**Lab testing** — task `assignmentDate, startDate, completeDate, onHoldDate, serviceCancelled, remarks, attachmentName`, completed `dateCompleted, totalLeadTime, outcomeStatus ('Completed'|'Cancelled')`.

**Report / certificate** — `selectedTemplate, uploadedFiles[], generatedDraftReady, supervisorUpdated, digitalSignatureApplied, onHoldOrRejectionReason, finalSubmitted`. Three-step approval: operator → supervisor uploads/generates → signatory signs and releases. Final submit sets *Report Issued* and notifies customer and admin.

**Amendment request** — `requestId, reportNo, companyName, customerEmail, submittedDate, customerReason, adminReviewNote, decisionStatus ('Pending Review'|'Accepted (Re-Assigned to Supervisor)'|'Declined (Customer Notified)')`. URS requires superseded reports to be archived, not overwritten.

**Dashboard notifications** — `referenceNo, module, actionText, dueDate, smartButtonLabel, targetRoute`. Removed once the action is done. Lab dashboard also needs TAT rows (`elapsedDays, targetDays, isDelayed`) and analytics (`samplesProcessed, avgTatDays, efficiencyPct` by lab / operator / test type, date-range filter).

## 6. Reference number formats in the mock data

| Reference | Example | Generated at |
|---|---|---|
| Inquiry | `INQ-MRB-2026-0142` | Customer sends inquiry |
| Quotation | `G-TACR/MAAS/2026/098` | Quote generated |
| Registration / test item | `LGM2026-REQ001` | Customer registers test item |
| Report / certificate ref | `AGR/RF/2607/0424-0426` | Admin accepts registration |
| Invoice | `INV-LGM-2026-00412` (customer), `RIV2601756` (admin) | Admin generates invoice |
| Test report | `TR-GTACR-2026-0891` | Report issued |
| Amendment | `AMD-2026-019` | Customer requests amendment |

The two invoice formats differ between portals — confirm the official format with UKA before implementing.

## 7. Integrations the UI assumes (all simulated today)

MyLesen (registration lookup, SSO), LGM ePG (payment), e-Cuti / e-Klaim (operator availability), email + SMS notifications, PDF generation (quotation, requisition with QR, invoice, sticker label, reports with digital signature), file uploads (inquiry attachments, supporting documents, report files).

## 8. Not yet in the frontend

- System Manager utilities (manage parameters, staff logins, dropdown lists)
- Data export (CSV / Excel / PDF) and scheduled email reports
- Audit-trail viewer and superseded-report history
- Route guards, HTTP services, environment config (API base URL)
- Full test catalogue (URS 3.1.3)

## 9. Suggested backend starting order

1. Auth + roles (customer self-registration, staff login, reCAPTCHA verification), CORS for ports 4200–4202.
2. Test catalogue + pricing (RM/USD, handling charge, SST).
3. Inquiry → Quotation → Registration with reference-number generation and the lifecycle status.
4. Invoice + payment (ePG stub first), distribution to lab.
5. Lab workflow (assign, test, report approval) + file storage + audit trail.
6. Notifications, dashboards, TAT, exports.
