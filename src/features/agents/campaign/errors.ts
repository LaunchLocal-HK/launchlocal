import type { Stage } from './types.ts';
export class AgentError extends Error {
  constructor(public code: string, message: string, public httpStatus = 400, public stage?: Stage) {
    super(message); this.name = 'AgentError';
  }
}
