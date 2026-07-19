import { useState } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format } from "date-fns";
import {
  Check,
  ChevronsUpDown,
  Loader2,
  Package,
  User,
  Calendar,
  ClipboardList,
  ScanBarcode,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Textarea } from "@/components/ui/textarea";
import { BarcodeScanner } from "@/components/BarcodeScanner";

import {
  useGetItems,
  useCreateBorrow,
  getGetItemsQueryKey,
  getGetDashboardStatsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

const borrowSchema = z.object({
  borrowerName: z.string().min(1, "Name is required"),
  studentId: z.string().min(1, "Student ID is required"),
  gradeSection: z.string().min(1, "Grade/Section is required"),
  teacher: z.string().min(1, "Teacher name is required"),
  subject: z.string().min(1, "Subject is required"),
  itemId: z.number({ required_error: "Please select an item" }),
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1"),
  borrowDate: z.string().min(1, "Borrow date is required"),
  dueDate: z.string().min(1, "Due date is required"),
  remarks: z.string().optional(),
});

type BorrowFormValues = z.infer<typeof borrowSchema>;

export default function Borrow() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [itemOpen, setItemOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  // Load ALL available items (not filtered) so we can find by barcode
  const { data: items, isLoading: itemsLoading } = useGetItems();
  const availableItems = items?.filter((i) => i.availableStock > 0) ?? [];

  const createMutation = useCreateBorrow();

  const today = format(new Date(), "yyyy-MM-dd");
  const sevenDaysLater = format(
    new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    "yyyy-MM-dd"
  );

  const form = useForm<BorrowFormValues>({
    resolver: zodResolver(borrowSchema),
    defaultValues: {
      borrowerName: "",
      studentId: "",
      gradeSection: "",
      teacher: "",
      subject: "",
      quantity: 1,
      borrowDate: today,
      dueDate: sevenDaysLater,
      remarks: "",
    },
  });

  const selectedItemId = form.watch("itemId");
  const selectedItem = items?.find((item) => item.id === selectedItemId);
  const maxQty = selectedItem?.availableStock ?? 0;

  // ── Handle barcode scan: find item by barcode ─────────────────────────────
  const handleScan = (barcode: string) => {
    const found = items?.find(
      (i) => i.barcode === barcode || i.itemCode === barcode
    );
    if (found) {
      if (found.availableStock <= 0) {
        toast({
          variant: "destructive",
          title: "Item out of stock",
          description: `"${found.name}" has no available stock.`,
        });
        return;
      }
      form.setValue("itemId", found.id);
      form.setValue("quantity", 1);
      toast({
        title: "Item found!",
        description: `"${found.name}" has been selected.`,
      });
    } else {
      toast({
        variant: "destructive",
        title: "Item not found",
        description: `No item matches barcode "${barcode}".`,
      });
    }
  };

  const onSubmit = (values: BorrowFormValues) => {
    if (selectedItem && values.quantity > selectedItem.availableStock) {
      form.setError("quantity", {
        message: `Only ${selectedItem.availableStock} ${selectedItem.unit} available`,
      });
      return;
    }
    createMutation.mutate(
      { data: values },
      {
        onSuccess: () => {
          toast({
            title: "Borrow recorded!",
            description: `${selectedItem?.name} has been checked out.`,
          });
          queryClient.invalidateQueries({ queryKey: getGetItemsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDashboardStatsQueryKey() });
          setLocation("/history");
        },
        onError: (err: unknown) => {
          const e = err as { error?: string };
          toast({
            variant: "destructive",
            title: "Failed to process borrow",
            description: e?.error || "Check stock availability and try again.",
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
        onScan={handleScan}
      />

      <div className="max-w-2xl mx-auto space-y-5 pb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Borrow Item</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Record a new equipment loan to a student or staff member.
          </p>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {/* ── Equipment Section ───────────────────────────────────── */}
            <Card className="bg-white/60 dark:bg-white/5 backdrop-blur-xl border-white/30 dark:border-white/10 shadow-sm">
              <CardHeader className="pb-4">
                <CardTitle className="text-base flex items-center gap-2">
                  <Package size={17} className="text-primary" />
                  Equipment
                </CardTitle>
                <CardDescription>Select the item to borrow</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Item selector */}
                  <FormField
                    control={form.control}
                    name="itemId"
                    render={({ field }) => (
                      <FormItem className="flex flex-col">
                        <FormLabel>Item *</FormLabel>
                        <div className="flex gap-2">
                          <Popover open={itemOpen} onOpenChange={setItemOpen}>
                            <PopoverTrigger asChild>
                              <FormControl>
                                <Button
                                  variant="outline"
                                  role="combobox"
                                  className={cn(
                                    "flex-1 justify-between rounded-xl bg-white/80 dark:bg-black/20 border-border/50 text-sm font-normal min-w-0",
                                    !field.value && "text-muted-foreground"
                                  )}
                                >
                                  <span className="truncate">
                                    {field.value && items
                                      ? (items.find((i) => i.id === field.value)?.name ?? "Select…")
                                      : itemsLoading
                                      ? "Loading…"
                                      : "Select item…"}
                                  </span>
                                  <ChevronsUpDown className="ml-1 h-4 w-4 shrink-0 opacity-50" />
                                </Button>
                              </FormControl>
                            </PopoverTrigger>
                            <PopoverContent className="w-72 p-0 rounded-xl">
                              <Command>
                                <CommandInput
                                  placeholder="Search items…"
                                  className="text-sm"
                                />
                                <CommandList>
                                  <CommandEmpty>No items found.</CommandEmpty>
                                  <CommandGroup>
                                    {availableItems.map((item) => (
                                      <CommandItem
                                        value={item.name}
                                        key={item.id}
                                        onSelect={() => {
                                          form.setValue("itemId", item.id);
                                          form.setValue("quantity", 1);
                                          setItemOpen(false);
                                        }}
                                        className="cursor-pointer"
                                      >
                                        <Check
                                          className={cn(
                                            "mr-2 h-4 w-4 shrink-0",
                                            item.id === field.value
                                              ? "opacity-100"
                                              : "opacity-0"
                                          )}
                                        />
                                        <div className="flex-1 min-w-0">
                                          <span className="truncate text-sm">
                                            {item.name}
                                          </span>
                                          <span className="text-xs text-muted-foreground block">
                                            {item.category}
                                          </span>
                                        </div>
                                        <Badge
                                          variant="outline"
                                          className={cn(
                                            "ml-2 text-[10px] shrink-0",
                                            item.availableStock <= 3
                                              ? "bg-amber-50 text-amber-700 border-amber-200"
                                              : "bg-emerald-50 text-emerald-700 border-emerald-200"
                                          )}
                                        >
                                          {item.availableStock}
                                        </Badge>
                                      </CommandItem>
                                    ))}
                                  </CommandGroup>
                                </CommandList>
                              </Command>
                            </PopoverContent>
                          </Popover>

                          {/* Scan button */}
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="shrink-0 h-10 w-10 rounded-xl border-primary/30 text-primary hover:bg-primary/10"
                            onClick={() => setScannerOpen(true)}
                            title="Scan item barcode"
                          >
                            <ScanBarcode size={17} />
                          </Button>
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Quantity */}
                  <FormField
                    control={form.control}
                    name="quantity"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Quantity *</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            min="1"
                            max={maxQty || undefined}
                            className="rounded-xl bg-white/80 dark:bg-black/20 border-border/50"
                            {...field}
                          />
                        </FormControl>
                        {selectedItem && (
                          <p className="text-xs text-muted-foreground">
                            Available:{" "}
                            <span
                              className={cn(
                                "font-medium",
                                maxQty <= 5 ? "text-amber-600" : "text-emerald-600"
                              )}
                            >
                              {maxQty} {selectedItem.unit}
                            </span>
                          </p>
                        )}
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Item preview */}
                {selectedItem && (
                  <div className="p-3 rounded-xl bg-primary/5 border border-primary/15 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-primary/15 flex items-center justify-center shrink-0">
                      <Package size={17} className="text-primary" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-sm truncate">{selectedItem.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {selectedItem.category}
                        {selectedItem.storageLocation
                          ? ` · ${selectedItem.storageLocation}`
                          : ""}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className="shrink-0 text-[10px] bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400"
                    >
                      {selectedItem.availableStock} avail.
                    </Badge>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* ── Borrower Section ─────────────────────────────────────── */}
            <Card className="bg-white/60 dark:bg-white/5 backdrop-blur-xl border-white/30 dark:border-white/10 shadow-sm">
              <CardHeader className="pb-4">
                <CardTitle className="text-base flex items-center gap-2">
                  <User size={17} className="text-primary" />
                  Borrower Information
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="borrowerName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Full Name *</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g. Maria Santos"
                            className="rounded-xl bg-white/80 dark:bg-black/20 border-border/50"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="studentId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Student / Staff ID *</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g. 2024-0001"
                            className="rounded-xl bg-white/80 dark:bg-black/20 border-border/50"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="gradeSection"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Grade & Section *</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g. Grade 10 – Neon"
                            className="rounded-xl bg-white/80 dark:bg-black/20 border-border/50"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="teacher"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Teacher in Charge *</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g. Mr. Cruz"
                            className="rounded-xl bg-white/80 dark:bg-black/20 border-border/50"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="subject"
                    render={({ field }) => (
                      <FormItem className="sm:col-span-2">
                        <FormLabel>Subject *</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g. Chemistry — Acid-Base Lab"
                            className="rounded-xl bg-white/80 dark:bg-black/20 border-border/50"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </CardContent>
            </Card>

            {/* ── Schedule & Remarks ───────────────────────────────────── */}
            <Card className="bg-white/60 dark:bg-white/5 backdrop-blur-xl border-white/30 dark:border-white/10 shadow-sm">
              <CardHeader className="pb-4">
                <CardTitle className="text-base flex items-center gap-2">
                  <Calendar size={17} className="text-primary" />
                  Schedule
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="borrowDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Borrow Date *</FormLabel>
                        <FormControl>
                          <Input
                            type="date"
                            className="rounded-xl bg-white/80 dark:bg-black/20 border-border/50"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="dueDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Expected Return Date *</FormLabel>
                        <FormControl>
                          <Input
                            type="date"
                            className="rounded-xl bg-white/80 dark:bg-black/20 border-border/50"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={form.control}
                  name="remarks"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-1.5">
                        <ClipboardList size={13} />
                        Remarks
                      </FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Any additional notes, conditions, or special instructions…"
                          className="rounded-xl bg-white/80 dark:bg-black/20 border-border/50 resize-none"
                          rows={2}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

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
                "Confirm Borrow"
              )}
            </Button>
          </form>
        </Form>
      </div>
    </>
  );
}
