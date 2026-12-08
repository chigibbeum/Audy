import { writable, derived } from 'svelte/store';
import type { Book, LibbyExport } from '$lib/types';

/** Upload processing state */
export type UploadState = 'idle' | 'reading' | 'parsing' | 'validating' | 'processing' | 'complete' | 'error';

/** Upload store state */
interface UploadStoreState {
	/** Current processing state */
	state: UploadState;

	/** Uploaded file info */
	file: File | null;

	/** Parsed export data */
	data: LibbyExport | null;

	/** Error message if state is 'error' */
	error: string | null;

	/** Warning messages from parsing/validation */
	warnings: string[];

	/** Progress percentage (0-100) */
	progress: number;
}

const initialState: UploadStoreState = {
	state: 'idle',
	file: null,
	data: null,
	error: null,
	warnings: [],
	progress: 0
};

function createUploadStore() {
	const { subscribe, set, update } = writable<UploadStoreState>(initialState);

	return {
		subscribe,

		/** Set the file and begin processing */
		setFile: (file: File) => {
			update((s) => ({
				...s,
				file,
				state: 'reading',
				error: null,
				warnings: [],
				progress: 10
			}));
		},

		/** Update state to parsing */
		setParsing: () => {
			update((s) => ({ ...s, state: 'parsing', progress: 30 }));
		},

		/** Update state to validating */
		setValidating: () => {
			update((s) => ({ ...s, state: 'validating', progress: 50 }));
		},

		/** Update state to processing */
		setProcessing: () => {
			update((s) => ({ ...s, state: 'processing', progress: 70 }));
		},

		/** Set the parsed data and complete */
		setData: (data: LibbyExport, warnings: string[] = []) => {
			update((s) => ({
				...s,
				data,
				warnings: [...s.warnings, ...warnings],
				state: 'complete',
				progress: 100
			}));
		},

		/** Add warnings */
		addWarnings: (warnings: string[]) => {
			update((s) => ({
				...s,
				warnings: [...s.warnings, ...warnings]
			}));
		},

		/** Set error state */
		setError: (error: string) => {
			update((s) => ({
				...s,
				state: 'error',
				error,
				progress: 0
			}));
		},

		/** Reset to initial state */
		reset: () => {
			set(initialState);
		}
	};
}

export const uploadStore = createUploadStore();

/** Derived store: are we currently processing? */
export const isProcessing = derived(uploadStore, ($upload) =>
	['reading', 'parsing', 'validating', 'processing'].includes($upload.state)
);

/** Derived store: do we have data ready? */
export const hasData = derived(uploadStore, ($upload) => $upload.data !== null && $upload.state === 'complete');

/** Derived store: books from upload */
export const uploadedBooks = derived(uploadStore, ($upload) => $upload.data?.books ?? []);
