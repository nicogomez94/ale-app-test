import { Router, Response } from "express";
import bcrypt from "bcrypt";
import prisma from "../lib/prisma.js";
import { authMiddleware, AuthRequest } from "../middleware/auth.js";

export const profileRouter = Router();

profileRouter.get("/public/:id", async (req: AuthRequest, res: Response) => {
  try {
    const producer = await prisma.user.findFirst({
      where: { id: req.params.id, estado: "ACTIVO", publicProfileEnabled: true },
      select: { id: true, nombre: true, telefono: true, email: true, direccion: true, avatar: true, matriculaPas: true },
    });
    if (!producer) { res.status(404).json({ error: "Productor no encontrado" }); return; }
    res.json(producer);
  } catch {
    res.status(500).json({ error: "No se pudo cargar el perfil público" });
  }
});
profileRouter.use(authMiddleware);

profileRouter.get("/team", async (req: AuthRequest, res: Response) => {
  const owner = await prisma.user.findUnique({ where: { id: req.userId! }, select: { plan: true, isAdmin: true } });
  if (req.actorId !== req.userId || owner?.plan !== "AGENCIA") { res.status(403).json({ error: "Disponible para el administrador del equipo Agencia" }); return; }
  const members = await prisma.user.findMany({ where: { teamOwnerId: req.userId! }, select: { id: true, nombre: true, email: true, estado: true, createdAt: true }, orderBy: { createdAt: "asc" } });
  res.json(members);
});

profileRouter.post("/team", async (req: AuthRequest, res: Response) => {
  try {
    const owner = await prisma.user.findUnique({ where: { id: req.userId! }, select: { plan: true } });
    if (req.actorId !== req.userId || owner?.plan !== "AGENCIA") { res.status(403).json({ error: "Disponible para el administrador del equipo Agencia" }); return; }
    const nombre = String(req.body?.nombre || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    if (nombre.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) { res.status(400).json({ error: "Ingresá nombre, correo válido y una contraseña de al menos 8 caracteres" }); return; }
    if (await prisma.user.findUnique({ where: { email } })) { res.status(409).json({ error: "Ese correo ya está registrado" }); return; }
    const member = await prisma.user.create({
      data: { nombre, email, password: await bcrypt.hash(password, 12), plan: "AGENCIA", teamOwnerId: req.userId!, referralCode: `TEAM-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}` },
      select: { id: true, nombre: true, email: true, estado: true, createdAt: true },
    });
    res.status(201).json(member);
  } catch (error) { console.error("Create team member error:", error); res.status(500).json({ error: "No se pudo crear el productor" }); }
});

profileRouter.patch("/team/:id", async (req: AuthRequest, res: Response) => {
  try {
    const owner = await prisma.user.findUnique({ where: { id: req.userId! }, select: { plan: true } });
    if (req.actorId !== req.userId || owner?.plan !== "AGENCIA") { res.status(403).json({ error: "No autorizado" }); return; }
    const member = await prisma.user.findFirst({ where: { id: req.params.id, teamOwnerId: req.userId! } });
    if (!member) { res.status(404).json({ error: "Productor no encontrado" }); return; }
    const estado = req.body?.estado === "INACTIVO" ? "INACTIVO" : req.body?.estado === "ACTIVO" ? "ACTIVO" : null;
    if (!estado) { res.status(400).json({ error: "Estado inválido" }); return; }
    const updated = await prisma.user.update({ where: { id: member.id }, data: { estado }, select: { id: true, nombre: true, email: true, estado: true, createdAt: true } });
    res.json(updated);
  } catch (error) { console.error("Update team member error:", error); res.status(500).json({ error: "No se pudo actualizar el productor" }); }
});

// Get profile
profileRouter.get("/", async (req: AuthRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.actorId },
      select: {
        id: true,
        email: true,
        nombre: true,
        telefono: true,
        direccion: true,
        avatar: true,
        publicProfileEnabled: true,
        matriculaPas: true,
        lastLogin: true,
        plan: true,
        createdAt: true,
      },
    });

    if (!user) {
      res.status(404).json({ error: "Usuario no encontrado" });
      return;
    }

    res.json(user);
  } catch (error) {
    console.error("Get profile error:", error);
    res.status(500).json({ error: "Error interno del servidor" });
  }
});

// Update profile
profileRouter.put("/", async (req: AuthRequest, res: Response) => {
  try {
    const { nombre, email, telefono, direccion, avatar, publicProfileEnabled } = req.body;

    // If email changes, check uniqueness
    if (email) {
      const existing = await prisma.user.findFirst({
        where: { email, NOT: { id: req.actorId } },
      });
      if (existing) {
        res.status(409).json({ error: "El email ya está en uso" });
        return;
      }
    }

    const user = await prisma.user.update({
      where: { id: req.actorId },
      data: {
        nombre,
        email,
        telefono,
        direccion,
        avatar,
        publicProfileEnabled: Boolean(publicProfileEnabled),
      },
      select: {
        id: true,
        email: true,
        nombre: true,
        telefono: true,
        direccion: true,
        avatar: true,
        publicProfileEnabled: true,
        matriculaPas: true,
      },
    });

    res.json(user);
  } catch (error) {
    console.error("Update profile error:", error);
    res.status(500).json({ error: "Error interno del servidor" });
  }
});

// Change password
profileRouter.put("/password", async (req: AuthRequest, res: Response) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      res.status(400).json({ error: "Contraseña actual y nueva son requeridas" });
      return;
    }

    if (newPassword.length < 6) {
      res.status(400).json({ error: "La contraseña debe tener al menos 6 caracteres" });
      return;
    }

    const user = await prisma.user.findUnique({ where: { id: req.actorId } });
    if (!user) {
      res.status(404).json({ error: "Usuario no encontrado" });
      return;
    }

    const validPassword = await bcrypt.compare(currentPassword, user.password);
    if (!validPassword) {
      res.status(401).json({ error: "Contraseña actual incorrecta" });
      return;
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({
      where: { id: req.actorId },
      data: { password: hashedPassword },
    });

    res.json({ message: "Contraseña actualizada correctamente" });
  } catch (error) {
    console.error("Change password error:", error);
    res.status(500).json({ error: "Error interno del servidor" });
  }
});
