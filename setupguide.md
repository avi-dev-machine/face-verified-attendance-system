# Beginner's Setup Guide — How to Run AttendanceFlow

Welcome! This guide is written for **complete beginners**. You do **not** need to be a developer to run this project — just follow each step in order and copy-paste the commands.

---

## How This App Works (In 10 Seconds)

This project has **two parts** that run at the same time in **two separate terminal windows**:
1. **Backend (`server/`)** — The "brain" built with Python (FastAPI). It talks to the cloud database (MongoDB Atlas) and verifies Face IDs.
2. **Frontend (`client/`)** — The "website" built with React. This is what you open and click in Chrome/Brave/Edge.

> **Important:** Both terminals must stay open while you are using the app! If you close one, the app will stop working.

---

## Step 0: Clone the Project from GitHub (If Starting Fresh)

If you don't have the project folder on your computer yet, open **PowerShell** and run:

```powershell
git clone https://github.com/avi-dev-machine/face-verified-attendance-system.git
cd face-verified-attendance-system
```

Then create your local `.env` files from the templates:
```powershell
copy server\.env.example server\.env
copy client\.env.example client\.env
```
Open `server\.env` in Notepad and paste your **MongoDB Atlas connection string** into `MONGO_URI=...` (and set any random string for `JWT_SECRET=...`).
`client\.env` already points to `http://localhost:5000/api/v1` — no edits needed!

---

## Step 1: Check What You Have Installed

Open **PowerShell** (press the Windows key, type `PowerShell`, and press Enter) and run these two commands one by one:

```powershell
python --version
```
```powershell
node -v
```

- If both print version numbers (for example `Python 3.14.2` and `v24.13.0`), **you're ready! Skip to Step 2.**
- If either says *"not recognized"*:
  - Download **Python 3.11+**: https://www.python.org/downloads/ *(Check the box **"Add python.exe to PATH"** during install!)*
  - Download **Node.js 18+ (LTS)**: https://nodejs.org/
  - Restart PowerShell after installing.

---

## Step 2: Check Your Environment Files (Already Set Up!)

Good news — the database and config files are **already configured** for you:
- Backend config: `server/.env` (already connected to MongoDB Atlas)
- Frontend config: `client/.env` (already pointed at `http://localhost:5000/api/v1`)

You **do not** need to buy or sign up for any extra APIs. Everything (including the Face-ID AI models) is already inside this folder.

---

## Step 3: Start the Backend (Terminal Window #1)

1. Open a **PowerShell** window in the project folder (`santunu`).
2. Go into the `server` folder:
   ```powershell
   cd server
   ```
3. *(First time only — skip if `server\.venv` already exists)* Create the Python environment and install packages:
   ```powershell
   python -m venv .venv
   .\.venv\Scripts\pip.exe install -r requirements.txt
   ```
4. Start the backend server:
   ```powershell
   .\.venv\Scripts\uvicorn.exe app.main:app --reload --port 5000
   ```

**How do you know it worked?**  
You will see:
```text
INFO:     Uvicorn running on http://127.0.0.1:5000
INFO:     Application startup complete.
```
Leave this terminal window **open and running**!

---

## Step 4: Start the Frontend (Terminal Window #2)

1. Open a **brand new, second PowerShell** window in the project folder (`santunu`).
2. Go into the `client` folder:
   ```powershell
   cd client
   ```
3. *(First time only — skip if `client\node_modules` already exists)* Install website packages:
   ```powershell
   npm install
   ```
4. Start the website:
   ```powershell
   npm run dev
   ```

**How do you know it worked?**  
You will see:
```text
  VITE v6.4.6  ready in 250 ms
  ➜  Local:   http://localhost:5173/
```
Leave this terminal window **open and running** too!

---

## Step 5: Open the App in Your Browser!

Open Chrome, Brave, or Edge and go to:

**`http://localhost:5173`**

