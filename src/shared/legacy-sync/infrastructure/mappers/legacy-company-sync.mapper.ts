import type {
  CompanySyncSource,
  LegacyCitizenSyncPayload,
} from '../../domain/ports/legacy-company-sync.port';

export interface CompanyLocationLabels {
  readonly ciudadDomicilio?: string | null;
  readonly canton?: string | null;
}

function normalizePhoneBuckets(phones?: readonly string[]): {
  telefono?: string;
  celular?: string;
  celular2?: string;
} {
  const cleaned = (phones ?? [])
    .map((p) => String(p ?? '').trim())
    .filter((p) => p.length > 0);

  if (cleaned.length === 0) return {};

  const mobiles: string[] = [];
  const landlines: string[] = [];

  for (const phone of cleaned) {
    const digits = phone.replace(/\D/g, '');
    if (digits.startsWith('09') || digits.length === 10) {
      mobiles.push(phone);
    } else {
      landlines.push(phone);
    }
  }

  return {
    telefono: landlines[0],
    celular: mobiles[0] ?? cleaned[0],
    celular2: mobiles[1],
  };
}

function cleanText(value?: string | null): string | undefined {
  if (value === undefined || value === null) return undefined;
  const trimmed = String(value).trim();
  return trimmed === '' ? undefined : trimmed;
}

/**
 * LegacyCompanySyncMapper — Pure Mapper (SRP)
 */
export class LegacyCompanySyncMapper {
  public static toCitizenPayload(
    company: CompanySyncSource,
    labels: CompanyLocationLabels = {},
  ): LegacyCitizenSyncPayload {
    const phones = normalizePhoneBuckets(company.companyPhones);
    const firstEmail = (company.companyEmails ?? [])
      .map((e) => String(e ?? '').trim())
      .find((e) => e.length > 0);

    const socialReason = cleanText(company.socialReason);
    const commercialName = cleanText(company.companyName);

    return {
      cedula: String(company.companyRuc).trim(),
      apellidos: socialReason ?? commercialName ?? 'SIN RAZON SOCIAL',
      nombres: commercialName ?? socialReason ?? 'SIN NOMBRE',
      canton: cleanText(labels.canton),
      ciudadDomicilio: cleanText(labels.ciudadDomicilio),
      direccionDomicilio: cleanText(company.companyAddress),
      telefono: phones.telefono,
      celular: phones.celular,
      celular2: phones.celular2,
      email: firstEmail,
      pais: cleanText(company.companyCountry) ?? 'ECUADOR',
      tipoIdentificacion: cleanText(company.identificationType) ?? 'RUC',
    };
  }
}
