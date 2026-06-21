# Uhambo Codebase Audit Report

> **Date:** June 17, 2026  
> **Auditor:** Staff Software Engineer  
> **Version:** 1.0.0

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [Frontend Structure](#2-frontend-structure)
3. [Backend Structure](#3-backend-structure)
4. [AI Integrations](#4-ai-integrations)
5. [Storage Integrations](#5-storage-integrations)
6. [Authentication Flow](#6-authentication-flow)
7. [Database Layer](#7-database-layer)
8. [Environment Variables](#8-environment-variables)
9. [Missing Production Components](#9-missing-production-components)
10. [Technical Debt](#10-technical-debt)
11. [Security Issues](#11-security-issues)
12. [Deployment Readiness](#12-deployment-readiness)

---

## 1. Architecture Overview

### System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                            FRONTEND                                  │
│  React 18 + TypeScript + Vite + TailwindCSS + shadcn/ui             │
│  TanStack React Query + React Router v6 + Auth Context              │
│                                                                      │
│  Pages: Login, Signup, Dashboard, StudyWorkspace, Chat,             │
│         Flashcards, Quiz, PodcastStudio, Sources, Notes,            │
│         MockTests, Leagues, Grades, Profile, Settings               │
└─────────────────┬───────────────────────────────────────────┬───────┘
                  │ HTTP (port 80/3000)                         │
                  ▼                                             ▼
┌─────────────────┴──────────────────────┐  ┌──────────────────┴─────────┐
│      AZURE FUNCTIONS BACKEND            │  │     AI ENGINE (FastAPI)    │
│  Node.js + TypeScript + mssql           │  │  Python + SurrealDB + TTS  │
│                                          │  │                           │
│  Auth: JWT + OAuth + 2FA + Univ Email  │  │  /api/podcasts             │
│  Routes: /api/login, signup, profile    │  │  /api/chat                 │
│  /api/lectures, flashcards, quiz        │  │  /api/search               │
│  /api/chat, podcasts, grades, notes     │  │  /api/transform            │
│  /api/aps, gamification, persistence    │  │  /api/grades               │
│  /api/health                            │  │  /api/health               │
└─────────────────┬──────────────────────┘  └──────────────────┬─────────┘
                  │                                             │
                  ▼                                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        AZURE SERVICES                                │
│                                                                      │
│  ┌──────────────┐  ┌──────────────────┐  ┌──────────────────────┐   │
│  │ Azure SQL DB  │  │ Azure Blob Storage│  │ Azure OpenAI Service │   │
│  │ (mssql)      │  │ (files/podcasts)  │  │ (GPT-4, Embeddings) │   │
│  └──────────────┘  └──────────────────┘  └──────────────────────┘   │
│                                                                      │
│  ┌──────────────┐  ┌──────────────────┐  ┌──────────────────────┐   │
│  │ Azure Speech │  │ Azure Search     │  │ Azurite (local)      │   │
│  │ (TTS/STT)    │  │ (vector search)  │  │ (storage emulator)   │   │
│  └──────────────┘  └──────────────────┘  └──────────────────────┘   │
│                                                                      │
│  ┌──────────────────────────────────────────────────────────────┐    │
│  │  SurrealDB (vector DB, separate from Azure SQL)              │    │
│  └──────────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────────┘
```

### Key Traits
- **Monorepo** with three main components: Frontend (Vite+React), Backend (Azure Functions), AI Engine (FastAPI)
- **Two databases**: Azure SQL (relational) and SurrealDB (vector/search)
- **Containerized**: Docker Compose for local dev with 6 services
- **Frontend → Backend** communication is direct HTTP; Frontend → AI Engine is proxied through Backend
- **Authentication**: JWT-based with sessionStorage token storage

---

## 2. Frontend Structure

### Directory Layout
```
src/
├── App.tsx                    # Root with Router, Providers
├── main.tsx                   # Entry point
├── components/                # Shared components
│   └── ui/                    # shadcn/ui primitives (56 files)
│       ├── button.tsx, card.tsx, dialog.tsx, etc.
│       └── Navbar.tsx, LoadingSplash.tsx, Logo.tsx
├── contexts/                  # React contexts
│   ├── AuthContext.tsx         # Auth state, login/signup/logout
│   └── GameContext.tsx         # Gamification state
├── features/                  # Feature modules
│   ├── aps/                   # APS (Admission Point Score) tracker
│   ├── chat/                  # AI Chat page
│   ├── dashboard/             # Dashboard feed widgets
│   ├── flashcards/            # Flashcards with Leitner system
│   ├── gamification/          # Leaderboard, XP calculator
│   ├── grades/                # Grade intelligence, course management
│   ├── leagues/               # Province leagues, rivalries
│   ├── mock-tests/            # AI mock exam generation
│   ├── notes/                 # Study notes
│   ├── persistence/           # Persistence API
│   ├── podcasts/              # AI podcast generation
│   ├── quiz/                  # Quiz generation
│   └── sources/               # Study sources
├── hooks/                     # Custom hooks
│   ├── use-mobile.tsx, use-toast.ts
│   ├── useLectures.ts, useRecorder.ts, useTimer.ts
├── lib/                       # Utilities
│   ├── api.ts                 # Core HTTP client with auth token mgmt
│   ├── utils.ts               # cn() helper
│   └── validation.ts          # Zod schemas
├── pages/                     # Route pages
│   ├── Login.tsx, Signup.tsx, Dashboard.tsx
│   ├── Index.tsx, Account.tsx, Settings.tsx
│   ├── Onboarding.tsx, NotFound.tsx
│   ├── OAuthCallback.tsx, VerifyEmail.tsx
│   └── ForgotPassword.tsx, ResetPassword.tsx
├── test/                      # Test setup
│   ├── example.test.ts
│   └── setup.ts
└── types/                     # Type definitions
    └── grade.ts
```

### Key Frontend Observations

| Item | Status | Notes |
|------|--------|-------|
| **State Management** | React Context + TanStack Query | No Redux, no Zustand. `AuthContext` and `GameContext` handle auth/game state. |
| **Token Storage** | `sessionStorage` | JWT stored in sessionStorage per the comment in `api.ts:17-24`. Acknowledged security gap. |
| **Routing** | React Router v6 | Protected routes, onboarding guard, OAuth callback |
| **UI Framework** | shadcn/ui + TailwindCSS | 56 Radix-based UI components |
| **API Client** | Custom `apiRequest()` | 30s timeout, Bearer token, AbortController, non-JSON handling |
| **Testing** | Vitest + Playwright | Minimal test files (`example.test.ts`, `Login.test.tsx`, `Signup.test.tsx`) |

---

## 3. Backend Structure

### Directory Layout
```
azure-functions/
├── src/
│   ├── index.ts                 # Function registration entry point
│   ├── functions/               # Azure Functions handlers (34 endpoints)
│   │   ├── auth/                # JWT auth middleware
│   │   ├── login/               # POST /api/login
│   │   ├── signup/              # POST /api/signup
│   │   ├── profile/             # GET/PUT /api/profile
│   │   ├── flashcards/          # CRUD + AI generation
│   │   ├── quiz/                # CRUD + AI generation
│   │   ├── chatConversations/   # Chat history
│   │   ├── chatMessages/        # Chat messages CRUD
│   │   ├── chatSend/            # AI chat with source grounding
│   │   ├── aps/                 # APS calculation
│   │   ├── grade/               # Course/assessment/mark/perception
│   │   ├── gamification/        # XP/badges/streaks
│   │   ├── oauth/               # Google OAuth
│   │   ├── twofa/               # 2FA enable/disable/verify
│   │   ├── podcastGenerate/     # AI podcast generation
│   │   ├── mockExamGenerate/    # AI mock exam generation
│   │   ├── uploadLecture/       # File upload to blob
│   │   └── processLectureQueue/ # Queue-triggered processing
│   ├── services/                # Business logic
│   │   ├── apsCalculationEngine.ts
│   │   ├── contentRecommender.ts
│   │   ├── courseKnowledgeService.ts
│   │   ├── flashcardAiService.ts
│   │   ├── gradeAiEngineClient.ts
│   │   ├── mockExamAiService.ts
│   │   ├── perceptionEngine.ts
│   │   ├── quizAiService.ts
│   │   └── riskDetectionService.ts
│   ├── shared/                  # Shared utilities
│   │   ├── ai.ts                # Azure OpenAI client (ALL AI calls)
│   │   ├── auth.ts              # JWT verify, delegation tokens
│   │   ├── blob.ts              # Blob storage upload/download/delete
│   │   ├── db.ts                # MSSQL pool + query helpers
│   │   ├── email.ts             # Email sending
│   │   ├── env.ts               # Environment config validation
│   │   ├── errors.ts            # Error classes + error handler
│   │   ├── fieldEncryption.ts   # Column-level encryption
│   │   ├── health.ts            # Health check logic
│   │   ├── monitoring.ts        # Sentry integration
│   │   ├── queue.ts             # Storage queue
│   │   ├── rateLimiter.ts       # In-memory rate limiting
│   │   ├── requestLogger.ts     # Request logging
│   │   ├── retry.ts             # Retry with backoff
│   │   ├── search.ts            # Azure Search
│   │   ├── speech.ts            # Azure Speech TTS
│   │   ├── timeout.ts           # DB query timeout
│   │   ├── tokenManager.ts      # Refresh token logic
│   │   ├── tts.ts               # TTS abstraction
│   │   ├── twofa.ts             # 2FA (speakeasy)
│   │   ├── types.ts             # Shared types
│   │   └── validation.ts        # Validation helpers
│   ├── database/
│   │   ├── schema.sql           # Full database schema (449 lines)
│   │   └── migration-001-initial-schema.sql
│   └── types/
│       ├── azure-functions.d.ts
│       └── grade.ts
├── migrations/                  # DB migrations
├── tests/                       # Backend tests
├── host.json                    # Azure Functions host config
└── package.json                 # Dependencies
```

### Backend Observations

| Item | Status | Notes |
|------|--------|-------|
| **Runtime** | Node.js 20.x via Azure Functions v4 | TypeScript compiled to JS |
| **Auth Level** | All endpoints `authLevel: 'anonymous'` | Auth is done via JWT verification in handlers, not Azure Functions built-in auth |
| **Rate Limiting** | In-memory `Map<string, RateLimitEntry>` | Not distributed; resets on restart. Good for warm-up but not scaled |
| **Error Handling** | Centralized `handleError()` | Consistent error response format |
| **Monitoring** | Sentry via `@sentry/node` | Initialized in login handler |
| **Retries** | `withRetry()` wrapper | Exponential backoff for transient DB failures |
| **Delegation** | `generateDelegationToken()` | 5-min JWT for frontend→Backend→AI Engine forwarding |

---

## 4. AI Integrations

### Current AI Architecture

All AI calls go through **Azure OpenAI** via the `@azure/openai` SDK:

```
Frontend (React)
    ↓ HTTP /api/quiz, /api/flashcards, etc.
Azure Functions Backend
    ↓
services/quizAiService.ts ──→ shared/ai.ts:generateCourseQuiz()
services/flashcardAiService.ts ──→ shared/ai.ts:generateCourseFlashcards()
services/courseKnowledgeService.ts ──→ (stores course content for AI)
services/mockExamAiService.ts ──→ shared/ai.ts:generateMockExamPaper()
chatSend/ ──→ shared/ai.ts:generateChatResponse()
    ↓
shared/ai.ts:getOpenAIClient()
    ↓
Azure OpenAI (GPT-4)
```

### AI Engine (Python/FastAPI) — Separate Instance

The AI Engine is a separate Python service that also uses AI:

```
ai-engine/
└── services/
    ├── chat_service.py     → OpenAI/Anthropic/Groq
    ├── podcast_service.py  → TTS + OpenAI
    ├── search_service.py   → Vector search + embeddings
    └── transform_service.py → Content transformations
```

### AI Functions Inventory

| Function | Location | Provider | Usage |
|----------|----------|----------|-------|
| `generateStudyMaterials` | `shared/ai.ts:31` | Azure OpenAI GPT-4 | Lecture transcript → summary + concepts + flashcards |
| `generateSummary` | `shared/ai.ts:97` | Azure OpenAI GPT-4 | Transcript → summary |
| `generateKeyConcepts` | `shared/ai.ts:115` | Azure OpenAI GPT-4 | Transcript → concepts array |
| `generateFlashcards` | `shared/ai.ts:138` | Azure OpenAI GPT-4 | Transcript → Q&A pairs |
| `generateChatResponse` | `shared/ai.ts:163` | Azure OpenAI GPT-4 | Chat completion (conversational) |
| `generateCourseFlashcards` | `shared/ai.ts:213` | Azure OpenAI GPT-4 | Course content → structured flashcards |
| `generateCourseQuiz` | `shared/ai.ts:250` | Azure OpenAI GPT-4 | Course content → MCQs |
| `generatePodcastScript` | `shared/ai.ts:288` | Azure OpenAI GPT-4 | Course content → podcast script |
| `generateMockExamPaper` | `shared/ai.ts:325` | Azure OpenAI GPT-4 | Course content → exam paper |

### Observations
- **Single hardcoded provider**: Azure OpenAI with GPT-4. No abstraction layer for swapping providers.
- **No retry logic** on AI calls: If Azure OpenAI returns an error, it propagates to the user.
- **No token management**: No tracking of token usage or spending.
- **No caching**: Identical prompts will generate new completions each time.
- **AI Engine duplication**: Python AI Engine duplicates AI capabilities but uses different providers.

---

## 5. Storage Integrations

### Azure Blob Storage

| Operation | File | Method |
|-----------|------|--------|
| Upload | `shared/blob.ts` | `uploadFile(buffer, fileName?)` |
| Download | `shared/blob.ts` | `downloadFile(blobUrl)` |
| Delete | `shared/blob.ts` | `deleteFile(blobUrl)` |

### Observations
- **No SAS URL generation**: No `generateUrl()` method for time-limited access
- **No file type validation**: Upload accepts any buffer without MIME checking
- **No size limits**: No enforcement of maximum file size
- **Container name hardcoded**: Defaults to `'lectures'` with no env override for other containers

---

## 6. Authentication Flow

### Flow Diagram
```
User → Login Page → POST /api/login
  ├── Valid credentials + no 2FA → JWT token → sessionStorage
  ├── Valid credentials + 2FA enabled → tempToken → 2FA challenge → JWT
  └── Invalid credentials → 401 error

User → Signup Page → POST /api/signup
  ├── Success → JWT token + user created → send verification email
  └── Failure → validation error

User → OAuth → GET /api/oauth/{provider}/start
  ├── Google OAuth → callback → JWT token
  └── Other providers → callback → JWT token

User → University Email → POST /api/login-with-university-email
  └── Sends verification email with magic link
```

### Auth Components

| Component | Location | Purpose |
|-----------|----------|---------|
| `AuthContext` | `src/contexts/AuthContext.tsx` | Frontend auth state management |
| `api.ts` | `src/lib/api.ts` | Token storage (sessionStorage) + Bearer header |
| `auth.ts` | `azure-functions/src/shared/auth.ts` | JWT verification, delegation tokens |
| `login/index.ts` | `azure-functions/src/functions/login/` | Login handler with 2FA support |
| `signup/index.ts` | `azure-functions/src/functions/signup/` | Signup handler |
| `twofa/` | `azure-functions/src/functions/twofa/` | 2FA enable/disable/verify |
| `oauth/` | `azure-functions/src/functions/oauth/` | OAuth flow handlers |
| `tokenManager.ts` | `azure-functions/src/shared/tokenManager.ts` | Refresh token logic |

### Security Observations
- **Token in sessionStorage**: Vulnerable to XSS. Comment in `api.ts:17-24` acknowledges this and recommends httpOnly cookies.
- **JWT expiry**: 24 hours (`login/index.ts:183`). No refresh token rotation in frontend.
- **Password hashing**: bcryptjs with proper comparison.
- **Rate limiting on login**: 5 requests per 15 minutes (in-memory).
- **Generic error messages**: "Invalid email or password" to prevent user enumeration.
- **2FA support**: TOTP-based with speakeasy library.

---

## 7. Database Layer

### Schema Overview (Azure SQL)

| Table | Purpose | Key Columns |
|-------|---------|-------------|
| `Users` | User accounts & profiles | id, email, passwordHash, firstName, lastName, studyField, emailVerified |
| `Lectures` | Uploaded lecture content | id, title, course, userId, blobUrl, transcript, summary |
| `Notes` | User study notes | id, userId, subject, title, content, tags |
| `Sources` | Imported study content | id, userId, title, sourceType, content, url |
| `Flashcards` | Spaced repetition cards | id, userId, front, back, interval, easeFactor, nextReviewDate |
| `Podcasts` | Generated audio content | id, userId, title, script, audioUrl |
| `Conversations` | Chat sessions | id, userId, title |
| `Messages` | Chat messages | id, conversationId, role, content, sources |
| `GeneratedQuizzes` | AI-generated quiz questions | id, userId, courseId, question, options, correctOption |
| `MockTests` | Mock exam papers | id, userId, folder, title, generatedJson |
| `TwoFASettings` | 2FA configuration | id, userId, enabled, secret, backupCodes |
| `OAuthProviders` | Linked OAuth accounts | id, userId, provider, providerId |
| `RefreshTokens` | JWT refresh tokens | id, userId, tokenHash, expiresAt |
| `TokenBlacklist` | Revoked JWT tokens | id, jti, userId, expiresAt |
| `UserGamificationState` | XP, streaks, badges | userId, xp, streak, questsJson |
| `Leagues` | Province leagues | id, leagueType, name, province |
| `Leaderboards` | League rankings | id, leagueId, userId, rank, xp |
| `StudyPlans` | Dashboard planner | id, userId, subject, goal, dueDate |
| `LectureEmbeddings` | Vector search data | id, lectureId, chunkIndex, chunkText, embedding |

### Database Observations
- **Single database**: All tables in one Azure SQL database.
- **No ORM**: Raw SQL queries via `mssql` package with parameterized inputs (SQL injection safe).
- **Connection pooling**: Singleton pool with lazy initialization.
- **Connection string parsing**: Manual regex parsing of connection string (`shared/db.ts:40-48`).
- **No migration framework**: SQL files in `database/` directory, no automated migration runner.
- **SurrealDB**: Separate vector database for AI Engine (not used by backend).

---

## 8. Environment Variables

### Required Variables

| Variable | Used In | Purpose |
|----------|---------|---------|
| `JWT_SECRET` | Backend, AI Engine | JWT signing key (min 32 chars) |
| `AZURE_SQL_CONNECTION_STRING` | Backend, AI Engine | Azure SQL database connection |
| `AZURE_STORAGE_CONNECTION_STRING` | Backend, AI Engine | Blob storage connection |
| `AZURE_SPEECH_KEY` | Backend | Azure Speech Services key |
| `AZURE_SPEECH_REGION` | Backend | Speech service region (default: eastus) |
| `AZURE_OPENAI_API_KEY` | Backend | Azure OpenAI API key |
| `AZURE_OPENAI_ENDPOINT` | Backend | Azure OpenAI endpoint URL |
| `AZURE_OPENAI_DEPLOYMENT_NAME` | Backend | GPT deployment name (default: gpt-4) |

### Optional Variables

| Variable | Used In | Purpose |
|----------|---------|---------|
| `AZURE_SEARCH_ENDPOINT` | Backend | Azure Cognitive Search endpoint |
| `AZURE_SEARCH_API_KEY` | Backend | Search API key |
| `AZURE_SEARCH_INDEX_NAME` | Backend | Search index name (default: lecture-chunks) |
| `AI_ENGINE_BASE_URL` | Backend | AI Engine service URL |
| `AI_ENGINE_SERVICE_TOKEN` | Backend | Service-to-service auth token |
| `OPENAI_API_KEY` | AI Engine | Direct OpenAI API key |
| `ANTHROPIC_API_KEY` | AI Engine | Anthropic API key |
| `GOOGLE_API_KEY` | AI Engine | Google AI API key |
| `GROQ_API_KEY` | AI Engine | Groq API key |
| `ELEVENLABS_API_KEY` | AI Engine | ElevenLabs TTS key |
| `SURREALDB_USER/PASS` | AI Engine | SurrealDB credentials |
| `MSSQL_SA_PASSWORD` | Docker | Local SQL Server SA password |

### Observations
- **No Azure Document Intelligence** env vars exist yet
- **No Azure OpenAI deployment name** for embeddings (only chat completions)
- **No separate env for staging vs production** (only `NODE_ENV`)
- **Missing vars documented**: `.env.example` is comprehensive but some vars are not validated at startup

---

## 9. Missing Production Components

| Component | Status | Priority |
|-----------|--------|----------|
| **AI Provider Abstraction** | ❌ Missing | HIGH |
| **Azure Document Intelligence** | ❌ Missing | HIGH |
| **Structured Document Ingestion** | ❌ Missing | HIGH |
| **Blob Storage Service Class** | ⚠️ Partial (raw functions) | MEDIUM |
| **SAS URL Generation** | ❌ Missing | MEDIUM |
| **CI/CD Pipeline** | ⚠️ Partial (deploy scripts exist) | MEDIUM |
| **Automated DB Migrations** | ❌ Missing | HIGH |
| **Distributed Rate Limiting** | ❌ Missing (in-memory only) | MEDIUM |
| **Token Usage Tracking** | ❌ Missing | LOW |
| **AI Response Caching** | ❌ Missing | LOW |
| **End-to-End Tests** | ⚠️ Minimal | HIGH |
| **API Documentation** | ⚠️ Partial (AI Engine has Swagger) | MEDIUM |
| **Health Check Endpoints** | ✅ Present | - |
| **Structured Logging** | ✅ Present (AI Engine) | - |
| **Sentry Error Tracking** | ✅ Present (partial) | - |
| **Field-Level Encryption** | ✅ Present | - |

---

## 10. Technical Debt

### Critical
1. **No AI abstraction layer**: All AI calls in `shared/ai.ts` are tightly coupled to Azure OpenAI SDK. Cannot swap providers without rewriting.
2. **Duplicate AI logic**: Backend (`shared/ai.ts`) and AI Engine (`ai-engine/services/`) both implement similar AI features with different providers.
3. **No migration runner**: Schema changes require manual SQL execution.
4. **In-memory rate limiting**: Resets on every function cold start. Not suitable for production with multiple instances.

### High
5. **Connection string parsing**: Manual regex in `shared/db.ts:40-48` is fragile. Should use structured config.
6. **No file validation**: Blob upload accepts any buffer without MIME type or size checks.
7. **Quiz endpoint auth**: `authLevel: 'anonymous'` on all endpoints (auth is done in handler, but Azure Functions level is open).
8. **Hardcoded deployment name**: `'gpt-4'` fallback in multiple places.

### Medium
9. **No TypeScript strict mode**: `tsconfig.json` may not have strict mode enabled.
10. **Mixed module systems**: Backend uses ES modules (`"type": "module"` in root `package.json`), but some files use CommonJS patterns.
11. **No API versioning**: All endpoints are at `/api/` with no version prefix.
12. **Large UI component files**: `ChatPage.tsx` (233 lines) mixes UI, state, and API logic.
13. **No error boundaries**: React app lacks error boundary components.

### Low
14. **Console.warn for missing env vars**: `env.ts:119` uses `console.warn` instead of structured logging.
15. **No request ID propagation**: Frontend doesn't send `X-Request-ID` header.
16. **No pagination**: List endpoints (flashcards, quizzes, conversations) return all results.

---

## 11. Security Issues

### Critical
| # | Issue | Location | Description |
|---|-------|----------|-------------|
| S1 | **JWT in sessionStorage** | `src/lib/api.ts:28` | XSS vulnerability. Token accessible to any JS running on the page. |
| S2 | **No CSRF protection** | All endpoints | No anti-CSRF tokens. Session cookies not used, but OAuth callbacks could be vulnerable. |

### High
| # | Issue | Location | Description |
|---|-------|----------|-------------|
| S3 | **No input sanitization on AI prompts** | `shared/ai.ts` | User input is directly interpolated into AI prompts. Potential for prompt injection. |
| S4 | **Rate limiting is in-memory** | `shared/rateLimiter.ts:19` | Map-based storage resets on cold start. Not effective with multiple instances. |
| S5 | **No file upload validation** | `shared/blob.ts` | No MIME type check, no size limit, no virus scanning. |
| S6 | **Auth level 'anonymous'** | All function definitions | Azure Functions auth level is set to anonymous; auth is handled in code. Defense in depth is missing. |

### Medium
| # | Issue | Location | Description |
|---|-------|----------|-------------|
| S7 | **No helmet/security headers** | Backend | No CSP, HSTS, X-Frame-Options headers on backend responses. |
| S8 | **No request size limiting** | Backend | No middleware to limit request body size. |
| S9 | **Error details in responses** | `shared/errors.ts` | Some error responses may leak internal details. |
| S10 | **No audit logging** | Backend | No centralized audit trail for sensitive operations (login, profile changes). |

---

## 12. Deployment Readiness

### Current State
- **Docker Compose**: ✅ Complete with 6 services (mssql, backend, frontend, azure-storage, ai-engine, surrealdb)
- **Production Dockerfiles**: ✅ Present (`Dockerfile.backend.prod`, `Dockerfile.aiengine.prod`)
- **Nginx config**: ✅ Present (`nginx.conf`, `nginx.prod.conf`)
- **Deploy scripts**: ✅ Present (PowerShell, bash, Azure-specific)
- **Health checks**: ✅ Present (backend + AI Engine)
- **SSL/Certbot**: ✅ Present (`Dockerfile.certbot`)

### Blockers for Production
1. **Missing Azure Document Intelligence** — No PDF/document processing pipeline
2. **Missing AI abstraction** — Cannot failover between AI providers
3. **No structured document storage** — Blob storage is used ad-hoc
4. **In-memory rate limiting** — Must use distributed (Redis) for multi-instance
5. **No automated migrations** — Schema changes require manual intervention
6. **No CI/CD pipeline definition** — Scripts exist but no GitHub Actions/Azure DevOps pipeline
7. **No staging environment** — Only dev and production (no staging for pre-flight checks)
8. **No backup strategy** — No documented backup/restore for Azure SQL

### Deployment Checklist
- [ ] Set up Azure OpenAI resource
- [ ] Set up Azure Document Intelligence resource
- [ ] Set up Azure Blob Storage containers
- [ ] Configure Azure SQL Database
- [ ] Configure JWT_SECRET (min 32 chars, cryptographically random)
- [ ] Configure all required environment variables
- [ ] Run database migrations
- [ ] Build and deploy backend (Azure Functions)
- [ ] Build and deploy frontend (Static Web App / App Service)
- [ ] Build and deploy AI Engine (App Service / Container Instance)
- [ ] Configure custom domain and SSL
- [ ] Set up monitoring (Sentry, Application Insights)
- [ ] Run smoke tests
- [ ] Verify rate limiting
- [ ] Verify authentication flow
- [ ] Verify AI features
- [ ] Verify file upload/download
- [ ] Document rollback procedure

---

*End of Audit Report*
