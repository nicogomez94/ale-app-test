ALTER TABLE "LifePolicy" ADD COLUMN "clienteId" TEXT;
CREATE INDEX "LifePolicy_clienteId_idx" ON "LifePolicy"("clienteId");
ALTER TABLE "LifePolicy" ADD CONSTRAINT "LifePolicy_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;
WITH documents AS (
 SELECT id, "userId", regexp_replace(dni, '[^0-9]', '', 'g') AS doc FROM "Client"
), candidates AS (
 SELECT l.id, min(c.id) AS client_id FROM "LifePolicy" l JOIN documents c ON c."userId"=l."userId"
 AND (CASE WHEN length(c.doc)=11 THEN substring(c.doc FROM 3 FOR 8) ELSE lpad(c.doc,8,'0') END)=
 (CASE WHEN length(regexp_replace(l.cuit,'[^0-9]','','g'))=11 THEN substring(regexp_replace(l.cuit,'[^0-9]','','g') FROM 3 FOR 8) ELSE lpad(regexp_replace(l.cuit,'[^0-9]','','g'),8,'0') END)
 WHERE length(c.doc) BETWEEN 7 AND 11 AND length(regexp_replace(l.cuit,'[^0-9]','','g')) BETWEEN 7 AND 11
 GROUP BY l.id HAVING count(*)=1
) UPDATE "LifePolicy" l SET "clienteId"=c.client_id FROM candidates c WHERE l.id=c.id;
