import { Router } from "express";
import { db, itemsTable, borrowsTable, returnsTable } from "@workspace/db";
import { GetDashboardRecentTransactionsQueryParams } from "@workspace/api-zod";

const router = Router();

function requireAuth(req: any, res: any, next: any) {
  if (!req.session?.authenticated) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  next();
}

router.get("/dashboard/stats", requireAuth, async (req, res): Promise<void> => {
  const items = await db.select().from(itemsTable);
  const borrows = await db.select().from(borrowsTable);

  const now = new Date().toISOString().split("T")[0];

  const totalItems = items.length;
  const availableItems = items.filter((i) => i.availableStock > 0).length;
  const borrowedItems = borrows.filter((b) => b.status === "borrowed").length;
  const returnedItems = borrows.filter((b) =>
    ["returned", "returned_damaged"].includes(b.status)
  ).length;
  const damagedItems = items.filter((i) => i.status === "damaged").length;
  const lostItems = borrows.filter((b) => b.status === "lost").length;
  const lowStockItems = items.filter((i) => i.availableStock > 0 && i.availableStock <= 5).length;
  const overdueItems = borrows.filter(
    (b) => b.status === "borrowed" && b.dueDate < now
  ).length;

  res.json({
    totalItems,
    availableItems,
    borrowedItems,
    returnedItems,
    damagedItems,
    lostItems,
    lowStockItems,
    overdueItems,
  });
});

router.get("/dashboard/recent-transactions", requireAuth, async (req, res): Promise<void> => {
  const parsed = GetDashboardRecentTransactionsQueryParams.safeParse(req.query);
  const limit = parsed.success && parsed.data.limit ? parsed.data.limit : 10;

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
    details: `Grade/Section: ${b.gradeSection}`,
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

  const all = [...borrowTxns, ...returnTxns]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, limit);

  res.json(all);
});

router.get("/dashboard/charts", requireAuth, async (req, res): Promise<void> => {
  const items = await db.select().from(itemsTable);
  const borrows = await db.select().from(borrowsTable);

  // Borrows by month (last 6 months)
  const monthLabels: string[] = [];
  const monthCounts: Record<string, number> = {};
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const label = d.toLocaleString("default", { month: "short", year: "2-digit" });
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    monthLabels.push(label);
    monthCounts[key] = 0;
  }

  for (const b of borrows) {
    const key = b.borrowDate.slice(0, 7);
    if (monthCounts[key] !== undefined) {
      monthCounts[key]++;
    }
  }

  const borrowsByMonth = Object.entries(monthCounts).map(([key, value], idx) => ({
    label: monthLabels[idx],
    value,
  }));

  // Items by category
  const catMap: Record<string, number> = {};
  for (const item of items) {
    catMap[item.category] = (catMap[item.category] ?? 0) + 1;
  }
  const itemsByCategory = Object.entries(catMap).map(([label, value]) => ({ label, value }));

  // Stock status
  const stockStatus = [
    { label: "Available", value: items.filter((i) => i.availableStock > 0 && i.status !== "damaged").length },
    { label: "Out of Stock", value: items.filter((i) => i.availableStock === 0 && i.status !== "damaged").length },
    { label: "Low Stock", value: items.filter((i) => i.availableStock > 0 && i.availableStock <= 5).length },
    { label: "Damaged", value: items.filter((i) => i.status === "damaged").length },
  ];

  res.json({ borrowsByMonth, itemsByCategory, stockStatus });
});

export default router;
