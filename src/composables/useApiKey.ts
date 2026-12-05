import { computed, ref, type ComputedRef, type Ref } from 'vue';

/** Status text announced after a key action. */
const SAVED_MESSAGE = 'Key saved for this browser tab only.';
/** Status text announced after the key is cleared. */
const REMOVED_MESSAGE = 'Key removed from this browser tab.';
/** Status text announced when the field is empty. */
const EMPTY_MESSAGE = 'Enter a Gemini API key before saving.';

/** State and actions exposed by {@link useApiKey}. */
export interface ApiKeyController {
  /** Key held in memory; empty until the user saves one. */
  readonly key: Ref<string>;
  /** Whether a non-empty key is available. */
  readonly hasKey: ComputedRef<boolean>;
  /** Text for the panel's live region. */
  readonly status: Ref<string>;
  /** Stores a trimmed key in memory only. */
  readonly setKey: (value: string) => void;
  /** Drops the key from memory. */
  readonly clearKey: () => void;
}

/**
 * Holds the user-supplied Gemini key for the lifetime of the page.
 *
 * The key lives in a Vue ref only. It is never written to `localStorage`,
 * `sessionStorage`, IndexedDB, an export or a log line, and it disappears when
 * the page reloads. Use {@link ApiKeyController.clearKey} to remove it earlier.
 *
 * @returns In-memory key state and actions.
 */
export function useApiKey(): ApiKeyController {
  const key = ref('');
  const status = ref('');

  return {
    key,
    status,
    hasKey: computed(() => key.value.length > 0),
    setKey: (value: string): void => {
      const trimmed = value.trim();

      if (trimmed.length === 0) {
        status.value = EMPTY_MESSAGE;

        return;
      }

      key.value = trimmed;
      status.value = SAVED_MESSAGE;
    },
    clearKey: (): void => {
      key.value = '';
      status.value = REMOVED_MESSAGE;
    },
  };
}
