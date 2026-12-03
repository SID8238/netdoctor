require('dotenv').config();
const app = require('./app');
const connectDB = require('./config/db');
const { seedDemoNetwork } = require('./utils/seedDemo');

const PORT = process.env.PORT || 5000;

const start = async () => {
  try {
    await connectDB();

    // Seed demo network if none exists
    const Network = require('./models/Network');
    const demoExists = await Network.findOne({ isDemo: true });
    if (!demoExists) {
      console.log('Seeding demo network...');
      await seedDemoNetwork();
      console.log('Demo network seeded successfully');
    }
  } catch (err) {
    console.warn(`[NetDoctor] Note: MongoDB is not connected (${err.message}).`);
    console.warn(`[NetDoctor] For persistent database storage, start MongoDB at: ${process.env.MONGODB_URI || 'mongodb://localhost:27017/netdoctor'}`);
  }

  app.listen(PORT, () => {
    console.log(`NetDoctor server running on port ${PORT}`);
    console.log(`API health check: http://localhost:${PORT}/api/health`);
  });
};

start().catch(console.error);
