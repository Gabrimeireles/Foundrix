import { Injectable } from "@nestjs/common";
import { NodeIO, Accessor } from "@gltf-transform/core";
import { QuoteMaterial } from "../quotes/quote-pricing";

export type MeshValidationResult = { flaggedProblematic: boolean; flagReason: string | null };

// Espessura mínima imprimível por material, como fração do maior lado do
// bounding box — heurística de espessura de parede (não CAD completo,
// ver research.md #4), não uma medição real de espessura sólida.
const MIN_WALL_THICKNESS_RATIO: Record<QuoteMaterial, number> = {
  PLA: 0.004,
  PETG: 0.005,
  RESIN: 0.002
};

/**
 * [FR-016] Checagens automáticas rodadas no job `final-3d` antes de
 * liberar o pedido para produção: malha não-manifold e espessura de
 * parede abaixo do mínimo imprimível. Qualquer uma sinaliza
 * `flaggedProblematic` para aprovação manual do operador (User Story 5).
 */
@Injectable()
export class MeshValidationService {
  private readonly io = new NodeIO();

  async validate(glbBuffer: Buffer, material: QuoteMaterial): Promise<MeshValidationResult> {
    const document = await this.io.readBinary(new Uint8Array(glbBuffer));
    const meshes = document.getRoot().listMeshes();

    for (const mesh of meshes) {
      for (const primitive of mesh.listPrimitives()) {
        const indicesAccessor = primitive.getIndices();
        const positionAccessor = primitive.getAttribute("POSITION");
        if (!indicesAccessor || !positionAccessor) continue;

        if (!isManifold(indicesAccessor)) {
          return { flaggedProblematic: true, flagReason: "Malha não-manifold detectada" };
        }

        const thinWall = hasWallBelowMinimumThickness(indicesAccessor, positionAccessor, MIN_WALL_THICKNESS_RATIO[material]);
        if (thinWall) {
          return { flaggedProblematic: true, flagReason: `Espessura de parede abaixo do mínimo imprimível para ${material}` };
        }
      }
    }

    return { flaggedProblematic: false, flagReason: null };
  }
}

/** Toda aresta de uma malha fechada/manifold é compartilhada por exatamente 2 triângulos. */
function isManifold(indicesAccessor: Accessor): boolean {
  const indices = indicesAccessor.getArray();
  if (!indices) return true;

  const edgeCount = new Map<string, number>();
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const [a, b, c] = [indices[i], indices[i + 1], indices[i + 2]];
    for (const [v1, v2] of [
      [a, b],
      [b, c],
      [c, a]
    ]) {
      const key = v1 < v2 ? `${v1}:${v2}` : `${v2}:${v1}`;
      edgeCount.set(key, (edgeCount.get(key) ?? 0) + 1);
    }
  }

  for (const count of edgeCount.values()) {
    if (count !== 2) return false;
  }
  return true;
}

/**
 * Heurística: se a menor aresta não-degenerada da malha for menor que
 * `minRatio` do maior lado do bounding box, trata como parede fina
 * demais para o material. Aproximação — não substitui uma análise de
 * espessura sólida real.
 */
function hasWallBelowMinimumThickness(indicesAccessor: Accessor, positionAccessor: Accessor, minRatio: number): boolean {
  const indices = indicesAccessor.getArray();
  const positions = positionAccessor.getArray();
  if (!indices || !positions) return false;

  const bboxSize = boundingBoxDiagonal(positions);
  const minAllowedEdgeLength = bboxSize * minRatio;

  let minEdgeLength = Infinity;
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const [a, b, c] = [indices[i], indices[i + 1], indices[i + 2]];
    minEdgeLength = Math.min(minEdgeLength, edgeLength(positions, a, b), edgeLength(positions, b, c), edgeLength(positions, c, a));
  }

  return Number.isFinite(minEdgeLength) && minEdgeLength > 0 && minEdgeLength < minAllowedEdgeLength;
}

function edgeLength(positions: ArrayLike<number>, i1: number, i2: number): number {
  const dx = positions[i1 * 3] - positions[i2 * 3];
  const dy = positions[i1 * 3 + 1] - positions[i2 * 3 + 1];
  const dz = positions[i1 * 3 + 2] - positions[i2 * 3 + 2];
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function boundingBoxDiagonal(positions: ArrayLike<number>): number {
  let min = [Infinity, Infinity, Infinity];
  let max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i * 3 + 2 < positions.length; i++) {
    for (let axis = 0; axis < 3; axis++) {
      const value = positions[i * 3 + axis];
      min[axis] = Math.min(min[axis], value);
      max[axis] = Math.max(max[axis], value);
    }
  }
  const dx = max[0] - min[0];
  const dy = max[1] - min[1];
  const dz = max[2] - min[2];
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}
