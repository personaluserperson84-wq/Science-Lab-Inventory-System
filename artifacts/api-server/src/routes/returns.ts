import { Router } from "express";
import { eq } from "drizzle-orm";
import { db, returnsTable, borrowsTable, itemsTable } from "@workspace/db";
import { GetReturnsQueryParams, CreateReturnBody } from "@workspace/api-zod";

const router = Router();

function requireAuth(req: any, res: any, next: any) {
  if (!req.session?.authenticated) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  next();
}

function formatReturn(r: typeof returnsTable.$inferSelect) {
  return {
    id: r.id,
    returnCode: r.returnCode,
    borrowId: r.borrowId,
    borrowCode: r.borrowCode,
    borrowerName: r.borrowerName,
    itemId: r.itemId,
    itemName: r.itemName,
    itemBarcode: r.itemBarcode,
    quantityReturned: r.quantityReturned,
    returnDate: r.returnDate,
    condition: r.condition,
    remarks: r.remarks ?? null,
    createdAt: r.createdAt.toISOString(),
  };
}

function generateReturnCode(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.floor(Math.random() * 9000) + 1000;
  return `RET-${y}${m}${d}-${rand}`;
}

router.get("/returns", requireAuth, async (req, res): Promise<void> => {
  const parsed = GetReturnsQueryParams.safeParse(req.query);
  const params = parsed.success ? parsed.data : {};

  let returns = await db.select().from(returnsTable).orderBy(returnsTable.createdAt);

  if (params.search) {
    const s = params.search.toLowerCase();
    returns = returns.filter(
      (r) =>
        r.borrowerName.toLowerCase().includes(s) ||
        r.returnCode.toLowerCase().includes(s) ||
        r.borrowCode.toLowerCase().includes(s) ||
        r.itemName.toLowerCase().includes(s) ||
        r.itemBarcode.toLowerCase().includes(s)
    );
  }

  if (params.from) {
    returns = returns.filter((r) => r.returnDate >= params.from!);
  }

  if (params.to) {
    returns = returns.filter((r) => r.returnDate <= params.to!);
  }

  res.json(returns.reverse().map(formatReturn));
});

router.post("/returns", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateReturnBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const d = parsed.data;

  // Fetch the borrow record
  const borrow = await db.select().from(borrowsTable).where(eq(borrowsTable.id, d.borrowId)).limit(1);
  if (borrow.length === 0) {
    res.status(400).json({ error: "Borrow record not found" });
    return;
  }

  const b = borrow[0];
  if (b.status === "returned") {
    res.status(400).json({ error: "Item already returned" });
    return;
  }

  if (d.quantityReturned > b.quantity) {
    res.status(400).json({ error: `Cannot return more than borrowed quantity (${b.quantity})` });
    return;
  }

  // Fetch the item
  const item = await db.select().from(itemsTable).where(eq(itemsTable.id, b.itemId)).limit(1);
  if (item.length === 0) {
    res.status(400).json({ error: "Item not found" });
    return;
  }

  const it = item[0];

  // Update item stock based on condition
  let stockToReturn = d.quantityReturned;
  let damageCount = 0;
  let lostCount = 0;

  if (d.condition === "damaged") {
    damageCount = d.quantityReturned;
    stockToReturn = 0;
  } else if (d.condition === "lost") {
    lostCount = d.quantityReturned;
    stockToReturn = 0;
  }

  const newAvailable = it.availableStock + stockToReturn;
  const newQuantity = d.condition === "lost" ? Math.max(0, it.quantity - lostCount) : it.quantity;
  let newStatus = it.status;
  if (newAvailable > 0 && it.status === "out_of_stock") {
    newStatus = "available";
  }
  if (d.condition === "damaged") {
    newStatus = "damaged";
  }

  await db
    .update(itemsTable)
    .set({
      availableStock: newAvailable,
      quantity: newQuantity,
      status: newStatus,
      updatedAt: new Date(),
    })
    .where(eq(itemsTable.id, b.itemId));

  // Update borrow status
  const borrowStatus = d.condition === "damaged" ? "returned_damaged" :
    d.condition === "lost" ? "lost" : "returned";

  await db
    .update(borrowsTable)
    .set({ status: borrowStatus, returnDate: d.returnDate })
    .where(eq(borrowsTable.id, d.borrowId));

  const returnCode = generateReturnCode();
  const created = await db
    .insert(returnsTable)
    .values({
      returnCode,
      borrowId: d.borrowId,
      borrowCode: b.borrowCode,
      borrowerName: b.borrowerName,
      itemId: b.itemId,
      itemName: b.itemName,
      itemBarcode: b.itemBarcode,
      quantityReturned: d.quantityReturned,
      returnDate: d.returnDate,
      condition: d.condition,
      remarks: d.remarks ?? null,
    })
    .returning();

  res.status(201).json(formatReturn(created[0]));
});

export default router;
