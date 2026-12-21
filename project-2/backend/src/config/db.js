const mongoose = require("mongoose");

const connectDB = async () => {
  const uri = process.env.MONGO_URI;

  if (!uri || uri.includes("<username>")) {
    console.warn(
      "MongoDB URI is not configured yet. Add your Atlas connection string in backend/.env"
    );
    return;
  }

  const dbName = process.env.MONGO_DB_NAME || "hrms_db";

  try {
    const conn = await mongoose.connect(uri, { dbName });
    console.log(`MongoDB connected: ${conn.connection.host} (db: ${conn.connection.name})`);
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  }
};

module.exports = connectDB;
