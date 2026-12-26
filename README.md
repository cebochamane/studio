# Uhambo

**An AI-powered study platform for South African students.**
Upload your lectures, notes and sources, then study from them with an AI tutor, flashcards, quizzes, audio and grade tracking.

**Status:** early access and active development. Public launch planned for February 2027.
**Live site:** https://uhambo.io

---

## Why it exists

Many South African students study without affordable tutoring, and many have limited data. Generic chatbots can give confident wrong answers, and most study tools assume fast, cheap internet. Uhambo grounds its AI in the student's own course material, checks its answers, and delivers audio that can be used offline.

## Features

- **AI tutor** that answers questions from the student's own sources (retrieval-augmented generation)
- **Flashcards** with spaced repetition (Leitner), including automatic generation
- **Quizzes** and **study plans** generated from course material
- **Lectures and podcasts:** upload, transcription, and multi-voice audio versions of notes, with offline delivery for low-bandwidth use
- **Grade tracking** with course-outline upload (PDF and Word) and academic risk indicators
- **Study groups, leagues and gamification**
- **Sign-in** with Google, LinkedIn, Apple and Azure AD, plus two-factor authentication

## Architecture

```
React + TypeScript (Vite)  -->  Azure Functions API  -->  Azure SQL
        |                              |                  Azure Blob Storage
        |                              +--> AI engine (Python) --> OpenAI / Claude
        +--> static hosting              Azure Key Vault (secrets)
                                         Azure Speech (text-to-speech)
```

| Folder | Contents |
| --- | --- |
| `src/` | React + TypeScript frontend |
| `azure-functions/` | Backend API (Azure Functions) |
| `ai-engine/` | Python AI pipeline: generation, verification, transcription |
| `docs/` | Architecture and deployment notes |
| `scripts/` | Deployment and maintenance scripts |
| `.github/workflows/` | CI/CD |

## Key engineering decisions

1. **Dual-model verification.** One model generates content and a second model fact-checks it against the source material, to reduce made-up answers.
2. **Checkpoint-resumable pipelines.** Long jobs (transcription, audio generation) run asynchronously and resume from the last checkpoint after a failure.
3. **Prompt-injection detection.** Uploaded documents are scanned before they reach the model.
4. **Cost-aware model routing.** Each task uses the cheapest model that does it well, to keep the product affordable.
5. **Secrets in Azure Key Vault.** OAuth secrets and the JWT secret are injected at runtime, never committed.

## Tech stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Vitest, Playwright
- **Backend:** Azure Functions, Azure SQL, Azure Blob Storage
- **AI:** OpenAI and Claude models, vector embeddings, Whisper transcription
- **Infrastructure:** Docker, GitHub Actions, Azure

## Run it locally

Requirements: Node.js 18+ and Python 3.10+.

```bash
git clone https://github.com/cebochamane/studio.git
cd studio
cp .env.example .env      # fill in the values; never commit .env
npm install
npm run dev               # frontend on http://localhost:8080
```

Local `.env` values:

```
VITE_API_BASE_URL=http://localhost:7071/api
VITE_OAUTH_REDIRECT_URL=http://localhost:8080/oauth/callback
VITE_APP_URL=http://localhost:8080
JWT_SECRET=<generate your own>
```

For a quick local backend, start the temporary backend script alongside the frontend, then try sign-up, course creation, file upload and grade tracking in the browser.

Run the tests with `npm test`.

## Deployment

The app deploys to Azure (Functions, SQL, Blob, Key Vault). Deployment notes are in `docs/`.

## Roadmap

- Public launch (February 2027)
- School and teacher dashboards with CAPS and IEB curriculum support
- Wider offline audio support

## Author

Built by **Cebolenkosi Chamane**, BSc Computer Science and Business Computing, University of Cape Town.
GitHub: [@cebochamane](https://github.com/cebochamane)
