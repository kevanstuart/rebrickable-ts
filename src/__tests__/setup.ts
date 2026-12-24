// Load the API key and test account for the live tests from a local .env, if present
try {
  process.loadEnvFile();
} catch {
  // no .env file
}
