const allowedOrigins = ["http://localhost:5176", "http://localhost:4176", "https://2w5fh366-5176.inc1.devtunnels.ms", "https://2w5fh366-4176.inc1.devtunnels.ms"];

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
