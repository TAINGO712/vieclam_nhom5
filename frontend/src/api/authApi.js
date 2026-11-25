import { httpClient } from './httpClient.js';
export function login(credentials) { return httpClient('/api/auth/login', { method: 'POST', json: credentials, skipAuth: true }); }
