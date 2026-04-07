/* ─── server.js – FinanceFlow Backend ──────────────────────────────────────── */
const express    = require('express');
const mongoose   = require('mongoose');
const cors       = require('cors');
require('dotenv').config();

const app  = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ─────────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.static('.'));   // serve index.html, style.css, app.js

// ── MongoDB Connection ─────────────────────────────────────────────────────────
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/financeflow';
mongoose.connect(MONGO_URI)
  .then(() => console.log('✅ MongoDB connected:', MONGO_URI))
  .catch(err => { console.error('❌ MongoDB error:', err.message); console.log('⚠️ Server running in offline mode (UI will use localStorage)'); });

// ── Schemas ───────────────────────────────────────────────────────────────────
const expenseSchema = new mongoose.Schema({
  id:     { type: Number, required: true, unique: true },
  amount: { type: Number, required: true },
  desc:   { type: String, required: true },
  cat:    { type: String, required: true },
  date:   { type: String, required: true },   // "YYYY-MM-DD"
  notes:  { type: String, default: '' },
}, { timestamps: true });

const budgetSchema = new mongoose.Schema({
  key:   { type: String, required: true, unique: true },   // "monthly" or category name
  value: { type: Number, required: true },
}, { timestamps: true });

const Expense = mongoose.model('Expense', expenseSchema);
const Budget  = mongoose.model('Budget',  budgetSchema);

// ── EXPENSES ──────────────────────────────────────────────────────────────────

// GET /api/expenses   – return all expenses sorted newest first
app.get('/api/expenses', async (req, res) => {
  try {
    const list = await Expense.find().sort({ id: -1 });
    res.json(list);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/expenses  – add a new expense
app.post('/api/expenses', async (req, res) => {
  try {
    const { id, amount, desc, cat, date, notes } = req.body;
    if (!id || !amount || !desc || !cat || !date)
      return res.status(400).json({ error: 'Missing required fields' });
    const exp = await Expense.create({ id, amount, desc, cat, date, notes });
    res.status(201).json(exp);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// DELETE /api/expenses/:id  – delete by numeric id
app.delete('/api/expenses/:id', async (req, res) => {
  try {
    await Expense.deleteOne({ id: Number(req.params.id) });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// DELETE /api/expenses  – clear all expenses
app.delete('/api/expenses', async (req, res) => {
  try {
    await Expense.deleteMany({});
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── BUDGETS ───────────────────────────────────────────────────────────────────

// GET /api/budgets  – returns { monthly: N, "Food & Dining": N, ... }
app.get('/api/budgets', async (req, res) => {
  try {
    const list = await Budget.find();
    const obj  = {};
    list.forEach(b => { obj[b.key] = b.value; });
    res.json(obj);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// PUT /api/budgets/:key  – upsert a budget entry
app.put('/api/budgets/:key', async (req, res) => {
  try {
    const key   = decodeURIComponent(req.params.key);
    const value = Number(req.body.value);
    if (isNaN(value)) return res.status(400).json({ error: 'Invalid value' });
    const doc = await Budget.findOneAndUpdate(
      { key },
      { key, value },
      { upsert: true, new: true }
    );
    res.json(doc);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Health check ──────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => res.json({ status: 'ok', time: new Date() }));

// ── Start ─────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`🚀 FinanceFlow server running → http://localhost:${PORT}`);
});
