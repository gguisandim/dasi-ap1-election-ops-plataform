import { Prisma } from "@prisma/client";
import type { ContingencyDecision } from "@eops/shared/contingency";

export interface DispatchSelectionInput {
  decision: ContingencyDecision | null | undefined;
  assetId?: string | null;
  supplies?: ReadonlyArray<{ quantity: number }> | null;
}

/**
 * Regra pura de despacho: a decisão precisa ter pelo menos um recurso
 * operacional. A validação de disponibilidade fica no serviço, porque depende
 * do banco; aqui só se evita um despacho vazio.
 */
export function validateDispatchSelection(
  input: DispatchSelectionInput,
): string | null {
  const hasAsset = Boolean(input.assetId?.trim());
  const supplies = input.supplies ?? [];
  const hasSupplies = supplies.length > 0;
  if (!hasAsset && !hasSupplies) {
    return "Informe uma urna reserva ou pelo menos um suprimento para despachar.";
  }
  if (input.decision === "REPLACE_URNA" && !hasAsset) {
    return "A decisão de substituição exige uma urna reserva.";
  }
  if (input.decision === "RESUPPLY" && !hasSupplies) {
    return "A decisão de reposição exige pelo menos um suprimento.";
  }
  if (
    supplies.some(
      (item) => !Number.isInteger(item.quantity) || item.quantity <= 0,
    )
  ) {
    return "Cada suprimento despachado deve ter quantidade inteira positiva.";
  }
  return null;
}

/** Normaliza a chave do catálogo para evitar duplicidade por caixa/espaço. */
export function normalizeSupplyKey(key: string): string {
  return key
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Valida a combinação de escopo antes de derivar a chave canônica. */
export function validateStockScope(input: {
  electoralZoneId?: string | null;
  pollingPlaceId?: string | null;
}): string | null {
  if (input.pollingPlaceId && !input.electoralZoneId) {
    return "Informe a zona eleitoral junto com o local de votação.";
  }
  if (input.pollingPlaceId && input.pollingPlaceId.trim().length === 0) {
    return "Local de votação inválido.";
  }
  if (input.electoralZoneId && input.electoralZoneId.trim().length === 0) {
    return "Zona eleitoral inválida.";
  }
  return null;
}

/** A ata exige aceite identificado de pelo menos um responsável. */
export function validateActSigners(
  signers: ReadonlyArray<{ name: string; role: string }>,
): string | null {
  if (signers.length === 0) return "A ata exige pelo menos um aceite.";
  if (signers.length > 20) return "A ata aceita no máximo 20 aceites.";
  const seen = new Set<string>();
  for (const signer of signers) {
    const name = signer.name.trim();
    const role = signer.role.trim();
    if (name.length < 2) return "Todo aceite precisa de nome.";
    if (role.length < 2) return "Todo aceite precisa de função.";
    const key = `${name.toLocaleLowerCase("pt-BR")}|${role.toLocaleLowerCase("pt-BR")}`;
    if (seen.has(key)) return "A ata não pode repetir o mesmo responsável.";
    seen.add(key);
  }
  return null;
}

export function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

export function isRecordNotFoundError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2025"
  );
}

/** Filtra estoques no mínimo sem depender de comparação coluna-a-coluna. */
export function selectLowStock<
  T extends { quantity: number; minimumQuantity: number },
>(stocks: readonly T[]): T[] {
  return stocks.filter(
    (stock) =>
      stock.minimumQuantity > 0 && stock.quantity <= stock.minimumQuantity,
  );
}

export function averageMttrMinutes(
  calls: ReadonlyArray<{ reportedAt: Date; restoredAt: Date | null }>,
): number | null {
  const values = calls
    .filter((call): call is { reportedAt: Date; restoredAt: Date } =>
      Boolean(call.restoredAt),
    )
    .map((call) =>
      Math.max(
        0,
        Math.round(
          (call.restoredAt.getTime() - call.reportedAt.getTime()) / 60_000,
        ),
      ),
    );
  if (values.length === 0) return null;
  return Math.round(
    values.reduce((sum, value) => sum + value, 0) / values.length,
  );
}

/** Códigos de falha que exigem urna reserva na triagem. */
export function requiresReserveUrna(decision: ContingencyDecision): boolean {
  return decision === "REPLACE_URNA";
}

/** A decisão de reposição só faz sentido para falha de suprimento ou lacre. */
export function decisionMatchesFailure(
  decision: ContingencyDecision,
  failureType: string,
): boolean {
  if (decision !== "RESUPPLY") return true;
  return failureType === "SUPPLY" || failureType === "SEAL";
}

export function validateSwapAssets(input: {
  fromAssetId: string;
  toAssetId: string;
}): string | null {
  if (
    !input.fromAssetId.trim() ||
    !input.toAssetId.trim() ||
    input.fromAssetId.trim() === input.toAssetId.trim()
  ) {
    return "Informe urnas titular e substituta distintas.";
  }
  return null;
}

export function validateSealNumbers(input: {
  brokenSealNumber: string;
  newSealNumber: string;
}): string | null {
  if (!input.brokenSealNumber.trim() || !input.newSealNumber.trim()) {
    return "Informe os números dos lacres rompido e novo.";
  }
  if (input.brokenSealNumber.trim() === input.newSealNumber.trim()) {
    return "O novo lacre deve ter numeração distinta do lacre rompido.";
  }
  return null;
}
