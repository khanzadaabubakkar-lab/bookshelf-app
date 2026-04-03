// ─────────────────────────────────────────────────
//  BookShelf — app.js
//  Node.js + Express + MongoDB + EJS
// ─────────────────────────────────────────────────

const express      = require('express');
const mongoose     = require('mongoose');
const methodOverride = require('method-override');
const path         = require('path');
require('dotenv').config();

const Book = require('./models/Book');

const app  = express();
const PORT = process.env.PORT || 3000;

// ── View Engine ──────────────────────────────────
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// ── Middleware ───────────────────────────────────
app.use(express.urlencoded({ extended: true }));   // parse form bodies
app.use(express.json());
app.use(methodOverride('_method'));                 // support PUT & DELETE via forms
app.use(express.static(path.join(__dirname, 'public')));

// ── MongoDB Connection ───────────────────────────
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/bookshelf';

mongoose.connect(MONGO_URI)
  .then(() => console.log('✅  MongoDB connected →', MONGO_URI))
  .catch(err => {
    console.error('❌  MongoDB connection error:', err.message);
    process.exit(1);
  });

// ════════════════════════════════════════════════
//  ROUTES
// ════════════════════════════════════════════════

// ── Home ─────────────────────────────────────────
app.get('/', async (req, res) => {
  try {
    const [totalBooks, recentBooks, genreList, authorList] = await Promise.all([
      Book.countDocuments(),
      Book.find().sort({ addedAt: -1 }).limit(3),
      Book.distinct('genre'),
      Book.distinct('author'),
    ]);
    const latestBook = await Book.findOne().sort({ publishedYear: -1 });
    res.render('index', {
      totalBooks,
      recentBooks,
      totalGenres:  genreList.length,
      totalAuthors: authorList.length,
      latestYear:   latestBook?.publishedYear
    });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error');
  }
});

// ── GET /books — list all (with optional search/filter) ──
app.get('/books', async (req, res) => {
  try {
    const { search, genre } = req.query;
    let query = {};

    if (search) {
      query.$or = [
        { title:  { $regex: search, $options: 'i' } },
        { author: { $regex: search, $options: 'i' } }
      ];
    }
    if (genre) query.genre = genre;

    const books = await Book.find(query).sort({ addedAt: -1 });
    res.render('books/index', { books, search, genre });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error');
  }
});

// ── GET /books/new — show add form ───────────────
app.get('/books/new', (req, res) => {
  res.render('books/new');
});

// ── POST /books — create new book ────────────────
app.post('/books', async (req, res) => {
  try {
    const { title, author, genre, publishedYear, isbn } = req.body;
    await Book.create({ title, author, genre, publishedYear, isbn });
    res.redirect('/books');
  } catch (err) {
    // Validation / duplicate key errors
    let errorMsg = 'Could not save book.';
    if (err.code === 11000) errorMsg = 'A book with that ISBN already exists.';
    else if (err.name === 'ValidationError') {
      const errors = Object.values(err.errors).map(e => ({ msg: e.message }));
      return res.render('books/new', { errors, formData: req.body });
    }
    res.render('books/new', { errors: [{ msg: errorMsg }], formData: req.body });
  }
});

// ── GET /books/:id — show single book ────────────
app.get('/books/:id', async (req, res) => {
  try {
    const book = await Book.findById(req.params.id);
    if (!book) return res.status(404).send('Book not found');
    res.render('books/show', { book });
  } catch (err) {
    res.status(500).send('Server error');
  }
});

// ── GET /books/:id/edit — show edit form ─────────
app.get('/books/:id/edit', async (req, res) => {
  try {
    const book = await Book.findById(req.params.id);
    if (!book) return res.status(404).send('Book not found');
    res.render('books/edit', { book });
  } catch (err) {
    res.status(500).send('Server error');
  }
});

// ── PUT /books/:id — update book ─────────────────
app.put('/books/:id', async (req, res) => {
  try {
    const { title, author, genre, publishedYear, isbn } = req.body;
    await Book.findByIdAndUpdate(
      req.params.id,
      { title, author, genre, publishedYear, isbn },
      { new: true, runValidators: true }
    );
    res.redirect(`/books/${req.params.id}`);
  } catch (err) {
    console.error(err);
    res.redirect(`/books/${req.params.id}/edit`);
  }
});

// ── DELETE /books/:id — delete book ──────────────
app.delete('/books/:id', async (req, res) => {
  try {
    await Book.findByIdAndDelete(req.params.id);
    res.redirect('/books');
  } catch (err) {
    console.error(err);
    res.redirect('/books');
  }
});

// ── Start Server ─────────────────────────────────
app.listen(PORT, () => {
  console.log(`🚀  BookShelf running at http://localhost:${PORT}`);
});
