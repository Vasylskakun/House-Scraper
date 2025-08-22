// scrapers/prelovedScraper.js
const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
const { parse } = require('node-html-parser');
const Horse = require('../model/Horse');

puppeteer.use(StealthPlugin());

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

const scrape = async () => {
    let browser;
    try {
        browser = await puppeteer.launch({ headless: "new" });
        const page = await browser.newPage();
        let pageNum = 1;
        let hasNextPage = true;

        while (hasNextPage) {
            const url = `https://www.preloved.co.uk/classifieds/horses-livestock/horses-ponies?page=${pageNum}`;
            console.log(`Scraping Preloved page ${pageNum}`);

            try {
                await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
                await page.waitForSelector('body', { timeout: 30000 });

                const htmlContent = await page.content();
                const root = parse(htmlContent);
                
                // Find ad elements (adjust selector for Preloved)
                const adElements = root.querySelectorAll('.classified-listing');
                console.log(`Found ${adElements.length} ads on page ${pageNum}`);

                for (const adElement of adElements) {
                    const adLinkElement = adElement.querySelector('a.classified-listing-title');
                    if (!adLinkElement) continue;
                    
                    const adLink = adLinkElement.getAttribute('href');
                    const fullAdLink = `https://www.preloved.co.uk${adLink}`;
                    
                    try {
                        await page.goto(fullAdLink, { waitUntil: 'domcontentloaded', timeout: 60000 });
                        await page.waitForSelector('body', { timeout: 30000 });
                        const adHtmlContent = await page.content();
                        const adRoot = parse(adHtmlContent);
                        
                        // Extract data (customize selectors for Preloved)
                        const title = adRoot.querySelector('h1.classified-listing-title')?.text.trim() || 'N/A';
                        const description = adRoot.querySelector('.description-text')?.text.trim() || 'N/A';
                        const price = adRoot.querySelector('.classified-price')?.text.trim() || 'N/A';
                        const location = adRoot.querySelector('.classified-listing-location')?.text.trim() || 'N/A';
                        
                        // Image
                        const imgElement = adRoot.querySelector('.classified-listing-image img');
                        const image = imgElement ? imgElement.getAttribute('src') : 'N/A';
                        
                        // Extract other details using regex patterns from description
                        const heightMatch = description.match(/(\d{1,2}(?:\.\d)?hh|\d{1,2}(?:\.\d)? hh)/i);
                        const height = heightMatch ? heightMatch[0] : 'N/A';
                        
                        const genderMatch = description.match(/\b(mare|gelding|stallion|colt|filly)\b/i);
                        const gender = genderMatch ? genderMatch[0] : 'N/A';
                        
                        const breedMatch = description.match(/\b(Welsh|Cob|Friesian|Shetland|Thoroughbred|Arab|Connemara|Irish|Pony)\b/i);
                        const breed = breedMatch ? breedMatch[0] : 'N/A';
                        
                        const colorMatch = description.match(/\b(bay|chestnut|black|grey|palomino|piebald|skewbald)\b/i);
                        const colour = colorMatch ? colorMatch[0] : 'N/A';
                        
                        const ageMatch = description.match(/\b(\d{1,2}(?:\.\d)?\s*(?:year|yr)s?\s*old|\b\d{1,2}yo\b)/i);
                        const age = ageMatch ? ageMatch[0] : 'N/A';
                        
                        // Contact info
                        const contactElement = adRoot.querySelector('.contact-details');
                        const contact = contactElement?.querySelector('.contact-name')?.text.trim() || 'N/A';
                        const phone = contactElement?.querySelector('.contact-number')?.text.trim() || 'N/A';
                        const email = 'N/A'; // Preloved might not show email directly
                        
                        // Posted time
                        const timeElement = adRoot.querySelector('.classified-listing-posted');
                        const time = timeElement?.text.trim() || 'N/A';
                        
                        const horseDetail = {
                            source: "Preloved",
                            title,
                            description,
                            height,
                            price,
                            location,
                            colour,
                            gender,
                            breed,
                            age,
                            time,
                            image,
                            contact,
                            phone,
                            email,
                            pageURL: fullAdLink,
                            pageNumber: pageNum,
                            scrapedAt: new Date()
                        };

                        try {
                            await Horse.findOneAndUpdate(
                                {
                                    source: "Preloved",
                                    pageURL: fullAdLink
                                },
                                horseDetail,
                                { upsert: true, new: true, setDefaultsOnInsert: true }
                            );
                            console.log(`Inserted/Updated data for Preloved record: ${title}`);
                        } catch (error) {
                            console.error("Error upserting data to MongoDB:", error);
                        }
                        
                        // Add delay between requests
                        await delay(2000);
                    } catch (detailError) {
                        console.error(`Error scraping details from ad ${fullAdLink}:`, detailError);
                    }
                }
                
                // Check for next page
                const nextPageButton = root.querySelector('.pagination-next:not(.disabled)');
                if (!nextPageButton) {
                    hasNextPage = false;
                    console.log(`No next button, stopping pagination`);
                } else {
                    pageNum++;
                    console.log(`Moving to page: ${pageNum}`);
                }
            } catch (error) {
                console.error(`Error scraping Preloved page ${pageNum}:`, error);
                hasNextPage = false;
            }
        }
    } catch (error) {
        console.error("Error in main scraping function:", error);
    } finally {
        if (browser) {
            await browser.close();
        }
    }
};

module.exports = { scrape };