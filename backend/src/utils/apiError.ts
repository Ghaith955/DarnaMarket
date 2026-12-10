export class ApiError extends Error {
  constructor(public status: number, public code: string, message?: string, public details?: unknown) {
    super(message ?? code);
  }
}

export const badRequest = (code: string, msg?: string, details?: unknown) => new ApiError(400, code, msg, details);
export const notFound = (what = 'Ressource') => new ApiError(404, 'NOT_FOUND', `${what} introuvable`);
export const forbidden = () => new ApiError(403, 'FORBIDDEN', 'Accès refusé');
export const conflict = (code: string, msg?: string, details?: unknown) => new ApiError(409, code, msg, details);
