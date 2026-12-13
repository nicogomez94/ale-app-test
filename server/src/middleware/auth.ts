import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import prisma from "../lib/prisma.js";

const JWT_SECRET = process.env.JWT_SECRET || "change-this-secret";

export interface AuthRequest extends Request {
  userId?: string;
  actorId?: string;
}

export async function authMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    res.status(401).json({ error: "Token requerido" });
    return;
  }

  const token = header.split(" ")[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };
    const actor = await prisma.user.findUnique({ where: { id: decoded.userId }, select: { id: true, teamOwnerId: true, estado: true } });
    if (!actor || actor.estado !== "ACTIVO") { res.status(401).json({ error: "Usuario inactivo o inexistente" }); return; }
    req.actorId = actor.id;
    req.userId = actor.teamOwnerId || actor.id;
    next();
  } catch {
    res.status(401).json({ error: "Token inválido o expirado" });
  }
}

export function generateToken(userId: string): string {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: "30d" });
}
