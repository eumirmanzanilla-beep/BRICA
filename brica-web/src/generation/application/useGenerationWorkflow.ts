import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiProblemError } from '../../core/http/apiProblem';
import { queryKeys } from '../../core/http/queryClient';
import { getWork } from '../../works/api/worksApi';
import {
  confirmGeneration,
  discardGeneration,
  getSourceChanges,
  listDocumentOptions,
  listWorkGenerations,
  resolveDocumentSelection,
  reviewGeneration,
  startGeneration,
} from '../api/generationApi';
import type { GenerationDto, PackageOptionDto, SelectionInput } from '../api/generationDtos';

export interface GenerationConflict {
  documentName: string;
  key: string;
  status: string;
  origin: string;
  textValue: string | null;
}

function generationEtag(gen: GenerationDto): string {
  return `"${gen.revision}"`;
}

function createUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return '00000000-0000-4000-8000-000000000000'.replace(/[08]/g, () =>
    Math.floor(Math.random() * 16).toString(16),
  );
}

function sameTemplateSet(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length) return false;
  const setA = new Set(a);
  return b.every((id) => setA.has(id));
}

export function useGenerationWorkflow(
  workId: number,
  initialPackageId: number | null,
  canWriteDraft: boolean,
) {
  const queryClient = useQueryClient();

  const [selectedPackageId, setSelectedPackageId] = useState<number | null>(initialPackageId);
  const [selectedTemplateIds, setSelectedTemplateIds] = useState<number[]>([]);
  const [initializedSelection, setInitializedSelection] = useState(false);
  const [finalizedGeneration, setFinalizedGeneration] = useState<GenerationDto | null>(null);
  const [autoRefreshedNotice, setAutoRefreshedNotice] = useState<string | null>(null);
  const [workflowError, setWorkflowError] = useState<string | null>(null);

  const inFlightLockRef = useRef(false);
  const checkedRefreshKeyRef = useRef<string | null>(null);

  const workQuery = useQuery({
    queryKey: queryKeys.works.detail(workId),
    queryFn: () => getWork(workId),
    enabled: workId > 0,
  });

  const optionsQuery = useQuery({
    queryKey: queryKeys.generations.options(workId),
    queryFn: () => listDocumentOptions(workId),
    enabled: workId > 0,
  });

  const workGenerationsQuery = useQuery({
    queryKey: queryKeys.generations.workList(workId),
    queryFn: () => listWorkGenerations(workId),
    enabled: workId > 0,
  });

  const options: PackageOptionDto[] = useMemo(() => optionsQuery.data ?? [], [optionsQuery.data]);

  const activeDraft: GenerationDto | null = useMemo(() => {
    const list = workGenerationsQuery.data ?? [];
    const active = list
      .filter((g) => g.state === 'DRAFT' || g.state === 'ERROR')
      .sort((a, b) => b.id - a.id);
    return active[0] ?? null;
  }, [workGenerationsQuery.data]);

  // Initialize selection from active draft, query param, or first ready package
  useEffect(() => {
    if (initializedSelection || optionsQuery.isLoading || workGenerationsQuery.isLoading) {
      return;
    }
    if (activeDraft) {
      const matchingOption = options.find((o) => o.id === activeDraft.packageId);
      setSelectedPackageId(activeDraft.packageId);
      setSelectedTemplateIds(activeDraft.documents.map((d) => d.templateId));
      if (!matchingOption && options[0]) {
        setSelectedPackageId(options[0].id);
        setSelectedTemplateIds(options[0].templates.map((t) => t.id));
      }
      setInitializedSelection(true);
      return;
    }
    const requested = initialPackageId ? options.find((o) => o.id === initialPackageId) : undefined;
    const chosen = requested ?? options[0];
    if (chosen) {
      setSelectedPackageId(chosen.id);
      setSelectedTemplateIds(chosen.templates.map((t) => t.id));
    }
    setInitializedSelection(true);
  }, [initializedSelection, optionsQuery.isLoading, workGenerationsQuery.isLoading, activeDraft, options, initialPackageId]);

  // Auto-refresh active draft if source data changed after returning from "Completar en registro" (CA-21)
  useEffect(() => {
    if (!activeDraft || !canWriteDraft) {
      return;
    }
    const key = `${activeDraft.id}:${activeDraft.revision}`;
    if (checkedRefreshKeyRef.current === key) {
      return;
    }
    checkedRefreshKeyRef.current = key;

    let cancelled = false;
    void (async () => {
      try {
        const changes = await getSourceChanges(workId, activeDraft.id);
        if (cancelled || !changes.stale) {
          return;
        }
        await reviewGeneration(workId, activeDraft.id, { refreshSource: true }, generationEtag(activeDraft));
        if (!cancelled) {
          setAutoRefreshedNotice('Los datos de registro cambiaron; el borrador se actualizó automáticamente.');
          await queryClient.invalidateQueries({ queryKey: queryKeys.generations.workList(workId) });
        }
      } catch {
        // Ignore transient source-change check error; user can retry explicitly
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeDraft, canWriteDraft, workId, queryClient]);

  const selectedPackage = useMemo(
    () => options.find((o) => o.id === selectedPackageId) ?? null,
    [options, selectedPackageId],
  );

  const selectionMatchesActiveDraft = useMemo(() => {
    if (!activeDraft || !selectedPackage) return false;
    if (activeDraft.packageId !== selectedPackage.id) return false;
    const draftTemplateIds = activeDraft.documents.map((d) => d.templateId);
    return sameTemplateSet(draftTemplateIds, selectedTemplateIds);
  }, [activeDraft, selectedPackage, selectedTemplateIds]);

  const currentSelections: SelectionInput[] = useMemo(() => {
    if (!selectedPackage) return [];
    const chosenSet = new Set(selectedTemplateIds);
    return selectedPackage.templates
      .filter((t) => chosenSet.has(t.id))
      .map((t) => ({ templateId: t.id, version: t.version }));
  }, [selectedPackage, selectedTemplateIds]);

  const resolveQuery = useQuery({
    queryKey: [
      'generations',
      'resolve',
      workId,
      selectedPackage?.id ?? 0,
      selectedPackage?.revision ?? 0,
      currentSelections.map((s) => `${s.templateId}:${s.version}`).join(','),
    ],
    queryFn: () =>
      resolveDocumentSelection(workId, {
        packageId: selectedPackage!.id,
        packageRevision: selectedPackage!.revision,
        selections: currentSelections,
      }),
    enabled: Boolean(selectedPackage && currentSelections.length > 0 && !selectionMatchesActiveDraft && !finalizedGeneration),
  });

  const conflicts: GenerationConflict[] = useMemo(() => {
    const result: GenerationConflict[] = [];
    if (selectionMatchesActiveDraft && activeDraft) {
      for (const doc of activeDraft.documents) {
        for (const field of doc.fields) {
          if (field.status === 'MISSING' || field.status === 'INVALID') {
            result.push({
              documentName: doc.templateName,
              key: field.key,
              status: field.status,
              origin: field.origin,
              textValue: field.textValue,
            });
          }
        }
      }
      return result;
    }
    for (const doc of resolveQuery.data ?? []) {
      for (const field of doc.fields) {
        if (field.status === 'MISSING' || field.status === 'INVALID') {
          result.push({
            documentName: doc.templateName,
            key: field.key,
            status: field.status,
            origin: field.origin,
            textValue: field.textValue,
          });
        }
      }
    }
    return result;
  }, [selectionMatchesActiveDraft, activeDraft, resolveQuery.data]);

  const hasInvalidConflicts = useMemo(
    () => conflicts.some((c) => c.status === 'INVALID'),
    [conflicts],
  );

  const handleSelectPackage = useCallback(
    (nextPackageId: number) => {
      setWorkflowError(null);
      setFinalizedGeneration(null);
      setSelectedPackageId(nextPackageId);
      const found = options.find((o) => o.id === nextPackageId);
      setSelectedTemplateIds(found ? found.templates.map((t) => t.id) : []);
    },
    [options],
  );

  const handleToggleTemplate = useCallback((templateId: number) => {
    setWorkflowError(null);
    setFinalizedGeneration(null);
    setSelectedTemplateIds((prev) =>
      prev.includes(templateId) ? prev.filter((id) => id !== templateId) : [...prev, templateId],
    );
  }, []);

  const ensureDraft = useCallback(async (): Promise<GenerationDto> => {
    if (!selectedPackage || currentSelections.length === 0) {
      throw new Error('Selecciona al menos una plantilla del paquete.');
    }
    if (selectionMatchesActiveDraft && activeDraft) {
      return activeDraft;
    }
    if (activeDraft) {
      await discardGeneration(workId, activeDraft.id, generationEtag(activeDraft));
    }
    const created = await startGeneration(workId, {
      creationKey: createUuid(),
      packageId: selectedPackage.id,
      packageRevision: selectedPackage.revision,
      selections: currentSelections,
    });
    await queryClient.invalidateQueries({ queryKey: queryKeys.generations.workList(workId) });
    return created.data;
  }, [selectedPackage, currentSelections, selectionMatchesActiveDraft, activeDraft, workId, queryClient]);

  const saveDraftMutation = useMutation({
    mutationFn: async () => {
      if (inFlightLockRef.current) throw new Error('IN_FLIGHT');
      inFlightLockRef.current = true;
      try {
        return await ensureDraft();
      } finally {
        inFlightLockRef.current = false;
      }
    },
    onError: (err) => {
      if (err instanceof Error && err.message === 'IN_FLIGHT') return;
      setWorkflowError(err instanceof ApiProblemError ? err.detail : 'No se pudo guardar el borrador.');
    },
  });

  const confirmMutation = useMutation({
    mutationFn: async () => {
      if (inFlightLockRef.current) throw new Error('IN_FLIGHT');
      inFlightLockRef.current = true;
      try {
        const draft = await ensureDraft();
        const confirmed = await confirmGeneration(workId, draft.id, true, generationEtag(draft));
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: queryKeys.generations.all }),
          queryClient.invalidateQueries({ queryKey: queryKeys.generations.workList(workId) }),
        ]);
        return confirmed.data;
      } finally {
        inFlightLockRef.current = false;
      }
    },
    onSuccess: (confirmed) => {
      setWorkflowError(null);
      setFinalizedGeneration(confirmed);
    },
    onError: (err) => {
      if (err instanceof Error && err.message === 'IN_FLIGHT') return;
      setWorkflowError(
        err instanceof ApiProblemError
          ? err.detail
          : 'No se pudo confirmar la generación documental. Ninguna emisión fue anunciada como definitiva.',
      );
    },
  });

  const discardMutation = useMutation({
    mutationFn: async () => {
      if (!activeDraft) return;
      await discardGeneration(workId, activeDraft.id, generationEtag(activeDraft));
      await queryClient.invalidateQueries({ queryKey: queryKeys.generations.workList(workId) });
    },
    onError: (err) => {
      setWorkflowError(err instanceof ApiProblemError ? err.detail : 'No se pudo descartar el borrador.');
    },
  });

  return {
    work: workQuery.data?.data ?? null,
    workLoading: workQuery.isLoading,
    workError: workQuery.error,
    options,
    optionsLoading: optionsQuery.isLoading,
    activeDraft,
    finalizedGeneration,
    selectedPackage,
    selectedTemplateIds,
    selectionMatchesActiveDraft,
    conflicts,
    hasInvalidConflicts,
    resolving: resolveQuery.isLoading,
    autoRefreshedNotice,
    dismissAutoRefreshedNotice: () => setAutoRefreshedNotice(null),
    workflowError,
    clearWorkflowError: () => setWorkflowError(null),
    handleSelectPackage,
    handleToggleTemplate,
    ensureDraft,
    saveDraftMutation,
    confirmMutation,
    discardMutation,
  };
}
