import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Mesh3dGenerationProvider, GenerationResult } from "./generation-provider.interface";

const MESHY_API_BASE = "https://api.meshy.ai/openapi/v1/image-to-3d";
const POLL_INTERVAL_MS = 3000;
const POLL_TIMEOUT_MS = 5 * 60 * 1000;
// Custo estimado por geração — Meshy cobra por crédito consumido no
// plano; valor fixo aqui até haver telemetria real de custo por task.
const ESTIMATED_COST_USD = 0.35;

type MeshyTaskResponse = {
  id: string;
  status: "PENDING" | "IN_PROGRESS" | "SUCCEEDED" | "FAILED";
  model_urls?: { glb?: string };
};

@Injectable()
export class Meshy3dProvider implements Mesh3dGenerationProvider {
  constructor(private readonly config: ConfigService) {}

  async generateMesh(input: { cartoonImageBuffer: Buffer }): Promise<GenerationResult> {
    const apiKey = this.config.get<string>("MESHY_API_KEY");
    const imageDataUri = `data:image/png;base64,${input.cartoonImageBuffer.toString("base64")}`;

    const createResponse = await fetch(MESHY_API_BASE, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ image_url: imageDataUri, enable_pbr: false })
    });
    if (!createResponse.ok) {
      throw new Error(`Meshy: falha ao criar task (${createResponse.status})`);
    }
    const { id: taskId } = (await createResponse.json()) as { id: string };

    const task = await this.pollUntilDone(taskId, apiKey);
    if (task.status !== "SUCCEEDED" || !task.model_urls?.glb) {
      throw new Error(`Meshy: geração falhou (status ${task.status})`);
    }

    const modelResponse = await fetch(task.model_urls.glb);
    if (!modelResponse.ok) {
      throw new Error("Meshy: falha ao baixar o modelo gerado");
    }
    const outputBuffer = Buffer.from(await modelResponse.arrayBuffer());

    return {
      outputBuffer,
      outputMimeType: "model/gltf-binary",
      costUsd: ESTIMATED_COST_USD,
      providerName: "meshy"
    };
  }

  private async pollUntilDone(taskId: string, apiKey: string | undefined): Promise<MeshyTaskResponse> {
    const deadline = Date.now() + POLL_TIMEOUT_MS;
    while (Date.now() < deadline) {
      const response = await fetch(`${MESHY_API_BASE}/${taskId}`, {
        headers: { Authorization: `Bearer ${apiKey}` }
      });
      if (!response.ok) {
        throw new Error(`Meshy: falha ao consultar task (${response.status})`);
      }
      const task = (await response.json()) as MeshyTaskResponse;
      if (task.status === "SUCCEEDED" || task.status === "FAILED") {
        return task;
      }
      await sleep(POLL_INTERVAL_MS);
    }
    throw new Error("Meshy: tempo limite excedido aguardando geração 3D");
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
