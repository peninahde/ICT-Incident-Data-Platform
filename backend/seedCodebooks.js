const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const csv = require('fast-csv');
require('dotenv').config({ path: path.join(__dirname, '../.devcontainer/.env') });

// Connect using your existing environment variables
const client = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    database: process.env.POSTGRES_DB,
    user: process.env.POSTGRES_USER,
    password: process.env.POSTGRES_PASSWORD
});

const codebooks = [
    { file: 'attack_type.csv', table: 'attack_type_lookup', cols: ['code', 'value'] },
    { file: 'im_stat.csv', table: 'im_stat_lookup', cols: ['code', 'value'] },
    { file: 'mar_stat.csv', table: 'mar_stat_lookup', cols: ['code', 'value'] },
    { file: 'region_lookup.csv', table: 'region_lookup', cols: ['code', 'value'] },
    { file: 'targ_type.csv', table: 'targ_type_lookup', cols: ['code', 'value'] },
    { file: 'ter_sex.csv', table: 'ter_sex_lookup', cols: ['code', 'value'] },
    { file: 'weap_type.csv', table: 'weap_type_lookup', cols: ['code', 'value'] },
    { file: 'country.csv', table: 'country_lookup', cols: ['code', 'value', 'region_code'] },
    { file: 'targ_subtype.csv', table: 'targ_subtype_lookup', cols: ['target_type_code', 'subtype_code', 'value'] },
    { file: 'weap_subtype.csv', table: 'weap_subtype_lookup', cols: ['weapon_type_code', 'subtype_code', 'value'] }
];

async function seed() {
    await client.connect();
    console.log("Connected to PostgreSQL successfully.");

    // Run the migration table layout first
    const sqlSchema = fs.readFileSync(path.join(__dirname, 'db-migrations', 'init_codebooks.sql'), 'utf8');
    await client.query(sqlSchema);
    console.log("Database lookup tables verified/created.");

    for (const book of codebooks) {
        const filePath = path.join(__dirname, 'codebooks', book.file);
        if (!fs.existsSync(filePath)) {
            console.log(`Skipping ${book.file} - file not found in /codebooks`);
            continue;
        }

        console.log(`Processing ${book.file}...`);
        // Clear old lookups to prevent primary key duplicates if rerun
        await client.query(`TRUNCATE TABLE ${book.table} CASCADE;`);

        let rows = [];
        fs.createReadStream(filePath)
            .pipe(csv.parse({ headers: true }))
            .on('data', row => rows.push(row))
            .on('end', async () => {
                try {
                    for (const row of rows) {
                        const colNames = book.cols.join(', ');
                        const placeholders = book.cols.map((_, i) => `$${i + 1}`).join(', ');
                        const values = book.cols.map(col => row[col]);

                        await client.query(
                            `INSERT INTO ${book.table} (${colNames}) VALUES (${placeholders})`,
                            values
                        );
                    }
                    console.log(`✅ Successfully loaded ${rows.length} rows into ${book.table}`);
                } catch (err) {
                    console.error(`Error loading rows for ${book.table}:`, err.message);
                }
            });
    }
}

seed().catch(console.error);