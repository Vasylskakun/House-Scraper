const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
const fs = require('fs');
const path = require('path');
const { parse } = require('node-html-parser');
const { createObjectCsvWriter } = require('csv-writer');

puppeteer.use(StealthPlugin());

const scrapeHorseMart = async () => {
    const browser = await puppeteer.launch();
    const page = await browser.newPage();

    let allHorseDetails = [];
    let pageNum = 1;
    let hasNextPage = true;

    while (hasNextPage) {
        const url = `https://www.horsemart.co.uk/horses-for-sale.php?page=${pageNum}`;
        try {
            await page.goto(url, { waitUntil: 'domcontentloaded' });
            await page.waitForSelector('body');
            const htmlContent = await page.content();
            console.log(`Successfully scraped HorseMart page ${pageNum}`);

            // Parse the HTML content
            const root = parse(htmlContent);

            const adElements = root.querySelectorAll('div.al-listings-item.is-item');

             for (const adElement of adElements) {
                const titleElement = adElement.querySelector('h2.al-card-title a');
                const colourElement = adElement.querySelector('div.al-tpl-row.al-ty-sm > div:nth-child(1) > div > span.text-overflow');
                const genderElement = adElement.querySelector('div.al-tpl-row.al-ty-sm > div:nth-child(2) > div > span.text-overflow');
                const heightElement = adElement.querySelector('div.al-tpl-row.al-ty-sm > div:nth-child(3) > div > span.text-overflow');
                const breedElement = adElement.querySelector('div.al-tpl-row.al-ty-sm > div:nth-child(4) > div > span.text-overflow');
                const descriptionElement = adElement.querySelector('div.al-card-text');
                const timeElement = adElement.querySelector('div.al-card-days');
                const locationElement = adElement.querySelector('div.al-location span');
                 const priceElement = adElement.querySelector('div.al-card-price strong');
                const imageElement = adElement.querySelector('img.al-card-img-blurred');


                const horseDetail = {
                    Title: titleElement ? titleElement.text.trim() : 'N/A',
                    Colour: colourElement ? colourElement.text.trim() : 'N/A',
                    Height: heightElement ? heightElement.text.trim() : 'N/A',
                    Gender: genderElement ? genderElement.text.trim() : 'N/A',
                    Breed: breedElement ? breedElement.text.trim() : 'N/A',
                    Description: descriptionElement ? descriptionElement.text.trim() : 'N/A',
                    Time: timeElement ? timeElement.text.trim() : 'N/A',
                    Location: locationElement ? locationElement.text.trim() : 'N/A',
                    Price: priceElement ? priceElement.text.trim() : 'N/A',
                    ImageURL: imageElement ? imageElement.getAttribute('data-src') : 'N/A',
                };
                allHorseDetails.push(horseDetail);
            }


            // Check for the "next page" button. If it is disabled, it is the last page.
             const nextPageButton = root.querySelector('a.al-pagination-item.is-next');
             if (!nextPageButton) {
                   hasNextPage = false;
             } else {
                 pageNum++;
             }



        } catch (error) {
            console.error(`Error scraping page ${pageNum}:`, error);
            hasNextPage = false;
        }
    }

        // CSV output
    const csvWriter = createObjectCsvWriter({
        path: 'horse_details.csv',
        header: [
            { id: 'Title', title: 'Title' },
            { id: 'Colour', title: 'Colour' },
            { id: 'Height', title: 'Height' },
            { id: 'Gender', title: 'Gender' },
            { id: 'Breed', title: 'Breed' },
            { id: 'Description', title: 'Description' },
            { id: 'Time', title: 'Time' },
            { id: 'Location', title: 'Location' },
           { id: 'Price', title: 'Price' },
           { id: 'ImageURL', title: 'ImageURL' },
        ],
    });


     // Write the horse details to CSV file
    csvWriter
        .writeRecords(allHorseDetails)
        .then(() => console.log('The CSV file was written successfully'))
        .catch(error => console.error('Error writing CSV file:', error));

    await browser.close();
};




