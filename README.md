# SmartLogi SDMS — Frontend

A responsive delivery management interface for the SmartLogi REST API. It manages Moroccan parcel deliveries and integrates the customer-support LLM through the existing FastAPI chatbot module. No training, model files, Python runtime, or local Node.js installation is required by the frontend.

## 1. Run on Windows with Docker Desktop

The frontend and backend are separate Git repositories. Keep them as siblings:

```text
YouCode/
├── smartlogi-sdms/              # Existing FastAPI, PostgreSQL, vLLM
├── smart-support-ai/            # Trained LLM model (as used by backend)
└── smartlogi-sdms-frontend/     # This repository
```

If replacing the earlier frontend starter, first commit or back up your local changes. Extract this archive to a temporary directory, then copy the contents of its inner **smartlogi-sdms-frontend** folder into your existing frontend project. Preserve your existing **.git** and **.env**. The archive does not contain either, so your Git history stays intact. Delete old starter-only files if present (notably `src/pages/HomePage.tsx`); leaving that unused file is harmless if it still compiles. Do not delete the backend database volumes or model.

Start the backend first using its existing Compose configuration:

```powershell
cd ..\smartlogi-sdms
docker compose up -d
docker compose ps
```

If you only need logistics and not the chatbot, you can initially start `db` and `api` instead if the backend Compose dependency configuration permits it. The chatbot needs the vLLM service.

Confirm the API is available: http://localhost:8000/docs . The backend must already have its Alembic migrations applied. Do not create a second database.

Use this command to verify the backend's network:

```powershell
docker inspect smartlogi-api --format '{{range $name, $net := .NetworkSettings.Networks}}{{$name}} {{end}}'
```

The default network expected by this frontend is `smartlogi-sdms_smartlogi-network`, as shown by the previous backend deployment. The API service DNS name is `api`. If the actual network is different, update `SMARTLOGI_NETWORK` in the frontend's .env. The external network must exist before starting the frontend.

Then:

```powershell
cd ..\smartlogi-sdms-frontend
if (!(Test-Path .env)) { Copy-Item .env.example .env }
docker compose up -d --build
docker compose logs -f frontend
```

Wait until Vite reports it is ready. Press Ctrl+C to leave the logs (this does not stop the container).

Open **http://localhost:5173**.

The frontend uses a development container with bind-mounted source and a named node_modules volume. It installs locked dependencies with npm ci on startup. Changes to source are reflected with hot reload. Port 5173 is bound to localhost only. For deployment outside the laptop, use a production static server / reverse proxy with access control rather than exposing Vite.

### Check the connection

```powershell
docker compose exec frontend npm run check:api
```

This read-only smoke check checks OpenAPI, expected endpoints, GET list responses and chatbot health. It does not create/delete records, upload files or generate model responses.

### Configuration

| Variable | Default | Purpose |
|---|---|---|
| VITE_API_BASE_URL | /api/v1 | Prefix from your FastAPI API |
| SMARTLOGI_NETWORK | smartlogi-sdms_smartlogi-network | Existing backend Compose network |
| API_TARGET | http://api:8000 | Internal FastAPI address |

The frontend's browser requests use the same origin (localhost:5173). Vite forwards /api, /health, /openapi.json and documentation links to FastAPI. This avoids adding CORS settings to the backend and avoids sending vLLM keys to the browser. If you change the API prefix away from /api, update the proxy in vite.config.ts too. Never put secrets in VITE_ variables.

## 2. Application pages

| Page | Functions |
|---|---|
| Overview | Live totals, status breakdown, delivery completion, recent records and refresh |
| Parcels | List, supported search, filters, sort, pagination, create, view, edit, assign, status change, upload proof, history |
| Senders | Create, list, view, edit and delete sender records |
| Recipients | Create, list, view, edit and delete recipient records |
| Couriers | Manage couriers, zones and availability |
| Delivery zones | Manage delivery coverage and active flags |
| Tracking | Real lookup by tracking number and delivery timeline |
| AI assistant | General support with the existing fine-tuned model, conversation history, clear chat |
| API documentation | Link to backend Swagger |

A management operation is available when the backend advertises the corresponding operation. Parcel deletion is not offered unless a DELETE route exists. Use the dedicated status operation for cancellation. The backend remains responsible for enforcing valid transitions, proof of delivery and zone-compatible assignment; the frontend surfaces its exact validation errors. Uploading a proof alone does not mark the parcel as delivered.

## 3. The 13 development steps

