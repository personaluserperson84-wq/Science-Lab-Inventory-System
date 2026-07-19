import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Search, Printer, MoreVertical, Pencil, Trash2, Package, AlertTriangle, Filter } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetItems,
  getGetItemsQueryKey,
  useGetCategories,
  useCreateItem,
  useUpdateItem,
  useDeleteItem,
} from "@workspace/api-client-react";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Barcode } from "@/components/Barcode";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";

const CATEGORY_COLORS: Record<string, string> = {
  "Glassware": "bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-900/30 dark:text-sky-400 dark:border-sky-800",
  "Chemicals": "bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-900/30 dark:text-violet-400 dark:border-violet-800",
  "Measuring Instruments": "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800",
  "Safety Equipment": "bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-900/30 dark:text-orange-400 dark:border-orange-800",
  "Microscopes & Optics": "bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-400 dark:border-indigo-800",
  "Electrical Equipment": "bg-yellow-100 text-yellow-700 border-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-400 dark:border-yellow-800",
  "Biology Specimens": "bg-green-100 text-green-700 border-green-200 dark:bg-green-900/30 dark:text-green-400 dark:border-green-800",
  "General Equipment": "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700",
};

function getCategoryColor(cat: string): string {
  return CATEGORY_COLORS[cat] ?? "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800";
}

