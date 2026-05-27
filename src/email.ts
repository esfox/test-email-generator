import { Config } from './config.js';

export interface SubstituteVars {
  prefix: string;
  workspace: string;
  task: string;
  user_type: string;
  count: number;
  domain: string;
}

export function generateEmail(config: Config, vars: SubstituteVars): string {
  let result = config.formatTemplate;
  for (const [key, val] of Object.entries(vars)) {
    result = result.replaceAll(`{${key}}`, String(val));
  }
  return result;
}
