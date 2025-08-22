const axios = require('axios');
const cheerio = require('cheerio');
const fs = require('fs').promises; // Use promises version for async operations
const path = require('path');
const url = 'https://www.dragondriving.co.uk/horses.htm';

async function scrapeAndSaveAds(url, outputFile = 'ads.json') {
  try {
    const response = await axios.get(url);
    const html = response.data;
    const $ = cheerio.load(html);

    let ads = [];

    $(".AContainer, .AContainerBus, .featured").each((i, el) => {
      const ad = {};
      const $ad = $(el);

      // Extract title
      ad.title = $ad.find("h3").text().trim();

      // Extract descriptions, joining them together
      let descriptions = [];
      $ad.find("p").each((j, p) => {
        descriptions.push($(p).text().trim());
      });
      ad.description = descriptions.join(" ").trim();

      // Extract image URLs
      ad.images = [];
        $ad.find(".imglist a.thickbox").each((j, imgEl) => {
            const imgURL = $(imgEl).attr("href");
            if (imgURL) {
                ad.images.push(imgURL);
            }
        });

      // Extract price
      const priceParagraph = $ad.find("p:contains('Price:')");
      if (priceParagraph.length > 0) {
        ad.price = priceParagraph.text().replace("Price:", "").trim();
      } else {
          ad.price = 'Not specified';
      }

       // Extract location
        const locationParagraph = $ad.find("p:contains('Location:')");
           if (locationParagraph.length > 0) {
            ad.location = locationParagraph.text().replace("Location:", "").trim();
            } else {
              ad.location = 'Not specified';
          }

         // Extract contact name
        const contactParagraph = $ad.find("p:contains('Contact:')");
          if (contactParagraph.length > 0) {
            ad.contact = contactParagraph.text().replace("Contact:", "").trim();
            } else {
              ad.contact = 'Not specified';
        }
      // Extract phone numbers
      ad.phoneNumbers = [];
       $ad.find(".phone").each((j, phoneEl) => {
         const encodedPhone = $(phoneEl).data("y");
           if (encodedPhone) {
            ad.phoneNumbers.push(encodedPhone);
           }
         });
        
      ads.push(ad);
    });


    const jsonData = JSON.stringify(ads, null, 2);  // Format JSON with 2 spaces for readability
   
   const absolutePath = path.resolve(outputFile); // Get the absolute file path

    await fs.writeFile(absolutePath, jsonData);
      console.log(`Ads data saved to ${absolutePath}`);

    return ads; // optional return data;

  } catch (error) {
    console.error("Error while scraping or saving:", error);
  }
}

scrapeAndSaveAds(url);