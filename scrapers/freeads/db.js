const mongoose = require("mongoose");
require('dotenv').config();

export const connectDb = async () => {
  try {
    console.log("MONGO_URI:", process.env.MONGO_URI); // Log the specific MONGO_URI variable

    const conn = await mongoose.connect(
       '"mongodb+srv://nexoriadev:waleed@horsescraper.7ligl.mongodb.net/?retryWrites=true&w=majority&appName=horsescraper"',
    );
    console.log("Mongo Db is connected");
  } catch (error) {
    console.log("the process is", process.env.MONGO_URI);
    console.log(`Error: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDb;