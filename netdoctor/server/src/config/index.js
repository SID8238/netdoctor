require('dotenv').config();

const config = {
  PORT: process.env.PORT ? parseInt(process.env.PORT, 10) : 5000,
  port: process.env.PORT ? parseInt(process.env.PORT, 10) : 5000,
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/netdoctor',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/netdoctor',
  JWT_SECRET: process.env.JWT_SECRET || 'netdoctor-super-secret-key-hospital-network',
  jwtSecret: process.env.JWT_SECRET || 'netdoctor-super-secret-key-hospital-network',
  NODE_ENV: process.env.NODE_ENV || 'development',
  nodeEnv: process.env.NODE_ENV || 'development'
};

module.exports = config;
