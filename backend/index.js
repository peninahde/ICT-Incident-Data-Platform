const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '../.devcontainer/.env') });

const app = express();
const PORT = process.env.PORT || 5001;

app.use(cors());
app.use(express.json());

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

// Diagnostic hook to catch silent connection failures
pool.connect((err, client, release) => {
    if (err) {
        return console.error('❌ DATABASE CONNECTION CRASH:', err.stack);
    }
    console.log('✅ Connected to PostgreSQL database successfully!');
    release();
});

// Dynamic lookup endpoint to populate search suggestion vectors
app.get('/api/options/:columnName', async (req, res) => {
  try {
    const { columnName } = req.params;
    
    // Whitelist allowed columns to prevent raw malicious database injection queries
    const allowedColumns = [
      'country', 'region', 'attacktype1', 'attacktype2', 
      'weaptype1', 'weaptype2', 'targtype1', 'targtype2',
      'targsubtype1', 'targsubtype2', 'weapsubtype1', 'weapsubtype2'
    ];

    if (!allowedColumns.includes(columnName)) {
      return res.status(400).json({ error: "Invalid lookup column request matrix" });
    }

    // Query distinct values and omit any null/empty rows from cluttering the dropdown
    const queryText = `
      SELECT DISTINCT ${columnName} AS value 
      FROM "iated_data" 
      WHERE ${columnName} IS NOT NULL AND ${columnName} != ''
      ORDER BY ${columnName} ASC;
    `;
    
    const result = await pool.query(queryText);
    
    // Map the records into clean text-only options arrays
    const optionsList = result.rows.map(row => row.value);
    res.json(optionsList);
  } catch (error) {
    console.error(`Failed executing dynamic options loop for ${req.params.columnName}:`, error);
    res.status(500).json({ error: "Internal lookup database engine failure" });
  }
});

