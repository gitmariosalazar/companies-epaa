import { Inject, Injectable, Logger } from '@nestjs/common';
import { DatabaseAbstract } from '../../../connections/database/abstract/abstract.database';
import { LegacyOutboxRelayService } from '../../application/services/legacy-outbox-relay.service';
import {
  ILegacyOutboxRepository,
  LEGACY_OUTBOX_REPOSITORY,
} from '../../domain/contracts/legacy-outbox.repository.interface';
import type {
  CompanySyncSource,
  ILegacyCompanySyncPort,
} from '../../domain/ports/legacy-company-sync.port';
import {
  CompanyLocationLabels,
  LegacyCompanySyncMapper,
} from '../mappers/legacy-company-sync.mapper';

const CITIZEN_SYNC_UPSERT_PATTERN = 'epaa-legacy.citizens.sync-upsert';

interface LocationLookupRow {
  readonly ciudad?: string | null;
  readonly canton?: string | null;
}

@Injectable()
export class KafkaLegacyCompanySyncAdapter implements ILegacyCompanySyncPort {
  private readonly logger = new Logger(KafkaLegacyCompanySyncAdapter.name);

  constructor(
    private readonly databaseService: DatabaseAbstract,
    @Inject(LEGACY_OUTBOX_REPOSITORY)
    private readonly outboxRepository: ILegacyOutboxRepository,
    private readonly outboxRelay: LegacyOutboxRelayService,
  ) {}

  public syncCompany(company: CompanySyncSource): void {
    if (process.env.LEGACY_SYNC_ENABLED === 'false') return;
    void this.enqueueSync(company);
  }

  private async enqueueSync(company: CompanySyncSource): Promise<void> {
    try {
      const labels = await this.resolveLocationLabels(company.companyParishId);
      const payload = LegacyCompanySyncMapper.toCitizenPayload(company, labels);
      this.logger.log(
        `📝 [LEGACY-SYNC:ENQUEUE][companies] Enqueuing CITIZEN key=${payload.cedula} pattern=${CITIZEN_SYNC_UPSERT_PATTERN} payload=${JSON.stringify(payload)}`,
      );
      await this.outboxRepository.enqueue({
        sourceService: 'companies',
        entityType: 'CITIZEN',
        entityKey: payload.cedula,
        kafkaPattern: CITIZEN_SYNC_UPSERT_PATTERN,
        payload: { ...payload },
      });
      this.outboxRelay.triggerFlush();
    } catch (error: unknown) {
      this.logger.error(
        `❌ [LEGACY-SYNC] Failed to enqueue company ${company.companyRuc}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  private async resolveLocationLabels(
    parishId?: string | null,
  ): Promise<CompanyLocationLabels> {
    if (!parishId?.trim()) return {};
    try {
      const rows = await this.databaseService.query<LocationLookupRow>(
        `SELECT
          UPPER(p.nombre) AS ciudad,
          UPPER(c.nombre) AS canton
         FROM public.parroquia p
         LEFT JOIN public.canton c ON c.canton_id = p.canton_id
         WHERE p.parroquia_id = $1
         LIMIT 1`,
        [parishId.trim()],
      );
      const row = rows[0];
      return {
        ciudadDomicilio: row?.ciudad ?? null,
        canton: row?.canton ?? null,
      };
    } catch (error: unknown) {
      this.logger.warn(
        `⚠️ [LEGACY-SYNC] Could not resolve parish ${parishId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return {};
    }
  }
}
