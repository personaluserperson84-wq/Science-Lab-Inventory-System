import { useState, useRef } from "react";
import { useGetTransactions } from "@workspace/api-client-react";
import { format } from "date-fns";
import { Search, Filter, Printer, ArrowDownToLine, ArrowUpFromLine, Download, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

function getStatusBadge(type: string, status: string) {
  if (type === "BORROW") {
    if (status === "borrowed")
      return {
        label: "Borrowed",
        cls: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800",
      };
    if (status === "returned" || status === "returned_damaged")
      return {
        label: "Returned",
        cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400",
      };
    if (status === "lost")
      return {
        label: "Lost",
        cls: "bg-red-50 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400",
      };
    if (status === "overdue")
      return {
        label: "Overdue",
        cls: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400",
      };
  }
  if (type === "RETURN") {
    if (status === "good")
      return {
        label: "Good",
        cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400",
      };
    if (status === "damaged")
      return {
        label: "Damaged",
        cls: "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-900/30 dark:text-orange-400",
      };
    if (status === "lost")
      return {
        label: "Lost",
        cls: "bg-red-50 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400",
      };
  }
  return {
    label: status,
    cls: "bg-slate-50 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-400",
  };
}

export default function History() {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const printRef = useRef<HTMLDivElement>(null);

  const { data: transactions, isLoading } = useGetTransactions({
    search: search || undefined,
    type: typeFilter !== "ALL" ? typeFilter : undefined,
    from: fromDate || undefined,
    to: toDate || undefined,
  });

  const hasFilters = search || typeFilter !== "ALL" || fromDate || toDate;
  const clearFilters = () => {
    setSearch("");
    setTypeFilter("ALL");
    setFromDate("");
    setToDate("");
  };

  // ── CSV Export ────────────────────────────────────────────────────────────
  const handleExportCSV = () => {
    if (!transactions || transactions.length === 0) return;
    const headers = ["Date", "Type", "Reference", "Item", "Barcode", "Borrower", "Qty", "Status", "Remarks"];
    const rows = transactions.map((tx) => [
      format(new Date(tx.date), "yyyy-MM-dd"),
      tx.type,
      tx.referenceCode,
      tx.itemName,
      tx.itemBarcode,
      tx.borrowerName,
      tx.quantity,
      tx.status,
      tx.details ?? "",
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lab-transactions-${format(new Date(), "yyyy-MM-dd")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ── Print ─────────────────────────────────────────────────────────────────
  const handlePrint = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    printWindow.document.write(`
      <html>
      <head>
        <title>Transaction History Report</title>
        <style>
          * { box-sizing: border-box; }
          body { font-family: Arial, sans-serif; font-size: 11px; color: #111; margin: 0; padding: 16px; }
          h1 { font-size: 16px; font-weight: bold; margin: 0 0 4px; }
          .subtitle { color: #666; font-size: 11px; margin-bottom: 16px; }
          table { width: 100%; border-collapse: collapse; }
          th { background: #f3f4f6; border: 1px solid #e5e7eb; padding: 6px 8px; text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; }
          td { border: 1px solid #e5e7eb; padding: 6px 8px; vertical-align: top; }
          tr:nth-child(even) td { background: #f9fafb; }
          .badge { display: inline-block; padding: 1px 6px; border-radius: 9999px; font-size: 9px; font-weight: 600; }
          .borrow { background: #eff6ff; color: #1d4ed8; }
          .return { background: #f0fdf4; color: #15803d; }
          @media print { @page { size: A4 landscape; margin: 10mm; } body { padding: 0; } }
        </style>
      </head>
      <body>
        <h1>Science Laboratory — Transaction History</h1>
        <div class="subtitle">
          Generated: ${format(new Date(), "MMMM d, yyyy 'at' h:mm a")}
          ${typeFilter !== "ALL" ? ` · Filter: ${typeFilter}` : ""}
          ${fromDate || toDate ? ` · Period: ${fromDate || "—"} to ${toDate || "—"}` : ""}
          &nbsp;·&nbsp; ${transactions?.length ?? 0} records
        </div>
        <table>
          <thead>
            <tr>
              <th>Date</th><th>Type</th><th>Reference</th><th>Item</th>
              <th>Barcode</th><th>Borrower</th><th>Qty</th><th>Status</th><th>Remarks</th>
            </tr>
          </thead>
          <tbody>
            ${
              transactions
                ?.map(
                  (tx) => `
              <tr>
                <td>${format(new Date(tx.date), "MMM d, yyyy")}</td>
                <td><span class="badge ${tx.type === "BORROW" ? "borrow" : "return"}">${tx.type}</span></td>
                <td style="font-family:monospace;font-size:10px;">${tx.referenceCode}</td>
                <td>${tx.itemName}</td>
                <td style="font-family:monospace;font-size:10px;">${tx.itemBarcode}</td>
                <td>${tx.borrowerName}</td>
                <td style="text-align:center;">${tx.quantity}</td>
                <td>${tx.status}</td>
                <td>${tx.details || "—"}</td>
              </tr>`
                )
                .join("") ?? ""
            }
          </tbody>
        </table>
      </body>
      </html>
    `);
    printWindow.document.close();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 400);
  };

  return (
    <div className="space-y-5 pb-8">
      {/* ── Header ───────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Transaction History</h1>
          <p className="text-muted-foreground mt-0.5 text-sm">Complete log of all borrows and returns</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 rounded-xl bg-white/60 dark:bg-white/5 border-white/30 dark:border-white/10 text-sm"
            onClick={handleExportCSV}
            disabled={!transactions?.length}
          >
            <Download size={14} />
            <span className="hidden sm:inline">Export CSV</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 rounded-xl bg-white/60 dark:bg-white/5 border-white/30 dark:border-white/10 text-sm"
            onClick={handlePrint}
          >
            <Printer size={14} />
            <span className="hidden sm:inline">Print</span>
          </Button>
        </div>
      </div>

      <Card className="bg-white/60 dark:bg-white/5 backdrop-blur-xl border-white/30 dark:border-white/10 shadow-sm overflow-hidden">
        {/* ── Filter bar ───────────────────────────────────────────────── */}
        <div className="p-3 sm:p-4 border-b border-border/40 space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={15} />
              <Input
                placeholder="Search borrower, item, barcode, code…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 h-9 rounded-lg text-sm bg-white/70 dark:bg-black/20 border-border/50"
              />
            </div>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="h-9 rounded-lg text-sm bg-white/70 dark:bg-black/20 border-border/50 w-full sm:w-36 shrink-0">
                <Filter size={13} className="text-muted-foreground mr-1 shrink-0" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Types</SelectItem>
                <SelectItem value="BORROW">Borrows only</SelectItem>
                <SelectItem value="RETURN">Returns only</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Date range row */}
          <div className="flex flex-wrap gap-2 items-center">
            <span className="text-xs text-muted-foreground font-medium">Period:</span>
            <Input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-8 w-36 text-xs rounded-lg bg-white/70 dark:bg-black/20 border-border/50"
            />
            <span className="text-xs text-muted-foreground">→</span>
            <Input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="h-8 w-36 text-xs rounded-lg bg-white/70 dark:bg-black/20 border-border/50"
            />
            {hasFilters && (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 text-xs rounded-lg gap-1 text-muted-foreground hover:text-foreground"
                onClick={clearFilters}
              >
                <X size={12} />
                Clear all
              </Button>
            )}
          </div>

          {/* Active filter chips */}
          {hasFilters && (
            <div className="flex flex-wrap gap-1.5">
              {search && (
                <Badge variant="secondary" className="text-xs gap-1 rounded-lg">
                  "{search}"
                  <button onClick={() => setSearch("")} className="hover:opacity-70">
                    <X size={10} />
                  </button>
                </Badge>
              )}
              {typeFilter !== "ALL" && (
                <Badge variant="secondary" className="text-xs gap-1 rounded-lg">
                  {typeFilter}
                  <button onClick={() => setTypeFilter("ALL")} className="hover:opacity-70">
                    <X size={10} />
                  </button>
                </Badge>
              )}
              {(fromDate || toDate) && (
                <Badge variant="secondary" className="text-xs gap-1 rounded-lg">
                  {fromDate || "—"} → {toDate || "—"}
                  <button
                    onClick={() => { setFromDate(""); setToDate(""); }}
                    className="hover:opacity-70"
                  >
                    <X size={10} />
                  </button>
                </Badge>
              )}
            </div>
          )}
        </div>

        {/* ── Table ────────────────────────────────────────────────────── */}
        <CardContent className="p-0" ref={printRef}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/50 bg-muted/30">
                  <th className="px-4 sm:px-5 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider whitespace-nowrap">
                    Date
                  </th>
                  <th className="px-4 sm:px-5 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Type
                  </th>
                  <th className="px-4 sm:px-5 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Item
                  </th>
                  <th className="px-4 sm:px-5 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider hidden sm:table-cell">
                    Borrower
                  </th>
                  <th className="px-4 sm:px-5 py-3 text-center text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Qty
                  </th>
                  <th className="px-4 sm:px-5 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-4 sm:px-5 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider hidden lg:table-cell">
                    Remarks
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {isLoading ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i}>
                      <td className="px-5 py-4">
                        <Skeleton className="h-4 w-20" />
                      </td>
                      <td className="px-5 py-4">
                        <Skeleton className="h-6 w-16 rounded-full" />
                      </td>
                      <td className="px-5 py-4">
                        <Skeleton className="h-4 w-32" />
                      </td>
                      <td className="px-5 py-4 hidden sm:table-cell">
                        <Skeleton className="h-4 w-24" />
                      </td>
                      <td className="px-5 py-4">
                        <Skeleton className="h-4 w-8 mx-auto" />
                      </td>
                      <td className="px-5 py-4">
                        <Skeleton className="h-5 w-18 rounded-full" />
                      </td>
                      <td className="px-5 py-4 hidden lg:table-cell">
                        <Skeleton className="h-4 w-28" />
                      </td>
                    </tr>
                  ))
                ) : !transactions || transactions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-16 text-center">
                      <div className="flex flex-col items-center gap-2 text-muted-foreground">
                        <Download className="w-8 h-8 opacity-25" />
                        <p className="font-medium text-sm">No transactions found</p>
                        {hasFilters ? (
                          <p className="text-xs opacity-60">Try adjusting your filters</p>
                        ) : (
                          <p className="text-xs opacity-60">
                            Borrows and returns will appear here
                          </p>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  <AnimatePresence>
                    {transactions.map((tx, idx) => {
                      const statusBadge = getStatusBadge(tx.type, tx.status);
                      return (
                        <motion.tr
                          key={tx.id}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{ delay: Math.min(idx * 0.025, 0.2) }}
                          className="hover:bg-white/40 dark:hover:bg-white/5 transition-colors"
                        >
                          <td className="px-4 sm:px-5 py-3 text-xs font-medium text-muted-foreground whitespace-nowrap">
                            {format(new Date(tx.date), "MMM d, yyyy")}
                          </td>
                          <td className="px-4 sm:px-5 py-3">
                            <div className="flex items-center gap-2">
                              <div
                                className={cn(
                                  "w-6 h-6 rounded-md flex items-center justify-center shrink-0",
                                  tx.type === "BORROW"
                                    ? "bg-blue-100 dark:bg-blue-500/15"
                                    : "bg-emerald-100 dark:bg-emerald-500/15"
                                )}
                              >
                                {tx.type === "BORROW" ? (
                                  <ArrowUpFromLine
                                    size={11}
                                    className="text-blue-600 dark:text-blue-400"
                                  />
                                ) : (
                                  <ArrowDownToLine
                                    size={11}
                                    className="text-emerald-600 dark:text-emerald-400"
                                  />
                                )}
                              </div>
                              <div>
                                <span
                                  className={cn(
                                    "text-xs font-bold",
                                    tx.type === "BORROW"
                                      ? "text-blue-700 dark:text-blue-400"
                                      : "text-emerald-700 dark:text-emerald-400"
                                  )}
                                >
                                  {tx.type}
                                </span>
                                <div className="text-[10px] text-muted-foreground font-mono leading-tight">
                                  {tx.referenceCode}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 sm:px-5 py-3">
                            <div className="font-medium text-sm text-foreground truncate max-w-[130px] sm:max-w-none">
                              {tx.itemName}
                            </div>
                            <div className="text-[10px] text-muted-foreground font-mono leading-tight">
                              {tx.itemBarcode}
                            </div>
                          </td>
                          <td className="px-4 sm:px-5 py-3 text-sm hidden sm:table-cell">
                            {tx.borrowerName}
                          </td>
                          <td className="px-4 sm:px-5 py-3 text-center font-semibold tabular-nums text-sm">
                            {tx.quantity}
                          </td>
                          <td className="px-4 sm:px-5 py-3">
                            <Badge
                              variant="outline"
                              className={cn(
                                "text-[10px] font-medium capitalize whitespace-nowrap",
                                statusBadge.cls
                              )}
                            >
                              {statusBadge.label}
                            </Badge>
                          </td>
                          <td className="px-4 sm:px-5 py-3 text-xs text-muted-foreground max-w-[180px] truncate hidden lg:table-cell">
                            {tx.details || <span className="opacity-30">—</span>}
                          </td>
                        </motion.tr>
                      );
                    })}
                  </AnimatePresence>
                )}
              </tbody>
            </table>
          </div>
          {transactions && transactions.length > 0 && (
            <div className="px-5 py-3 border-t border-border/40 bg-muted/20 flex items-center justify-between">
              <p className="text-xs text-muted-foreground">
                {transactions.length} record{transactions.length !== 1 ? "s" : ""}
                {hasFilters && " (filtered)"}
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