// A simple test route that fetches just the first 5 rows with no joins or filters
app.get('/api/test-db', async (req, res) => {
    try {
        // Just select everything from your main table, capped at 5 rows
        const result = await pool.query('SELECT * FROM iated_data LIMIT 5;');
        console.log(`✅ Sanity query hit! Found ${result.rows.length} rows.`);
        res.json(result.rows);
    } catch (err) {
        console.error("❌ Sanity query completely failed:", err.message);
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/incidents', async (req, res) => {
    try {
        const { search } = req.query;

        let queryText = `
            SELECT 
                i."ID" AS incident_id, i.date AS incident_date, i.dayweek, i.summary, i.city, i.provstate, i.motive, i.polmov, i.doubter,
                i.nkill, i.nkillter, i.nwound, i.nwoundter, i.terage, i.countryres, i.ternat, i.ternat2, i.socmed_link,
                i.cite1, i.cite2, i.cite3, i.helper, i.query,
                i."Intern Name" AS intern_name, i."Review by" AS reviewer_name, i.soctype1, i.soctype2, i.soctype3,
                i.attacktype2, i.targtype2, i.targsubtype2, i.weaptype2, i.weapsubtype2,

                -- Codebook Translations
                a.value AS attack_type, m.value AS marital_status, ims.value AS immigration_status, ts.value AS terrorist_sex,
                c.value AS country_name, r.value AS region_name, tt.value AS target_type, tst.value AS target_subtype,
                wt.value AS weapon_type, wst.value AS weapon_subtype, n.value AS nationality_name, n2.value AS nationality_name2

                -- Flag Translations
                CASE WHEN i.success = 1 THEN 'Yes' ELSE 'No' END AS success,
                CASE WHEN i.crit1 = 1 THEN 'Yes' ELSE 'No' END AS crit1,
                CASE WHEN i.crit2 = 1 THEN 'Yes' ELSE 'No' END AS crit2,
                CASE WHEN i.crit3 = 1 THEN 'Yes' ELSE 'No' END AS crit3,
                CASE WHEN i.crim = 1 THEN 'Yes' ELSE 'No' END AS crim,
                CASE WHEN i.socmed = 1 THEN 'Yes' ELSE 'No' END AS socmed,
                CASE WHEN i.announce = 1 THEN 'Yes' ELSE 'No' END AS announce,
                CASE WHEN i.doubter = '1' THEN 'Doubt' WHEN i.doubter = '0' THEN 'Terrorism' ELSE 'Unknown' END AS doubter

            FROM iated_data i
            LEFT JOIN attack_type_lookup a ON i.attacktype1 = a.code
            LEFT JOIN mar_stat_lookup m ON i.marstat = m.code
            LEFT JOIN im_stat_lookup ims ON i.imstat = ims.code
            LEFT JOIN ter_sex_lookup ts ON i.tersex = ts.code

            LEFT JOIN country_lookup c ON i.country = c.code
            LEFT JOIN country_lookup n ON i.ternat = n.code
            LEFT JOIN country_lookup n2 ON i.ternat2 = n2.code


            LEFT JOIN region_lookup r ON c.region_code = r.code

            LEFT JOIN targ_type_lookup tt ON i.targtype1 = tt.code
            LEFT JOIN targ_subtype_lookup tst ON i.targtype1 = tst.target_type_code AND i.targsubtype1 = tst.subtype_code
            LEFT JOIN weap_type_lookup wt ON i.weaptype1 = wt.code
            LEFT JOIN weap_subtype_lookup wst ON i.weaptype1 = wst.weapon_type_code AND i.weapsubtype1 = wst.subtype_code
        `;

        let whereClauses = [];
        let queryParams = [];

        // 🛠️ 1. DEFINE FILTER MAPS (Grouped by how they match in the database)
        
        // Standard Text Columns (Uses straight case-insensitive ILIKE)
        const textFilters = [
            { param: 'id', col: 'i."ID"' },
            { param: 'city', col: 'i.city' },
            { param: 'provstate', col: 'i.provstate' },
            { param: 'internName', col: 'i."Intern Name"' },
            { param: 'reviewBy', col: 'i."Review by"' },
            { param: 'soctype1', col: 'i.soctype1' },
            { param: 'soctype2', col: 'i.soctype2' },
            { param: 'soctype3', col: 'i.soctype3' },
            { param: 'nwound', col: 'i.nwound' },
            { param: 'terage', col: 'i.terage' },
            { param: 'ternat', col: 'n.value' },
            { param: 'ternat2', col: 'n2.value' },
            // Mapped Codebook Translations from Dropdowns
            { param: 'country', col: 'c.value' },
            { param: 'region', col: 'r.value' },
            { param: 'attacktype1', col: 'a.value' },
            { param: 'weaptype1', col: 'wt.value' },
            { param: 'weapsubtype1', col: 'wst.value' },
            { param: 'targtype1', col: 'tt.value' },
            { param: 'targsubtype1', col: 'tst.value' },
            { param: 'marstat', col: 'm.value' },
            { param: 'imstat', col: 'ims.value' },
            { param: 'tersex', col: 'ts.value' }
        ];

        // Paragraph/URL Columns (Uses ILIKE with % wildcards to search inside text strings)
        const wildcardFilters = [
            { param: 'polmov', col: 'i.polmov' },
            { param: 'motive', col: 'i.motive' },
            { param: 'socmed_link', col: 'i.socmed_link' },
            { param: 'helper', col: 'i.helper' },
            { param: 'query', col: 'i.query' }
        ];

        // Exact Matches (Uses standard numerical/date equality '=')
        const exactFilters = [
            { param: 'date', col: 'i.date' },
            { param: 'dayweek', col: 'i.dayweek' },
            { param: 'nkill', col: 'i.nkill' },
            { param: 'nkillter', col: 'i.nkillter' },
            { param: 'nwoundter', col: 'i.nwoundter' },
            { param: 'countryres', col: 'i.countryres' },
            { param: 'attacktype2', col: 'i.attacktype2' },
            { param: 'targtype2', col: 'i.targtype2' },
            { param: 'targsubtype2', col: 'i.targsubtype2' },
            { param: 'weaptype2', col: 'i.weaptype2' },
            { param: 'weapsubtype2', col: 'i.weapsubtype2' },
            { param: 'success', col: 'i.success' },
            { param: 'crit1', col: 'i.crit1' },
            { param: 'crit2', col: 'i.crit2' },
            { param: 'crit3', col: 'i.crit3' },
            { param: 'crim', col: 'i.crim' },
            { param: 'socmed', col: 'i.socmed' },
            { param: 'announce', col: 'i.announce' },
            { param: 'doubter', col: 'i.doubter' }
        ];

        // 🔄 2. AUTOMATED LOOPING ENGINE (Replaces all individual if statements!)
        
        textFilters.forEach(filter => {
            if (req.query[filter.param] !== undefined && req.query[filter.param] !== '') {
                queryParams.push(req.query[filter.param]);
                whereClauses.push(`${filter.col} ILIKE $${queryParams.length}`);
            }
        });

        wildcardFilters.forEach(filter => {
            if (req.query[filter.param] !== undefined && req.query[filter.param] !== '') {
                queryParams.push(`%${req.query[filter.param]}%`);
                whereClauses.push(`${filter.col} ILIKE $${queryParams.length}`);
            }
        });

        exactFilters.forEach(filter => {
            if (req.query[filter.param] !== undefined && req.query[filter.param] !== '') {
                queryParams.push(req.query[filter.param]);
                whereClauses.push(`${filter.col} = $${queryParams.length}`);
            }
        });

        // 🔍 3. OMNI-SEARCH COVERS ALL 50 SECTIONS
        if (search) {
            queryParams.push(`%${search}%`);
            const searchIdx = queryParams.length;

            const broadTextColumns = [
                'i."ID"', 'i.provstate', 'i.city', 'i.summary', 'i.doubter', 'i.polmov', 'i.motive', 
                'i.nwound', 'i.terage', 'i.socmed_link', 'i.cite1', 'i.cite2', 'i.cite3', 'i.helper', 
                'i.query', 'i."Intern Name"', 'i."Review by"', 'i.soctype1', 'i.soctype2', 'i.soctype3',
                'c.value', 'r.value', 'a.value', 'tt.value', 'tst.value', 'wt.value', 'wst.value', 'm.value', 'ims.value', 'ts.value',
                'i.date::text', 'i.dayweek::text', 'i.country::text', 'i.region::text', 'i.crit1::text', 'i.crit2::text', 
                'i.crit3::text', 'i.success::text', 'i.attacktype1::text', 'i.attacktype2::text', 'i.targtype1::text', 
                'i.targsubtype1::text', 'i.targtype2::text', 'i.targsubtype2::text', 'i.weaptype1::text', 'i.weapsubtype1::text', 
                'i.weaptype2::text', 'i.weapsubtype2::text', 'i.nkill::text', 'i.nkillter::text', 'i.nwoundter::text', 
                'i.tersex::text', 'i.countryres::text', 'i.ternat::text', 'i.ternat2::text', 'i.marstat::text', 'i.imstat::text', 
                'i.crim::text', 'i.socmed::text', 'i.announce::text'
            ];

            const searchConditions = broadTextColumns.map(col => `${col} ILIKE $${searchIdx}`);
            
            if (search.toLowerCase() === 'yes') {
                searchConditions.push(`i.success = 1`, `i.crit1 = 1`, `i.crit2 = 1`, `i.crit3 = 1`, `i.crim = 1`, `i.socmed = 1`, `i.announce = 1`);
            } else if (search.toLowerCase() === 'no') {
                searchConditions.push(`i.success = 0`, `i.crit1 = 0`, `i.crit2 = 0`, `i.crit3 = 0`, `i.crim = 0`, `i.socmed = 0`, `i.announce = 0`);
            } else if (search.toLowerCase() === 'doubt') {
                searchConditions.push(`i.doubter = '1'`);
            } else if (search.toLowerCase() === 'terrorism') {
                searchConditions.push(`i.doubter = '0'`);
            }

            whereClauses.push(`(${searchConditions.join(' OR ')})`);
        }

        if (whereClauses.length > 0) {
            queryText += ` WHERE ` + whereClauses.join(' AND ');
        }

        queryText += ` ORDER BY i.date DESC;`;

        const result = await pool.query(queryText, queryParams);
        res.json(result.rows);

    } catch (err) {
        console.error("Consolidated Search Engine Failure:", err.message);
        res.status(500).json({ error: "Query engine loop failure." });
    }
});
app.post('/api/incidents', async (req, res) => {
    const data = req.body;
    
    // 1. Generate a unique 12-character System ID string (e.g., 202605280001)
    const systemId = new Date().toISOString().slice(0,10).replace(/-/g,'') + 
                     String(Math.floor(1000 + Math.random() * 9000));

    // 2. 📅 ROBUST DATE VALIDATION & STANDARDIZATION ENGINE
    let validatedDate = null;
    if (data.date && data.date.trim() !== '') {
        const parsedDate = new Date(data.date);
        
        // Check if the string converted into a structurally valid calendar date timestamp
        if (!isNaN(parsedDate.getTime())) {
            // Isolate individual values and pad out zeroes to guarantee clean YYYY-MM-DD structural layouts
            const year = parsedDate.getFullYear();
            const month = String(parsedDate.getMonth() + 1).padStart(2, '0');
            const day = String(parsedDate.getDate()).padStart(2, '0');
            
            validatedDate = `${year}-${month}-${day}`; 
        } else {
            console.warn(`⚠️ Received anomalous date parsing format value: "${data.date}". Reverting field to NULL.`);
        }
    }

    const queryText = `
        INSERT INTO "iated_data" (
            "ID", "date", "provstate", "city", "summary", "motive", "imstat", "cite1", "cite2", "intern_name", "review_by",
            "country", "region", "attacktype1", "targtype1", "weaptype1", "ternat", "ternat2"
        ) VALUES (
            $1, 
            $2, -- 🌟 Passes our pre-formatted validatedDate string or literal null safely now
            $3, $4, $5, $6, $7, $8, $9, $10, $11,
            
            -- 🔀 THE LOOKUP MATRIX: Translates frontend dropdown words into DB integers on the fly
            (SELECT code FROM country_lookup WHERE value = $12 LIMIT 1),
            (SELECT code FROM region_lookup WHERE value = $13 LIMIT 1),
            (SELECT code FROM attack_lookup WHERE value = $14 LIMIT 1),
            (SELECT code FROM target_lookup WHERE value = $15 LIMIT 1),
            (SELECT code FROM weapon_lookup WHERE value = $16 LIMIT 1),
            (SELECT code FROM country_lookup WHERE value = $17 LIMIT 1), 
            (SELECT code FROM country_lookup WHERE value = $18 LIMIT 1)
        ) RETURNING *;
    `;

    // Swap 'data.date' with our newly managed 'validatedDate' variable
    const values = [
        systemId, validatedDate, data.provstate, data.city, data.summary, data.motive, data.imstat, data.cite1, data.cite2, data.intern_name, data.review_by,
        data.country, data.region, data.attacktype1, data.targtype1, data.weaptype1, data.ternat, data.ternat2
    ];

    try {
        const result = await pool.query(queryText, values);
        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error("Database constraint validation error:", err);
        res.status(500).json({ error: "Failed to create record entry due to structural mismatch." });
    }
});

app.listen(PORT, () => {
    console.log(`🚀 Production-grade consolidated loop engine online on http://localhost:${PORT}`);
});