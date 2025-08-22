const puppeteer = require('puppeteer');

(async () => {
  // Launch a new browser instance
  const browser = await puppeteer.launch({ headless: true });

  // Open a new page
  const page = await browser.newPage();

  // Navigate to Google's homepage
  await page.goto('https://www.google.com');

  // Type your search query into the search bar
  const searchQuery = 'Puppeteer tutorial'; // Replace with your desired search term
  await page.type('input[name="q"]', searchQuery);

  // Submit the search form
  await page.keyboard.press('Enter');

  // Wait for the search results page to load
  await page.waitForSelector('a');

  // Extract all href attributes from the links on the page
  const hrefs = await page.$$eval('a', links => links.map(link => link.href));

  // Output the extracted hrefs
  console.log(hrefs);

  // Close the browser
  await browser.close();
})();
