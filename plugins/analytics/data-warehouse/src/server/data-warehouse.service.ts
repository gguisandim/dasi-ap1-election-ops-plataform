import { Injectable } from "@nestjs/common";
import { PrismaService } from "@eops/database";
import type { AnalyticsQueryDto, ElectionResultInputDto } from "./dto/data-warehouse.dto";

const day = (value: string | Date) => new Date(`${new Date(value).toISOString().slice(0, 10)}T00:00:00.000Z`);
const csv = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;

@Injectable()
export class DataWarehouseService {
  constructor(private readonly prisma: PrismaService) {}

  async runDaily() {
    const run = await this.prisma.warehouseEtlRun.create({ data: { status: "RUNNING", source: "internal-daily" } });
    try {
      const [zones, places, incidents] = await Promise.all([
        this.prisma.electoralZone.findMany({ select: { id: true, number: true, name: true } }),
        this.prisma.pollingPlace.findMany({ select: { id: true, name: true, electoralZoneId: true } }),
        this.prisma.incident.findMany({ select: { createdAt: true, electoralZoneId: true, pollingPlaceId: true, severity: true } }),
      ]);
      const zoneMap = new Map(zones.map((zone) => [zone.id, zone]));
      let processed = 0;
      for (const zone of zones) {
        await this.prisma.dimLocation.upsert({ where: { sourceKey: `zone:${zone.id}` }, create: { sourceKey: `zone:${zone.id}`, electoralZoneId: zone.id, zoneNumber: zone.number, zoneName: zone.name }, update: { zoneNumber: zone.number, zoneName: zone.name } });
        processed += 1;
      }
      for (const place of places) {
        const zone = zoneMap.get(place.electoralZoneId);
        if (!zone) continue;
        await this.prisma.dimLocation.upsert({ where: { sourceKey: `place:${place.id}` }, create: { sourceKey: `place:${place.id}`, electoralZoneId: zone.id, pollingPlaceId: place.id, zoneNumber: zone.number, zoneName: zone.name, pollingPlaceName: place.name }, update: { pollingPlaceName: place.name, zoneNumber: zone.number, zoneName: zone.name } });
        processed += 1;
      }
      const locations = await this.prisma.dimLocation.findMany({ select: { id: true, sourceKey: true } });
      const locationIds = new Map(locations.map((location) => [location.sourceKey, location.id]));
      const aggregates = new Map<string, { recordedOn: Date; locationId: string; dimension: string; value: number }>();
      for (const incident of incidents) {
        const recordedOn = day(incident.createdAt);
        const locationId = locationIds.get(incident.pollingPlaceId ? `place:${incident.pollingPlaceId}` : `zone:${incident.electoralZoneId}`);
        if (!locationId) continue;
        const key = [recordedOn.toISOString(), locationId, incident.severity].join("|");
        const current = aggregates.get(key) ?? { recordedOn, locationId, dimension: incident.severity, value: 0 };
        current.value += 1;
        aggregates.set(key, current);
      }
      for (const aggregate of aggregates.values()) {
        await this.prisma.factOperationMetric.upsert({ where: { recordedOn_locationId_metric_dimension: { recordedOn: aggregate.recordedOn, locationId: aggregate.locationId, metric: "incidents", dimension: aggregate.dimension } }, create: { recordedOn: aggregate.recordedOn, locationId: aggregate.locationId, metric: "incidents", dimension: aggregate.dimension, value: aggregate.value }, update: { value: aggregate.value } });
        processed += 1;
      }
      return this.prisma.warehouseEtlRun.update({ where: { id: run.id }, data: { status: "COMPLETED", finishedAt: new Date(), processedCount: processed } });
    } catch (error) {
      await this.prisma.warehouseEtlRun.update({ where: { id: run.id }, data: { status: "FAILED", finishedAt: new Date(), failedCount: 1, errorSummary: error instanceof Error ? error.message.slice(0, 500) : "Erro desconhecido" } });
      throw error;
    }
  }

  async ingestResults(results: ElectionResultInputDto[]) {
    for (const result of results) {
      const party = await this.prisma.dimParty.upsert({ where: { code: result.partyCode }, create: { code: result.partyCode, name: result.partyName }, update: { name: result.partyName } });
      await this.prisma.factElectionResult.upsert({ where: { electionId_electoralZoneId_partyId_reportedOn: { electionId: result.electionId, electoralZoneId: result.electoralZoneId, partyId: party.id, reportedOn: day(result.reportedOn) } }, create: { electionId: result.electionId, electoralZoneId: result.electoralZoneId, partyId: party.id, reportedOn: day(result.reportedOn), votes: result.votes }, update: { votes: result.votes } });
    }
    return { ingested: results.length };
  }

  private where(query: AnalyticsQueryDto) {
    return { ...(query.from || query.to ? { recordedOn: { ...(query.from ? { gte: day(query.from) } : {}), ...(query.to ? { lte: day(query.to) } : {}) } } : {}), ...(query.metric ? { metric: query.metric } : {}), ...(query.electoralZoneId ? { location: { electoralZoneId: query.electoralZoneId } } : {}) };
  }

  results(query: AnalyticsQueryDto) {
    return this.prisma.factElectionResult.findMany({ where: { ...(query.from || query.to ? { reportedOn: { ...(query.from ? { gte: day(query.from) } : {}), ...(query.to ? { lte: day(query.to) } : {}) } } : {}), ...(query.electoralZoneId ? { electoralZoneId: query.electoralZoneId } : {}), ...(query.partyCode ? { party: { code: query.partyCode } } : {}) }, include: { party: true }, orderBy: { reportedOn: "asc" } });
  }

  metrics(query: AnalyticsQueryDto) { return this.prisma.factOperationMetric.findMany({ where: this.where(query), orderBy: { recordedOn: "asc" } }); }
  async exportJson(query: AnalyticsQueryDto) { return { results: await this.results(query), metrics: await this.metrics(query) }; }
  async exportCsv(query: AnalyticsQueryDto) { const report = await this.exportJson(query); return ["tipo,data,zona,partido,metrica,dimensao,valor", ...report.results.map((item) => ["resultado", item.reportedOn.toISOString().slice(0, 10), item.electoralZoneId, item.party.code, "votos", "", item.votes].map(csv).join(",")), ...report.metrics.map((item) => ["metrica", item.recordedOn.toISOString().slice(0, 10), "", "", item.metric, item.dimension, item.value].map(csv).join(","))].join("\n"); }
}
