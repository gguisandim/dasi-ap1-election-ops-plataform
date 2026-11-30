import type { Prisma } from "@prisma/client";

export const CONTINGENCY_INVENTORY = Symbol("CONTINGENCY_INVENTORY");

export interface ContingencyInventory {
  reserveContingencyUrna(
    tx: Prisma.TransactionClient,
    input: {
      assetId: string;
      zoneId: string;
      callCode: string;
      actorId: string;
    },
  ): Promise<string>;
  swapContingencyUrnas(
    tx: Prisma.TransactionClient,
    input: {
      fromAssetId: string;
      toAssetId: string;
      reservationId: string;
      pollingPlaceId: string;
      callCode: string;
      actorId: string;
    },
  ): Promise<{
    fromSerialNumber: string | null;
    toSerialNumber: string | null;
  }>;
  releaseContingencyReservations(
    tx: Prisma.TransactionClient,
    reservationIds: string[],
    releasedAt: Date,
  ): Promise<void>;
}
