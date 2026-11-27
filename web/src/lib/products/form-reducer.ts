/**
 * Estado del formulario de producto como reducer puro, para poder probar la
 * selección dependiente Categoría → SubCategoría (HU-02 #6, HU-E3) y el
 * bloqueo de envíos duplicados sin montar React.
 */
import type {
  FieldErrors,
  ProductField,
  ProductFormValues,
} from './validation.ts';

export interface SubcategoryOptions {
  /** Categoría a la que pertenecen las opciones (o que se está cargando). */
  categoryCode: string;
  status: 'idle' | 'loading' | 'ready' | 'error';
  codes: string[];
}

export interface ProductFormState {
  values: ProductFormValues;
  errors: FieldErrors;
  formError: string | null;
  subcategories: SubcategoryOptions;
  status: 'editing' | 'submitting' | 'saved';
}

export type ProductFormAction =
  | {
      type: 'fieldChanged';
      field: Exclude<ProductField, 'categoryCode'>;
      value: string;
    }
  | { type: 'categoryChanged'; categoryCode: string }
  | { type: 'subcategoriesLoaded'; categoryCode: string; codes: string[] }
  | { type: 'subcategoriesFailed'; categoryCode: string }
  | { type: 'subcategoriesRetry' }
  | { type: 'validationFailed'; errors: FieldErrors }
  | { type: 'submitStarted' }
  | { type: 'submitFailed'; errors: FieldErrors; formError: string | null }
  | { type: 'submitSucceeded' };

export function initialFormState(values: ProductFormValues): ProductFormState {
  return {
    values,
    errors: {},
    formError: null,
    // Al editar, las subcategorías de la categoría guardada se cargan de
    // inmediato; en el alta no hay categoría elegida todavía.
    subcategories: {
      categoryCode: values.categoryCode,
      status: values.categoryCode ? 'loading' : 'idle',
      codes: [],
    },
    status: 'editing',
  };
}

/** Solo se puede enviar desde 'editing': un segundo clic no hace nada. */
export function canSubmit(state: ProductFormState): boolean {
  return state.status === 'editing';
}

function withoutError(errors: FieldErrors, ...fields: ProductField[]) {
  const next = { ...errors };
  for (const field of fields) delete next[field];
  return next;
}

export function productFormReducer(
  state: ProductFormState,
  action: ProductFormAction,
): ProductFormState {
  // Mientras se guarda (o ya se guardó), el formulario no cambia.
  if (state.status !== 'editing') {
    switch (action.type) {
      case 'submitFailed':
        return state.status === 'submitting'
          ? {
              ...state,
              status: 'editing',
              errors: action.errors,
              formError: action.formError,
            }
          : state;
      case 'submitSucceeded':
        return state.status === 'submitting'
          ? { ...state, status: 'saved' }
          : state;
      case 'subcategoriesLoaded':
      case 'subcategoriesFailed':
        break; // una respuesta tardía sigue siendo válida
      default:
        return state;
    }
  }

  switch (action.type) {
    case 'fieldChanged':
      return {
        ...state,
        values: { ...state.values, [action.field]: action.value },
        errors: withoutError(state.errors, action.field),
      };

    case 'categoryChanged':
      if (action.categoryCode === state.values.categoryCode) return state;
      // Cambiar la categoría limpia la subcategoría y recarga sus opciones.
      return {
        ...state,
        values: {
          ...state.values,
          categoryCode: action.categoryCode,
          subCategoryCode: '',
        },
        errors: withoutError(state.errors, 'categoryCode', 'subCategoryCode'),
        subcategories: {
          categoryCode: action.categoryCode,
          status: action.categoryCode ? 'loading' : 'idle',
          codes: [],
        },
      };

    case 'subcategoriesLoaded':
      // Se ignora la respuesta de una categoría que ya no está elegida.
      if (action.categoryCode !== state.subcategories.categoryCode) {
        return state;
      }
      return {
        ...state,
        subcategories: {
          categoryCode: action.categoryCode,
          status: 'ready',
          codes: action.codes,
        },
      };

    case 'subcategoriesFailed':
      if (action.categoryCode !== state.subcategories.categoryCode) {
        return state;
      }
      return {
        ...state,
        subcategories: { ...state.subcategories, status: 'error', codes: [] },
      };

    case 'subcategoriesRetry':
      return state.subcategories.status === 'error'
        ? {
            ...state,
            subcategories: { ...state.subcategories, status: 'loading' },
          }
        : state;

    case 'validationFailed':
      return { ...state, errors: action.errors, formError: null };

    case 'submitStarted':
      return { ...state, status: 'submitting', formError: null };

    default:
      return state;
  }
}
