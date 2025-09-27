import express from 'express';
import bodyParser from 'body-parser';
import urlshortnerRoutes from './routes/shortner.route.js';
import authRoutes from './routes/auth.route.js';
import cookieParser from 'cookie-parser';
import requestIp from 'request-ip';
import { verifyAuthentication } from './middlewares/auth.middleware.js';
import session from 'express-session';
import flash from 'connect-flash';

const app = express();
app.use(express.static('public'));
app.use(express.urlencoded({ extended: true }));

app.set('view engine', 'ejs');
app.use(cookieParser());
app.use(bodyParser.json());
// Routes
app.use(cookieParser());

app.use(
  session({
    secret: 'keyboard cat',
    resave: true,
    saveUninitialized: false,
  })
);
app.use(flash());
app.use(requestIp.mw());

app.use(verifyAuthentication);

app.use((req, res, next) => {
  res.locals.user = req?.user; // locals me user dal diya
  next(); // zaroor call karna hai warna request hang ho jayegi
});

app.use(authRoutes);
app.use(urlshortnerRoutes);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () =>
  console.log(`:rocket: Server running at http://localhost:${PORT}`)
);
