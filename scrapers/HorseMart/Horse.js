const mongoose = require('mongoose');

const horseSchema = new mongoose.Schema({
  source: {
    type: String,
    required: true,
    index: true
  },
  title: {
    type: String,
    required: true,
  },
  description: {
    type: String,
  },
  height: {
    type: String,
  },
  price: {
    type: String,
  },
  location: {
    type: String,
  },
  colour: {
    type: String,
  },
  gender: {
    type: String,
  },
  breed: {
    type: String,
  },
  age: {
    type: String,
  },
  time: {
    type: String,
  },
  image: {
    type: String,
  },
  contact: {
    type: String,
  },
  phone: {
    type: String,
  },
  email: {
    type: String,
  },
  pageURL: {
    type: String,
  },
  pageNumber: {
    type: Number,
  },
  scrapedAt: {
    type: Date,
    default: () => new Date(),
    index: true
  }
});

const Horse = mongoose.model('Horse', horseSchema);

module.exports = Horse;