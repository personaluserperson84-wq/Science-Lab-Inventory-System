import { Router } from "express";
import bcrypt from "bcrypt";
import { eq } from "drizzle-orm";
import { db, settingsTable } from "@workspace/db";
import {
  LoginBody,
  ChangePasswordBody,
} from "@workspace/api-zod";

declare module "express-session" {
  interface SessionData {
    authenticated: boolean;
    username: string;
  }
}

const router = Router();

router.get("/auth/session", async (req, res): Promise<void> => {
  if (req.session.authenticated) {
    res.json({ authenticated: true, username: req.session.username });
  } else {
    res.status(401).json({ error: "Not authenticated" });
  }
});

router.post("/auth/login", async (req, res): Promise<void> => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }

  const { username, password } = parsed.data;

  const settings = await db.select().from(settingsTable).limit(1);
  if (settings.length === 0) {
    res.status(401).json({ error: "System not initialized" });
    return;
  }

  const s = settings[0];
  if (s.adminUsername !== username) {
    res.status(401).json({ error: "Invalid username or password" });
    return;
  }

  const valid = await bcrypt.compare(password, s.adminPasswordHash);
  if (!valid) {
    res.status(401).json({ error: "Invalid username or password" });
    return;
  }

  req.session.authenticated = true;
  req.session.username = username;
  res.json({ authenticated: true, username });
});

router.post("/auth/logout", async (req, res): Promise<void> => {
  req.session.destroy(() => {
    res.json({ message: "Logged out" });
  });
});

router.post("/auth/change-password", async (req, res): Promise<void> => {
  if (!req.session.authenticated) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const parsed = ChangePasswordBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }

  const { currentPassword, newPassword } = parsed.data;

  const settings = await db.select().from(settingsTable).limit(1);
  if (settings.length === 0) {
    res.status(400).json({ error: "System not initialized" });
    return;
  }

  const valid = await bcrypt.compare(currentPassword, settings[0].adminPasswordHash);
  if (!valid) {
    res.status(400).json({ error: "Current password is incorrect" });
    return;
  }

  if (newPassword.length < 6) {
    res.status(400).json({ error: "New password must be at least 6 characters" });
    return;
  }

  const hash = await bcrypt.hash(newPassword, 10);
  await db.update(settingsTable).set({ adminPasswordHash: hash }).where(eq(settingsTable.id, settings[0].id));

  res.json({ message: "Password changed successfully" });
});

export default router;
