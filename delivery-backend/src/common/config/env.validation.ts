import * as Joi from 'joi';

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'production', 'test').default('development'),
  PORT: Joi.number().default(3000),
  DATABASE_URL: Joi.string().required(),
  REDIS_URL: Joi.string().required(),
  JWT_ACCESS_SECRET: Joi.string().min(32).required(),
  JWT_ACCESS_EXPIRY: Joi.string().default('15m'),
  JWT_REFRESH_SECRET: Joi.string().min(32).required(),
  JWT_REFRESH_EXPIRY: Joi.string().default('30d'),
  STORAGE_PROVIDER: Joi.string().valid('local', 'supabase').default('local'),
  STORAGE_LOCAL_PATH: Joi.string().default('./uploads'),
  SUPABASE_URL: Joi.string().when('STORAGE_PROVIDER', { is: 'supabase', then: Joi.required() }),
  SUPABASE_SERVICE_KEY: Joi.string().when('STORAGE_PROVIDER', { is: 'supabase', then: Joi.required() }),
  SUPABASE_BUCKET: Joi.string().when('STORAGE_PROVIDER', { is: 'supabase', then: Joi.required() }),
  CORS_ORIGIN: Joi.string().default('*'),
});
