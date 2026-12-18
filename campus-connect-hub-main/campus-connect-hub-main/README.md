# Welcome to your Lovable project

## Project info

**URL**: https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

## Using a Java + MySQL backend ✅

This project was originally scaffolded to use Supabase but it now supports a Java backend with MySQL. Follow these steps to connect the frontend to your Java API without changing the UI:

1. Set VITE_API_BASE_URL in a `.env` file at the project root (example below). The frontend will proxy `/api` to this URL during development. If you leave `VITE_API_BASE_URL` unset the app uses the Vite dev server proxy and will make requests to `/api/*` (ensure your backend runs on port 8081 or update the proxy).

```
VITE_API_BASE_URL=http://localhost:8081
```

2. Ensure your Java backend exposes REST endpoints under `/api/*` for the tables used by the app (examples below). The frontend expects responses in JSON with the same shapes as the previous Supabase responses.

- Authentication: `POST /api/auth/register`, `POST /api/auth/login` — login should respond with `{ email, role, token }`.
- Profiles: `GET /api/profiles`, `GET /api/profiles/:id`, `PUT /api/profiles/:id`.
- Allowed emails: `GET /api/allowed_emails`, `POST /api/allowed_emails`, `DELETE /api/allowed_emails/:id`.
- Timetable: `GET /api/timetable` should return schedule entries, ideally including nested `subject` and `class` objects.

3. Configure MySQL in your Java backend and run migrations (SQL files are in the `supabase/migrations` folder — adapt as needed).

4. Enable CORS on the backend or use the Vite proxy (configured in `vite.config.ts`) so frontend requests to `/api` are forwarded to the backend during development.

If you want, I can inspect your Java backend files in `D:\Downloads\backend` and propose specific changes (CORS config, application.properties for MySQL, and needed REST controllers). Let me know if I should proceed with that.

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## How can I deploy this project?

Simply open [Lovable](https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID) and click on Share -> Publish.

## Can I connect a custom domain to my Lovable project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.lovable.dev/features/custom-domain#custom-domain)
