/**
 * Integration tests for authentication flow
 * Tests signup -> verify email -> login -> logout
 */

import * as request from 'supertest';
import { expect } from 'chai';

const API_BASE_URL = 'http://localhost:7071/api';

describe('Authentication Integration Tests', () => {
  let userId: string;
  let token: string;
  let verificationToken: string;
  const testUser = {
    email: `test-${Date.now()}@example.com`,
    password: 'TestPassword123!',
    firstName: 'Test',
    lastName: 'User'
  };

  describe('1. Signup', () => {
    it('should create a new user account', async () => {
      const response = await request(API_BASE_URL)
        .post('/signup')
        .send(testUser)
        .expect(201);

      expect(response.body).to.have.property('success', true);
      expect(response.body.data).to.have.property('userId');
      expect(response.body.data).to.have.property('token');
      expect(response.body.data).to.have.property('email', testUser.email);

      userId = response.body.data.userId;
      token = response.body.data.token;
    });

    it('should reject duplicate email', async () => {
      const response = await request(API_BASE_URL)
        .post('/signup')
        .send(testUser)
        .expect(409);

      expect(response.body).to.have.property('success', false);
      expect(response.body).to.have.property('error');
    });

    it('should reject weak password', async () => {
      const response = await request(API_BASE_URL)
        .post('/signup')
        .send({
          ...testUser,
          email: `weak-${Date.now()}@example.com`,
          password: 'weak'
        })
        .expect(400);

      expect(response.body).to.have.property('error');
    });

    it('should enforce rate limiting on signup', async () => {
      const email = `ratelimit-${Date.now()}@example.com`;
      const signupData = { ...testUser, email };

      // First 3 should succeed
      for (let i = 0; i < 3; i++) {
        await request(API_BASE_URL)
          .post('/signup')
          .send({ ...signupData, email: `${i}-${email}` })
          .expect(201);
      }

      // 4th should be rate limited
      const response = await request(API_BASE_URL)
        .post('/signup')
        .send({ ...signupData, email: `4-${email}` })
        .expect(429);

      expect(response.body).to.have.property('error');
    });
  });

  describe('2. Email Verification', () => {
    let verifyUserId: string;
    let verifyToken: string;

    before(async () => {
      // Create a new user for email verification test
      const response = await request(API_BASE_URL)
        .post('/signup')
        .send({
          email: `verify-${Date.now()}@example.com`,
          password: 'TestPassword123!',
          firstName: 'Verify',
          lastName: 'Test'
        });

      verifyUserId = response.body.data.userId;
      verifyToken = response.body.data.token;
    });

    it('should send verification email after signup', async () => {
      const response = await request(API_BASE_URL)
        .post('/send-verification')
        .send({ userId: verifyUserId, email: 'verify-test@example.com' })
        .expect(200);

      expect(response.body).to.have.property('success', true);
    });

    it('should reject invalid verification token', async () => {
      const response = await request(API_BASE_URL)
        .post('/verify-email')
        .send({
          token: 'invalid-token',
          userId: verifyUserId
        })
        .expect(401);

      expect(response.body).to.have.property('error');
    });
  });

  describe('3. Login', () => {
    it('should login with correct credentials', async () => {
      const response = await request(API_BASE_URL)
        .post('/login')
        .send({
          email: testUser.email,
          password: testUser.password
        })
        .expect(200);

      expect(response.body).to.have.property('success', true);
      expect(response.body.data).to.have.property('token');
      expect(response.body.data).to.have.property('userId', userId);

      token = response.body.data.token;
    });

    it('should reject wrong password', async () => {
      const response = await request(API_BASE_URL)
        .post('/login')
        .send({
          email: testUser.email,
          password: 'WrongPassword123!'
        })
        .expect(401);

      expect(response.body).to.have.property('error');
    });

    it('should reject non-existent user', async () => {
      const response = await request(API_BASE_URL)
        .post('/login')
        .send({
          email: 'nonexistent@example.com',
          password: testUser.password
        })
        .expect(401);

      expect(response.body).to.have.property('error');
    });

    it('should enforce rate limiting on login', async () => {
      const email = `ratelimit-login-${Date.now()}@example.com`;

      // First 5 attempts should succeed or fail with auth error
      for (let i = 0; i < 5; i++) {
        await request(API_BASE_URL)
          .post('/login')
          .send({
            email,
            password: testUser.password
          });
      }

      // 6th should be rate limited
      const response = await request(API_BASE_URL)
        .post('/login')
        .send({
          email,
          password: testUser.password
        })
        .expect(429);

      expect(response.body).to.have.property('error');
    });
  });

  describe('4. Password Reset', () => {
    it('should request password reset', async () => {
      const response = await request(API_BASE_URL)
        .post('/forgot-password')
        .send({ email: testUser.email })
        .expect(200);

      expect(response.body).to.have.property('success', true);
    });

    it('should not reveal if email exists', async () => {
      const response = await request(API_BASE_URL)
        .post('/forgot-password')
        .send({ email: 'nonexistent@example.com' })
        .expect(200);

      expect(response.body).to.have.property('success', true);
    });

    it('should reject invalid reset token', async () => {
      const response = await request(API_BASE_URL)
        .post('/reset-password')
        .send({
          token: 'invalid-token',
          newPassword: 'NewPassword123!',
          userId
        })
        .expect(401);

      expect(response.body).to.have.property('error');
    });

    it('should reject weak password in reset', async () => {
      // Would need actual reset token to test this properly
      // This is a placeholder for the test structure
    });
  });

  describe('5. Logout', () => {
    it('should logout authenticated user', async () => {
      const response = await request(API_BASE_URL)
        .post('/logout')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body).to.have.property('success', true);
    });

    it('should reject logout without token', async () => {
      const response = await request(API_BASE_URL)
        .post('/logout')
        .expect(401);

      expect(response.body).to.have.property('error');
    });

    it('should reject logout with invalid token', async () => {
      const response = await request(API_BASE_URL)
        .post('/logout')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);

      expect(response.body).to.have.property('error');
    });
  });

  describe('6. Gamification', () => {
    it('should get user streak stats', async () => {
      const response = await request(API_BASE_URL)
        .get('/gamification/streak')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body).to.have.property('success', true);
      expect(response.body.data).to.have.property('currentStreak');
      expect(response.body.data).to.have.property('xp');
      expect(response.body.data).to.have.property('level');
    });

    it('should award XP for activity', async () => {
      const response = await request(API_BASE_URL)
        .post('/gamification/xp')
        .set('Authorization', `Bearer ${token}`)
        .send({
          activity: 'lecture_upload',
          amount: 100
        })
        .expect(200);

      expect(response.body).to.have.property('success', true);
      expect(response.body.data).to.have.property('totalXP');
      expect(response.body.data).to.have.property('level');
    });

    it('should update level based on XP', async () => {
      // Award 5000 XP (should reach level 11)
      for (let i = 0; i < 50; i++) {
        await request(API_BASE_URL)
          .post('/gamification/xp')
          .set('Authorization', `Bearer ${token}`)
          .send({
            activity: 'quiz_complete',
            amount: 100
          });
      }

      const response = await request(API_BASE_URL)
        .get('/gamification/streak')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.data.level).to.be.at.least(10);
    });

    it('should get leaderboard', async () => {
      const response = await request(API_BASE_URL)
        .get('/gamification/leaderboard?limit=10')
        .expect(200);

      expect(response.body).to.have.property('success', true);
      expect(response.body.data).to.be.an('array');
      expect(response.body.data.length).to.be.at.most(10);

      if (response.body.data.length > 0) {
        expect(response.body.data[0]).to.have.property('totalXP');
        expect(response.body.data[0]).to.have.property('firstName');
      }
    });
  });

  describe('7. Protected Endpoints', () => {
    it('should reject unauthenticated access', async () => {
      const response = await request(API_BASE_URL)
        .post('/gamification/xp')
        .send({
          activity: 'lecture_upload',
          amount: 100
        })
        .expect(401);

      expect(response.body).to.have.property('error');
    });

    it('should reject invalid token', async () => {
      const response = await request(API_BASE_URL)
        .get('/gamification/streak')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);

      expect(response.body).to.have.property('error');
    });

    it('should reject expired token', async () => {
      // Would need to generate an expired token to test this
      // This is a placeholder for the test structure
    });
  });

  describe('8. Health Check', () => {
    it('should return health status', async () => {
      const response = await request(API_BASE_URL)
        .get('/health')
        .expect(200);

      expect(response.body).to.have.property('status');
      expect(response.body).to.have.property('services');
      expect(response.body.services).to.have.property('database');
    });
  });
});