const scrapeDragonDriving = async (csvFileName) => {
    const browser = await puppeteer.launch();
    const page = await browser.newPage();

    let allHorseDetails = [];
    let pageNum = 1;
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const htmlDir = path.join(__dirname, 'dragon_driving_html', timestamp);

    try {
        // Create directory for HTML files
        if (!fs.existsSync(htmlDir)) {
            fs.mkdirSync(htmlDir, { recursive: true });
        }
        console.log(`Created directory for HTML files: ${htmlDir}`);

        while (true) {
            const url = `https://www.dragondriving.co.uk/horses.php?page=${pageNum}`;

            try {
                await page.goto(url, { waitUntil: 'networkidle2' }); // Changed to networkidle2 for potentially more stable loading
                await page.waitForSelector('body');
                const htmlContent = await page.content();

                // Save the HTML content
                const htmlFileName = path.join(htmlDir, `page_${pageNum}.html`);
                fs.writeFileSync(htmlFileName, htmlContent);
                console.log(`Successfully saved HTML for page ${pageNum}`);

                const root = parse(htmlContent);
                const adElements = root.querySelectorAll('div.AContainer');
                console.log(`Found ${adElements.length} ads on page ${pageNum}`);

                if (adElements.length === 0) {
                    console.log('No more ads found. Stopping scraping.');
                    break; // Exit loop if no ads are found
                }

                for (const adElement of adElements) {
                    // Extract basic details
                    const titleElement = adElement.querySelector('h3');
                    const descriptionElements = adElement.querySelectorAll('p');
                    const priceElement = adElement.querySelector('strong');
                    const locationElement = adElement.querySelector('p span:contains("Location:")');
                    const imageElements = adElement.querySelectorAll('div.imglist img');

                    // Extract contact details
                    const contactElement = adElement.querySelector('p span:contains("Contact:")');
                    const phoneElement = adElement.querySelector('div.pholder a.phone');
                    const emailElement = adElement.querySelector('div.eholder.email');

                    // Combine all description paragraphs
                    const fullDescription = descriptionElements
                        .map(el => el.text.trim())
                        .filter(text => text && !text.includes('Location:') && !text.includes('Contact:') && !text.includes('Price:'))
                        .join(' ');

                    // Extract additional details from description
                    const heightMatch = fullDescription.match(/(\d{2}(?:\.\d)?hh)/i);
                    const genderMatch = fullDescription.match(/\b(mare|gelding|stallion|colt|filly)\b/i);
                    const breedMatch = fullDescription.match(/\b(Welsh|Cob|Friesian|Shetland|Thoroughbred|Arab|Connemara|Irish)\b/i);
                    const colorMatch = fullDescription.match(/\b(bay|chestnut|black|grey|palomino|piebald|skewbald)\b/i);

                    // Extract price
                    let priceText = 'N/A';
                    if (priceElement) {
                        const priceContent = priceElement.text.trim();
                        if (priceContent.includes('POA')) {
                            priceText = 'POA';
                        } else if (priceContent.includes('See Text')) {
                            priceText = 'See Text';
                        } else {
                            const priceMatch = priceContent.match(/£[\d,]+/);
                            priceText = priceMatch ? priceMatch[0] : priceContent;
                        }
                    }

                    // Get location
                    let location = 'N/A';
                    if (locationElement && locationElement.nextSibling) {
                        location = locationElement.nextSibling.text.trim();
                    }

                    // Get contact name
                    let contact = 'N/A';
                    if (contactElement && contactElement.nextSibling) {
                        contact = contactElement.nextSibling.text.trim();
                    }

                    const horseDetail = {
                        Title: titleElement ? titleElement.text.trim() : 'N/A',
                        Height: heightMatch ? heightMatch[1] : 'N/A',
                        Gender: genderMatch ? genderMatch[1].charAt(0).toUpperCase() + genderMatch[1].slice(1) : 'N/A',
                        Breed: breedMatch ? breedMatch[1] : 'N/A',
                        Color: colorMatch ? colorMatch[1].charAt(0).toUpperCase() + colorMatch[1].slice(1) : 'N/A',
                        Description: fullDescription || 'N/A',
                        Price: priceText,
                        Location: location,
                        Contact: contact,
                        Phone: phoneElement ? phoneElement.getAttribute('data-y') : 'N/A',
                        Email: emailElement ? emailElement.getAttribute('data-z') : 'N/A',
                        ImageURLs: Array.from(imageElements)
                            .map(img => {
                                const src = img.getAttribute('src') || img.getAttribute('data-src');
                                return src ? `https://www.dragondriving.co.uk/${src.replace('mini/', '')}` : '';
                            })
                            .filter(url => url)
                            .join(', '),
                        PageURL: url,
                        PageNumber: pageNum,
                        ScrapedAt: new Date().toISOString()
                    };

                    allHorseDetails.push(horseDetail);
                }

                pageNum++;
                console.log(`Moving to page ${pageNum}`);
                // Add a small delay between pages to be respectful to the server
                await new Promise(resolve => setTimeout(resolve, 2000));

            } catch (error) {
                console.error(`Error scraping page ${pageNum}:`, error);
                break; // Exit loop on error (important for not getting stuck)
            }
        }

        // Create CSV writer
        const csvWriter = createObjectCsvWriter({
            path: csvFileName,
            header: [
                { id: 'Title', title: 'Title' },
                { id: 'Height', title: 'Height' },
                { id: 'Gender', title: 'Gender' },
                { id: 'Breed', title: 'Breed' },
                { id: 'Color', title: 'Color' },
                { id: 'Description', title: 'Description' },
                { id: 'Price', title: 'Price' },
                { id: 'Location', title: 'Location' },
                { id: 'Contact', title: 'Contact' },
                { id: 'Phone', title: 'Phone' },
                { id: 'Email', title: 'Email' },
                { id: 'ImageURLs', title: 'ImageURLs' },
                { id: 'PageURL', title: 'PageURL' },
                { id: 'PageNumber', title: 'PageNumber' },
                { id: 'ScrapedAt', title: 'ScrapedAt' }
            ],
        });

        // Write the horse details to CSV file
        await csvWriter
            .writeRecords(allHorseDetails)
            .then(() => console.log(`Successfully wrote ${allHorseDetails.length} records to ${csvFileName}`))
            .catch(error => console.error('Error writing CSV file:', error));

        // Save summary stats
        const summaryStats = {
            totalPages: pageNum - 1,
            totalListings: allHorseDetails.length,
            scrapedAt: new Date().toISOString(),
            averageListingsPerPage: allHorseDetails.length / (pageNum > 1 ? pageNum - 1 : pageNum),
        };

        fs.writeFileSync(
            path.join(htmlDir, 'scrape_summary.json'),
            JSON.stringify(summaryStats, null, 2)
        );

    } catch (error) {
        console.error('Error in main scraping process:', error);
    } finally {
        await browser.close();
    }
};

