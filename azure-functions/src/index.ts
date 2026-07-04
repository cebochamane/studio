// Main entry point for Azure Functions
// Import all function modules to ensure they are registered

// Import authentication functions
import './functions/login';
import './functions/signup';
import './functions/logout';

// Import OAuth functions
import './functions/oauth';

// Import profile and user management
import './functions/profile';
import './functions/changePassword';
import './functions/passwordReset';
import './functions/emailVerification';

// Import 2FA functions
import './functions/twofa/status';
import './functions/twofa/enable';
import './functions/twofa/disable';
import './functions/twofa/verify';
import './functions/twofa/loginVerify';

// Import content management functions
import './functions/uploadLecture';
import './functions/deleteLecture';
import './functions/getLectures';
import './functions/processLectureQueue';

// Import notes functions
import './functions/notes';

// Import sources functions
import './functions/sources';

// Import flashcards functions
import './functions/flashcards';
import './functions/flashcards/generate';
import './functions/flashcards/generateAi';
import './functions/flashcards/analytics';

// Import podcasts functions
import './functions/podcastsList';
import './functions/managePodcasts';
import './functions/podcastGenerate';
import './functions/podcastFromDocs';
import './functions/processPodcastQueue';

// Import chat functions
import './functions/chatConversations';
import './functions/chatMessages';
import './functions/chatSend';

// Import quiz functions
import './functions/quiz';

// Import mock exam generation
import './functions/mockExamGenerate';

// Import grade intelligence functions
import './functions/grade/course';
import './functions/grade/assessment';
import './functions/grade/mark';
import './functions/grade/calculate';
import './functions/grade/uploadOutline';
import './functions/grade/perception';
import './functions/grade/recommendations';
import './functions/gradeCourses';
import './functions/sharedCourseOutlines';

// Import APS intelligence functions
import './functions/aps';

// Import gamification functions
import './functions/manageGamification';

// Import persistence functions
import './functions/persistence';

// Import linked accounts functions
import './functions/linkedAccounts';

// Import university email functions
import './functions/universityEmailLogin';
import './functions/verifyUniversityEmail';

// Import OAuth link functions
import './functions/oauthLink/initiate';

// Import test function
import './functions/test';

// Import health check
import './functions/health';

// Import types
import './functions/types';
