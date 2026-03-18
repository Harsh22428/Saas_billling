/**
 * Centralized configuration.
 * All environment variables are read here so the rest of the codebase
 * never touches process.env directly — makes testing and validation easier.
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });

module.exports = {
  port: parseInt(process.env.PORT, 10) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/saas_billing',
  jwt: {
    secret: process.env.JWT_SECRET || 'dev-secret-change-me',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY,
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
  },
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
};
