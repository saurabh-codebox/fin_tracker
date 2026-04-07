# 💰 FinanceFlow – Personal Finance Tracker

A beautiful, full-stack **daily expense tracker** with a dark glassmorphism UI, MongoDB backend, and local-storage fallback.

![FinanceFlow](https://img.shields.io/badge/Stack-Node.js%20%2B%20MongoDB-brightgreen)
![License](https://img.shields.io/badge/License-MIT-blue)

## ✨ Features

- 📊 **Dashboard** – KPI cards, budget progress bar, spending trend chart
- ➕ **Add Expense** – Quick-category shortcuts, date picker, notes
- 📋 **All Expenses** – Search & filter by category
- 📅 **Monthly Summary** – Donut chart, breakdown table, day-by-day log
- 🎯 **Budget Goals** – Overall + per-category budget limits with visual bars
- 📥 **CSV Export** – Download monthly data as a spreadsheet
- 🔴/🟢 **DB Status** – Live indicator showing MongoDB or localStorage mode
- 📱 **Mobile Responsive** – Sidebar drawer, touch-friendly UI

## 🛠 Tech Stack

| Layer     | Technology                  |
|-----------|-----------------------------|
| Frontend  | HTML5, Vanilla CSS, Vanilla JS |
| Charts    | Chart.js 4.x (CDN)          |
| Backend   | Node.js + Express 4         |
| Database  | MongoDB + Mongoose 8        |
| Fonts     | Google Fonts (Inter, Space Grotesk) |

## 🚀 Quick Start

### 1. Clone & Install
```bash
git clone https://github.com/<your-username>/finance-tracker.git
cd finance-tracker
npm install
```

### 2. Configure Environment
```bash
cp .env.example .env
# Edit .env and set your MONGO_URI
```

**.env** options:
```env
# Local MongoDB
MONGO_URI=mongodb://localhost:27017/financeflow

# MongoDB Atlas (cloud)
MONGO_URI=mongodb+srv://<user>:<pass>@<cluster>.mongodb.net/financeflow

PORT=3000
```

### 3. Run
```bash
npm start
# Open http://localhost:3000
```

For development with auto-reload:
```bash
npm run dev    # uses nodemon
```

## 🗄 MongoDB Setup Options

### Option A – Local MongoDB
Install [MongoDB Community Server](https://www.mongodb.com/try/download/community) and run `mongod`.

### Option B – MongoDB Atlas (Free Cloud)
1. Sign up at [mongodb.com/atlas](https://www.mongodb.com/atlas)
2. Create a free cluster → Connect → Get connection string
3. Paste it into your `.env` as `MONGO_URI`

## 📁 Project Structure

```
finance-tracker/
├── index.html       # Main UI (single-page app)
├── style.css        # Dark glassmorphism design
├── app.js           # Frontend logic + API calls
├── server.js        # Express + Mongoose backend
├── package.json     # Dependencies
├── .env.example     # Environment template
└── .gitignore
```

## 🌐 Offline Mode

If the backend is unreachable, the app **automatically falls back to localStorage**.
The sidebar shows a 🔴 grey dot when offline and a 🟢 pulsing green dot when connected to MongoDB.

## 📄 License

MIT © FinanceFlow
