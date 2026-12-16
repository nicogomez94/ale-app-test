import 'dotenv/config';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import prisma from './prisma.js';
import { documentKey, resolveLifeClient } from './lifeClientLink.js';

test('DNI and CUIT identify the same document without matching names', () => {
  assert.equal(documentKey('20-30123456-9'), documentKey('30.123.456'));
  assert.equal(documentKey('1234567'), documentKey('01.234.567'));
  assert.equal(documentKey(''), '');
  assert.equal(documentKey('123'), '');
});

test('permanent life links: tenant isolation, ambiguous documents, renames, correction and deletion', { skip: process.env.RUN_LOCAL_DB_TESTS !== 'true' }, async () => {
  assert.ok(['localhost', '127.0.0.1'].includes(new URL(process.env.DATABASE_URL!).hostname));
  const ids: string[] = [];
  try {
    for (let i=0;i<2;i++) { const u=await prisma.user.create({data:{email:`life-link-${crypto.randomUUID()}@example.invalid`,nombre:'Test',password:'test-not-login',referralCode:crypto.randomUUID()}}); ids.push(u.id); }
    const c=await prisma.client.create({data:{userId:ids[0],nombre:'Same name',dni:'30123456',email:'test@example.invalid',telefono:'123'}});
    assert.equal(await resolveLifeClient(ids[0],{cuit:'20-30123456-9'}),c.id);
    await assert.rejects(resolveLifeClient(ids[1],{clienteId:c.id}),/CLIENT_NOT_FOUND/);
    const l=await prisma.lifePolicy.create({data:{userId:ids[0],clienteId:c.id,cliente:c.nombre,cuit:c.dni,tipo:'RETIRO',aseguradora:'Test'}});
    await prisma.client.update({where:{id:c.id},data:{nombre:'Changed name',dni:'40123456'}});
    assert.equal((await prisma.lifePolicy.findUniqueOrThrow({where:{id:l.id}})).clienteId,c.id);
    const duplicate=await prisma.client.create({data:{userId:ids[0],nombre:'Same name',dni:'40123456',email:'test@example.invalid',telefono:'123'}});
    assert.equal(await resolveLifeClient(ids[0],{cuit:'40123456'}),null);
    assert.equal(await resolveLifeClient(ids[0],{clienteId:duplicate.id},c.id),duplicate.id);
    assert.equal(await resolveLifeClient(ids[0],{clienteId:null},c.id),null);
    await prisma.client.delete({where:{id:c.id}});
    assert.equal((await prisma.lifePolicy.findUniqueOrThrow({where:{id:l.id}})).clienteId,null);
  } finally { await prisma.user.deleteMany({where:{id:{in:ids}}}); await prisma.$disconnect(); }
});
