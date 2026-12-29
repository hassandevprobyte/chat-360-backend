// Environment Variables
const env = require("./env");

const allowedOrigins = [new URL(env.APP_URL).origin, ...(env.NODE_ENV === "production" ? [] : ["http://localhost:5176", "http://localhost:4176"])];

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error("Not allowed by CORS"));
    }
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
  optionsSuccessStatus: 200,
};

module.exports = { allowedOrigins, corsOptions };
