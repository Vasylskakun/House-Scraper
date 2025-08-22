const express = require('express');
const cors = require('cors'); 
const connectDb = require('./config/db');
const Horse = require('./model/Horse');
const { runAllScrapers } = require('./scrapers');
const app = express();
const PORT = 5000;

// Connect to MongoDB
connectDb();

app.use(cors()); 
app.use(express.json());

// API endpoint to fetch horses
app.get('/api/horses', async (req, res) => {
  try {
      const horses = await Horse.find();
      res.json(horses);
  } catch (error) {
      console.error('Error fetching horses:', error);
      res.status(500).json({ message: 'Error fetching horse data' });
  }
});

// Endpoint with filters
app.get('/api/horses/filter', async (req, res) => {
    try {
        const { 
            source, breed, gender, 
            minPrice, maxPrice, 
            minHeight, maxHeight, 
            age, color, location 
        } = req.query;
        
        const query = {};
        
        if (source) query.source = source;
        if (breed) query.breed = { $regex: breed, $options: 'i' };
        if (gender) query.gender = { $regex: gender, $options: 'i' };
        if (color) query.colour = { $regex: color, $options: 'i' };
        if (location) query.location = { $regex: location, $options: 'i' };
        
        // Price range
        if (minPrice || maxPrice) {
            query.price = {};
            if (minPrice) query.price.$gte = minPrice;
            if (maxPrice) query.price.$lte = maxPrice;
        }
        
        // Height range 
        if (minHeight || maxHeight) {
            query.height = {};
            if (minHeight) query.height.$gte = minHeight;
            if (maxHeight) query.height.$lte = maxHeight;
        }
        
        // Age handling
        if (age) query.age = { $regex: age, $options: 'i' };
        
        const horses = await Horse.find(query);
        res.json(horses);
    } catch (error) {
        console.error('Error filtering horses:', error);
        res.status(500).json({ message: 'Error filtering horse data' });
    }
});

// Manual scrape trigger endpoint
app.post("/scrape", async (req, res) => {
  try {
      res.status(200).send("Scraping process started successfully.");
      
      // Run in background
      setImmediate(async () => {
          try {
              await runAllScrapers();
              console.log("Scraping completed successfully.");
          } catch (err) {
              console.error("An error occurred during scraping:", err);
          }
      });
  } catch (err) {
      console.error("Error starting scraping process:", err);
      res.status(500).send("Error starting scraping process.");
  }
});

// Recursive function for continuous scraping
async function continuousScraping() {
    try {
        console.log("Starting continuous scrape...");
        await runAllScrapers();
        console.log("Scrape completed. Waiting before next scrape...");
    } catch (error) {
        console.error("Error during continuous scraping:", error);
    } finally {
        // Add a 1-hour delay between scrapes
        setTimeout(continuousScraping, 60 * 60 * 1000);
    }
}

// Start scraping when server starts
const startServer = async () => {
    try {
        // Start the Express server
        app.listen(PORT, async () => {
            console.log(`Server is running on port ${PORT}`);
            
            // Start continuous scraping after server is running
            continuousScraping();
        });
    } catch (error) {
        console.error("Error starting server:", error);
    }
};

startServer();

module.exports = { app };
