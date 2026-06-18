const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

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
    // Normalize: always return rows with 'code' and 'value' keys for frontend consistency
    const result = await pool.query(`SELECT * FROM ${tableName} ORDER BY 1 ASC`);
    const rows = result.rows.map(row => {
      const keys = Object.keys(row);
      // If first column isn't already named 'code', alias it
      if (keys.length >= 2 && keys[0] !== 'code') {
        return { code: row[keys[0]], value: row[keys[1]] };
      }
      return row;
    });
    console.log(`>>> FIRST ROW:`, rows[0]);
    res.json(rows);
  } catch (err) {
    console.error('Codebook fetch failed:', err);
    res.status(500).json({ error: 'Failed to fetch table data' });
  }
});


// ADD CODEBOOK ENTRY: inserts a new code/value row into the appropriate lookup table
app.post('/api/codebook/entry/:columnName', async (req, res) => {
  const { columnName } = req.params;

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

  const subtypeConfig = {
    'targ_subtype_lookup': { parentCol: 'target_type_code', codeCol: 'subtype_code' },
    'weap_subtype_lookup': { parentCol: 'weapon_type_code', codeCol: 'subtype_code' },
  };

  const tableName = tableMap[columnName];
  if (!tableName) return res.status(404).json({ error: 'Table not found' });

  const { code, value, parent_code } = req.body;

  if (code === undefined || code === null || code === '') {
    return res.status(400).json({ error: 'Code is required' });
  }
  if (!value || !value.toString().trim()) {
    return res.status(400).json({ error: 'Value is required' });
  }

  try {
    const isSubtype = tableName in subtypeConfig;

    if (isSubtype) {
      if (parent_code === undefined || parent_code === null || parent_code === '') {
        return res.status(400).json({ error: 'Parent type code is required for subtype entries' });
      }
      const { parentCol, codeCol } = subtypeConfig[tableName];
      const existing = await pool.query(
        `SELECT 1 FROM ${tableName} WHERE ${parentCol} = $1 AND ${codeCol} = $2`,
        [parent_code, code]
      );
      if (existing.rows.length > 0) {
        return res.status(409).json({ error: 'This code combination already exists in the codebook' });
      }
      await pool.query(
        `INSERT INTO ${tableName} (${parentCol}, ${codeCol}, value) VALUES ($1, $2, $3)`,
        [parent_code, code, value.toString().trim()]
      );
    } else {
      const existing = await pool.query(`SELECT 1 FROM ${tableName} WHERE code = $1`, [code]);
      if (existing.rows.length > 0) {
        return res.status(409).json({ error: 'This code already exists in the codebook' });
      }
      await pool.query(
        `INSERT INTO ${tableName} (code, value) VALUES ($1, $2)`,
        [code, value.toString().trim()]
      );
    }

    res.json({ success: true });
  } catch (err) {
    console.error('Codebook entry insert failed:', err);
    res.status(500).json({ error: 'Failed to insert entry: ' + err.message });
  }
});

