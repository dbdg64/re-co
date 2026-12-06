import { defineEnvVars } from '@sveltejs/kit/env';

/** Keeps the variable optional while still typing it as `string | undefined`. */
const optional = (value: string | undefined) => value || undefined;

/**
 * Declares the environment this app reads. Private values are imported from
 * `$app/env/private` in server-only code. Add them to `.env` locally or to the
 * project settings on Vercel.
 */
export const variables = defineEnvVars({
  DATABASE_URL: {
    description: 'libsql/Turso database URL. Defaults to a local SQLite file in development.',
    schema: optional
  },
  DATABASE_AUTH_TOKEN: {
    description: 'Auth token for a hosted libsql/Turso database.',
    schema: optional
  },
  ADMIN_USERNAME: {
    description: 'First staff account, seeded when the database is empty.',
    schema: optional
  },
  ADMIN_PASSWORD: {
    description: 'Password for the first staff account.',
    schema: optional
  },
  TELEGRAM_BOT_TOKEN: {
    description: 'Telegram bot token for new-order notifications.',
    schema: optional
  },
  TELEGRAM_CHAT_ID: {
    description: 'Telegram chat that receives new orders.',
    schema: optional
  },
  CRON_SECRET: {
    description: 'Protects the Telegram retry endpoint.',
    schema: optional
  }
});
