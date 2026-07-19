import { Router } from "express";
import { eq, and } from "drizzle-orm";
import { db, borrowsTable, itemsTable, returnsTable } from "@workspace/db";
import {
  GetBorrowsQueryParams,
  GetBorrowParams,
  CreateBorrowBody,
} from "@workspace/api-zod";

const router = Router();

function requireAuth(req: any, res: any, next: any) {
  if (!req.session?.authenticated) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  next();
}

function formatBorrow(b: typeof borrowsTable.$inferSelect) {
  return {
    id: b.id,
    borrowCode: b.borrowCode,
    borrowerName: b.borrowerName,
    studentId: b.studentId,
    gradeSection: b.gradeSection,
    teacher: b.teacher,
    subject: b.subject,
    itemId: b.itemId,
    itemName: b.itemName,
    itemBarcode: b.itemBarcode,
    quantity: b.quantity,
    borrowDate: b.borrowDate,
    dueDate: b.dueDate,
    returnDate: b.returnDate ?? null,
    status: b.status,
    remarks: b.remarks ?? null,
    createdAt: b.createdAt.toISOString(),
  };
}

function generateBorrowCode(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.floor(Math.random() * 9000) + 1000;
  return `BRW-${y}${m}${d}-${rand}`;
}

router.get("/borrows", requireAuth, async (req, res): Promise<void> => {
  const parsed = GetBorrowsQueryParams.safeParse(req.query);
  const params = parsed.success ? parsed.data : {};

  let borrows = await db.select().from(borrowsTable).orderBy(borrowsTable.createdAt);

  if (params.search) {
    const s = params.search.toLowerCase();
    borrows = borrows.filter(
      (b) =>
        b.borrowerName.toLowerCase().includes(s) ||
        b.borrowCode.toLowerCase().includes(s) ||
        b.studentId.toLowerCase().includes(s) ||
        b.itemName.toLowerCase().includes(s) ||
        b.itemBarcode.toLowerCase().includes(s)
    );
  }

  if (params.status && params.status !== "all") {
    borrows = borrows.filter((b) => b.status === params.status);
  }

  if (params.from) {
    borrows = borrows.filter((b) => b.borrowDate >= params.from!);
  }

  if (params.to) {
    borrows = borrows.filter((b) => b.borrowDate <= params.to!);
  }

  res.json(borrows.reverse().map(formatBorrow));
});

router.get("/borrows/:id", requireAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const borrow = await db.select().from(borrowsTable).where(eq(borrowsTable.id, id)).limit(1);
  if (borrow.length === 0) {
    res.status(404).json({ error: "Borrow not found" });
    return;
  }
  res.json(formatBorrow(borrow[0]));
});

router.post("/borrows", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateBorrowBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const d = parsed.data;

  // Fetch the item
  const item = await db.select().from(itemsTable).where(eq(itemsTable.id, d.itemId)).limit(1);
  if (item.length === 0) {
    res.status(400).json({ error: "Item not found" });
    return;
  }

  const it = item[0];
  if (it.availableStock < d.quantity) {
    res.status(400).json({ error: `Insufficient stock. Available: ${it.availableStock}` });
    return;
  }

  // Deduct stock
  const newAvailable = it.availableStock - d.quantity;
  const newStatus = newAvailable === 0 ? "out_of_stock" : it.status;
  await db
    .update(itemsTable)
    .set({ availableStock: newAvailable, status: newStatus, updatedAt: new Date() })
    .where(eq(itemsTable.id, d.itemId));

  const borrowCode = generateBorrowCode();
  const created = await db
    .insert(borrowsTable)
    .values({
      borrowCode,
      borrowerName: d.borrowerName,
      studentId: d.studentId,
      gradeSection: d.gradeSection,
      teacher: d.teacher,
      subject: d.subject,
      itemId: d.itemId,
      itemName: it.name,
      itemBarcode: it.barcode,
      quantity: d.quantity,
      borrowDate: d.borrowDate,
      dueDate: d.dueDate,
      status: "borrowed",
      remarks: d.remarks ?? null,
    })
    .returning();

  res.status(201).json(formatBorrow(created[0]));
});

export default router;
