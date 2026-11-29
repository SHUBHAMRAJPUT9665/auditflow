# AuditFlow — AI Shipment Reconciliation & Approval

An asynchronous, AI-assisted accounts payable and supply-chain document reconciliation system. It ingests multi-format shipment paperwork, extracts structured fields, performs deterministic 3-way matching against Purchase Orders and Goods Receipts, generates plain-English findings via a Supervisor Agent, and enforces a role-based human approval gate backed by PostgreSQL.

---

## How It Works

```mermaid
flowchart TD
    U["Upload Papers<br/>(POST /batches)"] --> R["Redis + Celery<br/>worker-reader"]
    R --> EX["Read, Split, Extract & Validate<br/>(Postgres: documents, extractions)"]
    EX --> M["Deterministic 3-Way Match<br/>(PO ↔ GRN ↔ Invoice)"]
    M --> D{"auto_approve?"}
    D -- yes --> AA["Status: auto_approved<br/>(no agent call)"]
    D -- no --> AG["Supervisor Agent<br/>(Gemini plain-English summary)"]
    AG --> W["Status: awaiting_approval"]
    W --> G{"Role vs. Payable Amount"}
    G -- "ap_executive &gt; ₹500,000" --> F["403 Forbidden"]
    G -- "finance_manager (any amount)<br/>or ap_executive &le; ₹500,000" --> OK["Approved / Rejected<br/>(review_actions audit row)"]
```

---

## Key Features

- **Multi-Format Ingestion**: Supports digital PDFs, scanned PDFs, images, spreadsheets (`.xlsx`/`.csv`), and government JSON (`e-invoice` / `e-way bill`).
- **Async Background Pipeline**: FastAPI commits uploaded files to PostgreSQL and immediately enqueues processing onto **Redis + Celery** (`worker-reader` and `worker-agent` pools).
- **Bundle Splitting & Deduplication**: SHA-256 file fingerprinting prevents duplicate ingestion; multi-document PDF bundles split into parent/child `Document` rows.
- **Deterministic 3-Way Matching**: Plain-Python `Decimal` rules compare billed SKUs, prices, quantities, GST rates, packing lists, lorry receipts, e-way bills, and quality certificates against POs and GRNs.
- **Supervisor Agent (`ladder/step6/supervisor.py`)**: Uses Gemini (`SupervisorDecision` structured output) to turn match-engine issues into actionable, plain-English summaries for finance reviewers. **Code always has the last word**—the agent can escalate a route to be stricter (`stricter_route`), never loosen it.
- **Role-Based Approval Gate (`POST /shipments/{id}/decide`)**: Enforces `manager_approval_threshold_inr` (`₹500,000`). An `ap_executive` is blocked (`403 Forbidden`) above the threshold, while a `finance_manager` can approve any amount. All decisions are recorded in `review_actions`.

---

## Tech Stack & Ports

| Service | Purpose | Host Port |
|---|---|---|
| **FastAPI + Web UI** | Upload, batch/shipment views & approval screen | `8012` |
| **PostgreSQL 16** | Persistent storage (`batches`, `documents`, `extractions`, `shipment_packs`, `review_actions`) | `5435` |
| **Redis 7** | Celery message broker (`reader.*` and `agent.*` priority queues) | `6381` |
| **Celery Workers** | `worker-reader` (OCR/extraction) & `worker-agent` (matching & supervisor) | — |

---

## Requirements

- **Docker** (Docker Desktop or Docker Engine) running
- A **Gemini API key** in `.env` (`GOOGLE_API_KEY=...`; copy `.env.example` via `make setup` if needed)

---

## Run It

```bash
make up      # Build and start Postgres (5435), Redis (6381), API/UI (8012), and Celery workers
make demo    # Upload the demo shipments (PO-40002 and PO-40010) through the API
```

Open **`http://localhost:8012`** in your browser to view batches, inspect shipment findings, and approve or reject flagged shipments.

### Expected Demo Output

- **`PO-40010`**: Clean shipment → `status: "auto_approved"`, `route: "auto_approve"` (skips the Supervisor Agent).
- **`PO-40002`**: Price mismatch (`SKU-2201` billed ₹3,306.77 vs PO ₹3,100.00) → `status: "awaiting_approval"`, `payable_amount: "678300.00"`, `debit_note_amount: "21710.85"`, with the Supervisor Agent's plain-English summary.

### Test the Approval Gate via `curl`

```bash
# Below-manager role trying to approve ₹678,300.00 (> ₹500,000) -> 403 Forbidden
curl -X POST "http://localhost:8012/shipments/<shipment_id>/decide?decision=approve&actor=priya&role=ap_executive"

# Finance Manager approving the same shipment -> 200 OK
curl -X POST "http://localhost:8012/shipments/<shipment_id>/decide?decision=approve&actor=lena&role=finance_manager"
```

Stop or reset the stack anytime:

```bash
make down    # Stop all containers
make reset   # Stop all containers and delete the database volume
```

---

## Further Details

For a file-by-file technical walkthrough, database table reference, and agent design notes, see [STEP.md](STEP.md).
