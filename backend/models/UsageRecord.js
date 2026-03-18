/**
 * UsageRecord Model
 * Stores metered usage events per tenant.
 * Used by aggregation pipelines to compute current-period totals.
 */
const mongoose = require('mongoose');

const usageRecordSchema = new mongoose.Schema({
  tenantId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Tenant',
    required: [true, 'Tenant ID is required'],
  },
  metric: {
    type: String,
    enum: ['api_calls', 'storage_gb', 'seats'],
    required: [true, 'Metric type is required'],
  },
  value: {
    type: Number,
    required: true,
    default: 1,
  },
  recordedAt: {
    type: Date,
    default: Date.now,
  },
});

// Compound index for fast aggregation queries by tenant + metric + time range
usageRecordSchema.index({ tenantId: 1, metric: 1, recordedAt: 1 });

module.exports = mongoose.model('UsageRecord', usageRecordSchema);
