const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const LocalStrategy = require('passport-local').Strategy;
const bcrypt = require('bcryptjs');

const app = express();
const port = 25545;
const dbname = "stock_Sys";
const collectionName = "stock";

// mongodbURI, googleOAuth
const uri = 'mongodb+srv://3e40ydss_db_user:wJ7wErnutFPCWu35@cluster0.fozbsnq.mongodb.net/?appName=Cluster0';
const GOOGLE_CLIENT_ID = '';
const GOOGLE_CLIENT_SECRET = '';

mongoose.connect(uri, {
    dbName: 'stock_Sys'
})
  .then(() => console.log('MongoDB connected to stock_Sys'))
  .catch((err) => console.error('MongoDB connection error:', err));

// update User Schema 
const userSchema = new mongoose.Schema({
  username: { type: String, unique: true, sparse: true }, 
  password: String,                                       
  googleId: String,                                       
  displayName: String,
  email: String,
  avatar: String,
    role: { type: String, default: 'staff' }
});
const User = mongoose.model('User', userSchema);

// recive information + View Engine + Session)
app.use(express.urlencoded({ extended: true })); // read login/signup data
app.use(express.json()); // new code
app.set('view engine', 'ejs');
app.use(express.static('public'));
app.use(session({
  secret: 'stock_sys_secret_key_2026',
  resave: false,
  saveUninitialized: false
}));

app.use(passport.initialize());
app.use(passport.session());

// user login
passport.use(new LocalStrategy(
  { usernameField: 'username', passwordField: 'password' },
  async (username, password, done) => {
    try {
      // go to the database to find out that the user does it exist 
      const user = await User.findOne({ username: username });
      if (!user) {
        return done(null, false, { message: 'Username not found; please register first！' });
      }
      if (!user.password) {
        return done(null, false, { message: 'This account was registered via Google; please sign in using Google!' });
      }
      // check the password does it right or wrong
      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        return done(null, false, { message: 'Incorrect password, please try again!' });
      }
      return done(null, user);
    } catch (err) {
      return done(err);
    }
  }
));

//  Google OAuth login
if (GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET) {
passport.use(new GoogleStrategy({
    clientID: GOOGLE_CLIENT_ID,
    clientSecret: GOOGLE_CLIENT_SECRET,
    callbackURL: `http://localhost:${port}/auth/google/callback`
  },
  async (accessToken, refreshToken, profile, done) => {
    try {
      let user = await User.findOne({ googleId: profile.id });
      if (!user) {
        user = await User.create({
          googleId: profile.id,
          displayName: profile.displayName,
          email: profile.emails?.[0]?.value || '',
          avatar: profile.photos?.[0]?.value || ''
        });
      }
      return done(null, user);
    } catch (err) {
      return done(err, null);
    }
  }
));
}

passport.serializeUser((user, done) => done(null, user.id));
passport.deserializeUser(async (id, done) => {
  const user = await User.findById(id);
  done(null, user);
});

// Middleware
function isLoggedIn(req, res, next) {
  if (req.isAuthenticated()) return next();
  res.redirect('/login');
}
// check the user is Admin or what
function isAdmin(req, res, next) {
  if (req.isAuthenticated() && req.user.role === 'admin') {
    return next();
  }
  res.status(403).send('Insufficient permissions: Only Admin can do this action!');
}

// ================= Routes =================

app.get('/', (req, res) => {
  res.redirect(req.isAuthenticated() ? '/dashboard' : '/login');
});

// show login page (error or success messages)
app.get('/login', (req, res) => {
  res.render('login', { error: null, success: req.query.registered ? 'Registration successful! Please enter your username and password to log in.' : null });
});

// handle login
app.post('/login', (req, res, next) => {
  passport.authenticate('local', (err, user, info) => {
    if (err) return next(err);
    if (!user) {
      // cannot find the user or wrong password -> stay in the login page and show error message
      return res.render('login', { error: info.message, success: null });
    }
    req.logIn(user, (err) => {
      if (err) return next(err);
      return res.redirect('/dashboard');
    });
  })(req, res, next);
});

// signup page
app.get('/signup', (req, res) => {
  res.render('signup', { error: null });
});

// process signup request (MongoDB)
app.post('/signup', async (req, res) => {
  const { username, password } = req.body;
  try {
    // check the username has/has not already been registered
    const existingUser = await User.findOne({ username: username });
    if (existingUser) {
      return res.render('signup', { error: 'This username is already taken; please choose another one!' });
    }
    // password hashing and save it in the database
    const hashedPassword = await bcrypt.hash(password, 10);
    await User.create({
      username: username,
      displayName: username, 
      password: hashedPassword
    });
    // registered succeed and redirect to the login page
    res.redirect('/login?registered=1');
  } catch (err) {
    res.render('signup', { error: 'Registration failed. Please try again later.' });
  }
});

// Google OAuth route
app.get('/auth/google', passport.authenticate('google', { scope: ['profile', 'email'] }));
app.get('/auth/google/callback', 
  passport.authenticate('google', { failureRedirect: '/login' }),
  (req, res) => res.redirect('/dashboard')
);

// dashboard page and logout
app.get('/dashboard', isLoggedIn, (req, res) => {
  res.render('dashboard', { user: req.user });
});

app.get('/logout', (req, res, next) => {
  req.logout((err) => {
    if (err) return next(err);
    req.session.destroy();
    res.redirect('/login');
  });
});

// ================= new code =================

const { MongoClient } = require('mongodb');
const client = new MongoClient(uri);

// new code
app.get('/api/products', async (req, res) => {
  await client.connect();
  const db = client.db(dbname);
  const results = await db.collection(collectionName).find({}).toArray();
  res.status(200).type('json').json(results).end();
});

// new code
app.get('/api/products/name/:name', async (req, res) => {
  await client.connect();
  const db = client.db(dbname);
  const results = await db.collection(collectionName).find({ name: req.params.name }).toArray();
  res.status(200).type('json').json(results).end();
});

// new code
app.post('/api/products', async (req, res) => {
  await client.connect();
  const db = client.db(dbname);
  const results = await db.collection(collectionName).insertOne({
    name: req.body.name,
    price: Number(req.body.price),
    stock: Number(req.body.stock)
  });
  res.status(200).type('json').json(results).end();
});

// new code
app.put('/api/products/:name', async (req, res) => {
  await client.connect();
  const db = client.db(dbname);
  const results = await db.collection(collectionName).updateOne(
    { name: req.params.name },
    { $set: { price: Number(req.body.price), stock: Number(req.body.stock) } }
  );
  res.status(200).type('json').json(results).end();
});

// new code
app.delete('/api/products/:name', async (req, res) => {
  await client.connect();
  const db = client.db(dbname);
  const results = await db.collection(collectionName).deleteOne({ name: req.params.name });
  res.status(200).type('json').json(results).end();
});

app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
