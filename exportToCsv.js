const { createObjectCsvWriter } = require('csv-writer');
const mongoose = require('mongoose');
const Horse = require('./model/Horse');
const connectDb = require('./config/db');
const path = require('path');

// Function to generate timestamp for filename
const getTimestamp = () => {
    const now = new Date();
    return now.toISOString().replace(/[:.]/g, '-').slice(0, 19);
};

// Function to export data to CSV
const exportToCsv = async () => {
    try {
        // Connect to MongoDB
        await connectDb();
        console.log('Connected to MongoDB');

        // Fetch all horses from database
        const horses = await Horse.find({});
        console.log(`Found ${horses.length} horses in the database`);

        if (horses.length === 0) {
            console.log('No horses found in the database');
            return;
        }

        // Create CSV writer
        const timestamp = getTimestamp();
        const csvWriter = createObjectCsvWriter({
            path: path.join(__dirname, `horse_export_${timestamp}.csv`),
            header: [
                { id: 'title', title: 'Title' },
                { id: 'price', title: 'Price' },
                { id: 'breed', title: 'Breed' },
                { id: 'height', title: 'Height' },
                { id: 'gender', title: 'Gender' },
                { id: 'colour', title: 'Colour' },
                { id: 'location', title: 'Location' },
                { id: 'description', title: 'Description' },
                { id: 'imageUrl', title: 'Image URL' },
                { id: 'source', title: 'Source' },
                { id: 'createdAt', title: 'Created At' },
                { id: 'updatedAt', title: 'Updated At' }
            ]
        });

        // Prepare data for CSV
        const records = horses.map(horse => ({
            title: horse.title || 'N/A',
            price: horse.price || 'N/A',
            breed: horse.breed || 'N/A',
            height: horse.height || 'N/A',
            gender: horse.gender || 'N/A',
            colour: horse.colour || 'N/A',
            location: horse.location || 'N/A',
            description: horse.description || 'N/A',
            imageUrl: horse.imageUrl || 'N/A',
            source: horse.source || 'N/A',
            createdAt: horse.createdAt ? horse.createdAt.toISOString() : 'N/A',
            updatedAt: horse.updatedAt ? horse.updatedAt.toISOString() : 'N/A'
        }));

        // Write to CSV
        await csvWriter.writeRecords(records);
        console.log(`Successfully exported ${records.length} records to CSV`);

        // Close MongoDB connection
        await mongoose.connection.close();
        console.log('MongoDB connection closed');

    } catch (error) {
        console.error('Error exporting data to CSV:', error);
        // Ensure MongoDB connection is closed even if there's an error
        if (mongoose.connection.readyState === 1) {
            await mongoose.connection.close();
        }
    }
};

// Run the export function
exportToCsv(); 