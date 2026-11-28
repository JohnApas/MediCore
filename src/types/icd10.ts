export type Icd10Code = {
  id: string;
  code: string;
  description: string;
  categoryCode: string | null;
  source: string;
  sourceVersion: string | null;
  status: string;
  isCustom: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Icd10ChangeLog = {
  id: string;
  action: string;
  reason: string | null;
  changedAt: string;
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
};