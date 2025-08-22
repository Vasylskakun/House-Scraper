const axios = require('axios');

async function getUniqueBreeds() {
    try {
        // Fetch data using axios
        const response = await axios.get('http://localhost:5000/api/horses');
        const horses = response.data;
        
        // Use Set to get unique breeds
        const uniqueBreeds = new Set(horses.map(horse => horse.breed));
        
        return {
            totalUniqueBreeds: uniqueBreeds.size,
            breeds: Array.from(uniqueBreeds)
        };
    } catch (error) {
        console.error('Error fetching and filtering breeds:', error);
        throw error;
    }
}

// Usage:
getUniqueBreeds()
    .then(result => console.log(result))
    .catch(error => console.error('Error:', error.message));