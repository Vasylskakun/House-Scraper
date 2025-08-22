require('dotenv').config();
const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
const { parse } = require('node-html-parser');
const mongoose = require('mongoose');
const { GoogleGenerativeAI } = require("@google/generative-ai");
const Horse = require('./Horse');

const connectionString = process.env.MONGO_URI ||  'mongodb+srv://nexoriadev:waleed@horsescraper.7ligl.mongodb.net/?retryWrites=true&w=majority&appName=horsescraper';
const geminiAPIKey = process.env.GEMINI_API_KEY|| 'AIzaSyDmRHDVo9UKLV12gfvFS_3RZP0RKK3q07c';;
puppeteer.use(StealthPlugin());

if (!geminiAPIKey) {
  console.error("Error: GEMINI_API_KEY is not set in the environment variables.");
  process.exit(1);
}

const genAI = new GoogleGenerativeAI(geminiAPIKey);
const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

const connectToMongoDB = async () => {
    try {
        console.log('Trying to connect to MongoDB with Mongoose');
        await mongoose.connect(connectionString);
        console.log('Connected to MongoDB with Mongoose');
    } catch (error) {
        console.error('Error connecting to MongoDB with Mongoose:', error);
        process.exit(1);
    }
};

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

const retry = async (fn, retries = 3, delayMs = 1000) => {
    for (let i = 0; i < retries; i++) {
        try {
            return await fn();
        } catch (error) {
            if (i < retries - 1) {
                console.log(`Retrying... (${i + 1}/${retries})`);
                await delay(delayMs * Math.pow(2, i)); // Exponential backoff
            } else {
                throw error;
            }
        }
    }
};

const geminiExtractHorseData = async (htmlContent, pageURL) => {
    try {
        const prompt = `Given the following HTML content of a horse advertisement, extract the following details and provide a response in a JSON object, if it is not found, send N/A. Map the data to the properties "title", "description", "height", "price", "location", "colour", "gender", "breed", "age", "time", "image", "contact", "phone", "email". Here is the HTML content:
        ${htmlContent}

         Make sure you do not add any extra information besides the JSON.
         Here is the structure of the JSON:
        {
          "title": "string",
          "description": "string",
          "height": "string",
          "price": "string",
          "location": "string",
          "colour": "string",
          "gender": "string",
          "breed": "string",
          "age": "string",
          "time": "string",
          "image": "string",
           "contact": "string",
            "phone": "string",
             "email": "string"
        }
        `;

        const result = await retry(() => model.generateContent(prompt));

        const response = await result.response.text();
        const cleanedResponse = response.replace(/```json|```/g, '').trim();

        try {
            const parsedData = JSON.parse(cleanedResponse);
            return { ...parsedData, pageURL };
        } catch(parseError) {
          console.error("Error parsing Gemini response as JSON:", text, parseError)
           return null;
        }

    } catch (error) {
      console.error("Error during Gemini API call:", error);
      return null;
    }
};

const scrapeHorseMart = async () => {
    let browser;
    try {
        browser = await puppeteer.launch({ headless: "new" });
        const page = await browser.newPage();
        let pageNum = 1;
        let hasNextPage = true;

        while (hasNextPage) {
            const url = `https://www.horsemart.co.uk/horses-for-sale.php?page=${pageNum}`;
            console.log(`Attempting to scrape HorseMart page ${pageNum}`);

            try {
                await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
                await page.waitForSelector('body', { timeout: 30000 });

                const htmlContent = await page.content();
                console.log(`Successfully scraped HorseMart page ${pageNum}`);
                const root = parse(htmlContent);
                const adElements = root.querySelectorAll('div.al-listings-item.is-item');
                 console.log(`Found ${adElements.length} ads on page ${pageNum}`);

                for (const adElement of adElements) {
                  const adLinkElement = adElement.querySelector('h2.al-card-title a');
                  const adLink = adLinkElement ? adLinkElement.getAttribute('href') : null;

                    if(adLink){
                         const fullAdLink = `https://www.horsemart.co.uk${adLink}`;
                        console.log(`Navigating to ad link: ${fullAdLink}`);
                         try {
                            await page.goto(fullAdLink, { waitUntil: 'domcontentloaded', timeout: 60000 });
                            await page.waitForSelector('body', { timeout: 30000 });
                            const adHtmlContent = await page.content();
                              // Use Gemini API to extract the horse details
                             const geminiData = await geminiExtractHorseData(adHtmlContent, fullAdLink);
                              if (geminiData) {
                                   const horseDetail = {
                                        ...geminiData,
                                        source: "HorseMart",
                                        pageNumber: pageNum,
                                        scrapedAt: new Date(),
                                    };

                                    try {
                                        await Horse.findOneAndUpdate(
                                            {
                                                source: "HorseMart",
                                                title: horseDetail.title
                                            },
                                            horseDetail,
                                            { upsert: true, new: true, setDefaultsOnInsert: true }
                                        );
                                        console.log(`Inserted/Updated data for HorseMart record: ${horseDetail.title}`);
                                    } catch (error) {
                                        console.error("Error upserting data to MongoDB:", error);
                                    }
                            } else {
                                console.log("Skipping data due to Gemini failure.")
                            }

                            // Add delay between Gemini API calls
                            await delay(2000);

                         } catch (detailError) {
                             console.error(`Error scraping details from ad ${fullAdLink}:`, detailError);
                           }

                    }else{
                           console.log(`No Ad Link found for title`);
                        }

                }
                   const nextPageButton = root.querySelector('a.al-pagination-item.is-next');
                   if (!nextPageButton) {
                       hasNextPage = false;
                       console.log(`No next button, stopping pagination`);
                   } else {
                       pageNum++;
                       console.log(`Next page button found moving to page: ${pageNum}`);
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

const main = async () => {
    try {
        await connectToMongoDB();
        await scrapeHorseMart();
        console.log("Scraping and database update completed successfully.");
    } catch (error) {
        console.error("Error in main function:", error);
    }
};

main()