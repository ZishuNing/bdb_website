export interface CfEnv {
  ADMIN_PASSWORD?: string;
  SESSION_SECRET?: string;
  GITHUB_TOKEN?: string;
  GITHUB_OWNER?: string;
  GITHUB_REPO?: string;
  GITHUB_BRANCH?: string;
}

export interface CfContext {
  request: Request;
  env: CfEnv;
  params: Record<string, string | string[]>;
}
