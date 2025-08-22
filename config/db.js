const mongoose = require("mongoose");
require('dotenv').config();

const connectDb = async () => {
  try {
    console.log("Environment Variables:", process.env); // Log all environment variables
    console.log("MONGO_URI:", process.env.MONGO_URI); // Log the specific MONGO_URI variable

    const conn = await mongoose.connect(
        process.env.MONGO_URI,
    );
    console.log("Mongo Db is connected");
  } catch (error) {
    console.log("the process is", process.env.MONGO_URI);
    console.log(`Error: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDb;