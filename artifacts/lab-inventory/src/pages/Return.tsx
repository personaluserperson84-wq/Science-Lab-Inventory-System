import { useState } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format } from "date-fns";
import { ScanBarcode, Loader2, ArrowRight, Search, Clock, AlertCircle, CheckCircle2, XCircle, AlertTriangle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import {
  useGetBorrows,
  useCreateReturn,
  getGetBorrowsQueryKey,
  getGetItemsQueryKey,
  getGetDashboardStatsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { BarcodeScanner } from "@/components/BarcodeScanner";
import { cn } from "@/lib/utils";

const returnSchema = z.object({
  borrowId: z.number({ required_error: "Select a borrow record" }),
  quantityReturned: z.coerce.number().int().min(1, "Must be at least 1"),
  returnDate: z.string().min(1, "Return date is required"),
  condition: z.string().min(1, "Condition is required"),
  remarks: z.string().optional(),
});

type ReturnFormValues = z.infer<typeof returnSchema>;

const CONDITIONS = [
  {
    value: "good",
    label: "Good / Intact",
    desc: "No visible damage",
    icon: CheckCircle2,
    active: "bg-emerald-50 border-emerald-400 text-emerald-800 dark:bg-emerald-900/30 dark:border-emerald-500 dark:text-emerald-300",
    icon_cls: "text-emerald-600 dark:text-emerald-400",
  },
  {
    value: "damaged",
    label: "Damaged",
    desc: "Has visible damage",
    icon: AlertTriangle,
    active: "bg-amber-50 border-amber-400 text-amber-800 dark:bg-amber-900/30 dark:border-amber-500 dark:text-amber-300",
    icon_cls: "text-amber-600 dark:text-amber-400",
  },
  {
    value: "lost",
    label: "Lost / Missing",
    desc: "Cannot be found",
    icon: XCircle,
    active: "bg-red-50 border-red-400 text-red-800 dark:bg-red-900/30 dark:border-red-500 dark:text-red-300",
    icon_cls: "text-red-600 dark:text-red-400",
  },
] as const;

export default function Return() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [scanQuery, setScanQuery] = useState("");
  const [lookupTrigger, setLookupTrigger] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);

  const borrowParams = { status: "borrowed", search: lookupTrigger || undefined };
  const { data: activeBorrows, isLoading: borrowsLoading } = useGetBorrows(borrowParams, {
    query: {
      enabled: !!lookupTrigger,
      queryKey: getGetBorrowsQueryKey(borrowParams),
    },
  });

  const createMutation = useCreateReturn();

  const form = useForm<ReturnFormValues>({
    resolver: zodResolver(returnSchema),
    defaultValues: {
      quantityReturned: 1,
      returnDate: format(new Date(), "yyyy-MM-dd"),
      condition: "good",
      remarks: "",
    },
  });

  const selectedBorrowId = form.watch("borrowId");
  const selectedCondition = form.watch("condition");
  const selectedBorrow = activeBorrows?.find((b) => b.id === selectedBorrowId);
  const isOverdue = selectedBorrow && new Date(selectedBorrow.dueDate) < new Date();

  const handleBorrowSelect = (id: number) => {
    form.setValue("borrowId", id);
    const borrow = activeBorrows?.find((b) => b.id === id);
    if (borrow) form.setValue("quantityReturned", borrow.quantity);
  };

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const q = scanQuery.trim();
    if (!q) return;
    setLookupTrigger(q);
    form.reset({
      quantityReturned: 1,
      returnDate: format(new Date(), "yyyy-MM-dd"),
      condition: "good",
      remarks: "",
    });
  };

  const handleScanResult = (value: string) => {
    setScanQuery(value);
    setLookupTrigger(value);
    form.reset({
      quantityReturned: 1,
      returnDate: format(new Date(), "yyyy-MM-dd"),
      condition: "good",
      remarks: "",
    });
  };

  const onSubmit = (values: ReturnFormValues) => {
    if (selectedBorrow && values.quantityReturned > selectedBorrow.quantity) {
      form.setError("quantityReturned", {
        message: `Cannot exceed borrowed quantity (${selectedBorrow.quantity})`,
      });
      return;
    }

    createMutation.mutate(
      { data: values },
      {
        onSuccess: () => {
          toast({ title: "Return processed!", description: "Item has been checked back in." });
          queryClient.invalidateQueries({ queryKey: getGetBorrowsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetItemsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDashboardStatsQueryKey() });
          setLocation("/history");
        },
        onError: (err: unknown) => {
          const e = err as { error?: string };
          toast({
            variant: "destructive",
            title: "Failed to process return",
            description: e?.error || "Please try again.",
          });
        },
      }
    );
  };

  return (
    <>
      <BarcodeScanner
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScan={handleScanResult}
      />

      <div className="max-w-2xl mx-auto space-y-5 pb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Return Item</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Process equipment returns and record item conditions.
          </p>
        </div>

        {/* ── Lookup card ──────────────────────────────────────────────── */}
        <Card className="bg-white/60 dark:bg-white/5 backdrop-blur-xl border-white/30 dark:border-white/10 shadow-sm">
          <CardHeader className="pb-4">
            <CardTitle className="text-base flex items-center gap-2">
              <Search size={17} className="text-primary" />
              Find Active Borrow
            </CardTitle>
            <CardDescription>
              Enter the barcode, borrow code, or borrower name — or scan with the camera.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLookup} className="flex gap-2">
              <div className="relative flex-1">
                <ScanBarcode
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  size={16}
                />
                <Input
                  placeholder="Barcode / Borrower name / Borrow code…"
                  className="pl-9 h-10 rounded-xl bg-white/80 dark:bg-black/30 border-border/50"
                  value={scanQuery}
                  onChange={(e) => setScanQuery(e.target.value)}
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-10 w-10 rounded-xl shrink-0 border-primary/30 text-primary hover:bg-primary/10"
                onClick={() => setScannerOpen(true)}
                title="Scan barcode with camera"
              >
                <ScanBarcode size={18} />
              </Button>
              <Button
                type="submit"
                className="h-10 px-5 rounded-xl shrink-0"
                disabled={!scanQuery.trim() || borrowsLoading}
              >
                {borrowsLoading ? (
                  <Loader2 className="animate-spin w-4 h-4" />
                ) : (
                  "Search"
                )}
              </Button>
            </form>

            {/* Results */}
            {lookupTrigger && (
              <div className="mt-4">
                {borrowsLoading ? (
                  <div className="py-6 flex items-center justify-center gap-2 text-muted-foreground text-sm">
                    <Loader2 className="animate-spin w-4 h-4" />
                    Searching…
                  </div>
                ) : !activeBorrows || activeBorrows.length === 0 ? (
                  <div className="py-8 text-center">
                    <AlertCircle className="w-8 h-8 mx-auto text-muted-foreground/30 mb-2" />
                    <p className="text-sm font-medium text-muted-foreground">
                      No active borrows found
                    </p>
                    <p className="text-xs text-muted-foreground mt-1 opacity-70">
                      for "{lookupTrigger}" — try scanning the item barcode or entering the borrower's name
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                      {activeBorrows.length} result{activeBorrows.length !== 1 ? "s" : ""} found
                    </p>
                    {activeBorrows.map((b) => {
                      const overdue = new Date(b.dueDate) < new Date();
                      const selected = selectedBorrowId === b.id;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => handleBorrowSelect(b.id)}
                          className={cn(
                            "w-full text-left p-3.5 rounded-xl border transition-all",
                            selected
                              ? "bg-primary/8 border-primary/40 ring-1 ring-primary/30 shadow-sm"
                              : "bg-white/50 dark:bg-white/5 border-border/40 hover:bg-white/80 dark:hover:bg-white/10"
                          )}
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="font-semibold text-sm text-foreground">
                              {b.itemName}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {overdue && (
                                <Badge variant="destructive" className="text-[10px] px-1.5 py-0 h-4">
                                  OVERDUE
                                </Badge>
                              )}
                              <Badge
                                variant="outline"
                                className="text-[10px] px-1.5 py-0 h-4 bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400"
                              >
                                Borrowed
                              </Badge>
                              {selected && (
                                <Badge className="text-[10px] px-1.5 py-0 h-4 bg-primary">
                                  Selected
                                </Badge>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-3 mt-1.5 text-xs text-muted-foreground flex-wrap">
                            <span className="font-medium text-foreground/80">{b.borrowerName}</span>
                            <span className="flex items-center gap-1">
                              <ArrowRight size={9} />
                              {b.quantity} unit{b.quantity !== 1 ? "s" : ""}
                            </span>
                            <span
                              className={cn(
                                "flex items-center gap-1",
                                overdue && "text-red-600 dark:text-red-400 font-medium"
                              )}
                            >
                              <Clock size={9} />
                              Due {new Date(b.dueDate).toLocaleDateString()}
                            </span>
                            <span className="font-mono text-[10px] opacity-70">{b.borrowCode}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* ── Return form ──────────────────────────────────────────────── */}
        {selectedBorrow && (
          <Card className="bg-white/60 dark:bg-white/5 backdrop-blur-xl border-white/30 dark:border-white/10 shadow-sm">
            <CardHeader className="pb-4">
              <CardTitle className="text-base">Return Details</CardTitle>
              {isOverdue && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
                  <AlertCircle
                    size={15}
                    className="text-red-600 dark:text-red-400 shrink-0 mt-0.5"
                  />
                  <p className="text-xs text-red-700 dark:text-red-400 leading-relaxed">
                    <span className="font-semibold">Overdue:</span> This item was due on{" "}
                    {new Date(selectedBorrow.dueDate).toLocaleDateString()} — please note the
                    late return.
                  </p>
                </div>
              )}
            </CardHeader>
            <CardContent>
              {/* Summary strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-primary/5 border border-primary/12 mb-5">
                {[
                  { label: "Borrower", value: selectedBorrow.borrowerName },
                  { label: "Item", value: selectedBorrow.itemName },
                  { label: "Barcode", value: selectedBorrow.itemBarcode },
                  { label: "Qty Borrowed", value: selectedBorrow.quantity.toString() },
                ].map(({ label, value }) => (
                  <div key={label} className="min-w-0">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                      {label}
                    </p>
                    <p className="font-semibold text-sm mt-0.5 truncate">{value}</p>
                  </div>
                ))}
              </div>

              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="quantityReturned"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Qty Returning *</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              min="1"
                              max={selectedBorrow.quantity}
                              className="rounded-xl"
                              {...field}
                            />
                          </FormControl>
                          <p className="text-xs text-muted-foreground">
                            Max: {selectedBorrow.quantity}
                          </p>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="returnDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Return Date *</FormLabel>
                          <FormControl>
                            <Input type="date" className="rounded-xl" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  {/* Condition picker */}
                  <FormField
                    control={form.control}
                    name="condition"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Condition *</FormLabel>
                        <div className="grid grid-cols-3 gap-2">
                          {CONDITIONS.map((c) => {
                            const Icon = c.icon;
                            const isSelected = field.value === c.value;
                            return (
                              <button
                                key={c.value}
                                type="button"
                                onClick={() => field.onChange(c.value)}
                                className={cn(
                                  "p-3 rounded-xl border text-center transition-all",
                                  isSelected
                                    ? c.active
                                    : "bg-white/50 dark:bg-white/5 border-border/40 text-muted-foreground hover:bg-white/80 dark:hover:bg-white/10"
                                )}
                              >
                                <Icon
                                  size={18}
                                  className={cn(
                                    "mx-auto mb-1",
                                    isSelected ? c.icon_cls : "text-muted-foreground"
                                  )}
                                />
                                <p className="text-xs font-semibold leading-tight">{c.label}</p>
                                <p className="text-[10px] opacity-60 mt-0.5 hidden sm:block">
                                  {c.desc}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Condition warning */}
                  {selectedCondition === "damaged" && (
                    <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700/40 text-xs text-amber-800 dark:text-amber-300">
                      The item will be marked as <strong>Damaged</strong> in the inventory and
                      stock will not be restored until repaired.
                    </div>
                  )}
                  {selectedCondition === "lost" && (
                    <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700/40 text-xs text-red-800 dark:text-red-300">
                      The item will be marked as <strong>Lost</strong> and permanently removed
                      from total stock count.
                    </div>
                  )}

                  <FormField
                    control={form.control}
                    name="remarks"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Remarks</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Note any damage details, observations, or additional information…"
                            className="rounded-xl resize-none"
                            rows={2}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Button
                    type="submit"
                    size="lg"
                    className="w-full rounded-xl shadow-sm"
                    disabled={createMutation.isPending}
                  >
                    {createMutation.isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Processing…
                      </>
                    ) : (
                      "Process Return"
                    )}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>
        )}
      </div>
    </>
  );
}
