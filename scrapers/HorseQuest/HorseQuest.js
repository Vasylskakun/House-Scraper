const { JSDOM } = require('jsdom');
const fs = require('fs');
const puppeteer = require('puppeteer');

// HorseQuest category URLs to scrape
const categoryUrls = [
  { name: "allrounders", url: 'https://www.horsequest.co.uk/2/horses-for-sale/1/allrounders' },
  { name: "arabs", url: 'https://www.horsequest.co.uk/2/horses-for-sale/2/arabs' },
  { name: "auctions", url: 'https://www.horsequest.co.uk/2/horses-for-sale/169/auctions' },
  { name: "broodmares", url: 'https://www.horsequest.co.uk/2/horses-for-sale/3/broodmares' },
  { name: "cobs & heavy horses", url:'https://www.horsequest.co.uk/3/ponies-for-sale/5/cobs' },
  { name: "colored horses", url:'https://www.horsequest.co.uk/2/horses-for-sale/6/coloured-horses' },
  { name: "companions", url: 'https://www.horsequest.co.uk/2/horses-for-sale/7/companions' },
  { name: 'donkey', url:'https://www.horsequest.co.uk/2/horses-for-sale/148/donkeys-mules' },
  { name: "dressage horses", url: 'https://www.horsequest.co.uk/2/horses-for-sale/9/dressage-horses' },
  { name:'driving', url: 'https://www.horsequest.co.uk/2/horses-for-sale/4/driving' },
  { name:'endurance', url: 'https://www.horsequest.co.uk/2/horses-for-sale/130/endurance' },
  { name: 'event horses', url: 'https://www.horsequest.co.uk/2/horses-for-sale/33/event-horses' },
  { name: 'ex horses', url:'https://www.horsequest.co.uk/2/horses-for-sale/101/ex-race-horses' },
  { name: "family friends", url : 'https://www.horsequest.co.uk/2/horses-for-sale/60/family-friends' },
  { name:'foals', url: 'https://www.horsequest.co.uk/2/horses-for-sale/128/foals' },
  { name: 'foreign breeds', url: 'https://www.horsequest.co.uk/2/horses-for-sale/106/foreign-breeds' },
  { name: "happy hackers", url :'https://www.horsequest.co.uk/2/horses-for-sale/61/happy-hackers' },
  { name: "HOYS Qualified", url:'https://www.horsequest.co.uk/2/horses-for-sale/136/hoys-qualified' },
  { name:"hunters & teamchased", url: 'https://www.horsequest.co.uk/2/horses-for-sale/103/hunter-teamchase' },
  { name: "iberian horses", url: 'https://www.horsequest.co.uk/2/horses-for-sale/138/iberian-horses' },
  { name: "loan", url: 'https://www.horsequest.co.uk/2/horses-for-sale/105/loan' },
  { name: "part x or swap", url: 'https://www.horsequest.co.uk/2/horses-for-sale/149/part-ex-or-swap' },
  { name:"polo ponies", url : 'https://www.horsequest.co.uk/2/horses-for-sale/145/polo-ponies' },
  { name:"schoolmasters", url: 'https://www.horsequest.co.uk/2/horses-for-sale/12/schoolmasters' },
  { name:"show horses", url: 'https://www.horsequest.co.uk/2/horses-for-sale/13/show-horses' },
  { name:"show jumpers", url: 'https://www.horsequest.co.uk/2/horses-for-sale/14/show-jumpers' },
  { name:"sport horses", url: 'https://www.horsequest.co.uk/2/horses-for-sale/15/sport-horses' },
  { name:"under $1000", url:'https://www.horsequest.co.uk/2/horses-for-sale/18/under-1000' },
  { name:'veterans', url:'https://www.horsequest.co.uk/2/horses-for-sale/161/veterans' },
  { name: 'wanted', url: 'https://www.horsequest.co.uk/2/horses-for-sale/20/wanted' },
  { name: 'youngstock', url: 'https://www.horsequest.co.uk/2/horses-for-sale/102/youngstock' },
];

