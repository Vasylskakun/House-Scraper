// scrapers/whickrScraper.js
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
        const baseURL = 'https://www.whickr.com';
        const initialURL = '/horses?sort=publishedAt.desc';
        let pageNum = 1;
        let hasNextPage = true;

        while (hasNextPage) {
            const url = `${baseURL}${initialURL}&page=${pageNum}`;
            console.log(`Scraping Whickr page ${pageNum}`);

            try {
                await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
                
                // Wait for the dynamic content to load
                await page.waitForFunction(() => {
                    return document.querySelectorAll('.cardContainer').length > 0
                }, { timeout: 60000 });
                
                const htmlContent = await page.content();
                const root = parse(htmlContent);
                
                const adElements = root.querySelectorAll('div.cardContainer');
                console.log(`Found ${adElements.length} ads on page ${pageNum}`);

                for (const adElement of adElements) {
                    const titleElement = adElement.querySelector('h2.titleText');
                    const sellerInfoText = adElement.querySelector('p.sellerInfoText');
                    const priceElement = adElement.querySelector('h4.priceText');
                    const advertCardContainer = adElement.querySelector('a.advertCardContainer');
                    
                    const detailsElement = adElement.querySelector('ul.advertFooterInfo');
                    const detailItems = detailsElement ? Array.from(detailsElement.querySelectorAll('li')) : [];
                    
                    const imageElement = adElement.querySelector('img.advertCardImage');
                    
                    // Get individual ad page for more details
                    const adUrl = advertCardContainer ? baseURL + advertCardContainer.getAttribute('href') : null;
                    
                    if (adUrl) {
                        try {
                            await page.goto(adUrl, { waitUntil: 'networkidle2', timeout: 60000 });
                            await page.waitForSelector('body', { timeout: 30000 });
                            
                            const adHtmlContent = await page.content();
                            const adRoot = parse(adHtmlContent);
                            
                            // Try to get a more detailed description from the ad page
                            const fullDescription = adRoot.querySelector('.advertDescription')?.text.trim() || 'N/A';
                            
                            // Try to get more contact details
                            const contactInfo = adRoot.querySelector('.sellerDetails');
                            const contactName = contactInfo?.querySelector('.sellerName')?.text.trim() || 'N/A';
                            const contactPhone = 'N/A'; // Whickr might hide phone until contact
                            const contactEmail = 'N/A'; // Whickr might hide email until contact
                            
                            // Attempt to extract more details from description
                            const breedMatch = fullDescription.match(/\b(Welsh|Cob|Friesian|Shetland|Thoroughbred|Arab|Connemara|Irish|Pony)\b/i);
                            const breed = breedMatch ? breedMatch[0] : 'N/A';
                            
                            const colorMatch = fullDescription.match(/\b(bay|chestnut|black|grey|palomino|piebald|skewbald)\b/i);
                            const colour = colorMatch ? colorMatch[0] : 'N/A';
                            
                            const horseDetail = {
                                source: "Whickr",
                                title: titleElement ? titleElement.text.trim() : 'N/A',
                                description: fullDescription,
                                height: detailItems[1] ? detailItems[1].text.trim() : 'N/A',
                                gender: detailItems[2] ? detailItems[2].text.trim() : 'N/A',
                                breed: breed,
                                colour: colour,
                                age: 'N/A', // Extract from description if available
                                location: sellerInfoText ? sellerInfoText.text.trim().split('in').pop().trim() : 'N/A',
                                price: priceElement ? priceElement.text.trim() : 'N/A',
                                time: 'N/A', // Whickr might not show exact posting time
                                image: imageElement ? imageElement.getAttribute('srcset').split(',')[0].trim() : 'N/A',
                                contact: contactName,
                                phone: contactPhone,
                                email: contactEmail,
                                pageURL: adUrl,
                                pageNumber: pageNum,
                                scrapedAt: new Date()
                            };
                            
                            try {
                                await Horse.findOneAndUpdate(
                                    {
                                        source: "Whickr",
                                        pageURL: adUrl
                                    },
                                    horseDetail,
                                    { upsert: true, new: true, setDefaultsOnInsert: true }
                                );
                                console.log(`Inserted/Updated data for Whickr record: ${horseDetail.title}`);
                            } catch (error) {
                                console.error("Error upserting data to MongoDB:", error);
                            }
                            
                            // Add delay between requests
                            await delay(2000);
                            
                        } catch (detailError) {
                            console.error(`Error scraping details from ad ${adUrl}:`, detailError);
                        }
                    }
                }
                
                // Check for next page
                const nextPageButton = root.querySelector('li.ant-pagination-next:not(.ant-pagination-disabled) > button');
                if (!nextPageButton) {
                    hasNextPage = false;
                    console.log(`No next button, stopping pagination`);
                } else {
                    pageNum++;
                    console.log(`Moving to page: ${pageNum}`);
                }
                
            } catch (error) {
                console.error(`Error scraping Whickr page ${pageNum}:`, error);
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