// DISTINCT VALUES ENDPOINT: for free-text fields like provstate/city — helps with consistency
app.get('/api/distinct/:columnName', async (req, res) => {
  const { columnName } = req.params;
  const allowed = ['provstate', 'city', 'polmov'];
  if (!allowed.includes(columnName)) return res.status(404).json({ error: 'Column not allowed' });
  try {
    const result = await pool.query(
      `SELECT DISTINCT "${columnName}" FROM iated_data WHERE "${columnName}" IS NOT NULL AND "${columnName}" != '' ORDER BY "${columnName}" ASC LIMIT 200`
    );
    res.json(result.rows.map(r => r[columnName]));
  } catch (err) {
    console.error('Distinct fetch failed:', err);
    res.status(500).json({ error: 'Failed to fetch distinct values' });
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
                c.value AS country_name, cr.value AS countryres_name, r.value AS region_name, 
                tt.value AS target_type, tt2.value AS targtype2, 
                tst.value AS target_subtype, tst2.value AS targsubtype2, 
                wt.value AS weapon_type, wt2.value AS weaptype2, 
                wst.value AS weapon_subtype, wst2.value AS weapsubtype2,
                n.value AS nationality_name, n2.value AS nationality_name2,

                -- Flag Translations
                CASE WHEN i.success = 1 THEN 'Yes' WHEN i.success = 0 THEN 'No' ELSE NULL END AS success,
                CASE WHEN i.crit1 = 1 THEN 'Yes' WHEN i.crit1 = 0 THEN 'No' ELSE NULL END AS crit1,
                CASE WHEN i.crit2 = 1 THEN 'Yes' WHEN i.crit2 = 0 THEN 'No' ELSE NULL END AS crit2,
                CASE WHEN i.crit3 = 1 THEN 'Yes' WHEN i.crit3 = 0 THEN 'No' ELSE NULL END AS crit3,
                CASE WHEN i.crim = 1 THEN 'Yes' WHEN i.crim = 0 THEN 'No' ELSE NULL END AS crim,
                CASE WHEN i.socmed = 1 THEN 'Yes' WHEN i.socmed = 0 THEN 'No' ELSE NULL END AS socmed,
                CASE WHEN i.announce = 1 THEN 'Yes' WHEN i.announce = 0 THEN 'No' ELSE NULL END AS announce,
                CASE WHEN i.doubter = '1' THEN 'Doubt' WHEN i.doubter = '0' THEN 'Terrorism' ELSE NULL END AS doubter

            FROM iated_data i
            LEFT JOIN mar_stat_lookup m ON i.marstat = m.code
            LEFT JOIN im_stat_lookup ims ON i.imstat = ims.code
            LEFT JOIN ter_sex_lookup ts ON i.tersex = ts.code
            LEFT JOIN country_lookup c ON i.country = c.code
            LEFT JOIN country_lookup n ON i.ternat = n.code
            LEFT JOIN country_lookup n2 ON i.ternat2 = n2.code
            LEFT JOIN country_lookup cr ON i.countryres = cr.code
            LEFT JOIN region_lookup r ON i.region = r.code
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

        // Generic omni-search across key text columns
        if (req.query.search && req.query.search.trim() !== '') {
            queryParams.push(`%${req.query.search.trim()}%`);
            const p = queryParams.length;
            whereClauses.push(`(
                i.city ILIKE $${p} OR i.provstate ILIKE $${p} OR i.summary ILIKE $${p} OR
                i.motive ILIKE $${p} OR i.polmov ILIKE $${p} OR i."ID" ILIKE $${p} OR
                c.value ILIKE $${p} OR r.value ILIKE $${p} OR
                n.value ILIKE $${p} OR n2.value ILIKE $${p} OR
                a.value ILIKE $${p} OR tt.value ILIKE $${p} OR wt.value ILIKE $${p}
            )`);
        }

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

// TEMP DEBUG: inspect everything that could intercept an INSERT on iated_data
app.get('/api/debug/schema', async (req, res) => {
  const [triggers, rules, constraints, tableType] = await Promise.all([
    pool.query(`SELECT trigger_name, event_manipulation, action_statement FROM information_schema.triggers WHERE event_object_table = 'iated_data'`),
    pool.query(`SELECT rulename, ev_type, ev_qual, ev_action FROM pg_rules WHERE tablename = 'iated_data'`),
    pool.query(`SELECT constraint_name, constraint_type, check_clause FROM information_schema.table_constraints tc LEFT JOIN information_schema.check_constraints cc USING (constraint_name, constraint_schema) WHERE tc.table_name = 'iated_data'`),
    pool.query(`SELECT table_type FROM information_schema.tables WHERE table_name = 'iated_data'`),
  ]);
  res.json({
    tableType: tableType.rows,
    triggers: triggers.rows,
    rules: rules.rows,
    constraints: constraints.rows,
  });
});

// 3️⃣ INTAKE SAVE ENDPOINT
app.post('/api/incidents', async (req, res) => {
    const data = req.body;

    // Generate sequential daily ID: YYYYMMDD0001 format
    let systemId;
    {
        const now = new Date();
        const yyyy = now.getFullYear();
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const dd = String(now.getDate()).padStart(2, '0');
        const datePrefix = `${yyyy}${mm}${dd}`;
        const countRes = await pool.query(
            `SELECT COUNT(*) FROM "iated_data" WHERE "ID" LIKE $1`,
            [datePrefix + '%']
        );
        const seq = String(parseInt(countRes.rows[0].count) + 1).padStart(4, '0');
        systemId = datePrefix + seq;
    }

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

    const parseYesNo = (val) => val === 'Yes' ? 1 : (val === 'No' ? 0 : null);
    const parseDoubter = (val) => val === 'Doubt' ? '1' : (val === 'Terrorism' ? '0' : null);
    // Safe numeric converter — keeps 0 as 0 (0 || null would wrongly give null)
    const numOrNull = (v) => (v !== undefined && v !== null && v !== '') ? Number(v) : null;
    const strOrNull = (v) => (v && String(v).trim() !== '') ? String(v).trim() : null;

    const queryText = `
        INSERT INTO "iated_data" (
            "ID", "date", "dayweek", "provstate", "city", "summary", "motive", "polmov",
            "cite1", "cite2", "cite3", "Intern Name", "Review by",
            "socmed_link", "helper", "query",
            "soctype1", "soctype2", "soctype3",
            "nkill", "nkillter", "nwound", "nwoundter", "terage",

            "crit1", "crit2", "crit3", "success", "doubter",
            "crim", "socmed", "announce",

            "imstat", "country", "region", "countryres", "ternat", "ternat2",
            "tersex", "marstat",
            "attacktype1", "attacktype2",
            "targtype1", "targtype2",
            "weaptype1", "weaptype2",
            "targsubtype1", "targsubtype2",
            "weapsubtype1", "weapsubtype2"
        ) VALUES (
            $1,  $2,  $3,  $4,  $5,  $6,  $7,  $8,
            $9,  $10, $11, $12, $13,
            $14, $15, $16,
            $17, $18, $19,
            $20, $21, $22, $23, $24,

            $25, $26, $27, $28, $29,
            $30, $31, $32,

            (SELECT code FROM im_stat_lookup      WHERE value = $33 LIMIT 1),
            (SELECT code FROM country_lookup      WHERE value = $34 LIMIT 1),
            (SELECT code FROM region_lookup       WHERE value = $35 LIMIT 1),
            (SELECT code FROM country_lookup      WHERE value = $36 LIMIT 1),
            (SELECT code FROM country_lookup      WHERE value = $37 LIMIT 1),
            (SELECT code FROM country_lookup      WHERE value = $38 LIMIT 1),
            (SELECT code FROM ter_sex_lookup      WHERE value = $39 LIMIT 1),
            (SELECT code FROM mar_stat_lookup     WHERE value = $40 LIMIT 1),
            (SELECT code FROM attack_type_lookup  WHERE value = $41 LIMIT 1),
            (SELECT code FROM attack_type_lookup  WHERE value = $42 LIMIT 1),
            (SELECT code FROM targ_type_lookup    WHERE value = $43 LIMIT 1),
            (SELECT code FROM targ_type_lookup    WHERE value = $44 LIMIT 1),
            (SELECT code FROM weap_type_lookup    WHERE value = $45 LIMIT 1),
            (SELECT code FROM weap_type_lookup    WHERE value = $46 LIMIT 1),
            (SELECT subtype_code FROM targ_subtype_lookup WHERE value = $47 AND target_type_code = (SELECT code FROM targ_type_lookup WHERE value = $43 LIMIT 1) LIMIT 1),
            (SELECT subtype_code FROM targ_subtype_lookup WHERE value = $48 AND target_type_code = (SELECT code FROM targ_type_lookup WHERE value = $44 LIMIT 1) LIMIT 1),
            (SELECT subtype_code FROM weap_subtype_lookup WHERE value = $49 AND weapon_type_code = (SELECT code FROM weap_type_lookup WHERE value = $45 LIMIT 1) LIMIT 1),
            (SELECT subtype_code FROM weap_subtype_lookup WHERE value = $50 AND weapon_type_code = (SELECT code FROM weap_type_lookup WHERE value = $46 LIMIT 1) LIMIT 1)
        ) RETURNING *;
    `;

    const values = [
        systemId,                    // $1
        validatedDate,               // $2
        numOrNull(data.dayweek),     // $3 — NUMERIC column in schema
        strOrNull(data.provstate),   // $4
        strOrNull(data.city),        // $5
        strOrNull(data.summary),     // $6
        strOrNull(data.motive),      // $7
        strOrNull(data.polmov),      // $8
        strOrNull(data.cite1),       // $9
        strOrNull(data.cite2),       // $10
        strOrNull(data.cite3),       // $11
        strOrNull(data.intern_name), // $12
        strOrNull(data.review_by),   // $13
        strOrNull(data.socmed_link), // $14
        strOrNull(data.helper),      // $15
        strOrNull(data.query),       // $16
        strOrNull(data.soctype1),    // $17
        strOrNull(data.soctype2),    // $18
        strOrNull(data.soctype3),    // $19
        numOrNull(data.nkill),       // $20
        numOrNull(data.nkillter),    // $21
        strOrNull(data.nwound),      // $22 — TEXT column in schema
        numOrNull(data.nwoundter),   // $23
        strOrNull(data.terage),      // $24 — TEXT column in schema

        parseYesNo(data.crit1),      // $25
        parseYesNo(data.crit2),      // $26
        parseYesNo(data.crit3),      // $27
        parseYesNo(data.success),    // $28
        parseDoubter(data.doubter),  // $29
        parseYesNo(data.crim),       // $30
        parseYesNo(data.socmed),     // $31
        parseYesNo(data.announce),   // $32

        strOrNull(data.imstat),      // $33
        strOrNull(data.country),     // $34
        strOrNull(data.region),      // $35
        strOrNull(data.countryres),  // $36
        strOrNull(data.ternat),      // $37
        strOrNull(data.ternat2),     // $38
        strOrNull(data.tersex),      // $39
        strOrNull(data.marstat),     // $40
        strOrNull(data.attacktype1), // $41
        strOrNull(data.attacktype2), // $42
        strOrNull(data.targtype1),   // $43
        strOrNull(data.targtype2),   // $44
        strOrNull(data.weaptype1),   // $45
        strOrNull(data.weaptype2),   // $46
        strOrNull(data.targsubtype1),// $47
        strOrNull(data.targsubtype2),// $48
        strOrNull(data.weapsubtype1),// $49
        strOrNull(data.weapsubtype2) // $50
    ];

    try {
        const result = await pool.query(queryText, values);
        res.status(201).json(result.rows[0]);
    } catch (err) {
        // Return the real Postgres error so the frontend can show it
        console.error("INSERT failed:", err.message, err.detail, err.code, err.routine, err.where);
        res.status(500).json({
            error: err.message,
            detail: err.detail || null,
            code: err.code || null,
            routine: err.routine || null,
            where: err.where || null,
            constraint: err.constraint || null
        });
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


// 4️⃣ UPDATE INCIDENT ENDPOINT
app.put('/api/incidents/:id', async (req, res) => {
    const { id } = req.params;
    const data = req.body;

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

    const parseYesNo = (val) => val === 'Yes' ? 1 : (val === 'No' ? 0 : null);
    const parseDoubter = (val) => val === 'Doubt' ? '1' : (val === 'Terrorism' ? '0' : null);

    const queryText = `
        UPDATE "iated_data" SET
            "date" = $1, "provstate" = $2, "city" = $3, "summary" = $4, "motive" = $5,
            "cite1" = $6, "cite2" = $7, "Intern Name" = $8, "Review by" = $9,
            "crit1" = $10, "crit2" = $11, "crit3" = $12, "success" = $13, "doubter" = $14,
            "crim" = $15, "socmed" = $16, "announce" = $17,
            "imstat" = (SELECT code FROM im_stat_lookup WHERE value = $18 LIMIT 1),
            "country" = (SELECT code FROM country_lookup WHERE value = $19 LIMIT 1),
            "region" = (SELECT code FROM region_lookup WHERE value = $20 LIMIT 1),
            "countryres" = (SELECT code FROM country_lookup WHERE value = $21 LIMIT 1),
            "ternat" = (SELECT code FROM country_lookup WHERE value = $22 LIMIT 1),
            "ternat2" = (SELECT code FROM country_lookup WHERE value = $23 LIMIT 1),
            "tersex" = (SELECT code FROM ter_sex_lookup WHERE value = $24 LIMIT 1),
            "marstat" = (SELECT code FROM mar_stat_lookup WHERE value = $25 LIMIT 1),
            "attacktype1" = (SELECT code FROM attack_type_lookup WHERE value = $26 LIMIT 1),
            "attacktype2" = (SELECT code FROM attack_type_lookup WHERE value = $27 LIMIT 1),
            "targtype1" = (SELECT code FROM targ_type_lookup WHERE value = $28 LIMIT 1),
            "targtype2" = (SELECT code FROM targ_type_lookup WHERE value = $29 LIMIT 1),
            "weaptype1" = (SELECT code FROM weap_type_lookup WHERE value = $30 LIMIT 1),
            "weaptype2" = (SELECT code FROM weap_type_lookup WHERE value = $31 LIMIT 1),
            "targsubtype1" = (SELECT subtype_code FROM targ_subtype_lookup WHERE value = $32 AND target_type_code = (SELECT code FROM targ_type_lookup WHERE value = $28 LIMIT 1) LIMIT 1),
            "targsubtype2" = (SELECT subtype_code FROM targ_subtype_lookup WHERE value = $33 AND target_type_code = (SELECT code FROM targ_type_lookup WHERE value = $29 LIMIT 1) LIMIT 1),
            "weapsubtype1" = (SELECT subtype_code FROM weap_subtype_lookup WHERE value = $34 AND weapon_type_code = (SELECT code FROM weap_type_lookup WHERE value = $30 LIMIT 1) LIMIT 1),
            "weapsubtype2" = (SELECT subtype_code FROM weap_subtype_lookup WHERE value = $35 AND weapon_type_code = (SELECT code FROM weap_type_lookup WHERE value = $31 LIMIT 1) LIMIT 1)
        WHERE "ID" = $36
        RETURNING *;
    `;

    const values = [
        validatedDate, data.provstate, data.city, data.summary, data.motive,
        data.cite1, data.cite2, data.intern_name, data.review_by,
        parseYesNo(data.crit1), parseYesNo(data.crit2), parseYesNo(data.crit3),
        parseYesNo(data.success), parseDoubter(data.doubter),
        parseYesNo(data.crim), parseYesNo(data.socmed), parseYesNo(data.announce),
        data.imstat, data.country, data.region, data.countryres,
        data.ternat, data.ternat2, data.tersex, data.marstat,
        data.attacktype1, data.attacktype2,
        data.targtype1, data.targtype2,
        data.weaptype1, data.weaptype2,
        data.targsubtype1, data.targsubtype2,
        data.weapsubtype1, data.weapsubtype2,
        id
    ];

    try {
        const result = await pool.query(queryText, values);
        if (result.rows.length === 0) return res.status(404).json({ error: 'Record not found' });
        res.json(result.rows[0]);
    } catch (err) {
        console.error("Update failed:", err);
        res.status(500).json({ error: "Failed to update record." });
    }
});

// 5️⃣ DELETE INCIDENT ENDPOINT
app.delete('/api/incidents/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const result = await pool.query(`DELETE FROM "iated_data" WHERE "ID" = $1 RETURNING "ID"`, [id]);
        if (result.rows.length === 0) return res.status(404).json({ error: 'Record not found' });
        res.json({ deleted: true, id: result.rows[0].ID });
    } catch (err) {
        console.error("Delete failed:", err);
        res.status(500).json({ error: "Failed to delete record." });
    }
});

// ─── DASHBOARD V2 ────────────────────────────────────────────────────────────

const DASHBOARD_CONFIG_PATH = path.join(__dirname, 'dashboard-config.json');

function getDefaultDashboardConfig() {
  return {
    theme: 'dark',
    dashboardTitle: 'IATED Analytics Dashboard',
    modules: [
      { id: '1', type: 'kpi', kpiField: 'total_incidents',     title: 'Total Incidents',       size: 'small',  color: '#3b82f6', visible: true, sortOrder: 0 },
      { id: '2', type: 'kpi', kpiField: 'total_killed',        title: 'Total Killed',          size: 'small',  color: '#ef4444', visible: true, sortOrder: 1 },
      { id: '3', type: 'kpi', kpiField: 'countries_affected',  title: 'Countries Affected',    size: 'small',  color: '#10b981', visible: true, sortOrder: 2 },
      { id: '4', type: 'kpi', kpiField: 'years_covered',       title: 'Years in Dataset',      size: 'small',  color: '#f59e0b', visible: true, sortOrder: 3 },
      { id: '5', type: 'map',  title: 'Global Incident Map',         groupBy: 'country',      metric: 'count', limit: 300, size: 'full',   color: '#3b82f6', visible: true, sortOrder: 4 },
      { id: '6', type: 'bar',  title: 'Top Countries by Incidents',  groupBy: 'country',      metric: 'count', limit: 15,  size: 'large',  color: '#3b82f6', visible: true, sortOrder: 5 },
      { id: '7', type: 'line', title: 'Incidents Over Time',         groupBy: 'year',         metric: 'count', limit: 50,  size: 'large',  color: '#10b981', visible: true, sortOrder: 6 },
      { id: '8', type: 'pie',  title: 'Attack Types',                groupBy: 'attacktype1',  metric: 'count', limit: 10,  size: 'medium', color: '#8b5cf6', visible: true, sortOrder: 7 },
      { id: '9', type: 'donut',title: 'Target Types',                groupBy: 'targtype1',    metric: 'count', limit: 10,  size: 'medium', color: '#ec4899', visible: true, sortOrder: 8 },
      { id:'10', type: 'hbar', title: 'Weapon Types',                groupBy: 'weaptype1',    metric: 'count', limit: 10,  size: 'medium', color: '#f59e0b', visible: true, sortOrder: 9 },
      { id:'11', type: 'area', title: 'Killed Over Time',            groupBy: 'year',         metric: 'nkill', limit: 50,  size: 'large',  color: '#ef4444', visible: true, sortOrder: 10 },
      { id:'12', type: 'bar',  title: 'Incidents by Region',         groupBy: 'region',       metric: 'count', limit: 12,  size: 'medium', color: '#06b6d4', visible: true, sortOrder: 11 },
      { id:'13', type: 'table',title: 'Top Countries (Table)',        groupBy: 'country',      metric: 'count', limit: 20,  size: 'medium', color: '#3b82f6', visible: true, sortOrder: 12 },
    ]
  };
}

app.get('/api/dashboard/config', (req, res) => {
  try {
    if (fs.existsSync(DASHBOARD_CONFIG_PATH)) {
      res.json(JSON.parse(fs.readFileSync(DASHBOARD_CONFIG_PATH, 'utf8')));
    } else {
      res.json(getDefaultDashboardConfig());
    }
  } catch {
    res.json(getDefaultDashboardConfig());
  }
});

app.post('/api/dashboard/config', (req, res) => {
  try {
    fs.writeFileSync(DASHBOARD_CONFIG_PATH, JSON.stringify(req.body, null, 2));
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to save configuration' });
  }
});

app.get('/api/dashboard/kpi', async (req, res) => {
  const { dateStart, dateEnd, country, attacktype1, region } = req.query;
  const params = [];
  const where = [];
  if (dateStart)   { params.push(dateStart);   where.push(`i.date >= $${params.length}`); }
  if (dateEnd)     { params.push(dateEnd);     where.push(`i.date <= $${params.length}`); }
  if (country)     { params.push(country);     where.push(`c.value = $${params.length}`); }
  if (attacktype1) { params.push(attacktype1); where.push(`a.value = $${params.length}`); }
  if (region)      { params.push(region);      where.push(`r.value = $${params.length}`); }
  const whereStr = where.length ? `WHERE ${where.join(' AND ')}` : '';
  try {
    const result = await pool.query(`
      SELECT
        COUNT(*)::INTEGER                                           AS total_incidents,
        COALESCE(SUM(i.nkill), 0)::INTEGER                         AS total_killed,
        COALESCE(SUM(i.nkillter), 0)::INTEGER                      AS total_ter_killed,
        COALESCE(SUM(i.nwoundter), 0)::INTEGER                     AS total_ter_wounded,
        COUNT(DISTINCT i.country)::INTEGER                         AS countries_affected,
        COUNT(DISTINCT EXTRACT(YEAR FROM i.date))::INTEGER         AS years_covered
      FROM iated_data i
      LEFT JOIN country_lookup c      ON i.country    = c.code
      LEFT JOIN attack_type_lookup a  ON i.attacktype1 = a.code
      LEFT JOIN region_lookup r       ON i.region     = r.code
      ${whereStr}
    `, params);
    res.json(result.rows[0]);
  } catch (err) {
    console.error('KPI query failed:', err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/dashboard/aggregated', async (req, res) => {
  const { groupBy, metric = 'count', dateStart, dateEnd, country, region, attacktype1, targtype1, weaptype1 } = req.query;
  const limitNum = Math.min(parseInt(req.query.limit) || 20, 500);

  const groupByMap = {
    country:     "COALESCE(c.value, 'Unknown')",
    region:      "COALESCE(r.value, 'Unknown')",
    attacktype1: "COALESCE(a.value, 'Unknown')",
    targtype1:   "COALESCE(tt.value, 'Unknown')",
    weaptype1:   "COALESCE(wt.value, 'Unknown')",
    year:        "COALESCE(EXTRACT(YEAR FROM i.date)::INTEGER::TEXT, 'Unknown')",
    month:       "COALESCE(TO_CHAR(i.date, 'YYYY-MM'), 'Unknown')",
    dayweek:     "CASE i.dayweek WHEN 1 THEN '1-Mon' WHEN 2 THEN '2-Tue' WHEN 3 THEN '3-Wed' WHEN 4 THEN '4-Thu' WHEN 5 THEN '5-Fri' WHEN 6 THEN '6-Sat' WHEN 7 THEN '7-Sun' ELSE 'Unknown' END",
    doubter:     "CASE WHEN i.doubter = '0' THEN 'Terrorism' WHEN i.doubter = '1' THEN 'Doubt' ELSE 'Unknown' END",
    success:     "CASE WHEN i.success = 1 THEN 'Yes' WHEN i.success = 0 THEN 'No' ELSE 'Unknown' END",
    tersex:      "COALESCE(ts.value, 'Unknown')",
    marstat:     "COALESCE(ms.value, 'Unknown')",
    imstat:      "COALESCE(ims.value, 'Unknown')",
  };

  if (!groupByMap[groupBy]) return res.status(400).json({ error: 'Invalid groupBy parameter' });

  const metricMap = {
    count:     'COUNT(*)',
    nkill:     'COALESCE(SUM(i.nkill), 0)',
    nkillter:  'COALESCE(SUM(i.nkillter), 0)',
    nwoundter: 'COALESCE(SUM(i.nwoundter), 0)',
  };

  const metricSql = metricMap[metric] || 'COUNT(*)';
  const groupExpr  = groupByMap[groupBy];
  const params = [];
  const where  = [];

  if (dateStart)   { params.push(dateStart);   where.push(`i.date >= $${params.length}`); }
  if (dateEnd)     { params.push(dateEnd);     where.push(`i.date <= $${params.length}`); }
  if (country)     { params.push(country);     where.push(`c.value = $${params.length}`); }
  if (region)      { params.push(region);      where.push(`r.value = $${params.length}`); }
  if (attacktype1) { params.push(attacktype1); where.push(`a.value = $${params.length}`); }
  if (targtype1)   { params.push(targtype1);   where.push(`tt.value = $${params.length}`); }
  if (weaptype1)   { params.push(weaptype1);   where.push(`wt.value = $${params.length}`); }

  const whereStr = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const timeBased = ['year', 'month', 'dayweek'].includes(groupBy);
  const orderBy   = timeBased ? `${groupExpr} ASC` : `value DESC`;

  try {
    const result = await pool.query(`
      SELECT
        ${groupExpr}          AS label,
        (${metricSql})::NUMERIC AS value
      FROM iated_data i
      LEFT JOIN country_lookup      c   ON i.country    = c.code
      LEFT JOIN region_lookup       r   ON i.region     = r.code
      LEFT JOIN attack_type_lookup  a   ON i.attacktype1 = a.code
      LEFT JOIN targ_type_lookup    tt  ON i.targtype1  = tt.code
      LEFT JOIN weap_type_lookup    wt  ON i.weaptype1  = wt.code
      LEFT JOIN ter_sex_lookup      ts  ON i.tersex     = ts.code
      LEFT JOIN mar_stat_lookup     ms  ON i.marstat    = ms.code
      LEFT JOIN im_stat_lookup      ims ON i.imstat     = ims.code
      ${whereStr}
      GROUP BY ${groupExpr}
      ORDER BY ${orderBy}
      LIMIT ${limitNum}
    `, params);
    res.json(result.rows);
  } catch (err) {
    console.error('Aggregated query failed:', err);
    res.status(500).json({ error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────

app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Production-grade consolidated loop engine online on http://0.0.0.0:${PORT}`);
});