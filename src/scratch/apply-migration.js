const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// 1. Resolve .env.local file to check for connection variables
const envPath = path.join(__dirname, '..', '..', '.env.local');
let databaseUrl = '';

if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  const dbUrlMatch = envContent.match(/DATABASE_URL=(.+)/);
  if (dbUrlMatch) {
    databaseUrl = dbUrlMatch[1].trim();
  }
}

// 2. Fallback to process.env
databaseUrl = databaseUrl || process.env.DATABASE_URL;

if (!databaseUrl) {
  console.error('\x1b[31mError: DATABASE_URL environment variable is missing in .env.local\x1b[0m');
  console.log('Please add the PostgreSQL connection string to your .env.local file:');
  console.log('DATABASE_URL=postgresql://postgres:[password]@db.[project-ref].supabase.co:5432/postgres\n');
  console.log('You can find this in your Supabase Dashboard under:');
  console.log('Project Settings -> Database -> Connection String -> URI (Mode: Transaction or Session)\n');
  process.exit(1);
}

// 3. Ensure the 'pg' library is installed
try {
  require.resolve('pg');
} catch (e) {
  console.log('Dependency "pg" is missing. Installing pg automatically...');
  try {
    execSync('npm install pg', { stdio: 'inherit', cwd: path.join(__dirname, '..', '..') });
    console.log('\x1b[32mSuccessfully installed pg!\x1b[0m\n');
  } catch (err) {
    console.error('\x1b[31mFailed to install "pg" package. Please run: npm install pg\x1b[0m');
    process.exit(1);
  }
}

const { Client } = require('pg');

async function runMigration() {
  const sqlPath = path.join(__dirname, '..', '..', 'supabase', 'migrations', '20260621000000_slack_init.sql');
  if (!fs.existsSync(sqlPath)) {
    console.error(`\x1b[31mMigration file not found at ${sqlPath}\x1b[0m`);
    process.exit(1);
  }

  const sqlContent = fs.readFileSync(sqlPath, 'utf8');
  console.log('Connecting to Supabase PostgreSQL database...');
  
  const client = new Client({
    connectionString: databaseUrl,
    ssl: { rejectUnauthorized: false } // Required for Supabase ssl connection
  });

  try {
    await client.connect();
    console.log('\x1b[32mConnected successfully!\x1b[0m');
    console.log('Applying migration SQL script (creating tables, indexes, RLS policies)...');

    // Split SQL by statements or run as a single query block
    await client.query(sqlContent);

    console.log('\x1b[32m✓ Database tables and RLS policies successfully applied to Supabase!\x1b[0m');
  } catch (err) {
    console.error('\x1b[31mFailed to run database migration:\x1b[0m', err);
  } finally {
    await client.end();
  }
}

runMigration();
