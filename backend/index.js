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

pool.connect((err, client, release) => {
    if (err) return console.error('❌ DATABASE CONNECTION CRASH:', err.stack);
    console.log('✅ Connected to PostgreSQL database successfully!');
    release();
});

app.use((req, res, next) => {
    console.log(`DEBUG: Received request for ${req.method} ${req.url}`);
    next();
});

// Dedicated endpoint for intake form dropdowns (flags only)
app.get('/api/flags/:columnName', (req, res) => {
  const { columnName } = req.params;
  const yesNoFlags = ['success','crit1','crit2','crit3','crim','socmed','announce'];
  if (yesNoFlags.includes(columnName)) 
    return res.json([{ code: 1, value: 'Yes' }, { code: 0, value: 'No' }]);
  if (columnName === 'doubter') 
    return res.json([{ code: '1', value: 'Doubt' }, { code: '0', value: 'Terrorism' }, { code: '99', value: 'Unknown' }]);
  return res.status(404).json({ error: 'Not a flag column' });
});

app.get('/api/options/:columnName', async (req, res) => {
  const { columnName } = req.params;
  console.log(`>>> HIT /api/options/${columnName}`); // proof this route is running

  const tableMap = {
    'country':      'country_lookup',
    'region':       'region_lookup',
    'attacktype1':  'attack_type_lookup',
    'attacktype2':  'attack_type_lookup',
    'targtype1':    'targ_type_lookup',
    'targtype2':    'targ_type_lookup',
    'weaptype1':    'weap_type_lookup',
    'weaptype2':    'weap_type_lookup',
    'targsubtype1': 'targ_subtype_lookup',
    'targsubtype2': 'targ_subtype_lookup',
    'weapsubtype1': 'weap_subtype_lookup',
    'weapsubtype2': 'weap_subtype_lookup',
    'imstat':       'im_stat_lookup',
    'marstat':      'mar_stat_lookup',
    'tersex':       'ter_sex_lookup',
  };

    const tableName = tableMap[columnName];
    if (!tableName) return res.status(404).json({ error: 'Table not found' });

    try {
    const result = await pool.query(`SELECT * FROM ${tableName} ORDER BY 1 ASC`);
    console.log(`>>> FIRST ROW:`, result.rows[0]); // show exactly what pg returns
    res.json(result.rows);
  } catch (err) {
    console.error('Codebook fetch failed:', err);
    res.status(500).json({ error: 'Failed to fetch table data' });
  }
});

