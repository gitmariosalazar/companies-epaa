import type {
  CompanyContactItem,
  CompanySyncSource,
  LegacyCitizenSyncPayload,
} from '../../domain/ports/legacy-company-sync.port';

export interface CompanyLocationLabels {
  readonly ciudadDomicilio?: string | null;
  readonly canton?: string | null;
}

const PHONE_OBJECT_KEYS: ReadonlyArray<string> = [
  'numero',
  'phone',
  'telefono',
  'celular',
  'number',
  'value',
];

const EMAIL_OBJECT_KEYS: ReadonlyArray<string> = [
  'correo',
  'email',
  'value',
];

const INVALID_OBJECT_STRING = /^\[object\s+[^\]]+\]$/i;

function extractContactValues(
  items: readonly CompanyContactItem[] | undefined,
  candidateKeys: ReadonlyArray<string>,
): string[] {
  const result: string[] = [];
  const seen = new Set<string>();

  const pushClean = (raw: string): void => {
    for (const part of raw.split(',')) {
      const trimmed = part.trim();
      if (!trimmed || INVALID_OBJECT_STRING.test(trimmed)) continue;
      const key = trimmed.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        result.push(trimmed);
      }
    }
  };

  for (const item of items ?? []) {
    if (typeof item === 'string') {
      pushClean(item);
      continue;
    }
    if (item && typeof item === 'object') {
      for (const prop of candidateKeys) {
        const value = item[prop];
        if (typeof value === 'string' && value.trim().length > 0) {
          pushClean(value);
          break;
        }
        if (typeof value === 'number' && Number.isFinite(value)) {
          pushClean(String(value));
          break;
        }
      }
    }
  }

  return result;
}

function normalizePhoneBuckets(phones?: readonly CompanyContactItem[]): {
  telefono?: string;
  celular?: string;
  celular2?: string;
} {
  const cleaned = extractContactValues(phones, PHONE_OBJECT_KEYS);
  if (cleaned.length === 0) return {};

  const mobiles: string[] = [];
  const landlines: string[] = [];

  for (const phone of cleaned) {
    const digits = phone.replace(/\D/g, '');
    const isMobile =
      digits.startsWith('09') ||
      (digits.startsWith('5939') && digits.length >= 12) ||
      digits.length === 10;

    if (isMobile) {
      mobiles.push(phone);
    } else {
      landlines.push(phone);
    }
  }

  return {
    telefono: landlines.length > 0 ? landlines.join(',') : undefined,
    celular: mobiles.length > 0 ? mobiles.join(',') : undefined,
    celular2: mobiles.length > 1 ? mobiles[1] : undefined,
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
    const emails = extractContactValues(
      company.companyEmails,
      EMAIL_OBJECT_KEYS,
    );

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
      email: emails.length > 0 ? emails.join(',') : undefined,
      pais: cleanText(company.companyCountry) ?? 'ECUADOR',
      tipoIdentificacion: cleanText(company.identificationType) ?? 'RUC',
    };
  }
}
