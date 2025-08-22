require('dotenv').config();
const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
const AdblockerPlugin = require('puppeteer-extra-plugin-adblocker');
const mongoose = require('mongoose');
const Horse = require('./Horse');
const fs = require('fs');

puppeteer.use(StealthPlugin());
puppeteer.use(AdblockerPlugin({ blockTrackers: true }));

const MONGO_URI = process.env.MONGO_URI || 'mongodb+srv://nexoriadev:waleed@horsescraper.7ligl.mongodb.net/?retryWrites=true&w=majority&appName=horsescraper';

// Connect to MongoDB
 async function connectToMongoDB() {
  try {
    await mongoose.connect(MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true });
    console.log("Connected to MongoDB");
  } catch (error) {
    console.error("MongoDB connection error:", error);
    process.exit(1);
  }
}

async function scrapepost(url) {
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

  await page.goto(url, { waitUntil: 'domcontentloaded' });

  try {
    const horseData = await page.evaluate(() => {
      const title = document.querySelector('h1.fa_title')?.innerText.trim() || null;
      const description = document.querySelector('#l_desc span[itemprop="description"]')?.innerText.trim() || null;
      const price = document.querySelector('div.price.text-bold')?.innerText.trim() || null;
      const location = document.querySelector('div.location span:nth-child(2)')?.innerText.trim() || null;
      const image = document.querySelector('.big_img img')?.src || null;
      const time = document.querySelector('.fa_details .grid:last-child .data')?.innerText.trim() || null;

      const detailsElements = Array.from(document.querySelectorAll('.fa_details.oneline.horse .col-xs-6.grid'));
      let age = null, gender = null, breed = null, height = null, colour = null;

      detailsElements.forEach(el => {
        const text = el.innerText.trim();
        if (text.startsWith('Pet age:')) age = text.replace('Pet age:', '').trim();
      });

      return {
        source: 'freeads.co.uk',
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
        contact: null,
        phone: document.querySelector('.advertisor_ph_num .icon-box__subtitle')?.innerText.trim() || null,
        email: null,
        pageURL: window.location.href,
        pageNumber: null,
      };
    });

    if (horseData && horseData.title) {
      console.log("Extracted Horse Data:", horseData);

      // Save to MongoDB (Upsert to avoid duplicates)
      await Horse.findOneAndUpdate(
        { title: horseData.title },
        horseData,
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );

      console.log("Horse data saved to MongoDB");
    } else {
      console.log("No valid horse data extracted.");
    }

  } catch (error) {
    console.error('Scraping failed:', error);
  } finally {
    await browser.close();
  }
}

module.exports = { scrapepost,connectToMongoDB };
