import { closeDatabase, connectDatabase } from "./database.js";

connectDatabase()
  .then(() => console.log("MongoDB indexes are ready."))
  .catch((error: unknown) => {
    console.error("Could not create MongoDB indexes:", error);
    process.exitCode = 1;
  })
  .finally(closeDatabase);
