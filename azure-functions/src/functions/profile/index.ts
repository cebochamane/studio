import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { authenticateRequest } from '@shared/auth';
import { Logger, handleError, ValidationError } from '@shared/errors';
import { executeDb, queryOneDb } from '@shared/db';

interface ProfileUpdateRequest {
  firstName?: string;
  lastName?: string;
  studyField?: string;
  studyYear?: string;
  studyChallenge?: string;
  educationLevel?: string;
  institutionName?: string;
  gradeLevel?: number;
  degreeProgramme?: string;
}

async function profileHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, `profile - ${request.method}`);

  try {
    const auth = authenticateRequest(request);
    const userId = auth.userId;

    if (request.method === 'GET') {
      const user = await queryOneDb(
        'SELECT id, email, firstName, lastName, studyField, studyYear, studyChallenge, educationLevel, school, gradeLevel, institutionName, degreeProgramme FROM Users WHERE id = @id',
        { id: userId }
      );
      return { status: 200, jsonBody: { success: true, data: user } };
    }

    if (request.method !== 'PUT') {
      throw new ValidationError('Unsupported method');
    }

    const body = (await request.json()) as ProfileUpdateRequest;
    const now = new Date().toISOString();

    await executeDb(
      `UPDATE Users
       SET firstName = COALESCE(@firstName, firstName),
           lastName = COALESCE(@lastName, lastName),
           studyField = COALESCE(@studyField, studyField),
           studyYear = COALESCE(@studyYear, studyYear),
           studyChallenge = COALESCE(@studyChallenge, studyChallenge),
           educationLevel = COALESCE(@educationLevel, educationLevel),
           institutionName = COALESCE(@institutionName, institutionName),
           gradeLevel = COALESCE(@gradeLevel, gradeLevel),
           degreeProgramme = COALESCE(@degreeProgramme, degreeProgramme),
           updatedAt = @updatedAt
       WHERE id = @id`,
      {
        id: userId,
        firstName: body.firstName || null,
        lastName: body.lastName || null,
        studyField: body.studyField || null,
        studyYear: body.studyYear || null,
        studyChallenge: body.studyChallenge || null,
        educationLevel: body.educationLevel || null,
        institutionName: body.institutionName || null,
        gradeLevel: body.gradeLevel ?? null,
        degreeProgramme: body.degreeProgramme || null,
        updatedAt: now
      }
    );

    const updated = await queryOneDb(
      'SELECT id, email, firstName, lastName, studyField, studyYear, studyChallenge, educationLevel, school, gradeLevel, institutionName, degreeProgramme FROM Users WHERE id = @id',
      { id: userId }
    );

    return { status: 200, jsonBody: { success: true, data: updated } };
  } catch (error) {
    Logger.error(context, 'profile failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('profile', {
  methods: ['GET', 'PUT'],
  authLevel: 'anonymous',
  handler: profileHandler,
  route: 'profile'
});