function getStatusBadge(status: string, availableStock: number, quantity: number) {
  if (status === "damaged") return { label: "Damaged", cls: "bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-900/30 dark:text-orange-400 dark:border-orange-800" };
  if (availableStock === 0 || status === "out_of_stock") return { label: "Out of Stock", cls: "bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800" };
  if (availableStock <= 5) return { label: "Low Stock", cls: "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800" };
  if (status === "inactive") return { label: "Inactive", cls: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700" };
  if (status === "maintenance") return { label: "Maintenance", cls: "bg-purple-100 text-purple-700 border-purple-200 dark:bg-purple-900/30 dark:text-purple-400 dark:border-purple-800" };
  return { label: "Available", cls: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800" };
}

const itemSchema = z.object({
  name: z.string().min(1, "Name is required"),
  category: z.string().min(1, "Category is required"),
  description: z.string().optional(),
  quantity: z.coerce.number().int().min(0, "Quantity must be 0 or more"),
  unit: z.string().min(1, "Unit is required"),
  storageLocation: z.string().optional(),
  status: z.string().default("available"),
});

type ItemFormValues = z.infer<typeof itemSchema>;

export default function Inventory() {
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Record<string, unknown> | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<number | null>(null);
  const [barcodePreviewItem, setBarcodePreviewItem] = useState<Record<string, unknown> | null>(null);

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: items, isLoading: itemsLoading } = useGetItems({
    search: searchQuery || undefined,
    category: categoryFilter !== "all" ? categoryFilter : undefined,
    status: statusFilter !== "all" ? statusFilter : undefined,
  });

  const { data: categories } = useGetCategories();
  const createMutation = useCreateItem();
  const updateMutation = useUpdateItem();
  const deleteMutation = useDeleteItem();

  const form = useForm<ItemFormValues>({
    resolver: zodResolver(itemSchema),
    defaultValues: { name: "", category: "", description: "", quantity: 1, unit: "pcs", storageLocation: "", status: "available" },
  });

  const handleOpenForm = (item?: Record<string, unknown>) => {
    if (item) {
      setEditingItem(item);
      form.reset({
        name: item.name as string,
        category: item.category as string,
        description: (item.description as string) || "",
        quantity: item.quantity as number,
        unit: item.unit as string,
        storageLocation: (item.storageLocation as string) || "",
        status: item.status as string,
      });
    } else {
      setEditingItem(null);
      form.reset({ name: "", category: "", description: "", quantity: 1, unit: "pcs", storageLocation: "", status: "available" });
    }
    setIsFormOpen(true);
  };

  const onSubmit = (values: ItemFormValues) => {
    if (editingItem) {
      updateMutation.mutate(
        { id: editingItem.id as number, data: values },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getGetItemsQueryKey() });
            toast({ title: "Item updated" });
            setIsFormOpen(false);
          },
          onError: () => toast({ variant: "destructive", title: "Failed to update item" }),
        }
      );
    } else {
      createMutation.mutate(
        { data: values },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getGetItemsQueryKey() });
            toast({ title: "Item added to inventory" });
            setIsFormOpen(false);
          },
          onError: () => toast({ variant: "destructive", title: "Failed to add item" }),
        }
      );
    }
  };

  const handleDelete = () => {
    if (!itemToDelete) return;
    deleteMutation.mutate(
      { id: itemToDelete },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetItemsQueryKey() });
          toast({ title: "Item deleted" });
          setDeleteConfirmOpen(false);
          setItemToDelete(null);
        },
        onError: () => toast({ variant: "destructive", title: "Failed to delete item" }),
      }
    );
  };

  const handlePrintBarcode = (item: Record<string, unknown>) => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    printWindow.document.write(`
      <html><head><title>Barcode – ${item.name}</title>
      <style>
        * { box-sizing: border-box; }
        body { font-family: 'Courier New', monospace; margin: 0; background: #fff; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
        .label { text-align: center; padding: 20px 28px; border: 2px solid #222; border-radius: 10px; display: inline-block; }
        .name { font-size: 15px; font-weight: bold; margin-bottom: 10px; letter-spacing: 0.5px; }
        .code { font-size: 11px; margin-top: 6px; color: #444; }
        .cat { font-size: 10px; color: #666; margin-top: 2px; }
        @media print { @page { size: auto; margin: 8mm; } body { height: auto; } }
      </style>
      <script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.5/dist/JsBarcode.all.min.js"></script>
      </head><body>
      <div class="label">
        <div class="name">${item.name}</div>
        <svg id="bc"></svg>
        <div class="code">Item Code: ${item.itemCode}</div>
        <div class="cat">${item.category} · ${item.unit}</div>
      </div>
      <script>
        JsBarcode("#bc", "${item.barcode}", { format:"CODE128", width:2, height:70, displayValue:true, fontSize:13 });
        setTimeout(()=>{ window.print(); window.close(); }, 600);
      </script></body></html>
    `);
    printWindow.document.close();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Inventory</h1>
          <p className="text-muted-foreground mt-0.5 text-sm">Manage laboratory equipment and supplies</p>
        </div>
        <Button onClick={() => handleOpenForm()} className="gap-2 shrink-0 rounded-xl shadow-sm">
          <Plus size={16} />
          Add Item
        </Button>
      </div>

      {/* Filters */}
      <Card className="bg-white/60 dark:bg-white/5 backdrop-blur-xl border-white/30 dark:border-white/10 shadow-sm">
        <div className="p-3 sm:p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
            <Input
              placeholder="Search items, barcodes, codes…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9 rounded-lg bg-white/70 dark:bg-black/20 border-border/50"
            />
          </div>
          <div className="flex gap-2 shrink-0">
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="h-9 rounded-lg text-sm bg-white/70 dark:bg-black/20 border-border/50 min-w-[130px]">
                <Filter size={14} className="text-muted-foreground mr-1" />
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {categories?.map((c) => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-9 rounded-lg text-sm bg-white/70 dark:bg-black/20 border-border/50 min-w-[120px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="available">Available</SelectItem>
                <SelectItem value="out_of_stock">Out of Stock</SelectItem>
                <SelectItem value="damaged">Damaged</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-t border-border/50 bg-muted/30">
                  <th className="px-4 sm:px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Item</th>
                  <th className="px-4 sm:px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider hidden md:table-cell">Category</th>
                  <th className="px-4 sm:px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider hidden lg:table-cell">Location</th>
                  <th className="px-4 sm:px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Stock</th>
                  <th className="px-4 sm:px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider hidden sm:table-cell">Status</th>
                  <th className="px-4 sm:px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider hidden xl:table-cell">Barcode</th>
                  <th className="px-4 sm:px-6 py-3 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {itemsLoading
                  ? Array.from({ length: 5 }).map((_, i) => (
                      <tr key={i}>
                        <td className="px-6 py-4"><Skeleton className="h-10 w-44" /></td>
                        <td className="px-6 py-4 hidden md:table-cell"><Skeleton className="h-5 w-24" /></td>
                        <td className="px-6 py-4 hidden lg:table-cell"><Skeleton className="h-5 w-20" /></td>
                        <td className="px-6 py-4"><Skeleton className="h-5 w-16" /></td>
                        <td className="px-6 py-4 hidden sm:table-cell"><Skeleton className="h-5 w-20 rounded-full" /></td>
                        <td className="px-6 py-4 hidden xl:table-cell"><Skeleton className="h-8 w-20" /></td>
                        <td className="px-6 py-4"><Skeleton className="h-8 w-8 ml-auto" /></td>
                      </tr>
                    ))
                  : items?.length === 0
                  ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-16 text-center">
                        <div className="flex flex-col items-center gap-2 text-muted-foreground">
                          <Package className="w-10 h-10 opacity-30" />
                          <p className="font-medium">No items found</p>
                          <p className="text-xs">Adjust search filters or add a new item</p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    <AnimatePresence>
                      {items?.map((item, idx) => {
                        const statusBadge = getStatusBadge(item.status, item.availableStock, item.quantity);
                        const isLowStock = item.availableStock > 0 && item.availableStock <= 5;
                        return (
                          <motion.tr
                            key={item.id}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ delay: Math.min(idx * 0.04, 0.3) }}
                            className="hover:bg-white/40 dark:hover:bg-white/5 transition-colors"
                          >
                            <td className="px-4 sm:px-6 py-3.5">
                              <div className="flex items-start gap-2">
                                {isLowStock && (
                                  <AlertTriangle className="w-3.5 h-3.5 text-amber-500 mt-0.5 shrink-0" />
                                )}
                                <div className="min-w-0">
                                  <div className="font-semibold text-foreground truncate max-w-[180px] sm:max-w-none">{item.name}</div>
                                  <div className="text-xs text-muted-foreground font-mono mt-0.5">{item.itemCode}</div>
                                  {item.description && (
                                    <div className="text-xs text-muted-foreground mt-0.5 truncate max-w-[200px] hidden sm:block">{item.description}</div>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="px-4 sm:px-6 py-3.5 hidden md:table-cell">
                              <Badge variant="outline" className={`text-xs font-medium ${getCategoryColor(item.category)}`}>
                                {item.category}
                              </Badge>
                            </td>
                            <td className="px-4 sm:px-6 py-3.5 text-sm text-muted-foreground hidden lg:table-cell">
                              {item.storageLocation || <span className="text-muted-foreground/40">—</span>}
                            </td>
                            <td className="px-4 sm:px-6 py-3.5">
                              <div className="flex flex-col">
                                <span className={`font-semibold text-sm tabular-nums ${item.availableStock === 0 ? "text-red-600 dark:text-red-400" : isLowStock ? "text-amber-600 dark:text-amber-400" : "text-foreground"}`}>
                                  {item.availableStock}
                                  <span className="text-muted-foreground font-normal text-xs">/{item.quantity}</span>
                                </span>
                                <span className="text-[11px] text-muted-foreground">{item.unit}</span>
                              </div>
                            </td>
                            <td className="px-4 sm:px-6 py-3.5 hidden sm:table-cell">
                              <Badge variant="outline" className={`text-xs font-medium ${statusBadge.cls}`}>
                                {statusBadge.label}
                              </Badge>
                            </td>
                            <td className="px-4 sm:px-6 py-3.5 hidden xl:table-cell">
                              <Barcode value={item.barcode} height={28} width={1.1} displayValue={false} className="opacity-80" />
                            </td>
                            <td className="px-4 sm:px-6 py-3.5 text-right">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg">
                                    <MoreVertical size={15} />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-44 rounded-xl">
                                  <DropdownMenuItem onClick={() => setBarcodePreviewItem(item as unknown as Record<string, unknown>)} className="gap-2 cursor-pointer">
                                    <Printer size={14} /> View Barcode
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => handlePrintBarcode(item as unknown as Record<string, unknown>)} className="gap-2 cursor-pointer">
                                    <Printer size={14} /> Print Label
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem onClick={() => handleOpenForm(item as unknown as Record<string, unknown>)} className="gap-2 cursor-pointer">
                                    <Pencil size={14} /> Edit Item
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => { setItemToDelete(item.id); setDeleteConfirmOpen(true); }}
                                    className="gap-2 cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10"
                                  >
                                    <Trash2 size={14} /> Delete
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </td>
                          </motion.tr>
                        );
                      })}
                    </AnimatePresence>
                  )}
              </tbody>
            </table>
          </div>
          {items && items.length > 0 && (
            <div className="px-6 py-3 border-t border-border/40 bg-muted/20">
              <p className="text-xs text-muted-foreground">{items.length} item{items.length !== 1 ? "s" : ""} found</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Barcode Preview Dialog */}
      <Dialog open={!!barcodePreviewItem} onOpenChange={(v) => !v && setBarcodePreviewItem(null)}>
        <DialogContent className="sm:max-w-xs rounded-2xl text-center">
          <DialogHeader>
            <DialogTitle>{barcodePreviewItem?.name as string}</DialogTitle>
            <DialogDescription className="font-mono text-xs">{barcodePreviewItem?.itemCode as string}</DialogDescription>
          </DialogHeader>
          {barcodePreviewItem && (
            <div className="flex flex-col items-center gap-4 py-2">
              <div className="p-4 border border-border rounded-xl bg-white dark:bg-white">
                <Barcode value={barcodePreviewItem.barcode as string} height={70} width={2} displayValue={true} />
              </div>
              <Button onClick={() => handlePrintBarcode(barcodePreviewItem)} className="w-full gap-2 rounded-xl">
                <Printer size={16} /> Print Label
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Add/Edit Dialog */}
      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="sm:max-w-[520px] rounded-2xl">
          <DialogHeader>
            <DialogTitle>{editingItem ? "Edit Item" : "Add New Item"}</DialogTitle>
            <DialogDescription>
              {editingItem ? "Update the inventory item details." : "Register a new item in the lab inventory."}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField control={form.control} name="name" render={({ field }) => (
                <FormItem>
                  <FormLabel>Item Name *</FormLabel>
                  <FormControl><Input placeholder="e.g. Erlenmeyer Flask 250ml" className="rounded-xl" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="category" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Category *</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="rounded-xl"><SelectValue placeholder="Select…" /></SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {categories?.map((c) => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="status" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="available">Available</SelectItem>
                        <SelectItem value="inactive">Inactive</SelectItem>
                        <SelectItem value="maintenance">Maintenance</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="quantity" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Quantity *</FormLabel>
                    <FormControl><Input type="number" min="0" className="rounded-xl" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="unit" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Unit *</FormLabel>
                    <FormControl><Input placeholder="pcs, sets, boxes…" className="rounded-xl" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>

              <FormField control={form.control} name="storageLocation" render={({ field }) => (
                <FormItem>
                  <FormLabel>Storage Location</FormLabel>
                  <FormControl><Input placeholder="e.g. Cabinet A, Shelf 2" className="rounded-xl" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              <FormField control={form.control} name="description" render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea placeholder="Optional description…" className="rounded-xl resize-none" rows={2} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="ghost" onClick={() => setIsFormOpen(false)} className="rounded-xl">Cancel</Button>
                <Button type="submit" className="rounded-xl" disabled={createMutation.isPending || updateMutation.isPending}>
                  {editingItem ? "Save Changes" : "Add Item"}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this item?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently remove the item from the inventory and cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90 rounded-xl" disabled={deleteMutation.isPending}>
              {deleteMutation.isPending ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
