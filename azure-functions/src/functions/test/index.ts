import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';

async function testHandler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  context.log('Test function called');
  
  return {
    status: 200,
    jsonBody: {
      success: true,
      message: 'Azure Functions is working!',
      timestamp: new Date().toISOString()
    }
  };
}

app.http('test', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: testHandler,
  route: 'test'
});
