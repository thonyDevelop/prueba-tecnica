'use client';

import { useEffect, useReducer, useRef, type FormEvent } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button, ButtonLink } from '@/components/ui/Button';
import { SelectField, TextAreaField } from '@/components/ui/FormField';
import { TextField } from '@/components/ui/TextField';
import { ApiError, describeError } from '@/lib/api/errors';
import { useAuthenticatedSession } from '@/lib/auth/session-context';
import {
  formToRequestBody,
  mapApiErrorToForm,
  type ProductRequestBody,
} from '@/lib/products/form';
import {
  canSubmit,
  initialFormState,
  productFormReducer,
} from '@/lib/products/form-reducer';
import {
  FIELD_LIMITS,
  firstInvalidField,
  hasErrors,
  textLength,
  toIsoUtc,
  validateProductForm,
  type FieldErrors,
  type ProductFormValues,
} from '@/lib/products/validation';
import { listSubcategories } from '@/services/catalog.service';
import type { Category, Product } from '@/types/api';
import styles from './products.module.css';

export interface ProductFormProps {
  mode: 'create' | 'edit';
  initialValues: ProductFormValues;
  categories: readonly Category[];
  /** UPC → id del listado completo, para el aviso de duplicado (HU-02 #5). */
  existingUpcs: ReadonlyMap<string, number>;
  /** Id del producto que se edita. */
  productId?: number;
  submit: (body: ProductRequestBody) => Promise<Product>;
  onSaved: (product: Product) => void;
  cancelHref: string;
}

function focusField(form: HTMLFormElement | null, errors: FieldErrors) {
  const field = firstInvalidField(errors);
  if (!form || !field) return;
  const element = form.elements.namedItem(field);
  if (element instanceof HTMLElement) element.focus();
}

/**
 * Formulario de producto para alta y edición (HU-02 #4 a #7, HU-E3).
 * - Valida en el Front antes de enviar y muestra en su campo los errores 400
 *   y 409 de la API.
 * - Categoría y SubCategoría salen de la API; al cambiar la categoría se
 *   recargan las subcategorías y se limpia la elegida.
 * - Muestra y envía los datos de auditoría; los que la API no permite
 *   cambiar son de solo lectura.
 * - Un solo envío a la vez (reducer + referencia síncrona).
 */
