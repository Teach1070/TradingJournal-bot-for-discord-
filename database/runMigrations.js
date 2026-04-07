/**
 * Database Migration Runner
 * Executes SQL migrations for PostgreSQL
 */

const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

async function runMigrations() {
    const client = await pool.connect();
    
    try {
        console.log('🔄 Running database migrations...');
        
        // Create migrations tracking table
        await client.query(`
            CREATE TABLE IF NOT EXISTS migrations (
                id SERIAL PRIMARY KEY,
                filename VARCHAR(255) UNIQUE NOT NULL,
                executed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
            )
        `);
        
        // Get list of executed migrations
        const { rows: executedMigrations } = await client.query(
            'SELECT filename FROM migrations ORDER BY executed_at'
        );
        const executedFiles = executedMigrations.map(row => row.filename);
        
        // Read migration files
        const migrationsDir = path.join(__dirname, 'migrations');
        const files = fs.readdirSync(migrationsDir)
            .filter(f => f.endsWith('.sql'))
            .sort();
        
        for (const file of files) {
            if (executedFiles.includes(file)) {
                console.log(`⏭️  Skipping ${file} (already executed)`);
                continue;
            }
            
            console.log(`📝 Executing ${file}...`);
            const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
            
            await client.query(sql);
            await client.query(
                'INSERT INTO migrations (filename) VALUES ($1)',
                [file]
            );
            
            console.log(`✅ ${file} executed successfully`);
        }
        
        console.log('✅ All migrations completed');
        
    } catch (err) {
        console.error('❌ Migration error:', err);
        throw err;
    } finally {
        client.release();
        await pool.end();
    }
}

runMigrations().catch(err => {
    console.error(err);
    process.exit(1);
});
