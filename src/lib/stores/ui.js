import { writable } from 'svelte/store';
export const uiState = writable({ drawer: null, modal: null, phoneFrame: false, toast: null });