// 2️⃣ MAIN INCIDENTS GRID & SEARCH ENDPOINT
app.get('/api/incidents', async (req, res) => {
    //console.log("ROUTE HIT: Attempting to query database...");
    try {
        //const client = await pool.connect(); 
        //console.log("CLIENT CONNECTED!");
        const { search } = req.query;

        let queryText = `
            SELECT 
                i."ID" AS incident_id, i.date AS incident_date, i.dayweek, i.summary, i.city, i.provstate, i.motive, i.polmov, i.doubter,
                i.nkill, i.nkillter, i.nwound, i.nwoundter, i.terage, i.socmed_link,
                i.cite1, i.cite2, i.cite3, i.helper, i.query,
                i."Intern Name" AS intern_name, i."Review by" AS reviewer_name, i.soctype1, i.soctype2, i.soctype3,

                -- Codebook Translations
                a.value AS attack_type, a2.value AS attacktype2, 
                m.value AS marital_status, ims.value AS immigration_status, ts.value AS terrorist_sex,
                c.value AS country_name, cr.value AS countryres, r.value AS region_name, 
                tt.value AS target_type, tt2.value AS targtype2, 
                tst.value AS target_subtype, tst2.value AS targsubtype2, 
                wt.value AS weapon_type, wt2.value AS weaptype2, 
                wst.value AS weapon_subtype, wst2.value AS weapsubtype2,
                n.value AS nationality_name, n2.value AS nationality_name2,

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
            LEFT JOIN mar_stat_lookup m ON i.marstat = m.code
            LEFT JOIN im_stat_lookup ims ON i.imstat = ims.code
            LEFT JOIN ter_sex_lookup ts ON i.tersex = ts.code
            LEFT JOIN country_lookup c ON i.country = c.code
            LEFT JOIN country_lookup n ON i.ternat = n.code
            LEFT JOIN country_lookup n2 ON i.ternat2 = n2.code
            LEFT JOIN country_lookup cr ON i.countryres = cr.code
            LEFT JOIN region_lookup r ON c.region_code = r.code
            LEFT JOIN attack_type_lookup a ON i.attacktype1 = a.code
            LEFT JOIN attack_type_lookup a2 ON i.attacktype2 = a2.code
            LEFT JOIN targ_type_lookup tt ON i.targtype1 = tt.code
            LEFT JOIN targ_type_lookup tt2 ON i.targtype2 = tt2.code
            LEFT JOIN targ_subtype_lookup tst ON i.targtype1 = tst.target_type_code AND i.targsubtype1 = tst.subtype_code
            LEFT JOIN targ_subtype_lookup tst2 ON i.targtype2 = tst2.target_type_code AND i.targsubtype2 = tst2.subtype_code
            LEFT JOIN weap_type_lookup wt ON i.weaptype1 = wt.code
            LEFT JOIN weap_type_lookup wt2 ON i.weaptype2 = wt2.code
            LEFT JOIN weap_subtype_lookup wst ON i.weaptype1 = wst.weapon_type_code AND i.weapsubtype1 = wst.subtype_code
            LEFT JOIN weap_subtype_lookup wst2 ON i.weaptype2 = wst2.weapon_type_code AND i.weapsubtype2 = wst2.subtype_code
        `;

        let whereClauses = [];
        let queryParams = [];

        const textFilters = [
            { param: 'id', col: 'i."ID"' },
            { param: 'city', col: 'i.city' },
            { param: 'provstate', col: 'i.provstate' },
            { param: 'internName', col: 'i."Intern Name"' },
            { param: 'reviewBy', col: 'i."Review by"' },
            { param: 'soctype1', col: 'i.soctype1' },
            { param: 'soctype2', col: 'i.soctype2' },
            { param: 'soctype3', col: 'i.soctype3' },
            { param: 'country', col: 'c.value' },
            { param: 'region', col: 'r.value' },
            { param: 'ternat', col: 'n.value' },
            { param: 'ternat2', col: 'n2.value' },
            { param: 'countryres', col: 'cr.value' },
            { param: 'attacktype1', col: 'a.value' },
            { param: 'attacktype2', col: 'a2.value' },
            { param: 'weaptype1', col: 'wt.value' },
            { param: 'weaptype2', col: 'wt2.value' },
            { param: 'weapsubtype1', col: 'wst.value' },
            { param: 'weapsubtype2', col: 'wst2.value' },
            { param: 'targtype1', col: 'tt.value' },
            { param: 'targtype2', col: 'tt2.value' },
            { param: 'targsubtype1', col: 'tst.value' },
            { param: 'targsubtype2', col: 'tst2.value' },
            { param: 'marstat', col: 'm.value' },
            { param: 'imstat', col: 'ims.value' },
            { param: 'tersex', col: 'ts.value' }
        ];

        const wildcardFilters = [
            { param: 'polmov', col: 'i.polmov' },
            { param: 'motive', col: 'i.motive' },
            { param: 'socmed_link', col: 'i.socmed_link' },
            { param: 'helper', col: 'i.helper' },
            { param: 'query', col: 'i.query' }
        ];

        const exactFilters = [
            { param: 'date', col: 'i.date' },
            { param: 'dayweek', col: 'i.dayweek' },
            { param: 'nkill', col: 'i.nkill' },
            { param: 'nkillter', col: 'i.nkillter' },
            { param: 'nwound', col: 'i.nwound' },
            { param: 'nwoundter', col: 'i.nwoundter' },
            { param: 'terage', col: 'i.terage' },
            { param: 'success', col: 'i.success' },
            { param: 'crit1', col: 'i.crit1' },
            { param: 'crit2', col: 'i.crit2' },
            { param: 'crit3', col: 'i.crit3' },
            { param: 'crim', col: 'i.crim' },
            { param: 'socmed', col: 'i.socmed' },
            { param: 'announce', col: 'i.announce' },
            { param: 'doubter', col: 'i.doubter' }
        ];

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

        if (whereClauses.length > 0) {
            queryText += ` WHERE ` + whereClauses.join(' AND ');
        }
        queryText += ` ORDER BY i.date DESC;`;

        const result = await pool.query(queryText, queryParams);
        res.json(result.rows);
        //const result = await client.query(queryText, queryParams);
        //client.release();
        //res.json(result.rows);

    } catch (err) {
        //console.error("Consolidated Search Engine Failure:", err.message);
        console.error("DEBUG ERROR:", err);
        res.status(500).json({ error: err.message });
    }
});

