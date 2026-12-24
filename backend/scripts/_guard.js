// Safety check for scripts that change or replace data. Call guard('script name') right after dotenv.
// It refuses to run against a hosted (Atlas) database unless you confirm with ALLOW_REMOTE_DB=yes.
module.exports = (name) => {
  const uri = process.env.MONGO_URI || '';
  const local = /^mongodb:\/\/(127\.0\.0\.1|localhost)/.test(uri);
  if (!local && process.env.ALLOW_REMOTE_DB !== 'yes') {
    console.error(`${name}: MONGO_URI is not a local database, so this script will not run (it changes or replaces data).\nIf you really mean it, take a backup first and run again with ALLOW_REMOTE_DB=yes.`);
    process.exit(1);
  }
};