export function ProductForm({
  mode,
  initialValues,
  categories,
  existingUpcs,
  productId,
  submit,
  onSaved,
  cancelHref,
}: ProductFormProps) {
  const { token } = useAuthenticatedSession();
  const [state, dispatch] = useReducer(
    productFormReducer,
    initialValues,
    initialFormState,
  );
  const formRef = useRef<HTMLFormElement>(null);
  const inFlight = useRef(false);
  const { values, errors, subcategories } = state;
  const busy = state.status !== 'editing';

  // Carga las subcategorías de la categoría elegida (y al abrir la edición).
  const { categoryCode: optionsFor, status: optionsStatus } = subcategories;
  useEffect(() => {
    if (optionsStatus !== 'loading' || !optionsFor) return;
    const controller = new AbortController();
    listSubcategories(token, optionsFor, controller.signal).then(
      (list) =>
        dispatch({
          type: 'subcategoriesLoaded',
          categoryCode: optionsFor,
          codes: list.map((s) => s.code),
        }),
      () => {
        if (!controller.signal.aborted) {
          dispatch({ type: 'subcategoriesFailed', categoryCode: optionsFor });
        }
      },
    );
    return () => controller.abort();
  }, [token, optionsFor, optionsStatus]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || !canSubmit(state)) return;

    const validation = validateProductForm(values, {
      existingUpcs,
      currentId: productId,
      subcategoryCodes:
        subcategories.status === 'ready' ? subcategories.codes : undefined,
    });
    if (hasErrors(validation)) {
      dispatch({ type: 'validationFailed', errors: validation });
      focusField(formRef.current, validation);
      return;
    }

    inFlight.current = true;
    dispatch({ type: 'submitStarted' });
    try {
      const saved = await submit(formToRequestBody(values));
      dispatch({ type: 'submitSucceeded' });
      onSaved(saved);
    } catch (error) {
      if (error instanceof ApiError) {
        const mapped = mapApiErrorToForm(error);
        const formError =
          mapped.formError === null
            ? null
            : error.status >= 500
              ? describeError(error)
              : mapped.formError;
        dispatch({
          type: 'submitFailed',
          errors: mapped.fieldErrors,
          formError,
        });
        focusField(formRef.current, mapped.fieldErrors);
      } else {
        dispatch({
          type: 'submitFailed',
          errors: {},
          formError: describeError(error),
        });
      }
    } finally {
      inFlight.current = false;
    }
  }

  const setField =
    (field: Exclude<keyof ProductFormValues, 'categoryCode'>) =>
    (event: { target: { value: string } }) =>
      dispatch({ type: 'fieldChanged', field, value: event.target.value });

  const nowButton = (field: 'dateAdded' | 'updatedDate', label: string) => (
    <button
      type="button"
      className={styles.inlineButton}
      onClick={() =>
        dispatch({ type: 'fieldChanged', field, value: toIsoUtc(new Date()) })
      }
      aria-label={`Usar la hora actual en ${label}`}
    >
      Ahora
    </button>
  );

  const upcLength = values.upcCode.trim().length;
  const descriptionLength = textLength(values.upcDescription.trim());
  const fieldErrorCount = Object.keys(errors).length;
  const editing = mode === 'edit';

  const subcategoryPlaceholder = !values.categoryCode
    ? 'Elige primero una categoría'
    : subcategories.status === 'loading'
      ? 'Cargando subcategorías…'
      : subcategories.status === 'error'
        ? 'No se pudieron cargar'
        : 'Selecciona una subcategoría';

  return (
    <form
      ref={formRef}
      className={styles.form}
      onSubmit={handleSubmit}
      noValidate
      aria-busy={busy || undefined}
    >
      {state.formError ? (
        <Alert tone="error" title="No se pudo guardar">
          {state.formError}
        </Alert>
      ) : fieldErrorCount > 0 ? (
        <Alert tone="error">
          Revisa{' '}
          {fieldErrorCount === 1 ? 'el campo marcado' : 'los campos marcados'}.
        </Alert>
      ) : null}

      <fieldset disabled={busy} className={styles.fieldset}>
        <section
          className={styles.formSection}
          aria-labelledby="datos-producto"
        >
          <header className={styles.formSectionHeader}>
            <h2 id="datos-producto" className={styles.formSectionTitle}>
              Producto
            </h2>
            <p className={styles.formSectionHint}>
              Los campos con * son obligatorios.
            </p>
          </header>
          <div className={styles.formGrid}>
            <TextField
              label="UpcCode"
              name="upcCode"
              required
              inputMode="numeric"
              autoComplete="off"
              spellCheck={false}
              placeholder="012345678905"
              value={values.upcCode}
              onChange={setField('upcCode')}
              error={errors.upcCode}
              hint={`12 dígitos; se conservan los ceros a la izquierda (${upcLength}/12).`}
            />
            <div aria-hidden="true" />
            <TextAreaField
              className={styles.fullRow}
              label="UpcDescription"
              name="upcDescription"
              rows={2}
              value={values.upcDescription}
              onChange={setField('upcDescription')}
              error={errors.upcDescription}
              hint={`Opcional. ${descriptionLength}/${FIELD_LIMITS.upcDescription} caracteres.`}
            />
            <SelectField
              label="Categoría"
              name="categoryCode"
              required
              value={values.categoryCode}
              onChange={(event) =>
                dispatch({
                  type: 'categoryChanged',
                  categoryCode: event.target.value,
                })
              }
              error={errors.categoryCode}
            >
              <option value="">Selecciona una categoría</option>
              {categories.map((category) => (
                <option key={category.code} value={category.code}>
                  {category.name
                    ? `${category.code} · ${category.name}`
                    : category.code}
                </option>
              ))}
            </SelectField>
            <SelectField
              label="SubCategoría"
              name="subCategoryCode"
              required
              value={values.subCategoryCode}
              onChange={setField('subCategoryCode')}
              disabled={subcategories.status !== 'ready'}
              error={errors.subCategoryCode}
              hint={
                subcategories.status === 'error' ? (
                  <button
                    type="button"
                    className={styles.inlineButton}
                    onClick={() => dispatch({ type: 'subcategoriesRetry' })}
                  >
                    Reintentar la carga de subcategorías
                  </button>
                ) : (
                  'Solo se muestran las de la categoría elegida.'
                )
              }
            >
              <option value="">{subcategoryPlaceholder}</option>
              {subcategories.codes.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </SelectField>
          </div>
        </section>

        <section className={styles.formSection} aria-labelledby="auditoria">
          <header className={styles.formSectionHeader}>
            <h2 id="auditoria" className={styles.formSectionTitle}>
              Auditoría
            </h2>
            <p className={styles.formSectionHint}>
              Fechas en UTC con formato YYYY-MM-DDTHH:mm:ssZ. Los usuarios los
              registra la sesión iniciada y no se pueden cambiar.
            </p>
          </header>
          <div className={styles.formGrid}>
            <TextField
              label="Fecha de alta"
              name="dateAdded"
              required
              readOnly={editing}
              autoComplete="off"
              spellCheck={false}
              placeholder="2026-01-15T14:30:00Z"
              value={values.dateAdded}
              onChange={setField('dateAdded')}
              error={errors.dateAdded}
              trailing={
                editing ? undefined : nowButton('dateAdded', 'la fecha de alta')
              }
              hint={editing ? 'No se puede modificar.' : undefined}
            />
            <TextField
              label="Dado de alta por"
              name="addedBy"
              readOnly
              value={values.addedBy}
              error={errors.addedBy}
            />
            <TextField
              label="Fecha de modificación"
              name="updatedDate"
              required
              autoComplete="off"
              spellCheck={false}
              placeholder="2026-01-15T14:30:00Z"
              value={values.updatedDate}
              onChange={setField('updatedDate')}
              error={errors.updatedDate}
              trailing={nowButton('updatedDate', 'la fecha de modificación')}
            />
            <TextField
              label="Modificado por"
              name="modifiedBy"
              readOnly
              value={values.modifiedBy}
              error={errors.modifiedBy}
            />
          </div>
        </section>
      </fieldset>

      <div className={styles.formActions}>
        <ButtonLink href={cancelHref} variant="secondary" aria-disabled={busy}>
          Cancelar
        </ButtonLink>
        <Button type="submit" loading={busy}>
          {busy ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear producto'}
        </Button>
      </div>
    </form>
  );
}
