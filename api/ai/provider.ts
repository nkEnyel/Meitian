import { createKimiGateway } from "./ai-client";

/**
 * Provider del gateway, inicializado una sola vez de forma perezosa.
 * Si el sitio no está aprovisionado, createKimiGateway() lanza AiMisconfigured
 * dentro del path de error de la llamada AI — nunca al importar el módulo.
 */
let cached: ReturnType<typeof createKimiGateway> | undefined;

export function kimiGw(modelId: string) {
  cached ??= createKimiGateway();
  return cached(modelId);
}
