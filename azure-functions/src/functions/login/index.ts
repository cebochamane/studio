import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { Pool } from '@azure/data-tables';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import Joi from 'joi';

// Database connection
const pool = new Pool(process.env.AZURE_SQL_CONNECTION_STRING);

// Validation schema
const loginSchema = Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().required()
});

/**
 * User Login Function
 * POST /api/login
 */
export async function login(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    context.log('Login function processed request');

    try {
        const reqBody = await request.json();
        
        // Validate input
        const { error, value } = loginSchema.validate(reqBody);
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

        const { email, password } = value;

        // Find user
        const userResult = await pool.execute(`
            SELECT id, email, passwordHash, firstName, lastName, isActive, b2cObjectId
            FROM Users 
            WHERE email = @email AND isActive = 1
        `, { email });

        if (userResult.recordset.length === 0) {
            return {
                status: 401,
                jsonBody: {
                    success: false,
                    error: 'Invalid email or password'
                }
            };
        }

        const user = userResult.recordset[0];

        // Verify password
        const passwordMatch = await bcrypt.compare(password, user.passwordHash);
        if (!passwordMatch) {
            return {
                status: 401,
                jsonBody: {
                    success: false,
                    error: 'Invalid email or password'
                }
            };
        }

        // Generate JWT token
        const token = jwt.sign(
            { 
                userId: user.id, 
                email: user.email,
                firstName: user.firstName,
                lastName: user.lastName,
                b2cObjectId: user.b2cObjectId
            },
            process.env.JWT_SECRET!,
            { expiresIn: '7d' }
        );

        // Update last login
        await pool.execute(`
            UPDATE Users SET updatedAt = GETDATE() WHERE id = @id
        `, { id: user.id });

        return {
            status: 200,
            jsonBody: {
                success: true,
                message: 'Login successful',
                data: {
                    token,
                    user: {
                        id: user.id,
                        email: user.email,
                        firstName: user.firstName,
                        lastName: user.lastName,
                        b2cObjectId: user.b2cObjectId
                    }
                }
            }
        };

    } catch (error: any) {
        context.log('Error in login function:', error);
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

app.http('login', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: login
});
