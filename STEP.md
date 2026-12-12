# AuditFlow — Step 6: Supervisor Agent & Role-Based Approval

This document explains the architecture, files, and database behavior for **Step 6**, which adds a **Supervisor Agent** for plain-English exception summaries and a **role-based human approval gate** on top of the asynchronous Redis/Celery pipeline.

---

## File Structure

| File | Responsibility |
|---|---|
| `app/agents/llm.py` | Model factory (`get_chat_model`) supporting tiered models (`small`, `mid`, `strong`, `vision`) and configurable providers (`gemini`, `vertex`, `openai`, `fake`). |
| `app/agents/context.py` | Per-run `AgentContext` carrying `agent`, `batch_id`, `document_id`, `pack_id`, flags, and `run_config()` metadata for LangSmith tracing. |
| `ladder/step6/supervisor.py` | Calls a Gemini agent (`tools=[]`) returning a structured `SupervisorDecision` (`route`, `summary`, `confidence`), plus `stricter_route()` to ensure code always has the last word. |
| `ladder/step6/match.py` | Groups extracted papers, runs `run_match()`, invokes `supervisor.investigate()` for non-`auto_approve` shipments, and persists `ShipmentPack` rows. |
| `ladder/step6/tasks.py` | Celery tasks: `read_one` (`reader.*` queues, handles bundle splitting via `parent_id`) and `finalize_batch_task` (`agent.*` queues). |
| `ladder/step6/api.py` | FastAPI endpoints including `POST /batches`, `GET /batches`, `GET /batches/{id}/shipments`, `GET /shipments`, and `POST /shipments/{id}/decide`. |
| `ladder/step6/web.py` | Single-page HTML/JS interface for uploading files, viewing batches/shipments, and approving or rejecting shipments by role. |

---

## How the Supervisor Agent Works

In `ladder/step6/match.py`, clean shipments (`result.route == "auto_approve"`) skip the agent completely and are saved directly as `PackStatus.auto_approved`.

For any shipment with issues (`result.route != "auto_approve"`), `finalize_batch()` calls `supervisor.investigate(...)`:

- **Inputs passed to the agent**: PO number, match-engine `route`, `issue_codes`, rule-engine `finding`, `invoice_total`, `payable_amount`, and `debit_note_amount`.
- **System prompt**: Instructs the model to explain the match engine's findings in plain language for an accounts payable reviewer without altering any numbers, and to treat document text strictly as data.
- **Output schema**: `SupervisorDecision` (`app/schemas.py`) containing `route`, `summary`, and `confidence`.

### Code Has the Last Word (`stricter_route`)

`supervisor.stricter_route(code_route, agent_route)` enforces:

```python
STRICTER = {"auto_approve": 0, "wait": 1, "human_review": 2, "investigate": 2}
```

The agent can escalate a shipment to a stricter route, but can **never** downgrade an issue-flagged shipment to `auto_approve`.

---

## Role-Based Approval Gate & Audit Trail

`POST /shipments/{shipment_id}/decide?decision=<approve|reject>&actor=<name>&role=<ap_executive|finance_manager>` enforces:

1. **Validates inputs**: `decision` must be `approve` or `reject`; `role` must be `ap_executive` or `finance_manager` (`400` otherwise).
2. **Checks state**: Shipment must exist (`404`) and be in `awaiting_approval` (`409` otherwise).
3. **Checks spending threshold**: Uses `settings.manager_approval_threshold_inr` (`500000` INR in `app/config.py`). If `decision == "approve"` and `payable_amount > 500000` with `role == "ap_executive"`, the API returns **`403 Forbidden`**.
4. **Persists audit log**: On success (`200 OK`), updates `shipment_packs.status` to `approved` or `rejected` and inserts an immutable row into `review_actions`:

```sql
SELECT ra.id, sp.po_number, ra.actor, ra.role, ra.action, ra.detail, ra.created_at
FROM review_actions ra
JOIN shipment_packs sp ON sp.id = ra.pack_id
ORDER BY ra.created_at DESC;
```

---

## Active Database Tables in Step 6

| Table | Role in Step 6 |
|---|---|
| `batches` | Tracks each upload batch (`processing` → `grouped`). |
| `documents` | Tracks uploaded files (with SHA-256 `file_hash` deduplication) and split bundle children (`parent_id`, `status = 'split'`). |
| `extractions` | Stores extracted JSON (`data`), `doc_type`, `confidence`, and `validation_issues` per document. |
| `shipment_packs` | Stores grouped shipments, match totals, `route`, `status`, and combined rule + agent `finding`. |
| `pack_documents` | Links each unique `document_id` to its `ShipmentPack`. |
| `review_actions` | Records every human `approve` / `reject` action, actor, role, and payable amount. |

---

## Known Limitations & Next Improvements

- **Refused (`403`) attempts**: Currently only successful `200 OK` decisions are logged in `review_actions`; failed authorization attempts are not audited yet.
- **Queue & worker observability**: There is no live dashboard yet for Redis queue depth, per-task latency, or worker health (planned for the observability step with Prometheus, Grafana, Flower, and LangSmith).
