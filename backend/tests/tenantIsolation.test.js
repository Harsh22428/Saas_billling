/**
 * Tenant Isolation Test
 *
 * Proves that the tenant isolation middleware and Mongoose plugin
 * prevent cross-tenant data access.
 */
const { connect, clearDatabase, disconnect } = require('./setup');
const Tenant = require('../models/Tenant');
const User = require('../models/User');
const tenantContext = require('../utils/tenantContext');

beforeAll(async () => await connect());
afterEach(async () => await clearDatabase());
afterAll(async () => await disconnect());

describe('Tenant Isolation', () => {
  let tenantA, tenantB, userA1, userA2, userB1;

  beforeEach(async () => {
    tenantA = await Tenant.create({
      name: 'Company Alpha',
      slug: 'company-alpha',
      billingEmail: 'admin@alpha.com',
    });

    tenantB = await Tenant.create({
      name: 'Company Beta',
      slug: 'company-beta',
      billingEmail: 'admin@beta.com',
    });

    userA1 = await User.create({
      tenantId: tenantA._id,
      email: 'alice@alpha.com',
      passwordHash: 'password123',
      role: 'owner',
    });

    userA2 = await User.create({
      tenantId: tenantA._id,
      email: 'bob@alpha.com',
      passwordHash: 'password123',
      role: 'member',
    });

    userB1 = await User.create({
      tenantId: tenantB._id,
      email: 'charlie@beta.com',
      passwordHash: 'password123',
      role: 'owner',
    });
  });

  test('Tenant A can only see its own users', async () => {
    // Wrap the assertion inside tenant context
    const result = await new Promise((resolve, reject) => {
      tenantContext.run({ tenantId: tenantA._id }, async () => {
        try {
          const users = await User.find({});
          resolve(users);
        } catch (err) {
          reject(err);
        }
      });
    });

    expect(result).toHaveLength(2);
    expect(result.map((u) => u.email).sort()).toEqual(['alice@alpha.com', 'bob@alpha.com']);
    result.forEach((u) => {
      expect(u.tenantId.toString()).toBe(tenantA._id.toString());
    });
  });

  test('Tenant B can only see its own users', async () => {
    const result = await new Promise((resolve, reject) => {
      tenantContext.run({ tenantId: tenantB._id }, async () => {
        try {
          const users = await User.find({});
          resolve(users);
        } catch (err) {
          reject(err);
        }
      });
    });

    expect(result).toHaveLength(1);
    expect(result[0].email).toBe('charlie@beta.com');
    expect(result[0].tenantId.toString()).toBe(tenantB._id.toString());
  });

  test('Cross-tenant access is structurally impossible', async () => {
    // Tenant B tries to access Tenant A's user by ID — should fail
    const result = await new Promise((resolve, reject) => {
      tenantContext.run({ tenantId: tenantB._id }, async () => {
        try {
          const user = await User.findOne({ _id: userA1._id });
          resolve(user);
        } catch (err) {
          reject(err);
        }
      });
    });

    expect(result).toBeNull();
  });

  test('countDocuments respects tenant isolation', async () => {
    const count = await new Promise((resolve, reject) => {
      tenantContext.run({ tenantId: tenantA._id }, async () => {
        try {
          const c = await User.countDocuments({});
          resolve(c);
        } catch (err) {
          reject(err);
        }
      });
    });

    expect(count).toBe(2);
  });

  test('Without tenant context, all users are visible (admin/seed scenario)', async () => {
    const allUsers = await User.find({});
    expect(allUsers).toHaveLength(3);
  });
});
