import { Injectable } from "@nestjs/common";
import { Document, NodeIO } from "@gltf-transform/core";
import { simplify } from "@gltf-transform/functions";
import { MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";

const DECIMATE_RATIO = 0.3; // reduz a malha para ~30% dos triângulos originais
const DECIMATE_ERROR = 0.01;
const WATERMARK_TEXTURE_SIZE = 512;

/**
 * [PROTEÇÃO DO MODELO 3D] Decimação + marca d'água do preview — tudo
 * server-side, dentro do próprio arquivo GLB exportado (Princípio III da
 * Constituição: o cliente nunca recebe o asset de produção).
 */
@Injectable()
export class MeshProcessingService {
  private readonly io = new NodeIO();

  async decimateAndWatermark(glbBuffer: Buffer): Promise<Buffer> {
    const document = await this.io.readBinary(new Uint8Array(glbBuffer));

    await MeshoptSimplifier.ready;
    await document.transform(simplify({ simplifier: MeshoptSimplifier, ratio: DECIMATE_RATIO, error: DECIMATE_ERROR }));

    await this.applyWatermark(document);

    const outBytes = await this.io.writeBinary(document);
    return Buffer.from(outBytes);
  }

  /**
   * Marca d'água baked na textura emissiva de todo material da malha —
   * fica dentro do próprio arquivo exportado, não um overlay do viewer
   * que dá pra contornar inspecionando/baixando o asset.
   */
  private async applyWatermark(document: Document): Promise<void> {
    const watermarkPng = await this.buildWatermarkPng();
    const texture = document
      .createTexture("foundrix-watermark")
      .setImage(watermarkPng)
      .setMimeType("image/png");

    for (const material of document.getRoot().listMaterials()) {
      material.setEmissiveTexture(texture);
      material.setEmissiveFactor([1, 1, 1]);
    }
  }

  private async buildWatermarkPng(): Promise<Buffer> {
    const size = WATERMARK_TEXTURE_SIZE;
    const svg = `
      <svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="stripes" width="64" height="64" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
            <rect width="32" height="64" fill="rgba(255,255,255,0.06)" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#stripes)" />
        <text x="50%" y="50%" font-family="sans-serif" font-size="28" fill="rgba(255,255,255,0.16)"
              text-anchor="middle" dominant-baseline="middle" transform="rotate(-30 ${size / 2} ${size / 2})">
          PREVIA - NAO FINAL
        </text>
      </svg>`;
    return sharp(Buffer.from(svg)).png().toBuffer();
  }
}
