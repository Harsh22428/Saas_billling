/**
 * MongoDB connection with retry logic.
 */
const mongoose = require('mongoose');
const config = require('./index');

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(config.mongodbUri);
    console.log(`MongoDB connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error(`MongoDB connection error: ${error.message}`);
    // Retry after 5 seconds in production
    if (config.nodeEnv === 'production') {
      console.log('Retrying connection in 5 seconds...');
      await new Promise((resolve) => setTimeout(resolve, 5000));
      return connectDB();
    }
    throw error;
  }
};

module.exports = connectDB;
