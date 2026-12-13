#!/usr/bin/env bash
set -euo pipefail

kubectl -n crossexam exec deploy/crossexam-api -- entrypoint python -c "
from sqlalchemy import text
from app.db.session import session_scope
with session_scope() as s:
    s.execute(text('TRUNCATE batches, documents, extractions, shipment_packs, pack_documents, pending_actions, review_actions, resolutions, email_outbox, export_records, llm_cache, llm_calls, eval_runs RESTART IDENTITY CASCADE'))
"
echo "Live GKE pipeline tables reset!"