*(If Terminal #2 says `http://localhost:5174/`, open `5174` instead.)*

---

## Step 6: Try Out Every Feature (Quick Walkthrough)

### A. Test as an Employee (with Face-ID Check-In!)
1. On the Landing Page, click **Sign in** (or go to `http://localhost:5173/login`).
2. Open `test_cred.txt` and pick any of the 50 employees — for example:
   - **Email:** `emp01@innereye.com`
   - **Password:** `EmpPass#1001`
3. Once logged in, you'll see a banner: **"Face ID setup required"**.
4. Click **Enroll Face ID**:
   - Choose **Upload Photo** (pick a clear front-facing photo of yourself) OR **Use Camera** to snap a photo.
   - Click **Save Face ID** — wait 2–3 seconds while the AI saves your face signature.
5. Now click the green **Check in with Face ID** button:
   - Allow camera access when your browser asks.
   - Center your face inside the scanning box and click **Scan & Check In**.
   - If your face matches, you'll see a green **Verified!** screen and your live shift timer will start ticking!
6. Click the red **Check out** button when you want to test shift completion and automatic leave calculation.
7. Try clicking the **Sun / Moon** icon in the top-right corner to switch between **Dark Mode** and **Light Mode**!

### B. Test as the HR Admin (Hidden Route!)
The HR Admin portal is **hidden** — there is no link to it on the public website.
1. Type this directly into your browser's address bar:
   **`http://localhost:5173/admin`**
2. Sign in with:
   - **Email:** `hr@innereye.com`
   - **Password:** `Admin@123`
3. Explore the HR Dashboard:
   - View the **4 live analytics graphs** (7-Day Attendance, Shift Allocation, Department Roster, Daily Avg Hours & Compliance).
   - Switch between **Attendance Logs** and **Employees (50)** tabs.
   - Try the **Shift Filter** (`Night Shift` / `Morning Shift`) and **Check-In Filter** (`Checked In` / `Not Checked In`).
   - Click **Override** on any attendance log or **Adjust** on any employee to edit leave balances.

---

## Step 7: How to Stop the Servers

When you're done:
- Click inside **Terminal #1** and press **`Ctrl + C`**.
- Click inside **Terminal #2** and press **`Ctrl + C`**.

---

## Bonus: How to Reset / Clean the Database Anytime

Want to wipe all check-ins and face photos and reset back to **50 clean employees (40 Night Shift + 10 Morning Shift)**?

Run this in PowerShell:
```powershell
cd server
.\.venv\Scripts\python.exe -m app.seed
```
This resets MongoDB Atlas and refreshes `test_cred.txt` in about 10 seconds.

---

## Common Beginner Problems & Instant Fixes

| Problem | Fix |
| :--- | :--- |
| **"Network Error" when logging in** | Terminal #1 (Backend) isn't running. Go back to **Step 3** and start `uvicorn`. |
| **Webcam won't turn on for Face ID** | Make sure you opened `http://localhost:5173` (not a random IP address), click the lock/camera icon in your browser address bar, and set Camera to **Allow**. |
| **"Face verification failed (403)"** | Make sure your face is well-lit and facing the camera straight on. You can re-upload a clearer photo anytime by clicking **Face ID Active · Update** on your dashboard. |
| **PowerShell says "running scripts is disabled"** | Don't use `.\.venv\Scripts\Activate.ps1`. Just copy-paste the exact `.\.venv\Scripts\uvicorn.exe ...` command from Step 3 — it works without activating! |
| **MongoDB connection timeout** | Make sure you are connected to the internet and your IP is allowed in MongoDB Atlas Network Access. |
| **Port 5173 is already in use** | That's fine! Vite automatically opens on `http://localhost:5174/`. Just open that link instead. |

---

## Quick Cheat Sheet (Every Time You Want to Run It)

**Terminal 1 (Backend):**
```powershell
cd server
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 5000
```

**Terminal 2 (Frontend):**
```powershell
cd client
npm run dev
```

**Browser:**
- Website: `http://localhost:5173`
- Employee Login: `http://localhost:5173/login` (`emp01@innereye.com` / `EmpPass#1001`)
- Hidden HR Admin: `http://localhost:5173/admin` (`hr@innereye.com` / `Admin@123`)
- API Swagger Docs: `http://localhost:5000/docs`
