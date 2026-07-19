---
name: Barcode + item code pattern
description: How item codes and barcodes are generated for inventory items using the SERIAL id
---

## The rule
Insert items with a TEMP placeholder, retrieve the SERIAL id, then update to the real code.

## Why
Item codes follow `ITM-{id:05d}` and barcodes follow `LAB{id:04d}{timestamp:6d}`. Both depend on the database-assigned id which is only known after INSERT.

## How to apply
```ts
const tempInsert = await db.insert(itemsTable).values({ itemCode: "TEMP", barcode: `TEMP-${Date.now()}`, ...rest }).returning();
const id = tempInsert[0].id;
const itemCode = `ITM-${String(id).padStart(5, "0")}`;
const barcode = `LAB${String(id).padStart(4, "0")}${Date.now().toString().slice(-6)}`;
await db.update(itemsTable).set({ itemCode, barcode }).where(eq(itemsTable.id, id));
```
