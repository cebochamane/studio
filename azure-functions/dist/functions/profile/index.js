"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const functions_1 = require("@azure/functions");
const auth_1 = require("@shared/auth");
const errors_1 = require("@shared/errors");
const db_1 = require("@shared/db");
async function profileHandler(request, context) {
    errors_1.Logger.info(context, `profile - ${request.method}`);
    try {
        const auth = (0, auth_1.authenticateRequest)(request);
        const userId = auth.userId;
        if (request.method === 'GET') {
            const user = await (0, db_1.queryOneDb)('SELECT id, email, firstName, lastName, studyField, studyYear, studyChallenge, educationLevel, school, gradeLevel, institutionName, degreeProgramme FROM Users WHERE id = @id', { id: userId });
            return { status: 200, jsonBody: { success: true, data: user } };
        }
        if (request.method !== 'PUT') {
            throw new errors_1.ValidationError('Unsupported method');
        }
        const body = (await request.json());
        const now = new Date().toISOString();
        await (0, db_1.executeDb)(`UPDATE Users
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
       WHERE id = @id`, {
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
        });
        const updated = await (0, db_1.queryOneDb)('SELECT id, email, firstName, lastName, studyField, studyYear, studyChallenge, educationLevel, school, gradeLevel, institutionName, degreeProgramme FROM Users WHERE id = @id', { id: userId });
        return { status: 200, jsonBody: { success: true, data: updated } };
    }
    catch (error) {
        errors_1.Logger.error(context, 'profile failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
functions_1.app.http('profile', {
    methods: ['GET', 'PUT'],
    authLevel: 'anonymous',
    handler: profileHandler,
    route: 'profile'
});
//# sourceMappingURL=index.js.map