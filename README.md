# LIMS (Laboratory Information Management System)

Sistem pengurusan makmal (LIMS) berasaskan arkitektur Monorepo yang menggabungkan **.NET 9 Web API** dan **Angular 22 Multi-Project Workspace**.

## Prasyarat Perisian (Tech Stack)
Pastikan persekitaran pembangunan tempatan mempunyai versi perisian yang serasi:
- **Node.js:** `v24.x` (LTS)
- **Angular CLI:** `v22.x`
- **.NET SDK:** `9.0.x`
- **Git:** `v2.x`

## Struktur Projek
```text
LIMS/
├── backend/                  # .NET 9 Web API (LIMS.API)
├── docs/sharedContract.md    # Kontrak API: endpoint, model, kod ralat (rujukan frontend & backend)
├── frontend/                 # Angular 22 Workspace
│   └── projects/
│       ├── user-portal/      # Portal utama pengguna makmal
│       ├── admin-portal/     # Portal pentadbiran & konfigurasi sistem
│       └── shared-ui/        # Komponen, model, dan servis guna sama
├── CONTRIBUTING.md           # Panduan Git Workflow & SOP pasukan
└── README.md                 # Dokumentasi utama projek
```

---

## First-Time Setup (Selepas `git clone`)

Selepas melakukan `git clone <repo-url>`, jalankan pemasangan pakej berikut di komputer masing-masing:

**1. Backend (.NET 9)**
```powershell
cd backend
dotnet restore
dotnet tool restore
dotnet ef database update -p src/LIMS.Infrastructure -s src/LIMS.API
```
Pangkalan data pembangunan menggunakan SQL Server LocalDB (`(localdb)\MSSQLLocalDB`, pangkalan data `LIMS_Dev`), seperti dalam `src/LIMS.API/appsettings.Development.json`.

**2. Frontend (Angular 22)**
```powershell
cd frontend
npm install
```

---

## Cara Run Projek (Local Development)

Jalankan ketiga-tiga servis secara serentak menggunakan terminal berasingan:

* **Terminal 1 — Backend API:**
  ```powershell
  cd backend
  dotnet run --project src/LIMS.API
  ```
  API: `http://localhost:5189` · Health: `/health` · OpenAPI: `/openapi/v1.json` · Ujian: `dotnet test` (dalam `backend`)

  Dalam mod Development, API akan:
  - menjalankan *migration* secara automatik dan mencipta akaun System Manager `sysadmin@lgm.gov.my` pada kali pertama;
  - **tidak** menghantar emel sebenar. Semua emel (pautan pengesahan, kata laluan sementara) disimpan sebagai fail `.eml` dalam `backend/src/LIMS.API/App_Data/dev-mail/`.

  Untuk berkongsi API dengan pasukan frontend melalui **Dev Tunnels**, lihat [docs/sharedContract.md §1.1](docs/sharedContract.md#11-running-the-api-through-dev-tunnels-backend-developer).

* **Terminal 4 — Lab Portal (`http://localhost:4202`):**
  ```powershell
  cd frontend
  ng serve lab-portal --port 4202
  ```

* **Terminal 2 — User Portal (`http://localhost:4200`):**
  ```powershell
  cd frontend
  ng serve user-portal --port 4200
  ```

* **Terminal 3 — Admin Portal (`http://localhost:4201`):**
  ```powershell
  cd frontend
  ng serve admin-portal --port 4201
  ```

**Sambungan portal ke API:** setiap portal membaca alamat API daripada `frontend/projects/<portal>/src/environments/environment.ts` (lalai `http://localhost:5189`). Jika API dijalankan di komputer rakan melalui Dev Tunnels, tukar `apiBaseUrl` kepada URL tunnel tersebut (jangan *commit* URL peribadi). Kod log masuk, token dan *guard* dikongsi dalam `shared-ui`.

---

## Panduan Kolaborasi
Sila rujuk fail [CONTRIBUTING.md](./CONTRIBUTING.md) untuk peraturan *branching*, format *commit*, dan proses *Pull Request*.