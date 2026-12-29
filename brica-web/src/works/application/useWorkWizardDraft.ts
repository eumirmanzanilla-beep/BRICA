import { useCallback, useEffect, useState } from 'react';
import type { WorkStatus } from '../api/workDtos';

export interface WorkWizardFormValues {
  name: string;
  clientId: number | null;
  clientName: string;
  location: string;
  contractNumber: string;
  contractor: string;
  status: WorkStatus;
  contractedAmount: string;
  taxAmount: string;
  taxManuallyEdited: boolean;
  startDate: string;
  endDate: string;
  description: string;
  amountBeforeTax: string;
  actualEndDate: string;
  documentName: string;
  additionalValues: Record<string, string>;
  selectedPackageId: number | null;
  hadPendingFilesBeforeReload: boolean;
  createdWorkId: number | null;
}

export const INITIAL_WORK_WIZARD_VALUES: WorkWizardFormValues = {
  name: '',
  clientId: null,
  clientName: '',
  location: '',
  contractNumber: '',
  contractor: '',
  status: 'IN_PROGRESS',
  contractedAmount: '',
  taxAmount: '',
  taxManuallyEdited: false,
  startDate: '',
  endDate: '',
  description: '',
  amountBeforeTax: '',
  actualEndDate: '',
  documentName: '',
  additionalValues: {},
  selectedPackageId: null,
  hadPendingFilesBeforeReload: false,
  createdWorkId: null,
};

const DRAFT_STORAGE_KEY = 'brica.workWizardDraft.v1';

interface PersistedDraft {
  step: number;
  values: WorkWizardFormValues;
  hadFiles: boolean;
}

function readPersistedDraft(): PersistedDraft | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<PersistedDraft>;
    if (!parsed || typeof parsed !== 'object' || !parsed.values) {
      return null;
    }
    return {
      step: typeof parsed.step === 'number' && parsed.step >= 1 && parsed.step <= 5 ? parsed.step : 1,
      values: {
        ...INITIAL_WORK_WIZARD_VALUES,
        ...parsed.values,
        additionalValues: { ...(parsed.values.additionalValues ?? {}) },
      },
      hadFiles: Boolean(parsed.hadFiles),
    };
  } catch {
    return null;
  }
}

export function clearWorkWizardDraftStorage(): void {
  try {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export interface PendingWizardFiles {
  contractFile: File | null;
  budgetFile: File | null;
  contractUploaded: boolean;
  budgetUploaded: boolean;
}

export function useWorkWizardDraft(isNew: boolean, initialStep: number) {
  const [restoredFromStorage, setRestoredFromStorage] = useState(false);
  const [needsFileReattachWarning, setNeedsFileReattachWarning] = useState(false);

  const [step, setStep] = useState<number>(() => {
    if (!isNew) {
      return initialStep;
    }
    const persisted = readPersistedDraft();
    return persisted ? persisted.step : initialStep;
  });

  const [values, setValues] = useState<WorkWizardFormValues>(() => {
    if (!isNew) {
      return { ...INITIAL_WORK_WIZARD_VALUES };
    }
    const persisted = readPersistedDraft();
    if (!persisted) {
      return { ...INITIAL_WORK_WIZARD_VALUES };
    }
    return {
      ...persisted.values,
      hadPendingFilesBeforeReload: persisted.hadFiles,
    };
  });

  const [pendingFiles, setPendingFiles] = useState<PendingWizardFiles>({
    contractFile: null,
    budgetFile: null,
    contractUploaded: false,
    budgetUploaded: false,
  });

  useEffect(() => {
    if (!isNew) {
      return;
    }
    const persisted = readPersistedDraft();
    if (persisted) {
      setRestoredFromStorage(true);
      if (persisted.hadFiles) {
        setNeedsFileReattachWarning(true);
      }
    }
  }, [isNew]);

  useEffect(() => {
    if (!isNew) {
      return;
    }
    const hasAnyInput =
      values.name.trim() !== '' ||
      values.clientId !== null ||
      values.location.trim() !== '' ||
      values.contractNumber.trim() !== '' ||
      values.contractor.trim() !== '' ||
      values.contractedAmount.trim() !== '' ||
      values.description.trim() !== '' ||
      values.createdWorkId !== null ||
      pendingFiles.contractFile !== null ||
      pendingFiles.budgetFile !== null;

    if (!hasAnyInput) {
      return;
    }

    const payload: PersistedDraft = {
      step,
      values,
      hadFiles:
        Boolean(pendingFiles.contractFile && !pendingFiles.contractUploaded) ||
        Boolean(pendingFiles.budgetFile && !pendingFiles.budgetUploaded) ||
        values.hadPendingFilesBeforeReload,
    };
    try {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [isNew, step, values, pendingFiles]);

  const updateValues = useCallback((patch: Partial<WorkWizardFormValues>) => {
    setValues((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetDraft = useCallback(() => {
    clearWorkWizardDraftStorage();
    setValues({ ...INITIAL_WORK_WIZARD_VALUES });
    setPendingFiles({
      contractFile: null,
      budgetFile: null,
      contractUploaded: false,
      budgetUploaded: false,
    });
    setRestoredFromStorage(false);
    setNeedsFileReattachWarning(false);
    setStep(1);
  }, []);

  return {
    step,
    setStep,
    values,
    setValues,
    updateValues,
    pendingFiles,
    setPendingFiles,
    restoredFromStorage,
    needsFileReattachWarning,
    dismissFileReattachWarning: () => {
      setNeedsFileReattachWarning(false);
      setValues((prev) => ({ ...prev, hadPendingFilesBeforeReload: false }));
    },
    resetDraft,
  };
}
