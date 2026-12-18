export interface LocalAuthConfig {
  host: '127.0.0.1';
  port: 5432;
  database: 'db_rabino_virtual_dev';
  user: 'rabino_virtual_dev';
  password: string;
}
export function localAuthConfig(env: NodeJS.ProcessEnv, isRender: boolean, liveAiEnabled: boolean): LocalAuthConfig | null {
  // No production authentication or live providers in this development block.
  if (liveAiEnabled || (isRender && env.RABVIRTUAL_ENABLE_AUTH === 'true')) {
    throw new Error('AUTH_PRODUCTION_NOT_READY');
  }
  if (env.RABVIRTUAL_ENABLE_AUTH !== 'true') return null;
  const password = env.RABVIRTUAL_DB_PASSWORD;
  if (!password || password.length < 15) throw new Error('LOCAL_AUTH_DATABASE_PASSWORD_REQUIRED');
  return { host: '127.0.0.1', port: 5432, database: 'db_rabino_virtual_dev', user: 'rabino_virtual_dev', password };
}
