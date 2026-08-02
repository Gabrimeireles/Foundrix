/**
 * Fixtures de teste. Não usam @gltf-transform/core diretamente — esse
 * pacote tem uma cadeia de dependências ESM-only (`property-graph`) que
 * não interopera bem com o CJS runtime do Jest (funciona normalmente no
 * app real via `node dist/src/main.js`, confirmado em boot manual). Nos
 * testes, MeshProcessingService/MeshValidationService são mockados via
 * overrideProvider (ver test-app.factory.ts), então essas fixtures só
 * precisam ser buffers plausíveis, não GLBs de verdade parseáveis.
 */
export function createTestGlbBuffer(): Buffer {
  return Buffer.from("glTF-fake-fixture-for-tests");
}

export function createTestPng(): Buffer {
  // PNG 1x1 transparente válido — suficiente como "foto"/"cartoon" fake nos testes.
  return Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
    "base64"
  );
}
