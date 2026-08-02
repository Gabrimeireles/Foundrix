import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { buildTestApp } from "./test-app.factory";

describe("Health", () => {
  let app: INestApplication;

  afterEach(async () => {
    await app?.close();
  });

  it("GET /health responds 200 with status ok", async () => {
    app = await buildTestApp();
    const res = await request(app.getHttpServer()).get("/health").expect(200);
    expect(res.body).toEqual({ status: "ok" });
  });
});
