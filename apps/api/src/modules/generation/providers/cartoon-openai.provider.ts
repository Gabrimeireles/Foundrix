import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import OpenAI from "openai";
import { CartoonGenerationProvider, GenerationResult } from "./generation-provider.interface";
import { CARTOON_STYLES, CartoonStyleKey } from "../cartoon-styles";

// Preço estimado por geração (modelo + tamanho fixos) — a API da OpenAI
// não retorna custo por request; a constituição do projeto já trata isso
// como "custo estimado", não medição em tempo real de terceiro.
const ESTIMATED_COST_USD = 0.08;
const IMAGE_MODEL = "gpt-image-1";
const IMAGE_SIZE = "1024x1024";

@Injectable()
export class CartoonOpenAiProvider implements CartoonGenerationProvider {
  private readonly client: OpenAI;

  constructor(config: ConfigService) {
    this.client = new OpenAI({ apiKey: config.get<string>("OPENAI_API_KEY") });
  }

  async generateCartoon(input: { photoBuffer: Buffer; style: string }): Promise<GenerationResult> {
    const prompt = CARTOON_STYLES[input.style as CartoonStyleKey];
    const file = await OpenAI.toFile(input.photoBuffer, "photo.png", { type: "image/png" });

    const response = await this.client.images.edit({
      image: file,
      prompt,
      model: IMAGE_MODEL,
      size: IMAGE_SIZE
    });

    const base64Image = response.data?.[0]?.b64_json;
    if (!base64Image) {
      throw new Error("Provider OpenAI não retornou imagem");
    }

    return {
      outputBuffer: Buffer.from(base64Image, "base64"),
      outputMimeType: "image/png",
      costUsd: ESTIMATED_COST_USD,
      providerName: "openai"
    };
  }
}
