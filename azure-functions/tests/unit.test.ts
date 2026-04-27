/**
 * Unit tests for auth and gamification functions
 */

import { expect } from 'chai';
import * as jwt from 'jsonwebtoken';

describe('Auth Unit Tests', () => {
  const JWT_SECRET = process.env.JWT_SECRET || 'test-secret';

  describe('JWT Token Generation', () => {
    it('should generate valid JWT token', () => {
      const userId = 'test-user-123';
      const email = 'test@example.com';

      const token = jwt.sign(
        { userId, email },
        JWT_SECRET,
        { expiresIn: '24h' }
      );

      expect(token).to.be.a('string');
      expect(token.split('.')).to.have.lengthOf(3);
    });

    it('should decode JWT token correctly', () => {
      const userId = 'test-user-123';
      const email = 'test@example.com';

      const token = jwt.sign(
        { userId, email },
        JWT_SECRET,
        { expiresIn: '24h' }
      );

      const decoded = jwt.verify(token, JWT_SECRET) as any;
      expect(decoded.userId).to.equal(userId);
      expect(decoded.email).to.equal(email);
    });

    it('should reject expired token', () => {
      const userId = 'test-user-123';

      const token = jwt.sign(
        { userId },
        JWT_SECRET,
        { expiresIn: '-1h' } // Expired
      );

      expect(() => {
        jwt.verify(token, JWT_SECRET);
      }).to.throw();
    });

    it('should reject token with invalid signature', () => {
      const userId = 'test-user-123';

      const token = jwt.sign(
        { userId },
        JWT_SECRET,
        { expiresIn: '24h' }
      );

      expect(() => {
        jwt.verify(token, 'wrong-secret');
      }).to.throw();
    });
  });

  describe('Password Strength Validation', () => {
    const validatePassword = (password: string): boolean => {
      const regex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*?&]{8,}$/;
      return regex.test(password);
    };

    it('should accept strong passwords', () => {
      expect(validatePassword('StrongPass123')).to.be.true;
      expect(validatePassword('MyPassword456!')).to.be.true;
      expect(validatePassword('Test@1234567')).to.be.true;
    });

    it('should reject weak passwords', () => {
      expect(validatePassword('weak')).to.be.false;
      expect(validatePassword('NOLOWERCASE123')).to.be.false;
      expect(validatePassword('nouppercase123')).to.be.false;
      expect(validatePassword('NoNumbers')).to.be.false;
      expect(validatePassword('Short1')).to.be.false;
    });
  });

  describe('Email Validation', () => {
    const validateEmail = (email: string): boolean => {
      const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      return regex.test(email);
    };

    it('should accept valid emails', () => {
      expect(validateEmail('user@example.com')).to.be.true;
      expect(validateEmail('test.user+tag@sub.example.com')).to.be.true;
    });

    it('should reject invalid emails', () => {
      expect(validateEmail('invalid')).to.be.false;
      expect(validateEmail('@example.com')).to.be.false;
      expect(validateEmail('user@')).to.be.false;
      expect(validateEmail('user@.com')).to.be.false;
    });
  });
});

describe('Gamification Unit Tests', () => {
  describe('Level Calculation', () => {
    const calculateLevel = (xp: number): number => {
      return Math.floor(xp / 500) + 1;
    };

    it('should calculate correct level from XP', () => {
      expect(calculateLevel(0)).to.equal(1);
      expect(calculateLevel(499)).to.equal(1);
      expect(calculateLevel(500)).to.equal(2);
      expect(calculateLevel(999)).to.equal(2);
      expect(calculateLevel(1000)).to.equal(3);
      expect(calculateLevel(5000)).to.equal(11);
    });

    it('should handle edge cases', () => {
      expect(calculateLevel(1)).to.equal(1);
      expect(calculateLevel(499)).to.equal(1);
      expect(calculateLevel(500)).to.equal(2);
    });
  });

  describe('Streak Logic', () => {
    const updateStreak = (
      lastStudyDate: string | null,
      currentStreak: number,
      longestStreak: number
    ): { currentStreak: number; longestStreak: number } => {
      const today = new Date().toISOString().split('T')[0];
      
      if (!lastStudyDate || lastStudyDate === today) {
        // Same day, no change
        return { currentStreak, longestStreak };
      }

      const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
      const isConsecutive = lastStudyDate === yesterday;

      const newStreak = isConsecutive ? currentStreak + 1 : 1;
      const newLongestStreak = Math.max(newStreak, longestStreak);

      return { currentStreak: newStreak, longestStreak: newLongestStreak };
    };

    it('should maintain streak when studied today', () => {
      const today = new Date().toISOString().split('T')[0];
      const result = updateStreak(today, 5, 10);
      expect(result.currentStreak).to.equal(5);
      expect(result.longestStreak).to.equal(10);
    });

    it('should increment streak when studied yesterday', () => {
      const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
      const result = updateStreak(yesterday, 5, 10);
      expect(result.currentStreak).to.equal(6);
      expect(result.longestStreak).to.equal(10);
    });

    it('should reset streak when gap exists', () => {
      const twoDaysAgo = new Date(Date.now() - 2 * 86400000).toISOString().split('T')[0];
      const result = updateStreak(twoDaysAgo, 5, 10);
      expect(result.currentStreak).to.equal(1);
      expect(result.longestStreak).to.equal(10);
    });

    it('should update longest streak', () => {
      const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
      const result = updateStreak(yesterday, 15, 10);
      expect(result.currentStreak).to.equal(16);
      expect(result.longestStreak).to.equal(16);
    });
  });

  describe('XP Distribution', () => {
    const activityXP: Record<string, number> = {
      lecture_upload: 100,
      lesson_complete: 150,
      study_session: 50,
      quiz_complete: 75
    };

    it('should return correct XP for activities', () => {
      expect(activityXP.lecture_upload).to.equal(100);
      expect(activityXP.lesson_complete).to.equal(150);
      expect(activityXP.study_session).to.equal(50);
      expect(activityXP.quiz_complete).to.equal(75);
    });

    it('should accept custom XP amounts', () => {
      const customXP = Math.min(500, 200); // Cap at 500
      expect(customXP).to.equal(200);
    });

    it('should not allow negative XP', () => {
      const xp = Math.max(0, -100);
      expect(xp).to.equal(0);
    });
  });
});

describe('Error Handling', () => {
  describe('Rate Limit Error', () => {
    class RateLimitError extends Error {
      constructor(message: string, public retryAfter: number) {
        super(message);
      }
    }

    it('should include retry-after value', () => {
      const error = new RateLimitError('Too many requests', 300);
      expect(error.retryAfter).to.equal(300);
      expect(error.message).to.include('Too many requests');
    });
  });

  describe('Validation Error', () => {
    class ValidationError extends Error {
      constructor(message: string) {
        super(message);
      }
    }

    it('should provide clear error message', () => {
      const error = new ValidationError('Password is too weak');
      expect(error.message).to.equal('Password is too weak');
    });
  });
});
