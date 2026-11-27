/** Minimal, dependency-free env validation. Fails fast with clear messages. */
export function validateEnv(config: Record<string, any>) {
  const errors: string[] = [];
  const isProd = (config.NODE_ENV || 'development') === 'production';

  if (!config.MONGODB_URI) errors.push('MONGODB_URI is required (MongoDB Atlas connection string)');
  if (isProd) {
    if (!config.JWT_ACCESS_SECRET || String(config.JWT_ACCESS_SECRET).length < 32) errors.push('JWT_ACCESS_SECRET must be set and ≥ 32 chars in production');
    if (!config.JWT_REFRESH_SECRET || String(config.JWT_REFRESH_SECRET).length < 32) errors.push('JWT_REFRESH_SECRET must be set and ≥ 32 chars in production');
    if (!config.CLIENT_URL) errors.push('CLIENT_URL must be set in production (your Vercel domain)');
  }
  if (errors.length) {
    throw new Error(`\n\n❌ Environment validation failed:\n${errors.map((e) => `   - ${e}`).join('\n')}\n`);
  }
  return config;
}
