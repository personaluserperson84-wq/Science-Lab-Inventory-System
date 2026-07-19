import { Router } from "express";
import { eq, ilike, and, or } from "drizzle-orm";
import { db, itemsTable } from "@workspace/db";
import {
  GetItemsQueryParams,
  GetItemParams,
  GetItemByBarcodeParams,
  CreateItemBody,
  UpdateItemParams,
  UpdateItemBody,
  DeleteItemParams,
} from "@workspace/api-zod";

const router = Router();

function requireAuth(req: any, res: any, next: any) {
  if (!req.session?.authenticated) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  next();
}

function formatItem(item: typeof itemsTable.$inferSelect) {
  return {
    id: item.id,
    itemCode: item.itemCode,
    barcode: item.barcode,
    name: item.name,
    category: item.category,
    description: item.description ?? null,
    quantity: item.quantity,
    availableStock: item.availableStock,
    unit: item.unit,
    storageLocation: item.storageLocation ?? null,
    status: item.status,
    dateAdded: item.dateAdded.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
  };
}

function generateItemCode(id: number): string {
  return `ITM-${String(id).padStart(5, "0")}`;
}

function generateBarcode(id: number): string {
  const timestamp = Date.now().toString().slice(-6);
  return `LAB${String(id).padStart(4, "0")}${timestamp}`;
}

router.get("/items", requireAuth, async (req, res): Promise<void> => {
  const parsed = GetItemsQueryParams.safeParse(req.query);
  const params = parsed.success ? parsed.data : {};

  let items = await db.select().from(itemsTable);

  if (params.search) {
    const s = params.search.toLowerCase();
    items = items.filter(
      (i) =>
        i.name.toLowerCase().includes(s) ||
        i.barcode.toLowerCase().includes(s) ||
        i.itemCode.toLowerCase().includes(s) ||
        i.category.toLowerCase().includes(s)
    );
  }

  if (params.category && params.category !== "all") {
    items = items.filter((i) => i.category === params.category);
  }

  if (params.status && params.status !== "all") {
    items = items.filter((i) => i.status === params.status);
  }

  if (params.sortBy) {
    const order = params.sortOrder === "desc" ? -1 : 1;
    items.sort((a: any, b: any) => {
      const av = a[params.sortBy!] ?? "";
      const bv = b[params.sortBy!] ?? "";
      if (av < bv) return -1 * order;
      if (av > bv) return 1 * order;
      return 0;
    });
  }

  res.json(items.map(formatItem));
});

router.get("/items/barcode/:barcode", requireAuth, async (req, res): Promise<void> => {
  const barcode = Array.isArray(req.params.barcode) ? req.params.barcode[0] : req.params.barcode;
  const item = await db.select().from(itemsTable).where(eq(itemsTable.barcode, barcode)).limit(1);
  if (item.length === 0) {
    res.status(404).json({ error: "Item not found" });
    return;
  }
  res.json(formatItem(item[0]));
});

router.get("/items/:id", requireAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const item = await db.select().from(itemsTable).where(eq(itemsTable.id, id)).limit(1);
  if (item.length === 0) {
    res.status(404).json({ error: "Item not found" });
    return;
  }
  res.json(formatItem(item[0]));
});

router.post("/items", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateItemBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const d = parsed.data;

  // Insert a placeholder first to get the ID
  const tempInsert = await db
    .insert(itemsTable)
    .values({
      itemCode: "TEMP",
      barcode: `TEMP-${Date.now()}`,
      name: d.name,
      category: d.category,
      description: d.description ?? null,
      quantity: d.quantity,
      availableStock: d.quantity,
      unit: d.unit,
      storageLocation: d.storageLocation ?? null,
      status: d.status ?? "available",
      updatedAt: new Date(),
    })
    .returning();

  const id = tempInsert[0].id;
  const itemCode = generateItemCode(id);
  const barcode = generateBarcode(id);

  const updated = await db
    .update(itemsTable)
    .set({ itemCode, barcode })
    .where(eq(itemsTable.id, id))
    .returning();

  res.status(201).json(formatItem(updated[0]));
});

router.patch("/items/:id", requireAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const parsed = UpdateItemBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const existing = await db.select().from(itemsTable).where(eq(itemsTable.id, id)).limit(1);
  if (existing.length === 0) {
    res.status(404).json({ error: "Item not found" });
    return;
  }

  const d = parsed.data;
  const update: Record<string, unknown> = { updatedAt: new Date() };
  if (d.name !== undefined) update.name = d.name;
  if (d.category !== undefined) update.category = d.category;
  if (d.description !== undefined) update.description = d.description;
  if (d.unit !== undefined) update.unit = d.unit;
  if (d.storageLocation !== undefined) update.storageLocation = d.storageLocation;
  if (d.status !== undefined) update.status = d.status;
  if (d.quantity !== undefined) {
    const diff = d.quantity - existing[0].quantity;
    update.quantity = d.quantity;
    update.availableStock = Math.max(0, existing[0].availableStock + diff);
  }

  const updated = await db
    .update(itemsTable)
    .set(update)
    .where(eq(itemsTable.id, id))
    .returning();

  res.json(formatItem(updated[0]));
});

router.delete("/items/:id", requireAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  await db.delete(itemsTable).where(eq(itemsTable.id, id));
  res.json({ message: "Item deleted" });
});

export default router;
