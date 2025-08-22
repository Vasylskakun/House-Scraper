require('dotenv').config();
const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');
const { parse } = require('node-html-parser');
const Horse = require('./Horse');

puppeteer.use(StealthPlugin());

const MONGO_URI = process.env.MONGO_URI || 'mongodb+srv://nexoriadev:waleed@horsescraper.7ligl.mongodb.net/?retryWrites=true&w=majority&appName=horsescraper';


async function connectToMongoDB() {
  try {
    await mongoose.connect(MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true });
    console.log('Connected to MongoDB');
  } catch (error) {
    console.error('MongoDB connection error:', error);
    process.exit(1);
  }
}

const scrapeDragonDriving = async () => {
  await connectToMongoDB();
  const browser = await puppeteer.launch({ headless: false });
  const page = await browser.newPage();
  let pageNum = 1;

  try {
    while (true) {
      const url = `https://www.dragondriving.co.uk/horses.php?page=${pageNum}`;
      await page.goto(url, { waitUntil: 'networkidle2' });
      const htmlContent = await page.content();
      const root = parse(htmlContent);
      const adElements = root.querySelectorAll('div.AContainer');

      if (adElements.length === 0) break;

      for (const adElement of adElements) {
        const horseDetail = {
          source: 'DragonDriving',
          title: adElement.querySelector('h3')?.text.trim() || 'N/A',
          height: adElement.text.match(/(\d{2}(?:\.\d)?hh)/i)?.[1] || 'N/A',
          gender: adElement.text.match(/\b(mare|gelding|stallion|colt|filly)\b/i)?.[1] || 'N/A',
          breed: adElement.text.match(/\b(Welsh|Cob|Friesian|Shetland|Thoroughbred|Arab|Connemara|Irish)\b/i)?.[1] || 'N/A',
          colour: adElement.text.match(/\b(bay|chestnut|black|grey|palomino|piebald|skewbald)\b/i)?.[1] || 'N/A',
          description: adElement.querySelectorAll('p').map(el => el.text.trim()).join(' '),
          price: adElement.querySelector('strong')?.text.trim() || 'N/A',
          location: adElement.querySelector('span:contains("Location:")')?.nextSibling?.text.trim() || 'N/A',
          contact: adElement.querySelector('span:contains("Contact:")')?.nextSibling?.text.trim() || 'N/A',
          phone: adElement.querySelector('div.pholder a.phone')?.getAttribute('data-y') || 'N/A',
          email: adElement.querySelector('div.eholder.email')?.getAttribute('data-z') || 'N/A',
          image: Array.from(adElement.querySelectorAll('div.imglist img')).map(img => `https://www.dragondriving.co.uk/${img.getAttribute('src')?.replace('mini/', '')}`).join(', '),
          pageURL: url,
          pageNumber: pageNum,
          scrapedAt: new Date(),
        };

        await Horse.findOneAndUpdate({ title: horseDetail.title }, horseDetail, { upsert: true, new: true });
        console.log(`Saved horse data: ${horseDetail.title}`);
      }

      pageNum++;
      await new Promise(resolve => setTimeout(resolve, 3000));
    }
  } catch (error) {
    console.error('Error during scraping:', error);
  } finally {
    await browser.close();
    mongoose.connection.close();
  }
};

scrapeDragonDriving();
