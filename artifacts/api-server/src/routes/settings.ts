import { Router } from "express";
import { eq } from "drizzle-orm";
import { db, settingsTable } from "@workspace/db";
import { UpdateSettingsBody } from "@workspace/api-zod";

const router = Router();

function requireAuth(req: any, res: any, next: any) {
  if (!req.session?.authenticated) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  next();
}

router.get("/settings", requireAuth, async (req, res): Promise<void> => {
  const settings = await db.select().from(settingsTable).limit(1);
  if (settings.length === 0) {
    res.status(404).json({ error: "Settings not found" });
    return;
  }
  const s = settings[0];
  res.json({
    id: s.id,
    schoolName: s.schoolName,
    logoUrl: s.logoUrl,
    adminUsername: s.adminUsername,
  });
});

router.patch("/settings", requireAuth, async (req, res): Promise<void> => {
  const parsed = UpdateSettingsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }

  const settings = await db.select().from(settingsTable).limit(1);
  if (settings.length === 0) {
    res.status(404).json({ error: "Settings not found" });
    return;
  }

  const update: Record<string, unknown> = {};
  if (parsed.data.schoolName !== undefined) update.schoolName = parsed.data.schoolName;
  if (parsed.data.logoUrl !== undefined) update.logoUrl = parsed.data.logoUrl;
  if (parsed.data.adminUsername !== undefined) {
    update.adminUsername = parsed.data.adminUsername;
    req.session.username = parsed.data.adminUsername;
  }

  const updated = await db
    .update(settingsTable)
    .set(update)
    .where(eq(settingsTable.id, settings[0].id))
    .returning();

  const s = updated[0];
  res.json({
    id: s.id,
    schoolName: s.schoolName,
    logoUrl: s.logoUrl,
    adminUsername: s.adminUsername,
  });
});

export default router;