### Step 1 — Docker, dependencies and configuration
**What this gives us:** a reproducible environment without needing Node/npm on Windows.
**What we did:** configured Node 22, Docker Compose, Vite, React 19, TypeScript, Tailwind CSS 4, ESLint, Vitest 5.1.2 and a lockfile; connected the frontend container to the existing backend network.
**Summary:** one command starts a local frontend.

### Step 2 — Design system
**What this gives us:** consistent appearance and reusable components.
**What we did:** defined enterprise blue/navy colors, readable typography, status badges, buttons, cards, modal dialogs, empty/loading/error states and form styling. Lucide icons replace emojis.
**Summary:** shared UI primitives live in src/components/ui and global styles in src/index.css.

### Step 3 — Layout and navigation
**What this gives us:** structured, responsive access to all business pages.
**What we did:** created a sidebar, mobile drawer, header with backend health indicator, and React Router routes. Unknown routes show a useful not-found page.
**Summary:** the application layout is independent from business features.

### Step 4 — API client and integration
**What this gives us:** reliable communication with the existing backend.
**What we did:** built a common fetch client with timeout/error handling, same-origin proxy, React Query caching and cache invalidation after mutations. The application reads /openapi.json to discover exact request forms, validation metadata, filter options, enum values and resource operations rather than inventing field names.
**Summary:** a thin UI that consumes FastAPI without duplicating business rules.

### Step 5 — Dashboard
**What this gives us:** operational visibility.
**What we did:** implemented real-data statistics, status chart using Recharts, delivery completion, zone total and latest loaded parcel records. No fake business counts enter the application.
**Summary:** dashboard figures reflect the API; status calculations are bounded to the first 1,000 loaded records and the sample is labeled if incomplete.

### Step 6 — Parcel management
**What this gives us:** a complete operator workflow for shipments.
**What we did:** built a parcel list with pagination, supported search/sort/filter fields, creation and detail dialogs, edit, courier assignment and status operations. The assignment dialog can fetch available couriers for the parcel's zone. Proof uploads use the backend's multipart schema and expose the returned reference.
**Summary:** FastAPI controls the lifecycle; the UI sends the relevant requests. If a proof response uses an unfamiliar reference field, copy the reference shown into the status form.

### Step 7 — Sender and recipient management
**What this gives us:** an organized customer/address book.
**What we did:** reused the management page and schema-driven forms for clients-expediteurs and destinataires, including confirmation before DELETE and validation messages.
**Summary:** the frontend handles both paginated and legacy array list responses. The earlier recipient router had two GET handlers for the same route, so its runtime may ignore server search/sort parameters. If it returns plain arrays, the frontend labels this limitation and filters loaded rows; resolve duplicate handlers in the backend for full server filtering.

### Step 8 — Courier and zone management
**What this gives us:** visibility over staffing and geography.
**What we did:** added courier and zone record management, relationship selectors, status/boolean badges and availability lookup when advertised.
**Summary:** operators create zones before assigning couriers and parcels to them. Backend constraints protect relationships. Relationship pickers load up to 1,000 records.

### Step 9 — Tracking and history
**What this gives us:** real parcel visibility.
**What we did:** implemented lookup via /colis/tracking/{numero_suivi}, detail fields and a delivery-event timeline using the parcel history endpoint.
**Summary:** users get actual stored tracking events, not a model's guess.

### Step 10 — AI support chatbot
**What this gives us:** a customer support interface for the previously trained LLM.
**What we did:** called POST /chatbot/chat with message and recent history, displayed replies/model name, added a health check, loading and error states, and preserved recent conversation in browser-tab sessionStorage. Users can clear history. The model is served by the existing backend's vLLM service; the frontend never loads weights or calls the inference server directly.
**Summary:** AI answers general support questions, while real tracking uses the dedicated API. Model output is rendered as plain text and may be inaccurate or contain training placeholders. The UI limits the history sent to keep inference manageable on CPU.

### Step 11 — Responsive design and UX
**What this gives us:** practical desktop and smaller-screen usage.
**What we did:** responsive grid, collapsible sidebar, horizontal scrolling tables, form labels, keyboard-visible focus, mobile form layouts, responsive charts and clear feedback.
**Summary:** the application works as a cohesive management interface. Full accessibility certification and device coverage are not claimed.

### Step 12 — Tests and error handling
**What this gives us:** confidence in UI behavior before live integration.
**What we did:** automated schema conversion, pagination and mocked frontend workflows for parcel creation, assignment, status update with proof, lookup, and chat history. The test fixture is synthetic and is only imported by tests. Backend errors are surfaced rather than replaced with dummy success data.
**Summary:** run build, lint, unit/interaction tests, audit and the separate read-only API smoke check.

