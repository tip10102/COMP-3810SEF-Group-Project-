const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const LocalStrategy = require('passport-local').Strategy;
const bcrypt = require('bcryptjs');
const fsPromises = require('fs').promises;
const multer = require('multer');
const upload = multer();
const app = express();
const port = 25545;
// mongodbURI, googleOAuth
const uri = '';
const GOOGLE_CLIENT_ID = '';
const GOOGLE_CLIENT_SECRET = '';


mongoose.connect(uri, {
    dbName: 'stock_Sys'
})
  .then(() => console.log('MongoDB connected to stock_Sys'))
  .catch((err) => console.error('MongoDB connection error:', err));

// update model Schema 
const User = require('./models/User');
const Stock = require('./models/Stock');

// recive information + View Engine + Session)
app.use(express.urlencoded({ extended: true })); // read login/signup data
app.use(express.json());
app.set('view engine', 'ejs');
app.use(express.static('public'));
app.use(session({
  secret: 'stock_sys_secret_key_2026',
  resave: false,
  saveUninitialized: false
}));

app.use(passport.initialize());
app.use(passport.session());

app.use(passport.initialize());
app.use(passport.session());


app.use((req, res, next) => {
  res.locals.user = req.user || null;
  next();
});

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

// Google OAuth login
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
    app.get('/dashboard', isLoggedIn, async (req, res, next) => {
        try {
            let users = [];
            if (req.user && req.user.role === 'admin') {
                users = await User.find({})
                    .select('-password')
                    .sort({ createdAt: -1 })
                    .lean();
            }
            res.render('dashboard', { user: req.user, users });
        } catch (err) {
            next(err);
        }
    });
  

    app.get('/logout', (req, res, next) => {
        req.logout((err) => {
            if (err) return next(err);
            req.session.destroy();
            res.redirect('/login');
        });
    });
    //}


    // ================= Stock System Routes =================
    app.set('view engine', 'ejs');

    const getRequestFields = (req) => {
        return req.fields || req.body || {};
    };

     const handle_Create = async (req, res, next) => {
        try {
            const fields = getRequestFields(req);

            const stockIds = await Stock.find({}).select('stockid').lean();
            const nextStockId = stockIds.reduce((maxId, stock) => {
                const stockId = Number(stock.stockid);
                return Number.isInteger(stockId) && stockId > maxId ? stockId : maxId;
            }, 0) + 1;
            const name = String(fields.name || '').trim();
            const existingStock = await Stock.findOne({ name }).lean();
            if (existingStock) {
                return res.status(409).render('create', {
                    user: req.user,
                    error: 'Have this stock, please check the name.。'
                });
            }

            const stockData = {
                stockid: nextStockId,
                name,
                price: Number(fields.price),
                quantity: Number(fields.quantity)
            };



            await Stock.create(stockData);

            res.redirect('/');
        } catch (err) {
            next(err);
        }
    };

    const apiStockError = (res, status, message) => {
        return res.status(status).json({ error: message });
    };

    const getNextStockId = async () => {
        const stockIds = await Stock.find({}).select('stockid').lean();
        return stockIds.reduce((maxId, stock) => {
            const stockId = Number(stock.stockid);
            return Number.isInteger(stockId) && stockId > maxId ? stockId : maxId;
        }, 0) + 1;
    };

    const apiListStocks = async (req, res, next) => {
     try {
         const name = String(req.query.name || '').trim();
         const filter = name ? { name: { $regex: name, $options: 'i' } } : {};
         const stock = await Stock.find(filter).sort({ createdAt: -1 }).lean();
         res.status(200).json({ data: stock });
     } catch (err) {
         next(err);
     }
 };

 const apiGetStock = async (req, res, next) => {
     try {
         const stock = await Stock.findOne({ name: req.params.name }).lean();
         if (!stock) return apiStockError(res, 404, 'Stock item not found');
         res.status(200).json({ data: stock });
     } catch (err) {
         next(err);
     }
 };

 const apiCreateStock = async (req, res, next) => {
     try {
         const { name, price, quantity } = req.body || {};
         const stockName = String(name || '').trim();
         const numericPrice = Number(price);
         const numericQuantity = Number(quantity);
         if (!stockName || !Number.isFinite(numericPrice) || numericPrice < 0 ||
             !Number.isFinite(numericQuantity) || numericQuantity < 0) {
             return apiStockError(res, 400, 'name, price and quantity are required');
         }
         const existingStock = await Stock.findOne({ name: stockName }).lean();
         if (existingStock) {
             return apiStockError(res, 409, 'Have this stock, please check the name.');
         }

         const stock = await Stock.create({
             stockid: await getNextStockId(),
             name: stockName,
             price: numericPrice,
             quantity: numericQuantity
         });
         res.status(201).json({ data: stock });
     } catch (err) {
         if (err.code === 11000 && err.keyPattern?.name) {
             return apiStockError(res, 409, 'Have this stock, please check the name.');
         }
         next(err);
     }
 };

 const apiUpdateStock = async (req, res, next) => {
     try {
         const { name, price, quantity } = req.body || {};
         const updateData = {};
         if (name !== undefined) updateData.name = String(name).trim();
         if (price !== undefined) {
             updateData.price = Number(price);
             if (!Number.isFinite(updateData.price) || updateData.price < 0) {
                 return apiStockError(res, 400, 'price must be a non-negative number');
             }
         }
         if (quantity !== undefined) {
             updateData.quantity = Number(quantity);
             if (!Number.isFinite(updateData.quantity) || updateData.quantity < 0) {
                 return apiStockError(res, 400, 'quantity must be a non-negative number');
             }
         }
         if (Object.keys(updateData).length === 0) {
             return apiStockError(res, 400, 'At least one field is required');
         }

         const stock = await Stock.findOneAndUpdate({ name: req.params.name }, updateData, {
             new: true,
             runValidators: true
         }).lean();
         if (!stock) return apiStockError(res, 404, 'Stock item not found');
         res.status(200).json({ data: stock });
     } catch (err) {
         next(err);
     }
 };

 const apiDeleteStock = async (req, res, next) => {
     try {
         const stock = await Stock.findOneAndDelete({ name: req.params.name }).lean();
         if (!stock) return apiStockError(res, 404, 'Stock item not found');
         res.status(204).send();
     } catch (err) {
         next(err);
     }
 };

    const handle_find = async (req, res, next) => {
        try {
            const name = String(req.query.name || req.body?.name || '').trim();
            const filter = name ? { name: { $regex: name, $options: 'i' } } : {};
            const stock = await Stock.find(filter).sort({ createdAt: -1 }).lean();

            res.status(200).render('find', {
                nStock: stock.length,
                stock,
                user: req.user,
                search: name
            });
        } catch (err) {
            next(err);
        }
    };


    const handle_list = async (req, res, next) => {
        try {
            const stock = await Stock.find({}).sort({ createdAt: -1 }).lean();

            res.status(200).render('list', {
                nStock: stock.length,
                stock,
                user: req.user
            });
        } catch (err) {
            next(err);
        }
    };

    const handle_DeletePage = async (req, res, next) => {
        try {
            const stock = await Stock.find({}).sort({ createdAt: -1 }).lean();
            res.status(200).render('delete', {
                stock,
                user: req.user
            });
        } catch (err) {
            next(err);
        }
    };

    const handle_Details = async (req, res, next) => {
        try {
            if (!req.query._id) {
                const latestStock = await Stock.findOne({}).sort({ createdAt: -1 }).lean();
                if (!latestStock) {
                    return res.status(404).render('info', {
                        message: 'Stock item not found'
                    });
                }
                return res.status(200).render('details', {
                    stock: latestStock
                });
            }
            if (!mongoose.isValidObjectId(req.query._id)) {
                return res.status(400).render('info', {
                    message: 'Invalid stock ID'
                });
            }
            const stock = await Stock.findById(req.query._id).lean();
            if (!stock) {
                return res.status(404).render('info', {
                    message: 'Stock item not found'
                });
            }

            res.status(200).render('details', {
                stock
            });
        } catch (err) {
            next(err);
        }

    };

    const handle_Edit = async (req, res, next) => {
        try {
            if (!mongoose.isValidObjectId(req.query._id)) {
                return res.status(400).render('info', {
                    message: 'Invalid stock ID'
                });
            }
            const stock = await Stock.findById(req.query._id).lean();
            if (!stock) {
                return res.status(404).render('info', {
                    message: 'Stock item not found'
                });
            }

            res.status(200).render('edit', {
                stock
            });
        } catch (err) {
            next(err);
        }
    };

    const handle_Update = async (req, res, next) => {
        try {
            const fields = getRequestFields(req);

            const updateData = {
                stockid: fields.stockid,
                name: fields.name,
                price: Number(fields.price),
                quantity: Number(fields.quantity)
            };

            const updatedStock = await Stock.findByIdAndUpdate(
                fields._id,
                updateData,
                {
                    new: true,
                    runValidators: true
                }
            );

            if (!updatedStock) {
                return res.status(404).render('info', {
                    message: 'Stock item not found'
                });
            }

            res.status(200).render('info', {
                message: 'Updated 1 document(s)'
            });
        } catch (err) {
            next(err);
        }
    };

    const handle_Delete = async (req, res, next) => {
        try {
            const stockId = req.body?._id;
            if (!mongoose.isValidObjectId(stockId)) {
                return res.status(400).send('Invalid stock ID');
            }

            const deletedStock = await Stock.findByIdAndDelete(stockId);
            if (!deletedStock) {
                return res.status(404).send('Stock item not found');
            }

            res.redirect('/list');
        } catch (err) {
            next(err);
        }
    };

     app.get('/api/stocks', apiListStocks);
    app.get('/api/stocks/:name', apiGetStock);
    app.post('/api/stocks/Create', apiCreateStock);
    app.put('/api/stocks/:name', apiUpdateStock);
    app.delete('/api/stocks/:name', apiDeleteStock);


    app.get('/create', isLoggedIn, (req, res) => {
        res.status(200).render('create', {
            user: req.user || 'demo',
                error: null
        });
    });

    app.post('/create', isAdmin, upload.none(), (req, res, next) => {
        handle_Create(req, res, next);
    });

    app.get('/list', isLoggedIn, (req, res, next) => {
        handle_list(req, res, next);
    });

    app.get('/find', isLoggedIn, (req, res, next) => {
        handle_find(req, res, next);
    });

    app.post('/find', isLoggedIn, (req, res, next) => {
        handle_find(req, res, next);
    });

    app.get('/details', isLoggedIn, (req, res, next) => {
        handle_Details(req, res, next);
    });

    app.get('/edit', isAdmin, (req, res, next) => {
        if (!req.query._id) return res.redirect('/list');
        handle_Edit(req, res, next);
    });

    app.post('/update', isAdmin, upload.none(), (req, res, next) => {
        handle_Update(req, res, next);
    });

    app.get('/delete', isAdmin, (req, res, next) => {
        handle_DeletePage(req, res, next);
    });

    app.post('/delete', isAdmin, (req, res, next) => {
        handle_Delete(req, res, next);
    });
    
