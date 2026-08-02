import { INestApplication } from "@nestjs/common";
import { UserRole } from "@prisma/client";
import request from "supertest";
import { buildTestApp, uniqueEmail } from "./test-app.factory";
import { PrismaService } from "../src/prisma/prisma.service";

describe("Gestão de catálogo — Operação (User Story 5)", () => {
  let app: INestApplication;
  let prisma: PrismaService;

  afterEach(async () => {
    await app?.close();
  });

  async function registerOperator(server: any) {
    const email = uniqueEmail("catalog-operator");
    const res = await request(server).post("/auth/register").send({ email, password: "senha12345" }).expect(201);
    await prisma.user.update({ where: { id: res.body.user.id }, data: { role: UserRole.OPERATOR } });
    return { Authorization: `Bearer ${res.body.accessToken}` };
  }

  it("lista o catálogo e atualiza disponibilidade informativa (stock/marketplaceUrl)", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();
    const auth = await registerOperator(server);

    const product = await prisma.storeProduct.create({
      data: { name: "Miniatura arquitetônica", priceBrl: 119.9, stock: 2, marketplaceUrl: "https://shopee.com.br/original" }
    });

    const listRes = await request(server).get("/admin/operations/catalog").set(auth).expect(200);
    expect(listRes.body.products.some((p: { id: string }) => p.id === product.id)).toBe(true);

    const patchRes = await request(server).patch(`/admin/operations/catalog/${product.id}`).set(auth).send({ stock: 10 }).expect(200);
    expect(patchRes.body.stock).toBe(10);
    expect(patchRes.body.marketplaceUrl).toBe("https://shopee.com.br/original"); // não alterado por não ter sido enviado
  });

  it("rejeita acesso ao catálogo administrativo sem papel de operador/admin (403)", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();

    const customerEmail = uniqueEmail("catalog-customer");
    const res = await request(server).post("/auth/register").send({ email: customerEmail, password: "senha12345" }).expect(201);
    const auth = { Authorization: `Bearer ${res.body.accessToken}` };

    await request(server).get("/admin/operations/catalog").set(auth).expect(403);
  });
});
