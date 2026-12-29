import { randomUUID } from 'crypto';
import { Global, Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { environments } from '../../settings/environments/environments';
import { DatabasePersistenceModule } from '../connections/database/database-persistence.module';
import {
  LEGACY_OUTBOX_SOURCE_SERVICE,
  LegacyOutboxRelayService,
} from './application/services/legacy-outbox-relay.service';
import { LEGACY_OUTBOX_DISPATCHER } from './domain/contracts/legacy-outbox.dispatcher.interface';
import { LEGACY_OUTBOX_REPOSITORY } from './domain/contracts/legacy-outbox.repository.interface';
import { LEGACY_COMPANY_SYNC_PORT } from './domain/ports/legacy-company-sync.port';
import { KafkaLegacyCompanySyncAdapter } from './infrastructure/adapters/kafka-legacy-company-sync.adapter';
import {
  COMPANIES_LEGACY_SYNC_KAFKA_CLIENT,
  KafkaLegacyOutboxDispatcher,
} from './infrastructure/dispatchers/kafka-legacy-outbox.dispatcher';
import { PostgresLegacyOutboxRepository } from './infrastructure/repositories/postgresql-legacy-outbox.repository';

const INSTANCE_SUFFIX = randomUUID().slice(0, 8);

@Global()
@Module({
  imports: [
    DatabasePersistenceModule,
    ClientsModule.register([
      {
        name: COMPANIES_LEGACY_SYNC_KAFKA_CLIENT,
        transport: Transport.KAFKA,
        options: {
          client: {
            clientId: `${environments.COMPANIES_KAFKA_CLIENT_ID}-legacy-outbox-${INSTANCE_SUFFIX}`,
            brokers: [environments.KAFKA_BROKER_URL],
            retry: { retries: 10, initialRetryTime: 500 },
          },
          consumer: {
            groupId: `${environments.COMPANIES_KAFKA_GROUP_ID}-legacy-outbox-reply-${INSTANCE_SUFFIX}`,
            allowAutoTopicCreation: true,
            sessionTimeout: 60000,
            heartbeatInterval: 5000,
            rebalanceTimeout: 120000,
          },
          producer: {
            allowAutoTopicCreation: true,
            idempotent: true,
          },
          subscribe: {
            fromBeginning: false,
          },
        },
      },
    ]),
  ],
  providers: [
    {
      provide: LEGACY_OUTBOX_SOURCE_SERVICE,
      useValue: 'companies',
    },
    {
      provide: LEGACY_OUTBOX_REPOSITORY,
      useClass: PostgresLegacyOutboxRepository,
    },
    {
      provide: LEGACY_OUTBOX_DISPATCHER,
      useClass: KafkaLegacyOutboxDispatcher,
    },
    LegacyOutboxRelayService,
    {
      provide: LEGACY_COMPANY_SYNC_PORT,
      useClass: KafkaLegacyCompanySyncAdapter,
    },
  ],
  exports: [LEGACY_COMPANY_SYNC_PORT],
})
export class LegacySyncSharedModule {}
