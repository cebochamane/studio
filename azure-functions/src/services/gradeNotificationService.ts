// Wave 2: Grade Notifications Service
// Triggers and manages grade-related notifications and reminders

import { GradeNotification, CourseAssessment, Course } from '../types/grade';
import { getDatabase } from '@shared/db';

export class GradeNotificationService {
  /**
   * Create a notification for low grade alert
   */
  static async notifyLowGrade(
    userId: string,
    courseId: string,
    courseName: string,
    currentGrade: number,
    targetGrade: number
  ): Promise<GradeNotification> {
    const db = await getDatabase();
    const notificationId = require('uuid').v4();
    const now = new Date();

    const notification: GradeNotification = {
      id: notificationId,
      userId,
      courseId,
      notificationType: 'low_grade_alert',
      title: `Low Grade in ${courseName}`,
      message: `Your current grade (${currentGrade.toFixed(1)}%) is below your target (${targetGrade}%). Time to improve!`,
      severity: currentGrade < 50 ? 'critical' : 'warning',
      isRead: false,
      actionUrl: `/courses/${courseId}/grades`,
      triggeredAt: now,
      createdAt: now
    };

    await this.saveNotification(db, notification);
    return notification;
  }

  /**
   * Create a notification for upcoming assessment
   */
  static async notifyUpcomingAssessment(
    userId: string,
    courseId: string,
    courseName: string,
    assessment: CourseAssessment
  ): Promise<GradeNotification> {
    const db = await getDatabase();
    const notificationId = require('uuid').v4();
    const now = new Date();

    const daysUntilDue = assessment.dueDate 
      ? Math.ceil((new Date(assessment.dueDate).getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      : null;

    let severity = 'info';
    if (daysUntilDue && daysUntilDue <= 1) severity = 'critical';
    else if (daysUntilDue && daysUntilDue <= 7) severity = 'warning';

    const notification: GradeNotification = {
      id: notificationId,
      userId,
      courseId,
      assessmentId: assessment.id,
      notificationType: 'upcoming_assessment',
      title: `Due Soon: ${assessment.name}`,
      message: daysUntilDue 
        ? `${assessment.name} (${assessment.assessmentType}) is due in ${daysUntilDue} day(s) (${assessment.weight}% of grade)`
        : `${assessment.name} (${assessment.assessmentType}) is coming up (${assessment.weight}% of grade)`,
      severity: severity as any,
      isRead: false,
      actionUrl: `/courses/${courseId}#${assessment.id}`,
      triggeredAt: now,
      createdAt: now
    };

    await this.saveNotification(db, notification);
    return notification;
  }

  /**
   * Create a notification for target risk
   */
  static async notifyTargetRisk(
    userId: string,
    courseId: string,
    courseName: string,
    projectedGrade: number,
    targetGrade: number,
    requiredScore: number
  ): Promise<GradeNotification> {
    const db = await getDatabase();
    const notificationId = require('uuid').v4();
    const now = new Date();

    const notification: GradeNotification = {
      id: notificationId,
      userId,
      courseId,
      notificationType: 'target_risk',
      title: `Target Grade at Risk: ${courseName}`,
      message: `Your projected grade (${projectedGrade.toFixed(1)}%) is below target. You need ${requiredScore.toFixed(1)}% on remaining assessments.`,
      severity: projectedGrade < 50 ? 'critical' : 'warning',
      isRead: false,
      actionUrl: `/courses/${courseId}/grades`,
      triggeredAt: now,
      createdAt: now
    };

    await this.saveNotification(db, notification);
    return notification;
  }

  /**
   * Create a notification when mark is released
   */
  static async notifyMarkReleased(
    userId: string,
    courseId: string,
    courseName: string,
    assessmentName: string,
    markPercentage: number,
    weight: number
  ): Promise<GradeNotification> {
    const db = await getDatabase();
    const notificationId = require('uuid').v4();
    const now = new Date();

    let performanceText = 'Good job!';
    if (markPercentage >= 80) performanceText = 'Excellent work!';
    else if (markPercentage >= 70) performanceText = 'Good performance!';
    else if (markPercentage >= 60) performanceText = 'Satisfactory work.';
    else if (markPercentage >= 50) performanceText = 'Passing, but could improve.';
    else performanceText = 'Below passing - review feedback.';

    const notification: GradeNotification = {
      id: notificationId,
      userId,
      courseId,
      notificationType: 'mark_released',
      title: `Mark Released: ${assessmentName}`,
      message: `You scored ${markPercentage.toFixed(1)}% on ${assessmentName} (${weight}% of grade). ${performanceText}`,
      severity: markPercentage < 50 ? 'warning' : 'info',
      isRead: false,
      actionUrl: `/courses/${courseId}#${assessmentName}`,
      triggeredAt: now,
      createdAt: now
    };

    await this.saveNotification(db, notification);
    return notification;
  }

  /**
   * Create milestone notification (e.g., course completion)
   */
  static async notifyMilestone(
    userId: string,
    courseId: string,
    courseName: string,
    milestone: string
  ): Promise<GradeNotification> {
    const db = await getDatabase();
    const notificationId = require('uuid').v4();
    const now = new Date();

    const notification: GradeNotification = {
      id: notificationId,
      userId,
      courseId,
      notificationType: 'milestone',
      title: `Milestone: ${milestone}`,
      message: `${milestone} for ${courseName}!`,
      severity: 'info',
      isRead: false,
      actionUrl: `/courses/${courseId}/grades`,
      triggeredAt: now,
      createdAt: now
    };

    await this.saveNotification(db, notification);
    return notification;
  }

  /**
   * Save notification to database
   */
  private static async saveNotification(db: any, notification: GradeNotification): Promise<void> {
    await db.request()
      .input('id', notification.id)
      .input('userId', notification.userId)
      .input('courseId', notification.courseId || null)
      .input('assessmentId', notification.assessmentId || null)
      .input('notificationType', notification.notificationType)
      .input('title', notification.title)
      .input('message', notification.message)
      .input('severity', notification.severity)
      .input('actionUrl', notification.actionUrl || null)
      .input('triggeredAt', notification.triggeredAt)
      .input('createdAt', notification.createdAt)
      .query(`
        INSERT INTO GradeNotifications
        (id, userId, courseId, assessmentId, notificationType, title, message, severity, isRead, actionUrl, triggeredAt, createdAt)
        VALUES (@id, @userId, @courseId, @assessmentId, @notificationType, @title, @message, @severity, 0, @actionUrl, @triggeredAt, @createdAt)
      `);
  }

  /**
   * Mark notification as read
   */
  static async markAsRead(notificationId: string): Promise<void> {
    const db = await getDatabase();
    const now = new Date();

    await db.request()
      .input('notificationId', notificationId)
      .input('readAt', now)
      .query(`
        UPDATE GradeNotifications 
        SET isRead = 1, readAt = @readAt
        WHERE id = @notificationId
      `);
  }

  /**
   * Mark all notifications as read for user
   */
  static async markAllAsRead(userId: string): Promise<void> {
    const db = await getDatabase();
    const now = new Date();

    await db.request()
      .input('userId', userId)
      .input('readAt', now)
      .query(`
        UPDATE GradeNotifications 
        SET isRead = 1, readAt = @readAt
        WHERE userId = @userId AND isRead = 0
      `);
  }

  /**
   * Get unread notifications for user
   */
  static async getUnreadNotifications(userId: string): Promise<GradeNotification[]> {
    const db = await getDatabase();

    const result = await db.request()
      .input('userId', userId)
      .query(`
        SELECT * FROM GradeNotifications 
        WHERE userId = @userId AND isRead = 0
        ORDER BY triggeredAt DESC
        LIMIT 50
      `);

    return result.recordset;
  }

  /**
   * Get recent notifications for user
   */
  static async getRecentNotifications(userId: string, limit: number = 20): Promise<GradeNotification[]> {
    const db = await getDatabase();

    const result = await db.request()
      .input('userId', userId)
      .input('limit', limit)
      .query(`
        SELECT TOP (@limit) * FROM GradeNotifications 
        WHERE userId = @userId
        ORDER BY triggeredAt DESC
      `);

    return result.recordset;
  }

  /**
   * Check if notification of type already exists for course
   */
  static async notificationExists(
    userId: string,
    courseId: string,
    notificationType: string
  ): Promise<boolean> {
    const db = await getDatabase();

    const result = await db.request()
      .input('userId', userId)
      .input('courseId', courseId)
      .input('notificationType', notificationType)
      .input('since', new Date(Date.now() - 24 * 60 * 60 * 1000)) // Last 24 hours
      .query(`
        SELECT COUNT(*) as count FROM GradeNotifications 
        WHERE userId = @userId AND courseId = @courseId AND notificationType = @notificationType AND triggeredAt > @since
      `);

    return result.recordset[0]?.count > 0;
  }
}
