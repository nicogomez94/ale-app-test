import prisma from './prisma.js';
export function documentKey(value: unknown): string {
  const digits = String(value || '').replace(/\D/g, '');
  if (digits.length === 11) return digits.slice(2, 10);
  return digits.length >= 7 && digits.length <= 8 ? digits.padStart(8, '0') : '';
}
export async function resolveLifeClient(userId: string, body: any, existingId?: string | null) {
  if (Object.prototype.hasOwnProperty.call(body, 'clienteId')) {
    if (!body.clienteId) return null;
    const client = await prisma.client.findFirst({where: {id: String(body.clienteId), userId}});
    if (!client) throw new Error('CLIENT_NOT_FOUND');
    return client.id;
  }
  if (existingId) return existingId;
  const key = documentKey(body.cuit);
  if (!key) return null;
  const clients = await prisma.client.findMany({where: {userId}, select: {id:true,dni:true}});
  const matches = clients.filter(client => documentKey(client.dni) === key);
  return matches.length === 1 ? matches[0].id : null;
}
