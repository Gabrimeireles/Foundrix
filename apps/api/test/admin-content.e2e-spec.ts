import { INestApplication } from "@nestjs/common";
import { UserRole } from "@prisma/client";
import request from "supertest";
import { buildTestApp, uniqueEmail } from "./test-app.factory";
import { PrismaService } from "../src/prisma/prisma.service";

describe("Conteúdo — Admin (catálogo + biblioteca)", () => {
  let app: INestApplication;
  let prisma: PrismaService;

  afterEach(async () => {
    await app?.close();
  });

  async function registerOperator(server: any) {
    const email = uniqueEmail("content-operator");
    const res = await request(server).post("/auth/register").send({ email, password: "senha12345" }).expect(201);
    await prisma.user.update({ where: { id: res.body.user.id }, data: { role: UserRole.OPERATOR } });
    return { Authorization: `Bearer ${res.body.accessToken}` };
  }

  it("publica um produto novo no catálogo e ele aparece na listagem pública", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();
    const auth = await registerOperator(server);

    const res = await request(server)
      .post("/admin/content/products")
      .set(auth)
      .send({ name: "Vaso geométrico P", priceBrl: 89.9, marketplaceUrl: "https://shopee.com.br/produto-novo" })
      .expect(201);
    expect(res.body.name).toBe("Vaso geométrico P");

    const listRes = await request(server).get("/store/products").expect(200);
    expect(listRes.body.products.some((p: { id: string }) => p.id === res.body.id)).toBe(true);
  });

  it("rejeita produto sem nome (400)", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();
    const auth = await registerOperator(server);

    await request(server).post("/admin/content/products").set(auth).send({ priceBrl: 10, marketplaceUrl: "https://x.com" }).expect(400);
  });

  it("publica uma peça nova na biblioteca e ela aparece na listagem pública", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();
    const auth = await registerOperator(server);

    const res = await request(server)
      .post("/admin/content/library")
      .set(auth)
      .send({ title: "Cartoon de família — Ana P.", category: "família", imageUrl: "https://placehold.co/400x400?text=Peca" })
      .expect(201);
    expect(res.body.title).toBe("Cartoon de família — Ana P.");

    const listRes = await request(server).get("/library").expect(200);
    expect(listRes.body.items.some((i: { id: string }) => i.id === res.body.id)).toBe(true);
  });

  it("rejeita peça de biblioteca sem imageUrl (400)", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();
    const auth = await registerOperator(server);

    await request(server).post("/admin/content/library").set(auth).send({ title: "Peça sem imagem" }).expect(400);
  });

  it("rejeita acesso sem papel de operador/admin (403)", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();

    const customerEmail = uniqueEmail("content-customer");
    const res = await request(server).post("/auth/register").send({ email: customerEmail, password: "senha12345" }).expect(201);
    const auth = { Authorization: `Bearer ${res.body.accessToken}` };

    await request(server).post("/admin/content/products").set(auth).send({ name: "x", priceBrl: 1, marketplaceUrl: "https://x.com" }).expect(403);
  });
});