const scrapeWhickr = async (csvFileName) => {
    const browser = await puppeteer.launch({ headless: false, devtools: false });
    const page = await browser.newPage();
    const baseURL = 'https://www.whickr.com';
    const initialURL = '/horses?sort=publishedAt.desc';
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const htmlDir = path.join(__dirname, 'whickr_html', timestamp);
    let allHorseDetails = [];
    let pageNum = 1;
    let hasNextPage = true;

   try {
        // Create directory for HTML files
         if (!fs.existsSync(htmlDir)) {
            fs.mkdirSync(htmlDir, { recursive: true });
        }
        console.log(`Created directory for HTML files: ${htmlDir}`);

          while (hasNextPage) {
              const url = `${baseURL}${initialURL}&page=${pageNum}`;
              try{
                 await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
                  // Wait for the dynamic content to load using a function to check cards
                 await page.waitForFunction(() => {
                    return document.querySelectorAll('.cardContainer').length > 0
                  }, { timeout: 60000 });
                 
                  const htmlContent = await page.content();

                  // Save the HTML content
                  const htmlFileName = path.join(htmlDir, `whickr_page_${pageNum}.html`);
                  fs.writeFileSync(htmlFileName, htmlContent);
                  console.log(`Successfully saved HTML for Whickr website page: ${pageNum}`);


                    // Parse the HTML content
                   const root = parse(htmlContent);

                     const adElements = root.querySelectorAll('div.cardContainer');


                for (const adElement of adElements) {
                        const titleElement = adElement.querySelector('h2.titleText');
                         const sellerInfoText = adElement.querySelector('p.sellerInfoText')
                         const priceElement = adElement.querySelector('h4.priceText');
                          const advertCardContainer =  adElement.querySelector('a.advertCardContainer')

                        const detailsElement = adElement.querySelector('ul.advertFooterInfo');
                        const detailItems = detailsElement ? Array.from(detailsElement.querySelectorAll('li')) : []


                       const imageElement = adElement.querySelector('img.advertCardImage');

                     const horseDetail = {
                       Title: titleElement ? titleElement.text.trim() : 'N/A',
                            Colour: 'N/A',
                            Height: detailItems[1] ? detailItems[1].text.trim() : 'N/A',
                           Gender: detailItems[2] ? detailItems[2].text.trim() : 'N/A',
                           Breed: 'N/A',
                            Description: 'N/A',
                            Location: sellerInfoText ? sellerInfoText.text.trim().split('in').pop().trim(): 'N/A',
                            Price: priceElement ? priceElement.text.trim() : 'N/A',
                            ImageURL: imageElement && imageElement.getAttribute('srcset') ? 
                            imageElement.getAttribute('srcset').split(',')[0].trim() : 'N/A',                            PageURL: advertCardContainer ? baseURL +  advertCardContainer.getAttribute('href') : 'N/A',
                           PageNumber: pageNum,
                           ScrapedAt: new Date().toISOString()
                    };
                       allHorseDetails.push(horseDetail);
                }
          

                 // Check for the "next page" button. If it is disabled, it is the last page.
                 const nextPageButton = root.querySelector('li.ant-pagination-next:not(.ant-pagination-disabled) > button');
                     if (!nextPageButton) {
                         hasNextPage = false;
                    } else {
                          pageNum++;
                 }
              } catch (error) {
                 console.error(`Error scraping page ${pageNum}:`, error);
                  hasNextPage = false;
                }
        }
         // CSV output
    const csvWriter = createObjectCsvWriter({
        path: csvFileName,
        header: [
            { id: 'Title', title: 'Title' },
            { id: 'Colour', title: 'Colour' },
            { id: 'Height', title: 'Height' },
            { id: 'Gender', title: 'Gender' },
            { id: 'Breed', title: 'Breed' },
            { id: 'Description', title: 'Description' },
          // { id: 'Time', title: 'Time' },
            { id: 'Location', title: 'Location' },
           { id: 'Price', title: 'Price' },
           { id: 'ImageURL', title: 'ImageURL' },
           { id: 'PageURL', title: 'PageURL' },
           { id: 'PageNumber', title: 'PageNumber' },
           { id: 'ScrapedAt', title: 'ScrapedAt' }
        ],
    });

     // Write the horse details to CSV file
    await csvWriter
        .writeRecords(allHorseDetails)
        .then(() => console.log('The CSV file was written successfully'))
        .catch(error => console.error('Error writing CSV file:', error));


    } catch (error) {
        console.error('Error in main scraping process:', error);
    } finally {
        await browser.close();
    }
};


scrapeWhickr('whickr_horses.csv');

// scrapeDragonDriving('dragondriving_details.csv').catch(console.error);

// scrapeHorseMart().catch(console.error);