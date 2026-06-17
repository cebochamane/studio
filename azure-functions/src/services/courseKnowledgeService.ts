// Course Knowledge Service — unified course knowledge base
// Aggregates content from Sources, Lectures, and CourseOutlines,
// chunks it, and stores in CourseKnowledgeChunks for AI generation.

import { queryDb, queryOneDb, executeDb } from '@shared/db';
import { chunkText } from '@shared/chunking';
import { v4 as uuidv4 } from 'uuid';

const MAX_CONTEXT_CHARS = 8000;

interface KnowledgeChunk {
  id: string;
  courseId: string;
  userId: string;
  sourceId: string | null;
  chunkIndex: number;
  chunkText: string;
  topic: string | null;
  sourceType: string | null;
  createdAt: string;
}

interface SourceContent {
  id: string;
  title: string;
  content: string | null;
  transcript: string | null;
  sourceType: string;
}

interface LectureContent {
  id: string;
  title: string;
  transcript: string | null;
  summary: string | null;
  course: string;
}

interface OutlineContent {
  id: string;
  parsedJson: string | null;
  sourceFileName: string | null;
}

export class CourseKnowledgeService {
  /**
   * Build knowledge base for a course by aggregating all content sources.
   * Skips if chunks already exist unless force=true.
   */
  static async buildKnowledgeBase(
    userId: string,
    courseId: string,
    force: boolean = false
  ): Promise<{ chunksCreated: number }> {
    // Check if chunks already exist
    if (!force) {
      const existing = await queryOneDb<{ cnt: number }>(
        'SELECT COUNT(*) as cnt FROM CourseKnowledgeChunks WHERE courseId = @courseId AND userId = @userId',
        { courseId, userId }
      );
      if (existing && existing.cnt > 0) {
        return { chunksCreated: existing.cnt };
      }
    }

    // If force, clear existing chunks
    if (force) {
      await executeDb(
        'DELETE FROM CourseKnowledgeChunks WHERE courseId = @courseId AND userId = @userId',
        { courseId, userId }
      );
    }

    // Aggregate content from all sources
    const allContent = await this.aggregateContent(userId, courseId);
    if (!allContent) {
      return { chunksCreated: 0 };
    }

    // Chunk and store
    const now = new Date().toISOString();
    let chunksCreated = 0;

    for (const source of allContent) {
      const text = source.text;
      if (!text || text.length < 50) continue;

      const chunks = chunkText(text, 800, 120);

      for (const chunk of chunks) {
        const id = uuidv4();
        await executeDb(
          `INSERT INTO CourseKnowledgeChunks (id, courseId, userId, sourceId, chunkIndex, chunkText, topic, sourceType, createdAt)
           VALUES (@id, @courseId, @userId, @sourceId, @chunkIndex, @chunkText, @topic, @sourceType, @createdAt)`,
          {
            id,
            courseId,
            userId,
            sourceId: source.sourceId,
            chunkIndex: chunk.index,
            chunkText: chunk.text,
            topic: null,
            sourceType: source.sourceType,
            createdAt: now,
          }
        );
        chunksCreated++;
      }
    }

    return { chunksCreated };
  }

  /**
   * Get aggregated knowledge text for a course (capped for AI context window).
   */
  static async getKnowledgeForCourse(
    userId: string,
    courseId: string
  ): Promise<string> {
    const chunks = await queryDb<KnowledgeChunk>(
      `SELECT chunkText FROM CourseKnowledgeChunks
       WHERE courseId = @courseId AND userId = @userId
       ORDER BY chunkIndex ASC`,
      { courseId, userId }
    );

    if (!chunks.length) {
      // Try building on-the-fly
      await this.buildKnowledgeBase(userId, courseId);
      const rebuilt = await queryDb<KnowledgeChunk>(
        `SELECT chunkText FROM CourseKnowledgeChunks
         WHERE courseId = @courseId AND userId = @userId
         ORDER BY chunkIndex ASC`,
        { courseId, userId }
      );
      return this.joinChunks(rebuilt.map(c => c.chunkText));
    }

    return this.joinChunks(chunks.map(c => c.chunkText));
  }

