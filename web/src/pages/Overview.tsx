import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  ArrowUpRight,
  CircleDollarSign,
  CloudUpload,
  FileStack,
  Gavel,
  LayoutDashboard,
  PackageOpen,
  Wand2,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { BarList, StatTile } from "../components/charts";
import { PageHeader } from "../components/Layout";
import { Card, EmptyState, InfoTip, LinkButton, LiveDot, Pill, Segmented, Skeleton, StatusPill, Tooltip } from "../components/ui";
import { api } from "../lib/api";
import { ago, cn, humanize, rupeesCompact, toNumber, usd } from "../lib/format";
import { ATTENTION, issuePill, PACK_STATUS, PRIORITIES } from "../lib/status";
import type { PackStatus } from "../lib/types";

const WINDOWS = [
  { value: "24", label: "24h" },
  { value: "168", label: "7d" },
  { value: "720", label: "30d" },
] as const;

type Window = (typeof WINDOWS)[number]["value"];

function agentLabel(name: string) {
  const [head, ...rest] = name.split("_");
  return rest.length && head === "extractor" ? `Extractor · ${rest.join(" ")}` : humanize(name);
}

export function Overview() {
  const [hours, setHours] = useState<Window>("720");
  const stats = useQuery({ queryKey: ["stats", Number(hours)], queryFn: () => api.stats(Number(hours)), refetchInterval: 30_000 });
  const batches = useQuery({ queryKey: ["batches"], queryFn: api.batches, refetchInterval: 15_000 });
  const attentionPacks = useQuery({ queryKey: ["packs", ATTENTION], queryFn: () => api.packs(ATTENTION), refetchInterval: 15_000 });

  const s = stats.data;
  const attentionCount = attentionPacks.data?.length;
  const recentBatches = (batches.data ?? []).slice(0, 6);
  const queueRows = (attentionPacks.data ?? []).slice(0, 6);

  const packBars = s
    ? (Object.entries(s.packs) as [PackStatus, number][])
        .filter(([, v]) => v > 0)
        .sort((a, b) => b[1] - a[1])
        .map(([k, v]) => ({ key: k, label: PACK_STATUS[k]?.label ?? humanize(k), value: v, color: PACK_STATUS[k]?.color }))
    : [];

  const costBars = s
    ? Object.entries(s.cost_by_agent_usd)
        .map(([k, v]) => ({ key: k, label: agentLabel(k), value: toNumber(v) ?? 0 }))
        .filter((x) => x.value > 0)
        .sort((a, b) => b.value - a.value)
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        icon={LayoutDashboard}
        title="Accounts Payable Overview"
        description="Live batch throughput, 3-way match automation, and shipments awaiting review."
        actions={
          <>
            <Segmented<Window> ariaLabel="Time window" options={[...WINDOWS]} value={hours} onChange={setHours} size="sm" />
            <LinkButton to="/upload" icon={CloudUpload} size="sm">
              Upload batch
            </LinkButton>
            <LinkButton to="/review" variant="ghost" icon={Gavel} size="sm">
              Review queue
              {!!attentionCount && (
                <span className="ml-0.5 rounded bg-amber-500 px-1.5 py-0.5 text-[11px] font-bold text-slate-900">
                  {attentionCount}
                </span>
              )}
            </LinkButton>
          </>
        }
      />

      {/* Row 1: KPI tiles */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Automation rate"
          value={s ? s.automation_rate * 100 : undefined}
          format={(n) => `${Math.round(n)}%`}
          hint="Auto-approved without manual review"
          tooltip="Percentage of shipment packs cleared automatically by deterministic PO/GRN/Invoice rules."
          icon={Wand2}
          to="/monitoring"
        />
        <StatTile
          label="Documents read"
          value={s?.documents_extracted}
          hint={s?.documents_failed ? `${s.documents_failed} failed in window` : "Extracted across all formats"}
          tooltip="Total PDFs, scans, spreadsheets, and GST JSON documents processed in this window."
          icon={FileStack}
          to="/batches"
        />
        <StatTile
          label="AI spend"
          display={s ? usd(s.llm_cost_usd) : undefined}
          hint={s ? `${usd(s.cost_per_document_usd)} avg per document` : "Tracked in cost ledger"}
          tooltip="Total LLM API cost across Vision OCR, extraction, and exception investigation."
          icon={CircleDollarSign}
          to="/monitoring"
        />
        <StatTile
          label="Awaiting approval"
          value={attentionCount}
          hint="Packs held for reviewer sign-off"
          tooltip="Shipments with price/qty mismatches or agent proposals waiting for AP Executive or Finance Manager approval."
          icon={Gavel}
          to="/review"
        />
      </section>

      {/* Row 2: Live Breakdown Charts */}
      <section className="grid gap-6 lg:grid-cols-2">
        <Card
          title={
            <span className="flex items-center gap-1.5">
              Shipment status breakdown
              <InfoTip content="Distribution of all shipment packs by current lifecycle status in the selected time window." />
            </span>
          }
          subtitle="Current pack states"
          icon={PackageOpen}
          action={
            <Link to="/review" className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400">
              View all
            </Link>
          }
        >
          {stats.isLoading ? (
            <Skeleton className="h-44" />
          ) : (
            <BarList items={packBars} emptyText="No shipment packs processed in this window yet." />
          )}
        </Card>

        <Card
          title={
            <span className="flex items-center gap-1.5">
              AI spend by agent
              <InfoTip content="Exact USD cost per agent recorded by CostLedgerMiddleware." />
            </span>
          }
          subtitle="Cost breakdown in USD"
          icon={CircleDollarSign}
          action={
            <Link to="/monitoring" className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400">
              Monitoring
            </Link>
          }
        >
          {stats.isLoading ? (
            <Skeleton className="h-44" />
          ) : (
            <BarList
              items={costBars}
              color="#059669"
              format={(n) => `$${n.toFixed(4)}`}
              emptyText="No paid model calls in this window."
            />
          )}
        </Card>
      </section>

      {/* Row 3: Live Activity Tables */}
      <section className="grid gap-6 lg:grid-cols-2">
        <Card
          title="Recent batches"
          subtitle="Latest document uploads"
          icon={Activity}
          action={
            <Link to="/batches" className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400">
              All batches
            </Link>
          }
        >
          {batches.isLoading ? (
            <Skeleton className="h-52" />
          ) : !recentBatches.length ? (
            <EmptyState icon={CloudUpload} title="No batches uploaded">
              Upload supplier documents to start processing.
            </EmptyState>
          ) : (
            <ul className="divide-y divide-line">
              {recentBatches.map((b) => {
                const prio = PRIORITIES[b.priority];
                const live = b.status !== "grouped";
                return (
                  <li key={b.id}>
                    <Link
                      to={`/batches/${b.id}`}
                      className="flex items-center justify-between gap-3 py-2.5 transition-colors hover:bg-sunk/70 -mx-2 px-2 rounded-md"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium text-ink">{b.name}</span>
                          {live && (
                            <Tooltip content="Workers are currently processing this batch">
                              <span>
                                <LiveDot color="#059669" />
                              </span>
                            </Tooltip>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-ink-3">
                          {b.created_by} · {ago(b.created_at)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Pill icon={prio.icon} className={cn(prio.pill, "px-2 py-0.5 text-[11px]")}>
                          {prio.label}
                        </Pill>
                        <ArrowUpRight className="size-4 text-ink-3" />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card
          title="Needs attention"
          subtitle="Shipments waiting for approval or review"
          icon={Gavel}
          action={
            <Link to="/review" className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400">
              Open queue
            </Link>
          }
        >
          {attentionPacks.isLoading ? (
            <Skeleton className="h-52" />
          ) : !queueRows.length ? (
            <EmptyState icon={Gavel} title="Queue is clear">
              No shipments are waiting for review right now.
            </EmptyState>
          ) : (
            <ul className="divide-y divide-line">
              {queueRows.map((p) => (
                <li key={p.id}>
                  <Link
                    to={`/review/${p.id}`}
                    className="flex items-center justify-between gap-3 py-2.5 transition-colors hover:bg-sunk/70 -mx-2 px-2 rounded-md"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-ink">{p.po_number ?? "No PO"}</span>
                        <StatusPill status={p.status} />
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {p.issue_codes.slice(0, 2).map((code) => (
                          <Tooltip key={code} content={p.finding || humanize(code)}>
                            <span>
                              <Pill className={cn(issuePill(code), "text-[11px]")}>{humanize(code)}</Pill>
                            </span>
                          </Tooltip>
                        ))}
                        {p.issue_codes.length > 2 && (
                          <span className="text-[11px] text-ink-3">+{p.issue_codes.length - 2} more</span>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 text-right">
                      <div>
                        <p className="text-sm font-semibold text-ink tabular">{rupeesCompact(p.payable_amount)}</p>
                        <p className="text-[11px] text-ink-3 tabular">billed {rupeesCompact(p.invoice_total)}</p>
                      </div>
                      <ArrowUpRight className="size-4 text-ink-3" />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>
    </div>
  );
}
