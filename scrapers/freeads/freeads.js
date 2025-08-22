const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
const AdblockerPlugin = require('puppeteer-extra-plugin-adblocker');
const fs = require('fs');
const { scrapepost } = require('./post');
const cheerio = require('cheerio');
const { connectToMongoDB } = require('./post');
puppeteer.use(StealthPlugin());
puppeteer.use(AdblockerPlugin({ blockTrackers: true }));

/**
 * Extracts horse ad links from the provided HTML using Cheerio.
 *
 * @param {string} html The HTML content to parse.
 * @returns {string[]} An array of horse ad URLs.
 */
function extractHorseAdLinks(html) {
  const $ = cheerio.load(html);
  const links = [];

  $('ul.list li .fa_box').each((index, element) => {
    const link = $(element).attr('onclick'); 
    if (link) {
      const urlMatch = link.match(/window\.open\('([^']+)'/);
      if (urlMatch && urlMatch[1]) {
        links.push(urlMatch[1]);
      }
    }
  });

  return links;
}

async function loadCookies(page) {
  if (fs.existsSync('cookies.json')) {
    const cookies = JSON.parse(fs.readFileSync('cookies.json', 'utf-8'));
    await page.setCookie(...cookies);
    console.log('Cookies loaded from cookies.json');
  }
}

async function saveCookies(page) {
  const cookies = await page.cookies();
  fs.writeFileSync('cookies.json', JSON.stringify(cookies, null, 2));
  console.log('Cookies saved to cookies.json');
}

async function scrapeAndSaveHTML() {
  const browser = await puppeteer.launch({
    headless: false,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-blink-features=AutomationControlled',
    ],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 720 });

  // Load cookies if available
  await loadCookies(page);

  // Start a timer to save cookies every 1 minute
  const cookieInterval = setInterval(async () => {
    await saveCookies(page);
  }, 60000);

  for (let pageNumber = 1; pageNumber <= 20; pageNumber++) {
    const url = `https://www.freeads.co.uk/uk/buy-sell/equestrian/horses-ponies/search?for=&page=${pageNumber}`;
    console.log(`Navigating to page ${pageNumber}: ${url}`);
    await page.goto(url, { waitUntil: 'domcontentloaded' });

    // await new Promise(resolve => setTimeout(resolve, 60000));
    console.log(`Page ${pageNumber} loaded successfully.`);

    const cookieSelector = 'button[aria-label="Accept all"]';
    if (await page.$(cookieSelector)) {
      await page.click(cookieSelector);
      console.log(`Cookies accepted on page ${pageNumber}.`);
    }

    const htmlContent = await page.content();
    fs.writeFileSync(`freeads_horses_page${pageNumber}.html`, htmlContent);
    console.log(`HTML saved successfully for page ${pageNumber}.`);

    const horseAdsLinks = extractHorseAdLinks(htmlContent);

    if (horseAdsLinks && Array.isArray(horseAdsLinks)) {
      for (const ad of horseAdsLinks) {
        console.log("Processing ad link:", ad);
        await scrapepost(ad);
      }
    } else {
      console.error(`No valid horse ad links were extracted for page ${pageNumber}.`);
    }
  }

  clearInterval(cookieInterval);
  await saveCookies(page); // Final save before closing
  await browser.close();
}
 connectToMongoDB()
 scrapeAndSaveHTML();
