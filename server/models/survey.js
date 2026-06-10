// =====================================================
//  Survey Schema — MongoDB / Mongoose
//  File: server/models/Survey.js
// =====================================================

const mongoose = require('mongoose');

const RatingsSchema = new mongoose.Schema({
  q1: { type: Number, min: 1, max: 10, default: 5 },
  q2: { type: Number, min: 1, max: 10, default: 5 },
  q3: { type: Number, min: 1, max: 10, default: 5 },
  q4: { type: Number, min: 1, max: 10, default: 5 },
  q5: { type: Number, min: 1, max: 10, default: 5 },
  q6: { type: Number, min: 1, max: 10, default: 5 },
  q7: { type: Number, min: 1, max: 10, default: 5 },
}, { _id: false });

const SurveySchema = new mongoose.Schema({
  // User identity
  name: { type: String, trim: true, maxlength: 60 },
  age:  { type: Number, min: 1, max: 120 },
  gender: { type: String, enum: ['male','female','non-binary','prefer-not-to-say', ''] },

  // Landing response
  feeling: { type: String, enum: ['fine','notfine',''], default: '' },

  // Question ratings
  ratings: { type: RatingsSchema, default: () => ({}) },

  // Website review
  starRating: { type: Number, min: 1, max: 5 },
  feedback:   { type: String, trim: true, maxlength: 500 },

  // Consent
  consent: { type: Boolean, default: false },

  // Metadata
  submittedAt: { type: Date, default: Date.now },
  ipAddress:   { type: String },
  userAgent:   { type: String },
}, {
  timestamps: true,
  toJSON: { virtuals: true },
});

// Virtual: average happiness score
SurveySchema.virtual('avgScore').get(function () {
  if (!this.ratings) return null;
  const keys = ['q1','q2','q3','q4','q5','q6','q7'];
  const vals = keys.map(k => this.ratings[k] || 0);
  return parseFloat((vals.reduce((a,b)=>a+b,0) / vals.length).toFixed(2));
});

module.exports = mongoose.model('Survey', SurveySchema);