// ================= Admin User Management Routes =================

// 1. check all account（only Admin）
app.get('/users', isLoggedIn, isAdmin, async (req, res, next) => {
    try {
        const users = await User.find({})
            .select('-password')
            .sort({ createdAt: -1 })
            .lean();

        res.status(200).render('users', {
            user: req.user,
            users
        });
    } catch (err) {
        next(err);
    }
});

// 2. change role（staff <-> admin）
app.post('/users/:id/role', isLoggedIn, isAdmin, async (req, res, next) => {
    try {
        const targetId = req.params.id;
        const newRole = req.body.role;

        if (!mongoose.isValidObjectId(targetId)) {
            return res.status(400).send('Invalid user ID');
        }
        if (!['staff', 'admin'].includes(newRole)) {
            return res.status(400).send('Invalid role');
        }
        // prevent Admin change own role
        if (String(req.user._id) === targetId && newRole !== 'admin') {
            return res.status(400).send('Cannot remove your own admin role!');
        }

        await User.findByIdAndUpdate(targetId, { role: newRole }, { runValidators: true });
        res.redirect('/users');
    } catch (err) {
        next(err);
    }
});

// 3. delete account
app.post('/users/:id/delete', isLoggedIn, isAdmin, async (req, res, next) => {
    try {
        const targetId = req.params.id;

        if (!mongoose.isValidObjectId(targetId)) {
            return res.status(400).send('Invalid user ID');
        }
        // prevent Admin delete own account
        if (String(req.user._id) === targetId) {
            return res.status(400).send('Cannot delete your own account!');
        }

        await User.findByIdAndDelete(targetId);
        res.redirect('/users');
    } catch (err) {
        next(err);
    }
});

    app.listen(port, () => {
        console.log(`Server running at http://localhost:${port}`);
    });
