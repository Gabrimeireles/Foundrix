/**
 * Abstrai o provider externo de geração (cartoon ou 3D) atrás de uma
 * interface comum — permite trocar de vendor sem tocar no resto do
 * módulo (ver research.md #1). Nenhum provider específico é vinculante.
 */
export type GenerationResult = {
  /** Buffer do asset gerado (imagem PNG/JPEG para cartoon, GLB para 3D). */
  outputBuffer: Buffer;
  outputMimeType: string;
  /** Custo real cobrado pelo provider nesta chamada, em USD. */
  costUsd: number;
  /** Nome do provider, gravado em GenerationAttempt.provider. */
  providerName: string;
};

export interface CartoonGenerationProvider {
  generateCartoon(input: { photoBuffer: Buffer; style: string }): Promise<GenerationResult>;
}

export interface Mesh3dGenerationProvider {
  /** Gera a malha 3D em qualidade final a partir da imagem cartoon aprovada. */
  generateMesh(input: { cartoonImageBuffer: Buffer }): Promise<GenerationResult>;
}

export const CARTOON_GENERATION_PROVIDER = Symbol("CARTOON_GENERATION_PROVIDER");
export const MESH_3D_GENERATION_PROVIDER = Symbol("MESH_3D_GENERATION_PROVIDER");
