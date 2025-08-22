// scrapers/horseMartScraper.js
const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
const { parse } = require('node-html-parser');
const mongoose = require('mongoose');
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
            const url = `https://www.horsemart.co.uk/horses-for-sale.php?page=${pageNum}`;
            console.log(`Scraping HorseMart page ${pageNum}`);

            try {
                await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
                await page.waitForSelector('body', { timeout: 30000 });

                const htmlContent = await page.content();
                const root = parse(htmlContent);
                const adElements = root.querySelectorAll('div.al-listings-item.is-item');
                console.log(`Found ${adElements.length} ads on page ${pageNum}`);

                for (const adElement of adElements) {
                    const adLinkElement = adElement.querySelector('h2.al-card-title a');
                    if (!adLinkElement) continue;
                    
                    const adLink = adLinkElement.getAttribute('href');
                    const fullAdLink = `https://www.horsemart.co.uk${adLink}`;
                    
                    try {
                        await page.goto(fullAdLink, { waitUntil: 'domcontentloaded', timeout: 60000 });
                        await page.waitForSelector('body', { timeout: 30000 });
                        const adHtmlContent = await page.content();
                        const adRoot = parse(adHtmlContent);
                        
                        // Extract all data directly
                        const title = adRoot.querySelector('h1')?.text.trim() || 'N/A';
                        const description = adRoot.querySelector('.al-desc-content')?.text.trim() || 'N/A';
                        const price = adRoot.querySelector('.al-desc-price')?.text.trim() || 'N/A';
                        const location = adRoot.querySelector('.al-desc-location')?.text.trim() || 'N/A';
                        const imgElement = adRoot.querySelector('.al-gallery-img img');
                        const image = imgElement ? imgElement.getAttribute('src') : 'N/A';
                        
                        // Extract details
                        const detailsElement = adRoot.querySelector('.al-details');
                        const detailItems = detailsElement ? detailsElement.querySelectorAll('.al-details-item') : [];
                        
                        let height = 'N/A';
                        let colour = 'N/A';
                        let gender = 'N/A';
                        let breed = 'N/A';
                        let age = 'N/A';
                        
                        detailItems.forEach(item => {
                            const label = item.querySelector('.al-details-label')?.text.trim().toLowerCase();
                            const value = item.querySelector('.al-details-value')?.text.trim();
                            
                            if (label.includes('height')) height = value;
                            else if (label.includes('colour')) colour = value;
                            else if (label.includes('gender')) gender = value;
                            else if (label.includes('breed')) breed = value;
                            else if (label.includes('age')) age = value;
                        });
                        
                        // Extract contact details
                        const contactElement = adRoot.querySelector('.al-seller-contact');
                        const contact = contactElement?.querySelector('.al-seller-name')?.text.trim() || 'N/A';
                        const phone = contactElement?.querySelector('.al-seller-phone')?.text.trim() || 'N/A';
                        const email = contactElement?.querySelector('.al-seller-email')?.text.trim() || 'N/A';
                        
                        // Extract time listed
                        const timeElement = adRoot.querySelector('.al-desc-time');
                        const time = timeElement?.text.trim() || 'N/A';
                        
                        const horseDetail = {
                            source: "HorseMart",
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
                                    source: "HorseMart",
                                    pageURL: fullAdLink
                                },
                                horseDetail,
                                { upsert: true, new: true, setDefaultsOnInsert: true }
                            );
                            console.log(`Inserted/Updated data for HorseMart record: ${title}`);
                        } catch (error) {
                            console.error("Error upserting data to MongoDB:", error);
                        }
                        
                        // Add delay between requests
                        await delay(2000);
                    } catch (detailError) {
                        console.error(`Error scraping details from ad ${fullAdLink}:`, detailError);
                    }
                }
                
                const nextPageButton = root.querySelector('a.al-pagination-item.is-next');
                if (!nextPageButton) {
                    hasNextPage = false;
                    console.log(`No next button, stopping pagination`);
                } else {
                    pageNum++;
                    console.log(`Moving to page: ${pageNum}`);
                }
            } catch (error) {
                console.error(`Error scraping HorseMart page ${pageNum}:`, error);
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