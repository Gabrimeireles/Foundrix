import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import cookieParser from "cookie-parser";
import * as crypto from "crypto";
import { AppModule } from "../src/app.module";
import {
  CARTOON_GENERATION_PROVIDER,
  MESH_3D_GENERATION_PROVIDER,
  CartoonGenerationProvider,
  Mesh3dGenerationProvider
} from "../src/modules/generation/providers/generation-provider.interface";
import { STRIPE_CLIENT } from "../src/modules/payments/stripe-client.provider";
import { RESEND_CLIENT } from "../src/common/resend-client.provider";
import { MeshProcessingService } from "../src/modules/generation/mesh-processing.service";
import { MeshValidationService } from "../src/modules/generation/mesh-validation.service";
import { createTestGlbBuffer, createTestPng } from "./fixtures/create-test-glb";

export const fakeCartoonProvider: CartoonGenerationProvider = {
  async generateCartoon() {
    return { outputBuffer: createTestPng(), outputMimeType: "image/png", costUsd: 0.08, providerName: "fake-openai" };
  }
};

export const fakeMesh3dProvider: Mesh3dGenerationProvider = {
  async generateMesh() {
    return { outputBuffer: createTestGlbBuffer(), outputMimeType: "model/gltf-binary", costUsd: 0.35, providerName: "fake-meshy" };
  }
};

/** Provider que sempre falha — usado nos testes de caminho de erro do provider externo. */
export const failingCartoonProvider: CartoonGenerationProvider = {
  async generateCartoon() {
    throw new Error("provider indisponível (teste)");
  }
};

/**
 * MeshProcessingService/MeshValidationService usam @gltf-transform/core,
 * cuja cadeia de dependências ESM-only não interopera com o CJS runtime
 * do Jest (o app real funciona normalmente — testado via boot manual de
 * `node dist/src/main.js`). Mockados aqui como fronteira de biblioteca
 * externa, no mesmo espírito dos fakes de provider de geração acima.
 */
export const fakeMeshProcessingService: Pick<MeshProcessingService, "decimateAndWatermark"> = {
  async decimateAndWatermark(glbBuffer: Buffer) {
    return Buffer.concat([glbBuffer, Buffer.from("-decimated-watermarked")]);
  }
};

export const fakeMeshValidationService: Pick<MeshValidationService, "validate"> = {
  async validate() {
    return { flaggedProblematic: false, flagReason: null };
  }
};

/**
 * Stripe fake — evita chamada de rede real em teste. `paymentIntents.create`
 * devolve um id previsível; `webhooks.constructEvent` pula a verificação de
 * assinatura real e só faz JSON.parse do rawBody (os testes de webhook
 * mandam o "evento" já pronto no corpo, sem precisar simular a assinatura
 * HMAC real do Stripe).
 */
export function createFakeStripeClient() {
  return {
    paymentIntents: {
      create: async (params: { amount: number; currency: string; metadata?: Record<string, string> }) => {
        const id = `pi_test_${crypto.randomBytes(8).toString("hex")}`;
        return {
          id,
          client_secret: `${id}_secret_${crypto.randomBytes(8).toString("hex")}`, // convenção real do Stripe: id extraível do client_secret
          amount: params.amount,
          currency: params.currency,
          metadata: params.metadata
        };
      }
    },
    webhooks: {
      constructEvent: (rawBody: Buffer) => JSON.parse(rawBody.toString("utf-8"))
    }
  };
}

/** Resend fake — evita chamada de rede real em teste; só registra o envio. */
export function createFakeResendClient() {
  return {
    emails: {
      send: async (params: { to: string | string[]; subject: string }) => ({ data: { id: `email_test_${crypto.randomBytes(8).toString("hex")}` }, error: null, ...params })
    }
  };
}

export async function buildTestApp(overrides?: {
  cartoonProvider?: CartoonGenerationProvider;
  mesh3dProvider?: Mesh3dGenerationProvider;
}): Promise<INestApplication> {
  const moduleBuilder = Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(CARTOON_GENERATION_PROVIDER)
    .useValue(overrides?.cartoonProvider ?? fakeCartoonProvider)
    .overrideProvider(MESH_3D_GENERATION_PROVIDER)
    .useValue(overrides?.mesh3dProvider ?? fakeMesh3dProvider)
    .overrideProvider(STRIPE_CLIENT)
    .useValue(createFakeStripeClient())
    .overrideProvider(RESEND_CLIENT)
    .useValue(createFakeResendClient())
    .overrideProvider(MeshProcessingService)
    .useValue(fakeMeshProcessingService)
    .overrideProvider(MeshValidationService)
    .useValue(fakeMeshValidationService);

  const moduleRef = await moduleBuilder.compile();
  const app = moduleRef.createNestApplication({ rawBody: true });
  app.use(cookieParser());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }));
  await app.init();
  return app;
}

export function uniqueEmail(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}@teste.foundrix.dev`;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