// 3️⃣ INTAKE SAVE ENDPOINT
app.post('/api/incidents', async (req, res) => {
    const data = req.body;
    const systemId = new Date().toISOString().slice(0,10).replace(/-/g,'') + String(Math.floor(1000 + Math.random() * 9000));

    let validatedDate = null;
    if (data.date && data.date.trim() !== '') {
        const parsedDate = new Date(data.date);
        if (!isNaN(parsedDate.getTime())) {
            const year = parsedDate.getFullYear();
            const month = String(parsedDate.getMonth() + 1).padStart(2, '0');
            const day = String(parsedDate.getDate()).padStart(2, '0');
            validatedDate = `${year}-${month}-${day}`; 
        }
    }

    // 🌟 THE "YES/NO" PARSER: Converts frontend text back into DB numbers
    const parseYesNo = (val) => val === 'Yes' ? 1 : (val === 'No' ? 0 : null);
    const parseDoubter = (val) => val === 'Doubt' ? '1' : (val === 'Terrorism' ? '0' : null);

    const queryText = `
        INSERT INTO "iated_data" (
            "ID", "date", "provstate", "city", "summary", "motive", "cite1", "cite2", "intern_name", "review_by",
            
            -- Binary Flags
            "crit1", "crit2", "crit3", "success", "doubter",
            "crim", "socmed", "announce",
            
            -- Lookups
            "imstat", "country", "region", "countryres", "ternat", "ternat2",
            "tersex", "marstat",
            "attacktype1", "attacktype2",
            "targtype1", "targtype2",
            "weaptype1", "weaptype2",
            "targsubtype1", "targsubtype2",
            "weapsubtype1", "weapsubtype2"
        ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
            
            -- Insert parsed flags
            $11, $12, $13, $14, $15,
            $16, $17, $18,
            
            -- 🔀 INVERSE TRANSLATION MATRIX
            (SELECT code FROM im_stat_lookup WHERE value = $19 LIMIT 1),
            (SELECT code FROM country_lookup WHERE value = $20 LIMIT 1),
            (SELECT code FROM region_lookup WHERE value = $21 LIMIT 1),
            (SELECT code FROM country_lookup WHERE value = $22 LIMIT 1),
            (SELECT code FROM country_lookup WHERE value = $23 LIMIT 1),
            (SELECT code FROM country_lookup WHERE value = $24 LIMIT 1),
            (SELECT code FROM ter_sex_lookup WHERE value = $25 LIMIT 1),
            (SELECT code FROM mar_stat_lookup WHERE value = $26 LIMIT 1),
            (SELECT code FROM attack_type_lookup WHERE value = $27 LIMIT 1),
            (SELECT code FROM attack_type_lookup WHERE value = $28 LIMIT 1),
            (SELECT code FROM targ_type_lookup WHERE value = $29 LIMIT 1),
            (SELECT code FROM targ_type_lookup WHERE value = $30 LIMIT 1),
            (SELECT code FROM weap_type_lookup WHERE value = $31 LIMIT 1),
            (SELECT code FROM weap_type_lookup WHERE value = $32 LIMIT 1),
            
            -- 🧠 COMPLEX INVERSE TRANSLATIONS
            (SELECT subtype_code FROM targ_subtype_lookup WHERE value = $33 AND target_type_code = (SELECT code FROM targ_type_lookup WHERE value = $29 LIMIT 1) LIMIT 1),
            (SELECT subtype_code FROM targ_subtype_lookup WHERE value = $34 AND target_type_code = (SELECT code FROM targ_type_lookup WHERE value = $30 LIMIT 1) LIMIT 1),
            (SELECT subtype_code FROM weap_subtype_lookup WHERE value = $35 AND weapon_type_code = (SELECT code FROM weap_type_lookup WHERE value = $31 LIMIT 1) LIMIT 1),
            (SELECT subtype_code FROM weap_subtype_lookup WHERE value = $36 AND weapon_type_code = (SELECT code FROM weap_type_lookup WHERE value = $32 LIMIT 1) LIMIT 1)
        ) RETURNING *;
    `;

    const values = [
        systemId, validatedDate, data.provstate, data.city, data.summary, data.motive, data.cite1, data.cite2, data.intern_name, data.review_by,
        
        // Use the parsers to safely turn "Yes"/"No" back into 1/0
        parseYesNo(data.crit1), parseYesNo(data.crit2), parseYesNo(data.crit3), parseYesNo(data.success), parseDoubter(data.doubter), 
        parseYesNo(data.crim), parseYesNo(data.socmed), parseYesNo(data.announce),
        
        data.imstat, data.country, data.region, data.countryres, data.ternat, data.ternat2, 
        data.tersex, data.marstat, 
        data.attacktype1, data.attacktype2, 
        data.targtype1, data.targtype2, 
        data.weaptype1, data.weaptype2,
        data.targsubtype1, data.targsubtype2,
        data.weapsubtype1, data.weapsubtype2
    ];

    try {
        const result = await pool.query(queryText, values);
        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error("Database constraint validation error:", err);
        res.status(500).json({ error: "Failed to create record entry due to structural mismatch." });
    }
});

// SUPERSET GUEST TOKEN ENDPOINT
app.get('/api/superset/guest-token', async (req, res) => {
  const { dashboardId } = req.query;
  if (!dashboardId) return res.status(400).json({ error: 'dashboardId is required' });

  try {
    const loginRes = await fetch('http://superset_analytics:8088/api/v1/security/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'admin',
        password: process.env.SUPERSET_ADMIN_PASSWORD,
        provider: 'db',
        refresh: true
      })
    });
    const loginData = await loginRes.json();
    console.log('LOGIN RESPONSE:', JSON.stringify(loginData));
    const { access_token } = loginData;

    const guestRes = await fetch('http://superset_analytics:8088/api/v1/security/guest_token/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${access_token}`
      },
      body: JSON.stringify({
        user: { username: 'guest', first_name: 'Guest', last_name: 'User' },
        resources: [{ type: 'dashboard', id: dashboardId }],
        rls: []
      })
    });
    const guestData = await guestRes.json();
    console.log('GUEST TOKEN RESPONSE:', JSON.stringify(guestData));
    const { token } = guestData;
    res.json({ token });
  } catch (err) {
    console.error('Superset guest token error:', err);
    res.status(500).json({ error: 'Failed to get guest token' });
  }
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Production-grade consolidated loop engine online on http://0.0.0.0:${PORT}`);
});