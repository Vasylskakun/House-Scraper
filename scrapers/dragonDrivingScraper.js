// scrapers/dragonDrivingScraper.js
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
        let hasMoreAds = true;

        while (hasMoreAds) {
            const url = `https://www.dragondriving.co.uk/horses.php?page=${pageNum}`;
            console.log(`Scraping DragonDriving page ${pageNum}`);

            try {
                await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
                await page.waitForSelector('body', { timeout: 30000 });

                const htmlContent = await page.content();
                const root = parse(htmlContent);
                const adElements = root.querySelectorAll('div.AContainer, div.AContainerBus, div.featured');
                
                console.log(`Found ${adElements.length} ads on page ${pageNum}`);
                
                if (adElements.length === 0) {
                    hasMoreAds = false;
                    console.log('No more ads found. Stopping scraping.');
                    break;
                }

                for (const adElement of adElements) {
                    const title = adElement.querySelector('h3')?.text.trim() || 'N/A';
                    
                    // Extract descriptions, joining them together
                    let descriptions = [];
                    adElement.querySelectorAll('p').forEach(p => {
                        descriptions.push(p.text.trim());
                    });
                    const description = descriptions.join(" ").trim();
                    
                    // Extract images
                    const imageElements = adElement.querySelectorAll('.imglist a.thickbox');
                    const imageUrls = [];
                    imageElements.forEach(imgEl => {
                        const imgURL = imgEl.getAttribute('href');
                        if (imgURL) {
                            imageUrls.push(imgURL);
                        }
                    });
                    const image = imageUrls.length > 0 ? imageUrls[0] : 'N/A';
                    
                    // Extract price
                    const priceParagraph = adElement.querySelector("p:contains('Price:')");
                    const price = priceParagraph ? priceParagraph.text.replace("Price:", "").trim() : 'N/A';
                    
                    // Extract location
                    const locationParagraph = adElement.querySelector("p:contains('Location:')");
                    const location = locationParagraph ? locationParagraph.text.replace("Location:", "").trim() : 'N/A';
                    
                    // Extract contact name
                    const contactParagraph = adElement.querySelector("p:contains('Contact:')");
                    const contact = contactParagraph ? contactParagraph.text.replace("Contact:", "").trim() : 'N/A';
                    
                    // Extract phone numbers
                    const phoneElement = adElement.querySelector('.phone');
                    const phone = phoneElement ? phoneElement.getAttribute('data-y') : 'N/A';
                    
                    // Extract email (if available)
                    const emailElement = adElement.querySelector('.email');
                    const email = emailElement ? emailElement.getAttribute('data-z') : 'N/A';
                    
                    // Extract other details from description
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
                    
                    const horseDetail = {
                        source: "DragonDriving",
                        title,
                        description,
                        height,
                        price,
                        location,
                        colour,
                        gender,
                        breed,
                        age,
                        time: 'N/A', // DragonDriving doesn't seem to show posting time
                        image,
                        contact,
                        phone,
                        email,
                        pageURL: url,
                        pageNumber: pageNum,
                        scrapedAt: new Date()
                    };

                    try {
                        await Horse.findOneAndUpdate(
                            {
                                source: "DragonDriving",
                                title: title
                            },
                            horseDetail,
                            { upsert: true, new: true, setDefaultsOnInsert: true }
                        );
                        console.log(`Inserted/Updated data for DragonDriving record: ${title}`);
                    } catch (error) {
                        console.error("Error upserting data to MongoDB:", error);
                    }
                }

                pageNum++;
                console.log(`Moving to page: ${pageNum}`);
                await delay(2000);
            } catch (error) {
                console.error(`Error scraping DragonDriving page ${pageNum}:`, error);
                hasMoreAds = false;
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