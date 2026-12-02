# Work Smarter

**A focused workspace for freelancers to organize projects, clients, tasks, and invoices.**

Work Smarter is a responsive freelancer dashboard built with React, TypeScript, and Firebase. It brings everyday workspace records into one place, with account-based access, live Firestore updates, useful overview metrics, and a clean interface for desktop and mobile.

## Features

- **Authentication:** Create an account or sign in with email and password, or use Google sign-in.
- **Password recovery:** Send a Firebase password-reset email from the sign-in screen.
- **Dashboard:** View project and client totals, pending tasks, paid invoice revenue, an analytics chart, and recent activity.
- **Project tracking:** Create projects, mark them completed, reopen them, and remove them.
- **Client records:** Add, search, and remove client details.
- **Task tracking:** Create tasks, mark them done or to do, search, and remove them.
- **Invoice tracking:** Create invoices, mark them paid or unpaid, search, and remove them.
- **Live data:** Firestore listeners keep the workspace in sync with database changes.
- **Profile settings:** Update the account display name.
- **Responsive layout:** Includes a mobile navigation drawer and layouts that adapt to smaller screens.

## Tech stack

| Area | Technology |
| --- | --- |
| UI | React 19, TypeScript |
| Build tooling | Vite 6 |
| Styling | Tailwind CSS 4 |
| Authentication and database | Firebase Authentication, Cloud Firestore |
| Charts | Recharts |
| Animation | Motion |
| Icons | Lucide React |

## Getting started

### Requirements

- Node.js 20 or newer
- npm
- A Firebase project with a registered Web app

### 1. Clone the repository

```bash
git clone https://github.com/omarsebah1/Work-smarter.git
cd Work-smarter
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure Firebase

The application reads its client configuration from the root-level `firebase-config.json` file.

Replace the values in that file with the configuration for your own Firebase Web app. Keep the `firestoreDatabaseId` value aligned with the Firestore database you intend to use.

In the Firebase Console:

1. Enable **Email/Password** and **Google** under Authentication → Sign-in method.
2. Add your local and deployed application domains to Authentication → Settings → Authorized domains.
3. Create the Firestore database whose ID matches `firestoreDatabaseId`.
4. Publish the rules from `firestore.rules` in Firestore Database → Rules.

The Firebase Web configuration is used by the browser client. Never place Firebase Admin SDK service-account credentials or other private server keys in this file or in frontend code.

### 4. Start the development server

```bash
npm run dev
```

Vite serves the application at [http://localhost:3000](http://localhost:3000).

## Available scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the local Vite development server |
| `npm run build` | Create an optimized production build in `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run the TypeScript check (`tsc --noEmit`) |

## Project structure

```text
.
├── firebase-config.json    # Firebase Web app configuration
├── firebase-blueprint.json # Firestore data-model reference
├── firestore.rules         # Firestore security rules
├── index.html              # Application entry HTML
├── package.json
├── package-lock.json
├── src/
│   ├── App.tsx             # Main application and workspace views
│   ├── firebase.ts         # Firebase initialization
│   ├── index.css           # Tailwind theme and global styles
│   ├── main.tsx            # React entry point
│   ├── types.ts            # Shared TypeScript models
│   └── lib/
│       └── utils.ts        # Shared utility functions
├── tsconfig.json
└── vite.config.ts
```

## Data model

The app uses the following Firestore collections:

- `users` — user profile information.
- `projects` — projects owned by a user.
- `clients` — client contact records.
- `tasks` — tasks and their completion status.
- `invoices` — invoice amounts and payment status.

Workspace records include a `userId` field. The Firestore rules check the authenticated user's UID before allowing access to their records.

## Security notes

- Review `firestore.rules` before deploying to your own Firebase project.
- The current admin check in the rules is tied to a verified email address. Replace that identity for your deployment; for a production role system, prefer Firebase custom claims managed by a trusted server.
- Keep database access protected by Firestore rules. A frontend route or hidden UI element is not a security boundary.
- The project does not require a Firebase Admin SDK key in the browser.

## Current scope

Work Smarter focuses on freelancer workspace organization. Invoice records and payment status are tracked in the app; the project does not currently connect to a payment processor or send generated invoice documents. Profile email changes and account deletion are not exposed in the current interface.

## Author

**Omar Sebah**  
[GitHub](https://github.com/omarsebah1)