function extractHorseData(html, pageURL, pageNumber) {
  try {
    const dom = new JSDOM(html);
    const document = dom.window.document;

    const title = document.querySelector('.card-title')?.textContent?.trim() || '';
    const price = document.querySelector('.card-price span:first-child')?.textContent?.trim() || '';
    const description = document.querySelector('.card-detail--ellipsis')?.textContent?.trim() || '';
    const contact = document.querySelector('.card-sellerInfo strong')?.textContent?.trim() || '';
    const phone = document.querySelector('.card-sellerInfo [class*="fa-phone-square"] + strong')?.textContent?.trim() || '';
    const image = document.querySelector('.card-thumb img')?.src || '';
    const breedInfo = Array.from(document.querySelectorAll('.card-breedInfo .card-breedInfo-item')).map(el => el.textContent.trim());

    let height = '', breed = '', age = '', gender = '', colour = '', location = '';
    for (const item of breedInfo) {
      if (/\d{1,2}(\.\d)?hh/i.test(item)) height = item;
      else if (/\d+\s?(yo|yrs|years)/i.test(item)) age = item;
      else if (/mare|gelding|stallion|colt|filly/i.test(item)) gender = item;
      else if (/bay|grey|chestnut|black|skewbald|piebald|palomino/i.test(item)) colour = item;
      else if (!breed && item.length < 25) breed = item;
      else if (!location) location = item;
    }

    return {
      source: "HorseQuest",
      title,
      description,
      height,
      price,
      location,
      colour,
      gender,
      breed,
      age,
      time: null,
      image,
      contact,
      phone,
      email: null,
      pageURL,
      pageNumber,
      scrapedAt: new Date()
    };
  } catch (error) {
    console.error("❌ Error extracting data:", error);
    return null;
  }
}

function scrapeHorseQuest(html, pageUrl, pageNumber) {
  const dom = new JSDOM(html);
  const document = dom.window.document;
  const cards = document.querySelectorAll('.card-section--premier .card-section-item');
  const results = [];

  for (const card of cards) {
    const cardHTML = card.outerHTML;
    const data = extractHorseData(cardHTML, pageUrl, pageNumber);
    if (data) results.push(data);
  }

  return results;
}

function appendJSON(data, filename) {
  let existingData = [];
  if (fs.existsSync(filename)) {
    existingData = JSON.parse(fs.readFileSync(filename));
  }
  existingData.push(...data);
  fs.writeFileSync(filename, JSON.stringify(existingData, null, 2));
  console.log(`✅ Appended ${data.length} listings to ${filename}`);
}

async function fetchPageHTML(url) {
  let browser;
  try {
    browser = await puppeteer.launch({ headless: "new" });
    const page = await browser.newPage();
    await page.goto(url, { waitUntil: 'networkidle2' });
    await page.evaluate(() => window.scrollBy(0, 1000));
    await page.waitForSelector('.card-section--premier .card-section-item', { timeout: 5000 });
    return await page.content();
  } catch (err) {
    console.error(`❌ Failed to fetch ${url}:`, err);
    return null;
  } finally {
    if (browser) await browser.close();
  }
}

async function main() {
  const totalPagesPerCategory = 3;
  const outputFile = 'horsequest_multi_categories.json';

  for (const { name, url } of categoryUrls) {
    console.log(`🔍 Scraping category: ${name}`);
    for (let page = 1; page <= totalPagesPerCategory; page++) {
      const pageUrl = page === 1 ? url : `${url}?page=${page}`;
      console.log(`📄 Fetching: ${pageUrl}`);
      const html = await fetchPageHTML(pageUrl);

      if (html) {
        const listings = scrapeHorseQuest(html, pageUrl, page);
        console.log(`→ Found ${listings.length} listings on page ${page}`);
        if (listings.length) appendJSON(listings, outputFile);
      } else {
        console.log(`⚠️ Skipped page ${page} of ${name}`);
      }
    }
  }
}

main();