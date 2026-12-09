import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { ROUTES } from '../../config/clientConfig';
import { ApiProblemError } from '../../core/http/apiProblem';
import { queryKeys } from '../../core/http/queryClient';
import { Button } from '../../core/ui/Button';
import { Card } from '../../core/ui/Card';
import { FeedbackBanner } from '../../core/ui/FeedbackBanner';
import { InputField, SelectField, TextAreaField } from '../../core/ui/InputField';
import { formatReferenceMarker, normalizeReferenceKey } from '../../shared/referenceKey';
import { createReferenceField, getReferenceField, updateReferenceField } from '../api/referenceFieldsApi';
import type { ReferenceDataType } from '../api/documentDtos';

const TYPE_OPTIONS: Array<{ value: ReferenceDataType; label: string }> = [
  { value: 'TEXT', label: 'Texto' },
  { value: 'DATE', label: 'Fecha' },
  { value: 'AMOUNT', label: 'Importe (MXN)' },
  { value: 'NUMBER', label: 'Número' },
  { value: 'EMAIL', label: 'Correo' },
];

export function ReferenceFieldFormPage() {
  const { id: rawId } = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const isEdit = Boolean(rawId);
  const fieldId = rawId ? Number(rawId) : null;
  const isValidId = !isEdit || (fieldId !== null && Number.isInteger(fieldId) && fieldId > 0);

  const [rawKey, setRawKey] = useState('');
  const [dataType, setDataType] = useState<ReferenceDataType>('TEXT');
  const [visibleName, setVisibleName] = useState('');
  const [description, setDescription] = useState('');
  const [hydratedId, setHydratedId] = useState<number | null>(null);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<{ tone: 'success' | 'danger' | 'info'; title?: string; message: string } | null>(null);

  const fieldQuery = useQuery({
    queryKey: queryKeys.referenceFields.detail(fieldId ?? 0),
    queryFn: () => getReferenceField(fieldId!),
    enabled: isEdit && isValidId && fieldId !== null,
  });

  useEffect(() => {
    if (isEdit && fieldQuery.data && hydratedId !== fieldQuery.data.id) {
      setRawKey(fieldQuery.data.key);
      setDataType(fieldQuery.data.type);
      setVisibleName(fieldQuery.data.visibleName);
      setDescription(fieldQuery.data.description ?? '');
      setHydratedId(fieldQuery.data.id);
    }
  }, [isEdit, fieldQuery.data, hydratedId]);

  const normalizedKey = normalizeReferenceKey(rawKey);
  const formattedMarker = formatReferenceMarker(rawKey);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (isEdit) {
        return updateReferenceField(fieldId!, {
          visibleName: visibleName.trim(),
          description: description.trim() || null,
        });
      }
      return createReferenceField({
        key: normalizedKey,
        visibleName: visibleName.trim(),
        additionalType: dataType,
        description: description.trim() || null,
      });
    },
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.referenceFields.all });
      setBanner({
        tone: 'success',
        title: isEdit ? 'Campo actualizado' : 'Campo creado',
        message: `El marcador {{${res.data.key}}} se guardó correctamente en el catálogo documental.`,
      });
      if (!isEdit) {
        setRawKey('');
        setVisibleName('');
        setDescription('');
        setDataType('TEXT');
      }
    },
    onError: (error) => {
      if (error instanceof ApiProblemError) {
        setBanner({ tone: 'danger', title: error.title, message: error.detail });
        return;
      }
      setBanner({ tone: 'danger', title: 'Error', message: 'No se pudo guardar el campo referencial.' });
    },
  });

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBanner(null);
    const nextErrors: Record<string, string> = {};
    if (!isEdit && !normalizedKey) {
      nextErrors.key = 'Indica una clave válida (letras, números y guion bajo).';
    }
    if (!visibleName.trim()) {
      nextErrors.visibleName = 'La etiqueta visible es obligatoria.';
    } else if (visibleName.trim().length > 150) {
      nextErrors.visibleName = 'La etiqueta visible no debe superar 150 caracteres.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }
    saveMutation.mutate();
  }

  if (!isValidId) {
    return (
      <div className="p-8 max-w-2xl">
        <FeedbackBanner tone="danger" title="Campo inválido">
          El identificador de campo referencial no es válido.
        </FeedbackBanner>
      </div>
    );
  }

  if (isEdit && fieldQuery.isLoading) {
    return (
      <div className="p-8 max-w-3xl">
        <Card className="p-6">
          <p className="font-body text-body-md text-on-surface-variant">Cargando campo referencial…</p>
        </Card>
      </div>
    );
  }

  if (isEdit && fieldQuery.isError) {
    return (
      <div className="p-8 max-w-3xl flex flex-col gap-4">
        <FeedbackBanner tone="danger" title="No se encontró el campo">
          {fieldQuery.error instanceof ApiProblemError
            ? fieldQuery.error.detail
            : 'No se pudo cargar el campo del catálogo.'}
        </FeedbackBanner>
        <div>
          <Link
            to={ROUTES.CATALOG}
            className="inline-flex items-center px-4 py-2 rounded border border-border-strong bg-surface-card text-on-surface font-label text-label-md"
          >
            Ver catálogo
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1 min-w-0">
      <header className="bg-surface-card border-b border-border-subtle px-6 py-4 flex items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">
            {isEdit ? 'Editar campo referencial' : 'Crear campo referencial'}
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            {isEdit
              ? 'Actualiza la etiqueta visible o descripción del campo. La clave y el tipo son inmutables.'
              : 'Define un nuevo campo adicional para usarlo como marcador {{CLAVE}} en plantillas .docx.'}
          </p>
        </div>
        <Link
          to={ROUTES.CATALOG}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded border border-border-strong bg-surface-card hover:bg-surface-hover text-on-surface font-label text-label-md"
        >
          Ver catálogo
        </Link>
      </header>

      <main className="p-6 max-w-3xl w-full flex flex-col gap-5">
        {banner && (
          <FeedbackBanner tone={banner.tone} title={banner.title} onDismiss={() => setBanner(null)}>
            <div className="flex flex-col gap-2">
              <p>{banner.message}</p>
              {banner.tone === 'success' && (
                <div>
                  <Link
                    to={ROUTES.CATALOG}
                    className="font-label text-label-md underline text-on-success-tint"
                  >
                    Ver catálogo
                  </Link>
                </div>
              )}
            </div>
          </FeedbackBanner>
        )}

        <Card className="p-6">
          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <InputField
                label="Clave del marcador"
                requiredMark
                value={isEdit ? formattedMarker : rawKey}
                disabled={isEdit}
                readOnly={isEdit}
                onChange={(event) => {
                  setRawKey(event.target.value);
                  setErrors((prev) => ({ ...prev, key: '' }));
                }}
                placeholder="Ej. residente obra"
                hint={
                  isEdit
                    ? 'La clave del marcador no puede editarse.'
                    : formattedMarker
                      ? `Se guardará como marcador ${formattedMarker} (clave ${normalizedKey}).`
                      : 'Se normaliza automáticamente a {{MAYUSCULAS_GUION_BAJO}}.'
                }
                error={errors.key || undefined}
                inputClassName="font-mono"
              />

              <SelectField
                label="Tipo de dato"
                requiredMark
                value={dataType}
                disabled={isEdit}
                onChange={(event) => setDataType(event.target.value as ReferenceDataType)}
                hint={isEdit ? 'El tipo de dato es de solo lectura en edición.' : undefined}
              >
                {TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </SelectField>
            </div>

            <InputField
              label="Etiqueta visible"
              requiredMark
              maxLength={150}
              value={visibleName}
              onChange={(event) => {
                setVisibleName(event.target.value);
                setErrors((prev) => ({ ...prev, visibleName: '' }));
              }}
              placeholder="Ej. Nombre del residente de obra"
              hint={`${visibleName.length}/150 caracteres`}
              error={errors.visibleName || undefined}
            />

            <TextAreaField
              label="Descripción (opcional)"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Indica cuándo y dónde debe capturarse este campo…"
            />

            <div className="flex items-center justify-end gap-3 pt-2">
              <Link
                to={ROUTES.CATALOG}
                className="inline-flex items-center px-4 py-2 rounded border border-border-strong bg-surface-card hover:bg-surface-hover text-on-surface font-label text-label-md"
              >
                Cancelar
              </Link>
              <Button type="submit" variant="primary" loading={saveMutation.isPending}>
                {isEdit ? 'Guardar cambios' : 'Guardar campo'}
              </Button>
            </div>
          </form>
        </Card>
      </main>
    </div>
  );
}
