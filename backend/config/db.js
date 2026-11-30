const mongoose = require("mongoose");

let mongoServer = null;

async function connectDB() {
  let mongoUri = process.env.MONGO_URI;

  // First try connecting to the configured URI
  if (mongoUri) {
    try {
      mongoose.set("strictQuery", true);
      const conn = await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 3000,
      });
      console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
      return conn;
    } catch (err) {
      console.log("Could not connect to the configured MongoDB URI; trying the in-memory fallback.");
      console.log("Falling back to in-memory MongoDB server...");
    }
  }

  // Fallback: start an in-memory MongoDB instance (no installation needed)
  try {
    const { MongoMemoryServer } = require("mongodb-memory-server");
    mongoServer = await MongoMemoryServer.create();
    mongoUri = mongoServer.getUri();
    console.log(`In-memory MongoDB started at: ${mongoUri}`);

    mongoose.set("strictQuery", true);
    const conn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(
      `MongoDB (in-memory) connected: ${conn.connection.host}/${conn.connection.name}`
    );
    return conn;
  } catch (memErr) {
    console.error("Failed to start in-memory MongoDB:", memErr.message);
    throw new Error(
      "Could not connect to MongoDB. Install MongoDB locally, use MongoDB Atlas, " +
        "or ensure mongodb-memory-server is installed (npm install)."
    );
  }
}

// Graceful shutdown helper
async function disconnectDB() {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
    mongoServer = null;
  }
}

module.exports = connectDB;
module.exports.disconnectDB = disconnectDB;
