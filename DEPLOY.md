# Deploy

This project is configured for a low-cost Render Web Service deploy.

## Render

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. In Render, create a new Blueprint from the repository.
3. Render will read `render.yaml` and create one free Node web service.
4. After deploy, open the generated service URL.

## Commands

```powershell
git remote add origin <repo-url>
git push -u origin main
```

If using GitHub CLI:

```powershell
gh auth login
gh repo create meoo --private --source . --remote origin --push
```

## Notes

- The app currently uses `local-server.mjs` and `.local-db.json` for a minimal backend.
- Render's free service filesystem is ephemeral, so chat data can disappear after restarts or redeploys.
- For persistent production data, switch the app to a real Supabase project.
