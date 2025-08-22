// scrapers/index.js
const horseMartScraper = require('./horseMartScraper');
const dragonDrivingScraper = require('./dragonDrivingScraper');
const whickrScraper = require('./whickrScraper');
const prelovedScraper = require('./prelovedScraper');
// const horseQuestScraper = require('./horseQuestScraper');
// const equestrianNoticeboardScraper = require('./equestrianNoticeboardScraper');
// const pets4HomesScraper = require('./pets4HomesScraper');
// const horseAndHoundScraper = require('./horseAndHoundScraper');

const runAllScrapers = async () => {
  try {
    console.log('Starting all horse website scrapers...');
    
    // Run scrapers in parallel with Promise.all
    await Promise.all([
      horseMartScraper.scrape(),
      dragonDrivingScraper.scrape(),
      whickrScraper.scrape(),
      prelovedScraper.scrape(),
      // horseQuestScraper.scrape(),
      // equestrianNoticeboardScraper.scrape(),
      // pets4HomesScraper.scrape(),
      // horseAndHoundScraper.scrape()
    ]);
    
    console.log('All scrapers completed successfully');
  } catch (error) {
    console.error('Error running scrapers:', error);
  }
};

module.exports = { runAllScrapers };