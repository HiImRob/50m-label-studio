# Deploying T50M Pro Label Studio to GitHub Pages (Free)

This project is pre-configured to build and deploy automatically to **GitHub Pages** on a free GitHub account. It requires no server, no Google Cloud account, and no credit card.

---

## Step 1: Create a Public GitHub Repository

1. Sign in to [GitHub](https://github.com) and click **New repository** (the **+** button in the top-right corner).
2. Choose a short name — for example, `t50m-label-studio`.
3. Set visibility to **Public** (required for GitHub Pages on the free plan; this app has no API keys or secrets).
4. Leave "Add a README file" unchecked and click **Create repository**.

---

## Step 2: Put This Project Into Your Repository

You have two options:

### Option A: Push directly from AI Studio (easiest)
Use AI Studio's **Export to GitHub** / GitHub sync option to push this project to your `t50m-label-studio` repository on the `main` branch.

### Option B: Download & Upload from your computer
1. Download the project ZIP from AI Studio and unzip it.
2. Push the files to your new GitHub repository's `main` branch using GitHub Desktop, VS Code, or git:
   ```bash
   git init -b main
   git add .
   git commit -m "Initial commit"
   git remote add origin https://github.com/YOUR_USERNAME/t50m-label-studio.git
   git push -u origin main
   ```

> **Important:** Make sure the hidden `.github/workflows/deploy.yml` file is included in your repository! If you upload files through the GitHub web UI instead of git, web upload often skips hidden folders like `.github`.

---

## Step 3: Turn On GitHub Pages

1. On your GitHub repository page, open **Settings**.
2. In the left sidebar, click **Pages**.
3. Under **Build and deployment → Source**, change the dropdown from *"Deploy from a branch"* to **GitHub Actions**.

---

## Step 4: Run & Check the Deployment

1. Open the **Actions** tab at the top of your repository.
2. If a workflow run named **Deploy to GitHub Pages** is already running, wait ~1–2 minutes for it to turn green.
   - If you enabled Pages *after* pushing, click **Deploy to GitHub Pages** in the left list → click **Run workflow** → **Run workflow**.
3. Once green, your permanent free app URL will appear right in the workflow summary (and under **Settings → Pages**):
   ```
   https://YOUR_USERNAME.github.io/t50m-label-studio/
   ```

---

## Step 5: Install on Your Samsung Phone

1. Open your permanent `https://YOUR_USERNAME.github.io/.../` URL in **Google Chrome** on your Samsung phone.
2. Tap the orange **Install** banner at the top (or tap Chrome's **⋮** menu → **Install app** / **Add to Home screen**).
3. Launch **T50M Studio** from your home screen — it opens full-screen, works offline, saves your labels on the phone, and connects to your T50M Pro over Bluetooth LE.

---

## Updating Later

Whenever you push changes to the `main` branch, GitHub Actions automatically rebuilds and updates your live site. Your installed Samsung app refreshes itself automatically the next time you open it online.

---

## Quick Troubleshooting

- **Workflow didn't start automatically:** Open **Actions → Deploy to GitHub Pages → Run workflow**.
- **404 page or blank screen:** Confirm **Settings → Pages → Source** is set to **GitHub Actions** (not *"Deploy from a branch"*).
- **`.github` folder missing:** Web browser uploads skip hidden folders; push with `git` or GitHub Desktop (or manually create `.github/workflows/deploy.yml` in GitHub's web editor and paste its contents).
- **Bluetooth button missing on phone:** Make sure you opened the **`https://`** link in **Google Chrome** (Samsung Internet and in-app browsers may not support Web Bluetooth).
- **Saved labels didn't carry over:** Browser storage is separated by web address, so labels saved under the old AI Studio preview URL won't copy automatically to your new GitHub Pages URL.
