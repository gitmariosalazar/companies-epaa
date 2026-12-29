export const LEGACY_COMPANY_SYNC_PORT = Symbol('LEGACY_COMPANY_SYNC_PORT');

export type CompanyContactItem = string | Readonly<Record<string, unknown>>;

export interface CompanySyncSource {
  readonly companyRuc: string;
  readonly companyName: string;
  readonly socialReason: string;
  readonly companyAddress?: string | null;
  readonly companyParishId?: string | null;
  readonly companyCountry?: string | null;
  readonly companyEmails?: readonly CompanyContactItem[];
  readonly companyPhones?: readonly CompanyContactItem[];
  readonly identificationType?: string | null;
}

export interface LegacyCitizenSyncPayload {
  readonly cedula: string;
  readonly apellidos: string;
  readonly nombres: string;
  readonly canton?: string | null;
  readonly ciudadDomicilio?: string | null;
  readonly direccionDomicilio?: string | null;
  readonly telefono?: string | null;
  readonly celular?: string | null;
  readonly celular2?: string | null;
  readonly email?: string | null;
  readonly pais?: string | null;
  readonly tipoIdentificacion?: string | null;
}

/**
 * ILegacyCompanySyncPort — Domain Output Port (DIP + ISP)
 *
 * Sincroniza empresas creadas/actualizadas hacia `dbo.CIUDADANO` en SQL Server legacy
 * sin acoplar `CompanyService` a Kafka ni afectar el flujo transaccional de PostgreSQL.
 */
export interface ILegacyCompanySyncPort {
  syncCompany(company: CompanySyncSource): void;
}
