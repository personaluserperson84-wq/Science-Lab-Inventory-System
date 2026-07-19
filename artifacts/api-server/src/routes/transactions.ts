import { Router } from "express";
import { db, borrowsTable, returnsTable } from "@workspace/db";
import { GetTransactionsQueryParams } from "@workspace/api-zod";

const router = Router();

function requireAuth(req: any, res: any, next: any) {
  if (!req.session?.authenticated) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  next();
}

router.get("/transactions", requireAuth, async (req, res): Promise<void> => {
  const parsed = GetTransactionsQueryParams.safeParse(req.query);
  const params = parsed.success ? parsed.data : {};

  const borrows = await db.select().from(borrowsTable);
  const returns = await db.select().from(returnsTable);

  const borrowTxns = borrows.map((b) => ({
    id: b.id * 1000,
    type: "BORROW",
    referenceCode: b.borrowCode,
    borrowerName: b.borrowerName,
    itemName: b.itemName,
    itemBarcode: b.itemBarcode,
    quantity: b.quantity,
    date: b.borrowDate,
    status: b.status,
    details: `Grade/Section: ${b.gradeSection} | Teacher: ${b.teacher} | Subject: ${b.subject}`,
  }));

  const returnTxns = returns.map((r) => ({
    id: r.id * 1000 + 1,
    type: "RETURN",
    referenceCode: r.returnCode,
    borrowerName: r.borrowerName,
    itemName: r.itemName,
    itemBarcode: r.itemBarcode,
    quantity: r.quantityReturned,
    date: r.returnDate,
    status: r.condition,
    details: r.remarks ?? null,
  }));

  let all = [...borrowTxns, ...returnTxns].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  if (params.search) {
    const s = params.search.toLowerCase();
    all = all.filter(
      (t) =>
        t.borrowerName.toLowerCase().includes(s) ||
        t.referenceCode.toLowerCase().includes(s) ||
        t.itemName.toLowerCase().includes(s) ||
        t.itemBarcode.toLowerCase().includes(s)
    );
  }

  if (params.type && params.type !== "all") {
    all = all.filter((t) => t.type === params.type!.toUpperCase());
  }

  if (params.from) {
    all = all.filter((t) => t.date >= params.from!);
  }

  if (params.to) {
    all = all.filter((t) => t.date <= params.to!);
  }

  res.json(all);
});

export default router;
