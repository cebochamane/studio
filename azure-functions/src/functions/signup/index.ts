import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { Pool } from '@azure/data-tables';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import Joi from 'joi';

// Database connection
const pool = new Pool(process.env.AZURE_SQL_CONNECTION_STRING);

// Validation schema
const signupSchema = Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().min(8).required(),
    firstName: Joi.string().min(2).max(100).required(),
    lastName: Joi.string().min(2).max(100).required(),
    school: Joi.string().max(200).optional(),
    gradeLevel: Joi.number().integer().min(8).max(12).optional(),
    dateOfBirth: Joi.date().optional()
});

/**
 * User Registration Function
 * POST /api/signup
 */
export async function signup(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    context.log('Signup function processed request');

    try {
        const reqBody = await request.json();
        
        // Validate input
        const { error, value } = signupSchema.validate(reqBody);
        if (error) {
            return {
                status: 400,
                jsonBody: {
                    success: false,
                    error: 'Validation failed',
                    details: error.details
                }
            };
        }

        const { email, password, firstName, lastName, school, gradeLevel, dateOfBirth } = value;

        // Check if user already exists
        const existingUser = await pool.execute(`
            SELECT id FROM Users WHERE email = @email
        `, { email });

        if (existingUser.recordset.length > 0) {
            return {
                status: 409,
                jsonBody: {
                    success: false,
                    error: 'User already exists with this email'
                }
            };
        }

        // Hash password
        const passwordHash = await bcrypt.hash(password, 12);
        const userId = uuidv4();

        // Create user
        await pool.execute(`
            INSERT INTO Users (id, email, passwordHash, firstName, lastName, school, gradeLevel, dateOfBirth)
            VALUES (@id, @email, @passwordHash, @firstName, @lastName, @school, @gradeLevel, @dateOfBirth)
        `, {
            id: userId,
            email,
            passwordHash,
            firstName,
            lastName,
            school: school || null,
            gradeLevel: gradeLevel || null,
            dateOfBirth: dateOfBirth || null
        });

        // Initialize user progress and points
        await pool.execute(`
            INSERT INTO StudyStreaks (id, userId, currentStreak, longestStreak)
            VALUES (@id, @userId, 0, 0)
        `, { id: uuidv4(), userId });

        return {
            status: 201,
            jsonBody: {
                success: true,
                message: 'User registered successfully',
                data: {
                    userId,
                    email,
                    firstName,
                    lastName
                }
            }
        };

    } catch (error: any) {
        context.log('Error in signup function:', error);
        return {
            status: 500,
            jsonBody: {
                success: false,
                error: 'Internal server error',
                message: error.message
            }
        };
    }
};

app.http('signup', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: signup
});
