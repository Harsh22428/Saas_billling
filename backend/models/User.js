/**
 * User Model
 * Each user belongs to exactly one tenant (organisation).
 * Email is unique within a tenant, not globally — enforced via compound index.
 */
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { tenantScopePlugin } = require('../middleware/tenantIsolation');

const userSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      required: [true, 'Tenant ID is required'],
      index: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: [true, 'Password is required'],
    },
    role: {
      type: String,
      enum: ['owner', 'admin', 'member'],
      default: 'member',
    },
  },
  {
    timestamps: true,
  }
);

// Email unique within a tenant — not globally
userSchema.index({ tenantId: 1, email: 1 }, { unique: true });

/**
 * Hash password before saving.
 * Only re-hashes if the password field has been modified.
 */
userSchema.pre('save', async function (next) {
  if (!this.isModified('passwordHash')) return next();
  this.passwordHash = await bcrypt.hash(this.passwordHash, 12);
  next();
});

/**
 * Instance method: compare candidate password against stored hash.
 */
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

// Exclude passwordHash from JSON serialization
userSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.passwordHash;
  return obj;
};

// Apply tenant isolation plugin — auto-injects tenantId into queries
userSchema.plugin(tenantScopePlugin);

module.exports = mongoose.model('User', userSchema);
