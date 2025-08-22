const puppeteer = require('puppeteer');
const fs = require('fs/promises');

// Function to create a promise-based timeout
function timeout(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

(async () => {
    const browser = await puppeteer.launch({ headless: false, slowMo: 200 }); // Launch in non-headless mode with slowMo for visibility
    const page = await browser.newPage();

    try {
        const baseURL = 'https://theequestriannoticeboard.co.uk';
        await page.goto(baseURL, { waitUntil: 'networkidle2' }); // Wait for network to be idle
        await page.evaluate(() => {
            window.scrollBy(0, 500); // Scroll down 500 pixels
        });
        await timeout(2000);

        let allHorseData = []; // Array to hold all horse data

        // Determine the total number of ads.  This is crucial for knowing when to stop.
        const totalAdsSelector = 'div#page\\#3 > div > div.uk-width-1-1';
        await page.waitForSelector(totalAdsSelector);
        const totalAdsText = await page.$eval(totalAdsSelector, el => el.textContent);
        const totalAds = parseInt(totalAdsText);

        //Create a array of ad hrefs
        const adsArray = await page.$$eval(
          'a.el-item.uk-panel.uk-tile-muted.uk-tile-hover.uk-margin-remove-first-child.uk-transition-toggle.uk-link-toggle.uk-display-block[href]',
          links => links.map(link => link.href)
        );

        // Loop through each ad URL
        for (const adUrl of adsArray) {
          console.log(`Scraping ${adUrl}`)
            // Open a new page for the ad
            const adPage = await browser.newPage();
            await adPage.goto(adUrl, { waitUntil: 'networkidle2' });

            // Extract data based on the schema
            const horseData = await adPage.evaluate(() => {
                const title = document.querySelector('h1.uk-h1.uk-margin-small')?.textContent || null;
                const description = document.querySelector('.uk-panel.uk-margin:nth-child(11)')?.textContent || null;
                const height = document.querySelector('li.el-item:nth-child(1) .el-content.uk-panel.uk-h5.uk-margin-remove')?.textContent || null;
                const age = document.querySelector('li.el-item:nth-child(2) .el-content.uk-panel.uk-h5.uk-margin-remove')?.textContent || null;
                const gender = document.querySelector('li.el-item:nth-child(3) .el-content.uk-panel.uk-h5.uk-margin-remove')?.textContent || null;
                const breed = document.querySelector('li.el-item:nth-child(4) .el-meta')?.textContent || null; // Discipline used because no breed is given
                const price = document.querySelector('.price_val')?.textContent || null;
                const location = document.querySelector('li.el-item:nth-child(1) .el-content.uk-panel')?.textContent?.replace('Location:', '').trim() || null; // extract the location
                const contact = document.querySelector('.uk-panel.uk-margin:nth-child(12)')?.textContent?.replace('Contact','').trim() || null; // extract the location

                const image = document.querySelector('.el-item.uk-slide-active.uk-active.uk-transition-active img')?.src || null;
                const pageURL = window.location.href;

                return {
                    source: 'theequestriannoticeboard.co.uk',
                    title: title,
                    description: description,
                    height: height,
                    price: price,
                    location: location,
                    colour: null, // No colour available in the provided HTML
                    gender: gender,
                    breed: breed,
                    age: age,
                    time: null, // No time available in the provided HTML
                    image: image,
                    contact: contact,
                    phone: null, // No phone available in the provided HTML.  The string includes the number, but extracting the number would be difficult and might not be correct anyway
                    email: null, // No email available in the provided HTML
                    pageURL: pageURL,
                    pageNumber: null, // No page number available in the provided HTML
                    scrapedAt: new Date().toISOString()
                };
            });

            allHorseData.push(horseData); // Append to the array

            await adPage.close(); // Close the ad page after scraping
        }


        // Save all extracted data to a JSON file
        const jsonData = JSON.stringify(allHorseData, null, 2);
        await fs.writeFile('all_horse_data.json', jsonData);
        console.log('All horse data saved to all_horse_data.json');

        // Automatically close the browser after 10 seconds
        await timeout(10000); // Wait for 10 seconds
        await browser.close();
        console.log("Browser closed after 10 seconds.");


    } catch (error) {
        console.error('An error occurred:', error);
    } finally {
        // Ensure browser closes even if an error occurred, unless it already has
        if (browser && browser.isConnected()) { // Check if browser still exists and is connected
            try {
                await browser.close();
                console.log("Browser closed (finally block).");
            } catch (closeError) {
                console.error("Error closing browser in finally block:", closeError);
            }
        }
    }
})();