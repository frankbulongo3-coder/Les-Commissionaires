export interface MysqlConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
}

export function resolveMysqlConfig(
  environment: Readonly<Record<string, string | undefined>>,
  environmentConfig: MysqlConfig,
  savedConfig: MysqlConfig | null
): MysqlConfig {
  const hasEnvironmentConfig = [
    'MYSQL_HOST',
    'MYSQL_PORT',
    'MYSQL_DATABASE',
    'MYSQL_USER',
    'MYSQL_PASSWORD'
  ].some(key => Boolean(environment[key]?.trim()));

  if (hasEnvironmentConfig) return environmentConfig;
  if (savedConfig?.host && savedConfig.user && savedConfig.database) return savedConfig;
  return environmentConfig;
}
