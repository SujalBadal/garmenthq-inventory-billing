import "dotenv/config";
import app from "./app.js";
import { connectDB } from "./config/db.js";
import { validateEnvironment } from "./config/env.js";

const port = Number(process.env.PORT) || 5000;

try {
  validateEnvironment();
  await connectDB();
  app.listen(port, () => console.log(`API server listening on port ${port}`));
} catch (error) {
  console.error(`Server startup failed: ${error.message}`);
  process.exit(1);
}