### Step 13 — Documentation and delivery
**What this gives us:** an understandable, maintainable project.
**What we did:** documented installation, navigation, architecture, API integration, tests, limitations, Docker networking and Git commands.
**Summary:** extract, start backend, start frontend, run checks, then commit.

## 4. Architecture and structure

```mermaid
flowchart LR
 Browser["React UI"] --> Router["React Router / feature pages"]
 Router --> Query["TanStack Query and API client"]
 Query --> Proxy["Vite same-origin proxy"]
 Proxy --> API["FastAPI REST API"]
 API --> DB["PostgreSQL"]
 API --> Chat["Chatbot module via httpx"]
 Chat --> VLLM["vLLM / fine-tuned support model"]
```

```text
src/
  components/
    ui/index.tsx        shared visual components
    Layout.tsx          sidebar, header, responsive navigation
    SchemaForm.tsx      forms from OpenAPI schema + proof upload
    RecordTable.tsx     reusable tables
    ParcelDetails.tsx   details and history timeline
  features/
    ResourcePage.tsx    shared CRUD and parcel operations
  lib/
    api.ts              HTTP, contract/schema and pagination utilities
    forms.ts            form serialization
    hooks.ts            shared React Query hooks
    resources.ts        resource metadata, labels and list parameters
  pages/
    DashboardPage.tsx
    TrackingPage.tsx
    ChatPage.tsx
  test/                 synthetic fixture and test setup
  App.tsx               application routes and query provider
  App.test.tsx          automated tests
  index.css             design tokens and responsive styles
scripts/check-api.mjs   live API smoke check (read-only)
Dockerfile
docker-compose.yml
package.json
package-lock.json
.env.example
```

## 5. Tests and deployment verification

```powershell
docker compose exec frontend npm run build
docker compose exec frontend npm run lint
docker compose exec frontend npm run test
docker compose exec frontend npm audit
docker compose exec frontend npm run check:api
```

Manual test in Swagger and frontend:
1. Create a zone, sender, recipient and courier in the same zone.
2. Create a parcel with the corresponding IDs. Verify tracking number and initial history.
3. Assign the available courier. Try a wrong-zone courier only using test records; the backend should reject it.
4. Advance statuses according to the enum and business rules. Confirm history entries.
5. Before delivery, upload a permitted proof document and submit its returned reference with the delivery status. Verify the backend rejects delivery without proof.
6. Track the parcel in the Tracking page. Search/filter/paginate the parcel list.
7. Ask the chatbot a general delivery question, then a follow-up. Do not send private tracking/address information to the LLM unnecessarily.
8. Test with a smaller browser window, and verify validation failures and network error recovery.

## 6. Troubleshooting

| Problem | Solution |
|---|---|
| Network declared external but not found | Start backend first and check actual API network with docker inspect. |
| API unreachable / proxy 502 | Verify backend is running and API_TARGET points to its service on the same network. |
| Form fields unavailable | Open /openapi.json in FastAPI; the frontend needs a live contract. |
| 422/409 error | Fix the values indicated by FastAPI; do not bypass its validation. |
| Proof upload fails | Use permitted file type/size from backend; inspect returned validation details. |
| Chatbot slow / 503 / 504 | Start existing vLLM; wait for model loading; check backend logs and CPU memory. CPU generation can be slow. |
| Stale dependencies | docker compose restart frontend (npm ci runs at startup). |
| Vite port already in use | Stop the prior frontend container or use a different host-side port. |

## 7. Security, scope and limitations

This is a local development interface, not an authenticated production service. The original brief did not specify accounts/roles/authentication. Do not expose it or its unauthenticated backend publicly. Do not commit .env, node_modules, dist, private parcel information, or model weights. The model can hallucinate; tracking uses FastAPI directly. Browser-tab chat storage is local and clearable, not multi-user server persistence.

The complete implementation was checked against the conversation's established API routes and backend documentation, with live schema discovery at runtime. Automated tests use a simulated backend. Docker execution and the real user's backend, database and vLLM require the smoke check and manual acceptance tests above. No backend files were modified.

## 8. Git

From your existing frontend repository:

```powershell
git status
git add .
git commit -m "feat: complete SmartLogi delivery management frontend"
git push
```

To stop only the frontend:

```powershell
docker compose down
```
