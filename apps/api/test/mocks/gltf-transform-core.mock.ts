// Stub pro ambiente de teste (Jest/CJS) — @gltf-transform/core real puxa
// `property-graph`, que é ESM-only e não interopera com o test runner
// (o app real funciona normalmente via `node dist/src/main.js`, testado
// manualmente). MeshProcessingService/MeshValidationService são
// mockados por inteiro nos testes (ver test-app.factory.ts), então este
// stub só precisa existir pra o `require()` não quebrar — nunca é
// chamado de verdade.
export class NodeIO {
  readBinary(..._args: unknown[]): unknown {
    throw new Error("gltf-transform mock não deve ser chamado — MeshProcessingService/MeshValidationService devem estar overridden no teste");
  }
  writeBinary(..._args: unknown[]): unknown {
    throw new Error("gltf-transform mock não deve ser chamado");
  }
}

export class Document {
  createBuffer(..._args: unknown[]): any {
    return {};
  }
  createAccessor(..._args: unknown[]): any {
    return { setType: () => ({ setArray: () => ({ setBuffer: () => ({}) }) }) };
  }
  createPrimitive(..._args: unknown[]): any {
    return { setAttribute: () => ({ setIndices: () => ({}) }) };
  }
  createMesh(..._args: unknown[]): any {
    return { addPrimitive: () => ({}) };
  }
  createNode(..._args: unknown[]): any {
    return { setMesh: () => ({}) };
  }
  createScene(..._args: unknown[]): any {
    return { addChild: () => ({}) };
  }
  getRoot(): any {
    return { listMeshes: () => [], listMaterials: () => [] };
  }
}