  /**
   * Get topics extracted from course content (from outline or chunk analysis).
   */
  static async getTopics(
    userId: string,
    courseId: string
  ): Promise<string[]> {
    // Try to extract from CourseOutlines parsedJson first
    const outline = await queryOneDb<OutlineContent>(
      `SELECT parsedJson, sourceFileName FROM CourseOutlines WHERE courseId = @courseId`,
      { courseId }
    );

    if (outline?.parsedJson) {
      try {
        const parsed = JSON.parse(outline.parsedJson);
        if (parsed.assessments && Array.isArray(parsed.assessments)) {
          return parsed.assessments.map((a: any) => a.name).filter(Boolean);
        }
        if (parsed.topics && Array.isArray(parsed.topics)) {
          return parsed.topics;
        }
      } catch {
        // Invalid JSON — fall through
      }
    }

    // Fallback: extract unique "topics" from chunk text by finding repeated key phrases
    const chunks = await queryDb<KnowledgeChunk>(
      `SELECT chunkText FROM CourseKnowledgeChunks
       WHERE courseId = @courseId AND userId = @userId
       ORDER BY chunkIndex ASC`,
      { courseId, userId }
    );

    if (!chunks.length) return [];

    // Simple heuristic: extract capitalized phrases that appear in multiple chunks
    const phraseCount = new Map<string, number>();
    for (const chunk of chunks) {
      const matches = chunk.chunkText.match(/\b[A-Z][a-z]{2,}(?:\s+[A-Z][a-z]+)*\b/g) || [];
      const seen = new Set<string>();
      for (const phrase of matches) {
        if (phrase.length > 3 && phrase.length < 50 && !seen.has(phrase.toLowerCase())) {
          seen.add(phrase.toLowerCase());
          phraseCount.set(phrase, (phraseCount.get(phrase) || 0) + 1);
        }
      }
    }

    return Array.from(phraseCount.entries())
      .filter(([, count]) => count >= 2)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([phrase]) => phrase);
  }

  /**
   * Check if knowledge base has been built for a course.
   */
  static async hasKnowledgeBase(userId: string, courseId: string): Promise<boolean> {
    const existing = await queryOneDb<{ cnt: number }>(
      'SELECT COUNT(*) as cnt FROM CourseKnowledgeChunks WHERE courseId = @courseId AND userId = @userId',
      { courseId, userId }
    );
    return (existing?.cnt || 0) > 0;
  }

  // ── Private helpers ──────────────────────────────────────────────

  private static joinChunks(chunks: string[]): string {
    let combined = '';
    for (const chunk of chunks) {
      if (combined.length + chunk.length > MAX_CONTEXT_CHARS) break;
      combined += (combined ? '\n\n' : '') + chunk;
    }
    return combined;
  }

  private static async aggregateContent(
    userId: string,
    courseId: string
  ): Promise<Array<{ text: string; sourceId: string; sourceType: string }> | null> {
    const results: Array<{ text: string; sourceId: string; sourceType: string }> = [];

    // 1. Get Lectures linked to this course
    const lectures = await queryDb<LectureContent>(
      `SELECT id, title, transcript, summary, course FROM Lectures
       WHERE userId = @userId AND course = @courseId`,
      { userId, courseId }
    );

    for (const lec of lectures) {
      const text = lec.transcript || lec.summary || '';
      if (text.length > 50) {
        results.push({ text, sourceId: lec.id, sourceType: 'lecture' });
      }
    }

    // 2. Get Sources — match by checking if source title contains course code/name
    // Since Sources don't have a courseId column, we match by course name in title
    const course = await queryOneDb<{ name: string; code: string | null }>(
      'SELECT name, code FROM Courses WHERE id = @courseId AND userId = @userId',
      { courseId, userId }
    );

    if (course) {
      const sources = await queryDb<SourceContent>(
        `SELECT id, title, content, transcript, sourceType FROM Sources WHERE userId = @userId`,
        { userId }
      );

      for (const src of sources) {
        // Match source to course by checking if course name/code appears in source title
        const titleLower = src.title.toLowerCase();
        const nameMatch = course.name && titleLower.includes(course.name.toLowerCase());
        const codeMatch = course.code && titleLower.includes(course.code.toLowerCase());

        if (nameMatch || codeMatch || sources.length <= 3) {
          // Include if matched or if user has few sources (likely all related)
          const text = src.content || src.transcript || '';
          if (text.length > 50) {
            results.push({ text, sourceId: src.id, sourceType: src.sourceType });
          }
        }
      }
    }

    // 3. Get CourseOutlines parsed content
    const outline = await queryOneDb<OutlineContent>(
      `SELECT parsedJson, sourceFileName FROM CourseOutlines WHERE courseId = @courseId`,
      { courseId }
    );

    if (outline?.parsedJson) {
      try {
        const parsed = JSON.parse(outline.parsedJson);
        const outlineText = JSON.stringify(parsed, null, 2);
        if (outlineText.length > 50) {
          results.push({
            text: outlineText,
            sourceId: outline.sourceFileName || courseId,
            sourceType: 'course_outline',
          });
        }
      } catch {
        // Invalid JSON — skip
      }
    }

    return results.length > 0 ? results : null;
  }
}
