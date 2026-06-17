// AI Engine Grade Compute Client
// Azure Functions remains system-of-record; AI Engine provides compute-only services.

import { envConfig } from '../shared/env';
import { generateDelegationToken } from '../shared/auth';

export interface ComputeCoursePayload {
  id: string;
  module_name?: string;
  target_grade?: number;
  semester?: string;
  credits?: number;
  lecturer_name?: string;
}

export interface ComputeAssessmentPayload {
  id: string;
  name?: string;
  assessment_type?: string;
  weighting: number;
  due_date?: string;
}

export interface ComputeMarkPayload {
  assessment_id: string;
  score: number;
  out_of: number;
  entered_at?: string;
}

export interface ComputeRequestPayload {
  course: ComputeCoursePayload;
  assessments: ComputeAssessmentPayload[];
  marks: ComputeMarkPayload[];
  expected_future_score?: number;
}

export class GradeAiEngineClient {
  private static failureCount = 0;
  private static lastFailureAt: number | null = null;
  private static openUntil: number | null = null;
  private static failureThreshold = 3;
  private static openMs = 60 * 1000; // 1 minute

  private static getBaseUrl(): string | null {
    try {
      return envConfig.getOptional('aiEngineBaseUrl') || null;
    } catch {
      return process.env.AI_ENGINE_BASE_URL || null;
    }
  }

  static isConfigured(): boolean {
    return !!this.getBaseUrl();
  }

  private static async post<T>(path: string, payload: unknown, authorization?: string, forwardedUser?: string, correlationId?: string): Promise<T> {
    const baseUrl = this.getBaseUrl();
    if (!baseUrl) {
      throw new Error('AI Engine base URL is not configured');
    }

    // circuit breaker
    const now = Date.now();
    if (this.openUntil && now < this.openUntil) {
      throw new Error('AI Engine circuit open');
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };
    if (authorization) {
      headers.Authorization = authorization;
    }

    // include service token for internal auth
    const serviceToken = envConfig.getOptional('aiEngineServiceToken') || process.env.AI_ENGINE_SERVICE_TOKEN;
    if (serviceToken) {
      headers['X-Service-Token'] = serviceToken;
    }
    if (forwardedUser) {
      // Generate a signed delegation token instead of trusting a raw header value
      headers['X-Delegated-User-Token'] = generateDelegationToken(forwardedUser, '');
    }
    headers['X-Correlation-ID'] = correlationId || headers['X-Correlation-ID'] || (process.env.CORRELATION_ID || '');

    const start = Date.now();
    const maxAttempts = 2;
    let attempt = 0;
    let lastErr: any = null;

    while (attempt < maxAttempts) {
      try {
        attempt += 1;
        const resp = await fetch(`${baseUrl}${path}`, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload)
        });
        const latency = Date.now() - start;
        console.log(JSON.stringify({ event: 'ai_request', path, correlationId, forwardedUser, attempt, latency, status: resp.status }));

        if (!resp.ok) {
          const body = await resp.text().catch(() => '');
          lastErr = new Error(`AI Engine request failed: ${resp.status} ${body}`);
          // record failure
          this.failureCount += 1;
          this.lastFailureAt = Date.now();
          if (this.failureCount >= this.failureThreshold) {
            this.openUntil = Date.now() + this.openMs;
            console.error(JSON.stringify({ event: 'ai_circuit_open', open_until: this.openUntil }));
          }
          if (attempt < maxAttempts) {
            await new Promise(r => setTimeout(r, 100 * attempt));
            continue;
          }
          throw lastErr;
        }

        // success: reset failure counter
        this.failureCount = 0;
        this.lastFailureAt = null;
        this.openUntil = null;

        const json = await resp.json();
        console.log(JSON.stringify({ event: 'ai_response', path, correlationId, forwardedUser, latency }));
        return json as T;
      } catch (err) {
        lastErr = err;
        console.error(JSON.stringify({ event: 'ai_request_error', path, correlationId, forwardedUser, attempt, error: String(err) }));
        if (attempt >= maxAttempts) throw lastErr;
      }
    }
    throw lastErr || new Error('AI request failed');
  }

  static forecast(payload: ComputeRequestPayload, authorization?: string, forwardedUser?: string, correlationId?: string) {
    return this.post('/api/grades/forecast', payload, authorization, forwardedUser, correlationId);
  }

  static advice(payload: ComputeRequestPayload, authorization?: string, forwardedUser?: string, correlationId?: string) {
    return this.post('/api/grades/advice', payload, authorization, forwardedUser, correlationId);
  }

  static risk(payload: ComputeRequestPayload, authorization?: string, forwardedUser?: string, correlationId?: string) {
    return this.post('/api/grades/risk', payload, authorization, forwardedUser, correlationId);
  }

  static parseOutline(payload: {
    module_name: string;
    text: string;
    semester?: string;
    credits?: number;
    lecturer_name?: string;
    target_grade?: number;
  }, authorization?: string, forwardedUser?: string, correlationId?: string) {
    return this.post('/api/grades/parse-outline', payload, authorization, forwardedUser, correlationId);
  }

  static toComputePayload(course: any, assessments: any[], marks: any[]): ComputeRequestPayload {
    return {
      course: {
        id: String(course.id),
        module_name: course.name,
        target_grade: this.toNumericGrade(course.targetGrade),
        semester: course.semester,
        credits: course.credits,
        lecturer_name: course.lecturerName
      },
      assessments: assessments.map((a) => ({
        id: String(a.id),
        name: a.name,
        assessment_type: a.assessmentType,
        weighting: Number(a.weight || 0),
        due_date: a.dueDate ? new Date(a.dueDate).toISOString() : undefined
      })),
      marks: marks.map((m) => ({
        assessment_id: String(m.assessmentId),
        score: Number(m.marksPercentage ?? m.marksObtained ?? 0),
        out_of: Number(m.marksPercentage !== undefined ? 100 : (m.totalMarks || 100)),
        entered_at: m.updatedAt ? new Date(m.updatedAt).toISOString() : undefined
      }))
    };
  }

  private static toNumericGrade(value?: string): number | undefined {
    if (!value) {
      return undefined;
    }
    const map: Record<string, number> = {
      'A+': 95,
      'A': 90,
      'B+': 85,
      'B': 80,
      'C+': 75,
      'C': 70,
      'D+': 65,
      'D': 60,
      'E': 40,
      'F': 0
    };
    return map[value.toUpperCase()];
  }
}
