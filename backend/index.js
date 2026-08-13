const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const BCRYPT_ROUNDS = 10;
// Async — avoids blocking the event loop at startup (pure-JS bcryptjs at 12+ rounds
// would freeze Node for 2-4s synchronously, dropping requests that arrive during boot).
let DUMMY_HASH = '';
bcrypt.hash('iated-timing-defense-placeholder', BCRYPT_ROUNDS).then(h => { DUMMY_HASH = h; });

require('dotenv').config({ path: path.join(__dirname, '../.devcontainer/.env') });

const app = express();
const PORT = process.env.PORT || 5001;

const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim())
  : ['http://localhost:5173', 'http://localhost:5174', 'http://localhost:4173'];

app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cookieParser());
app.use(express.json());

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

// ─── AUTH HELPERS ─────────────────────────────────────────────────────────────

function generateToken() {
  return crypto.randomBytes(32).toString('hex');
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function requireAuth(...roles) {
  return async (req, res, next) => {
    const sessionToken = req.cookies?.iated_session;
    if (!sessionToken) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    // CSRF double-submit validation on every mutating request
    if (!SAFE_METHODS.has(req.method)) {
      const csrfHeader = req.headers['x-csrf-token'];
      const csrfCookie = req.cookies?.iated_csrf;
      if (!csrfHeader || !csrfCookie || csrfHeader !== csrfCookie) {
        return res.status(403).json({ error: 'CSRF validation failed' });
      }
    }

    try {
      const result = await pool.query(
        'SELECT user_data FROM sessions WHERE token = $1 AND expires_at > NOW()',
        [sessionToken]
      );
      if (result.rows.length === 0) {
        return res.status(401).json({ error: 'Invalid or expired session' });
      }
      req.user = result.rows[0].user_data;
    } catch {
      return res.status(500).json({ error: 'Authentication check failed' });
    }

    if (roles.length > 0 && !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
}

// ─── DB INITIALIZATION ────────────────────────────────────────────────────────

pool.connect((err, client, release) => {
    if (err) return console.error('❌ DATABASE CONNECTION CRASH:', err.stack);
    console.log('✅ Connected to PostgreSQL database successfully!');
    release();
    initAuthTables();
    initPublishTables();
});

async function initAuthTables() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('admin', 'authenticated')),
        name TEXT NOT NULL
      )
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS sessions (
        token      TEXT PRIMARY KEY,
        user_id    INTEGER REFERENCES users(id) ON DELETE CASCADE,
        user_data  JSONB NOT NULL,
        csrf_token TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMP DEFAULT NOW(),
        expires_at TIMESTAMP NOT NULL
      )
    `);
    await pool.query(`ALTER TABLE sessions ADD COLUMN IF NOT EXISTS csrf_token TEXT NOT NULL DEFAULT ''`);
    await pool.query('DELETE FROM sessions WHERE expires_at < NOW()');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS pending_incidents (
        id SERIAL PRIMARY KEY,
        submitted_by INTEGER REFERENCES users(id),
        submitted_at TIMESTAMP DEFAULT NOW(),
        status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'denied')),
        reviewed_by INTEGER REFERENCES users(id),
        reviewed_at TIMESTAMP,
        incident_data JSONB NOT NULL,
        denial_reason TEXT
      )
    `);
    // Seed admin — also migrates legacy scrypt hashes (no $2b$ prefix) to bcrypt
    // Override via env for real deployments; these defaults are the documented local test login (see README).
    const ADMIN_PASSWORD = process.env.ADMIN_SEED_PASSWORD || '***REMOVED***';
    const adminRes = await pool.query('SELECT id, password_hash FROM users WHERE email = $1', ['admin@iated.org']);
    if (adminRes.rows.length === 0) {
      const hash = await bcrypt.hash(ADMIN_PASSWORD, BCRYPT_ROUNDS);
      await pool.query('INSERT INTO users (email, password_hash, role, name) VALUES ($1, $2, $3, $4)',
        ['admin@iated.org', hash, 'admin', 'System Administrator']);
      console.log('✅ Seeded admin: admin@iated.org');
    } else if (!adminRes.rows[0].password_hash.startsWith('$2b$')) {
      const hash = await bcrypt.hash(ADMIN_PASSWORD, BCRYPT_ROUNDS);
      await pool.query('UPDATE users SET password_hash = $1 WHERE email = $2', [hash, 'admin@iated.org']);
      console.log('✅ Migrated admin password to bcrypt');
    }

    const INTERN_PASSWORD = process.env.INTERN_SEED_PASSWORD || '***REMOVED***';
    const internRes = await pool.query('SELECT id, password_hash FROM users WHERE email = $1', ['intern@iated.org']);
    if (internRes.rows.length === 0) {
      const hash = await bcrypt.hash(INTERN_PASSWORD, BCRYPT_ROUNDS);
      await pool.query('INSERT INTO users (email, password_hash, role, name) VALUES ($1, $2, $3, $4)',
        ['intern@iated.org', hash, 'authenticated', 'Research Intern']);
      console.log('✅ Seeded intern: intern@iated.org');
    } else if (!internRes.rows[0].password_hash.startsWith('$2b$')) {
      const hash = await bcrypt.hash(INTERN_PASSWORD, BCRYPT_ROUNDS);
      await pool.query('UPDATE users SET password_hash = $1 WHERE email = $2', [hash, 'intern@iated.org']);
      console.log('✅ Migrated intern password to bcrypt');
    }

    console.log('✅ Auth tables ready');
  } catch (err) {
    console.error('Failed to initialize auth tables:', err);
  }
}

// ─── SHARED INSERT HELPER ─────────────────────────────────────────────────────

async function insertIncidentData(data) {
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
  const systemId = datePrefix + seq;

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
  const numOrNull = (v) => (v !== undefined && v !== null && v !== '') ? Number(v) : null;
  const strOrNull = (v) => (v && String(v).trim() !== '') ? String(v).trim() : null;
  const urlOrNull = (v) => { const s = strOrNull(v); return s && /^https?:\/\//i.test(s) ? s : null; };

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
    ) RETURNING "ID";
  `;

  const values = [
    systemId,                    // $1
    validatedDate,               // $2
    numOrNull(data.dayweek),     // $3
    strOrNull(data.provstate),   // $4
    strOrNull(data.city),        // $5
    strOrNull(data.summary),     // $6
    strOrNull(data.motive),      // $7
    strOrNull(data.polmov),      // $8
    urlOrNull(data.cite1),       // $9
    urlOrNull(data.cite2),       // $10
    urlOrNull(data.cite3),       // $11
    strOrNull(data.intern_name), // $12
    strOrNull(data.review_by),   // $13
    urlOrNull(data.socmed_link), // $14
    strOrNull(data.helper),      // $15
    strOrNull(data.query),       // $16
    strOrNull(data.soctype1),    // $17
    strOrNull(data.soctype2),    // $18
    strOrNull(data.soctype3),    // $19
    numOrNull(data.nkill),       // $20
    numOrNull(data.nkillter),    // $21
    strOrNull(data.nwound),      // $22
    numOrNull(data.nwoundter),   // $23
    strOrNull(data.terage),      // $24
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

  return await pool.query(queryText, values);
}

// ─── PUBLISH / SNAPSHOT ───────────────────────────────────────────────────────

async function initPublishTables() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS snapshot_metadata (
        id           SERIAL PRIMARY KEY,
        published_at TIMESTAMP DEFAULT NOW(),
        published_by INTEGER REFERENCES users(id),
        filters_used JSONB NOT NULL DEFAULT '{}',
        record_count INTEGER NOT NULL DEFAULT 0
      )
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS snapshot_incidents (
        id           SERIAL PRIMARY KEY,
        date         DATE,
        country      TEXT,
        region       TEXT,
        attacktype1  TEXT,
        targtype1    TEXT,
        targsubtype1 TEXT,
        weaptype1    TEXT,
        weapsubtype1 TEXT,
        nkill        NUMERIC,
        nkillter     NUMERIC,
        nwound       TEXT,
        nwoundter    NUMERIC,
        tersex       TEXT,
        marstat      TEXT,
        imstat       TEXT,
        doubter      TEXT,
        success      INTEGER
      )
    `);
    console.log('✅ Snapshot tables ready');
  } catch (err) {
    console.error('Failed to init snapshot tables:', err);
  }
}

function buildPublishWhere({ dateStart, dateEnd, countries, regions, attackTypes, targTypes, targSubtypes, weapTypes, weapSubtypes }) {
  const conditions = [];
  const params = [];
  if (dateStart)            { params.push(dateStart);    conditions.push(`i.date >= $${params.length}`); }
  if (dateEnd)              { params.push(dateEnd);      conditions.push(`i.date <= $${params.length}`); }
  if (countries?.length)    { params.push(countries);    conditions.push(`i.country::text = ANY($${params.length}::text[])`); }
  if (regions?.length)      { params.push(regions);      conditions.push(`i.region::text = ANY($${params.length}::text[])`); }
  if (attackTypes?.length)  { params.push(attackTypes);  conditions.push(`i.attacktype1::text = ANY($${params.length}::text[])`); }
  if (targTypes?.length)    { params.push(targTypes);    conditions.push(`i.targtype1::text = ANY($${params.length}::text[])`); }
  if (targSubtypes?.length) { params.push(targSubtypes); conditions.push(`i.targsubtype1::text = ANY($${params.length}::text[])`); }
  if (weapTypes?.length)    { params.push(weapTypes);    conditions.push(`i.weaptype1::text = ANY($${params.length}::text[])`); }
  if (weapSubtypes?.length) { params.push(weapSubtypes); conditions.push(`i.weapsubtype1::text = ANY($${params.length}::text[])`); }
  return { params, whereStr: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '' };
}

// Admin: status of current snapshot
app.get('/api/admin/publish/status', requireAuth('admin'), async (req, res) => {
  try {
    const meta  = await pool.query('SELECT * FROM snapshot_metadata ORDER BY published_at DESC LIMIT 1');
    const count = await pool.query('SELECT COUNT(*) FROM snapshot_incidents');
    res.json({ lastPublished: meta.rows[0] || null, snapshotCount: parseInt(count.rows[0].count) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Admin: count preview before publishing
app.post('/api/admin/publish/preview', requireAuth('admin'), async (req, res) => {
  try {
    const { everything } = req.body;
    if (everything) {
      const r = await pool.query('SELECT COUNT(*) FROM iated_data');
      return res.json({ count: parseInt(r.rows[0].count) });
    }
    const { whereStr, params } = buildPublishWhere(req.body);
    const r = await pool.query(`SELECT COUNT(*) FROM iated_data i ${whereStr}`, params);
    res.json({ count: parseInt(r.rows[0].count) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Admin: publish snapshot
app.post('/api/admin/publish', requireAuth('admin'), async (req, res) => {
  const { everything } = req.body;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('TRUNCATE snapshot_incidents');
    let whereStr = '', params = [];
    if (!everything) ({ whereStr, params } = buildPublishWhere(req.body));
    const ins = await client.query(`
      INSERT INTO snapshot_incidents
        (date, country, region, attacktype1, targtype1, targsubtype1, weaptype1, weapsubtype1,
         nkill, nkillter, nwound, nwoundter, tersex, marstat, imstat, doubter, success)
      SELECT i.date, i.country, i.region, i.attacktype1, i.targtype1, i.targsubtype1,
             i.weaptype1, i.weapsubtype1, i.nkill, i.nkillter, i.nwound, i.nwoundter,
             i.tersex, i.marstat, i.imstat, i.doubter, i.success
      FROM iated_data i ${whereStr}
    `, params);
    await client.query(
      'INSERT INTO snapshot_metadata (published_by, filters_used, record_count) VALUES ($1, $2, $3)',
      [req.user.id, JSON.stringify(req.body), ins.rowCount]
    );
    await client.query('COMMIT');
    res.json({ success: true, record_count: ins.rowCount });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Publish failed:', err);
    res.status(500).json({ error: 'Publish failed: ' + err.message });
  } finally { client.release(); }
});

// Subtype options (full parent+sub+label structure for publish panel UI)
app.get('/api/options/targsubtypes', async (req, res) => {
  try {
    const r = await pool.query('SELECT target_type_code AS parent_code, subtype_code, value FROM targ_subtype_lookup ORDER BY target_type_code, subtype_code');
    res.json(r.rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/options/weapsubtypes', async (req, res) => {
  try {
    const r = await pool.query('SELECT weapon_type_code AS parent_code, subtype_code, value FROM weap_subtype_lookup ORDER BY weapon_type_code, subtype_code');
    res.json(r.rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─── SNAPSHOT PUBLIC ENDPOINTS ────────────────────────────────────────────────

app.get('/api/snapshot/kpi', async (req, res) => {
  try {
    const cnt = await pool.query('SELECT COUNT(*) FROM snapshot_incidents');
    if (parseInt(cnt.rows[0].count) === 0)
      return res.json({ total_incidents:0, total_killed:0, total_ter_killed:0, total_ter_wounded:0, countries_affected:0, years_covered:0, empty:true });
    const { dateStart, dateEnd, country, attacktype1, region } = req.query;
    const params = []; const where = [];
    if (dateStart)   { params.push(dateStart);   where.push(`s.date >= $${params.length}`); }
    if (dateEnd)     { params.push(dateEnd);     where.push(`s.date <= $${params.length}`); }
    if (country)     { params.push(country);     where.push(`c.value = $${params.length}`); }
    if (attacktype1) { params.push(attacktype1); where.push(`a.value = $${params.length}`); }
    if (region)      { params.push(region);      where.push(`r.value = $${params.length}`); }
    const whereStr = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const result = await pool.query(`
      SELECT
        COUNT(*)::INTEGER                                         AS total_incidents,
        COALESCE(SUM(s.nkill),0)::INTEGER                        AS total_killed,
        COALESCE(SUM(s.nkillter),0)::INTEGER                     AS total_ter_killed,
        COALESCE(SUM(s.nwoundter),0)::INTEGER                    AS total_ter_wounded,
        COUNT(DISTINCT s.country)::INTEGER                       AS countries_affected,
        COUNT(DISTINCT EXTRACT(YEAR FROM s.date))::INTEGER       AS years_covered
      FROM snapshot_incidents s
      LEFT JOIN country_lookup      c ON s.country     = c.code::text
      LEFT JOIN attack_type_lookup  a ON s.attacktype1 = a.code::text
      LEFT JOIN region_lookup       r ON s.region      = r.code::text
      ${whereStr}
    `, params);
    res.json(result.rows[0]);
  } catch (err) { console.error('Snapshot KPI error:', err); res.status(500).json({ error: 'Query failed' }); }
});

app.get('/api/snapshot/aggregated', async (req, res) => {
  const { groupBy, metric = 'count', dateStart, dateEnd, country, region, attacktype1, targtype1, weaptype1 } = req.query;
  const limitNum = Math.min(parseInt(req.query.limit) || 20, 500);
  const groupByMap = {
    country:     "COALESCE(c.value, 'Unknown')",
    region:      "COALESCE(r.value, 'Unknown')",
    attacktype1: "COALESCE(a.value, 'Unknown')",
    targtype1:   "COALESCE(tt.value, 'Unknown')",
    weaptype1:   "COALESCE(wt.value, 'Unknown')",
    year:        "COALESCE(EXTRACT(YEAR FROM s.date)::INTEGER::TEXT, 'Unknown')",
    month:       "COALESCE(TO_CHAR(s.date, 'YYYY-MM'), 'Unknown')",
    doubter:     "CASE WHEN s.doubter='0' THEN 'Terrorism' WHEN s.doubter='1' THEN 'Doubt' ELSE 'Unknown' END",
    success:     "CASE WHEN s.success=1 THEN 'Yes' WHEN s.success=0 THEN 'No' ELSE 'Unknown' END",
    tersex:      "COALESCE(ts.value, 'Unknown')",
    marstat:     "COALESCE(ms.value, 'Unknown')",
    imstat:      "COALESCE(ims.value, 'Unknown')",
  };
  if (!groupByMap[groupBy]) return res.status(400).json({ error: 'Invalid groupBy' });
  const metricMap = { count:'COUNT(*)', nkill:'COALESCE(SUM(s.nkill),0)', nkillter:'COALESCE(SUM(s.nkillter),0)', nwoundter:'COALESCE(SUM(s.nwoundter),0)' };
  const metricSql = metricMap[metric] || 'COUNT(*)';
  const groupExpr = groupByMap[groupBy];
  const params = []; const where = [];
  if (dateStart)   { params.push(dateStart);   where.push(`s.date >= $${params.length}`); }
  if (dateEnd)     { params.push(dateEnd);     where.push(`s.date <= $${params.length}`); }
  if (country)     { params.push(country);     where.push(`c.value = $${params.length}`); }
  if (region)      { params.push(region);      where.push(`r.value = $${params.length}`); }
  if (attacktype1) { params.push(attacktype1); where.push(`a.value = $${params.length}`); }
  if (targtype1)   { params.push(targtype1);   where.push(`tt.value = $${params.length}`); }
  if (weaptype1)   { params.push(weaptype1);   where.push(`wt.value = $${params.length}`); }
  const whereStr = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const timeBased = ['year','month'].includes(groupBy);
  try {
    const result = await pool.query(`
      SELECT ${groupExpr} AS label, (${metricSql})::NUMERIC AS value
      FROM snapshot_incidents s
      LEFT JOIN country_lookup     c   ON s.country     = c.code::text
      LEFT JOIN region_lookup      r   ON s.region      = r.code::text
      LEFT JOIN attack_type_lookup a   ON s.attacktype1 = a.code::text
      LEFT JOIN targ_type_lookup   tt  ON s.targtype1   = tt.code::text
      LEFT JOIN weap_type_lookup   wt  ON s.weaptype1   = wt.code::text
      LEFT JOIN ter_sex_lookup     ts  ON s.tersex      = ts.code::text
      LEFT JOIN mar_stat_lookup    ms  ON s.marstat     = ms.code::text
      LEFT JOIN im_stat_lookup     ims ON s.imstat      = ims.code::text
      ${whereStr}
      GROUP BY ${groupExpr}
      ORDER BY ${timeBased ? `${groupExpr} ASC` : 'value DESC'}
      LIMIT ${limitNum}
    `, params);
    res.json(result.rows);
  } catch (err) { console.error('Snapshot aggregated error:', err); res.status(500).json({ error: 'Query failed' }); }
});

app.get('/api/snapshot/options/:field', async (req, res) => {
  const fieldMap = {
    country:     { col:'country',    table:'country_lookup',     join:'code' },
    region:      { col:'region',     table:'region_lookup',      join:'code' },
    attacktype1: { col:'attacktype1',table:'attack_type_lookup', join:'code' },
    targtype1:   { col:'targtype1',  table:'targ_type_lookup',   join:'code' },
    weaptype1:   { col:'weaptype1',  table:'weap_type_lookup',   join:'code' },
  };
  const cfg = fieldMap[req.params.field];
  if (!cfg) return res.status(404).json({ error: 'Field not supported' });
  try {
    const cnt = await pool.query('SELECT COUNT(*) FROM snapshot_incidents');
    if (parseInt(cnt.rows[0].count) === 0) return res.json([]);
    const r = await pool.query(`
      SELECT DISTINCT l.value
      FROM snapshot_incidents s
      JOIN ${cfg.table} l ON s.${cfg.col} = l.${cfg.join}::text
      WHERE s.${cfg.col} IS NOT NULL
      ORDER BY l.value
    `);
    res.json(r.rows.map(row => ({ value: row.value })));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─── REQUEST LOGGER ───────────────────────────────────────────────────────────

app.use((req, res, next) => {
    console.log(`DEBUG: Received request for ${req.method} ${req.url}`);
    next();
});

// ─── AUTH ENDPOINTS ───────────────────────────────────────────────────────────

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  message: { error: 'Too many login attempts, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
});

const IS_PRODUCTION = process.env.NODE_ENV === 'production';

app.post('/api/auth/login', loginLimiter, async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
  try {
    const result = await pool.query(
      'SELECT id, email, name, role, password_hash FROM users WHERE email = $1',
      [email.toLowerCase().trim()]
    );
    const user = result.rows[0];
    // Always run bcrypt.compare — prevents timing-based user-enumeration attacks.
    // If the email doesn't exist we compare against DUMMY_HASH so the response
    // time is indistinguishable from a real wrong-password attempt.
    const hashToCheck = user ? user.password_hash : DUMMY_HASH;
    const passwordMatch = await bcrypt.compare(password, hashToCheck);
    if (!user || !passwordMatch) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    const sessionToken = generateToken();
    const csrfToken    = generateToken();
    const sessionUser  = { id: user.id, email: user.email, name: user.name, role: user.role };
    await pool.query(
      `INSERT INTO sessions (token, user_id, user_data, csrf_token, expires_at)
       VALUES ($1, $2, $3, $4, NOW() + INTERVAL '8 hours')`,
      [sessionToken, user.id, JSON.stringify(sessionUser), csrfToken]
    );
    const cookieOpts = { sameSite: 'strict', secure: IS_PRODUCTION, maxAge: 8 * 60 * 60 * 1000 };
    res.cookie('iated_session', sessionToken, { ...cookieOpts, httpOnly: true  });
    res.cookie('iated_csrf',    csrfToken,    { ...cookieOpts, httpOnly: false }); // JS-readable for double-submit
    res.json({ user: sessionUser });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed' });
  }
});

app.get('/api/auth/me', requireAuth(), (req, res) => {
  res.json(req.user);
});

app.post('/api/auth/logout', requireAuth(), async (req, res) => {
  const sessionToken = req.cookies?.iated_session;
  try {
    if (sessionToken) await pool.query('DELETE FROM sessions WHERE token = $1', [sessionToken]);
  } catch (err) {
    console.error('Logout session delete failed:', err);
  }
  res.clearCookie('iated_session');
  res.clearCookie('iated_csrf');
  res.json({ success: true });
});

// ─── USER MANAGEMENT (admin only) ────────────────────────────────────────────

app.get('/api/admin/users', requireAuth('admin'), async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, email, name, role FROM users ORDER BY id ASC'
    );
    res.json(result.rows);
  } catch (err) {
    console.error('List users failed:', err);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

app.post('/api/admin/users', requireAuth('admin'), async (req, res) => {
  const { email, name, password, role } = req.body;
  if (!email || !name || !password || !role)
    return res.status(400).json({ error: 'Email, name, password, and role are required' });
  if (!['admin', 'authenticated'].includes(role))
    return res.status(400).json({ error: 'Invalid role' });
  if (password.length < 8)
    return res.status(400).json({ error: 'Password must be at least 8 characters' });
  try {
    const hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const result = await pool.query(
      'INSERT INTO users (email, name, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id, email, name, role',
      [email.toLowerCase().trim(), name.trim(), hash, role]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505')
      return res.status(409).json({ error: 'A user with that email already exists' });
    console.error('Create user failed:', err);
    res.status(500).json({ error: 'Failed to create user' });
  }
});

app.delete('/api/admin/users/:id', requireAuth('admin'), async (req, res) => {
  const { id } = req.params;
  if (parseInt(id) === req.user.id)
    return res.status(400).json({ error: 'You cannot delete your own account' });
  try {
    const result = await pool.query('DELETE FROM users WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'User not found' });
    res.json({ success: true });
  } catch (err) {
    console.error('Delete user failed:', err);
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

// ─── PENDING INCIDENTS ────────────────────────────────────────────────────────

app.get('/api/admin/pending', requireAuth('admin'), async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT p.id, p.submitted_at, p.status, p.denial_reason, p.incident_data,
             u.name AS submitter_name, u.email AS submitter_email
      FROM pending_incidents p
      JOIN users u ON p.submitted_by = u.id
      ORDER BY p.submitted_at DESC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error('Fetch pending failed:', err);
    res.status(500).json({ error: 'Failed to fetch pending entries' });
  }
});

app.get('/api/user/pending', requireAuth(), async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, submitted_at, status, denial_reason, incident_data FROM pending_incidents WHERE submitted_by = $1 ORDER BY submitted_at DESC',
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Fetch user pending failed:', err);
    res.status(500).json({ error: 'Failed to fetch your pending entries' });
  }
});

app.post('/api/admin/pending/:id/approve', requireAuth('admin'), async (req, res) => {
  const { id } = req.params;
  try {
    const pendingRes = await pool.query(
      'SELECT * FROM pending_incidents WHERE id = $1 AND status = $2',
      [id, 'pending']
    );
    if (pendingRes.rows.length === 0) return res.status(404).json({ error: 'Pending entry not found' });

    const data = pendingRes.rows[0].incident_data;
    await insertIncidentData(data);

    await pool.query(
      'UPDATE pending_incidents SET status = $1, reviewed_by = $2, reviewed_at = NOW() WHERE id = $3',
      ['approved', req.user.id, id]
    );
    res.json({ success: true });
  } catch (err) {
    console.error('Approve failed:', err);
    res.status(500).json({ error: 'Failed to approve entry' });
  }
});

app.post('/api/admin/pending/:id/deny', requireAuth('admin'), async (req, res) => {
  const { id } = req.params;
  const { reason } = req.body;
  try {
    const result = await pool.query(
      'UPDATE pending_incidents SET status = $1, reviewed_by = $2, reviewed_at = NOW(), denial_reason = $3 WHERE id = $4 AND status = $5 RETURNING id',
      ['denied', req.user.id, reason || null, id, 'pending']
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Pending entry not found' });
    res.json({ success: true });
  } catch (err) {
    console.error('Deny failed:', err);
    res.status(500).json({ error: 'Failed to deny entry' });
  }
});

// ─── CODEBOOK ENDPOINTS ───────────────────────────────────────────────────────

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
  console.log(`>>> HIT /api/options/${columnName}`);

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
    const rows = result.rows.map(row => {
      const keys = Object.keys(row);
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

// Admin only: add new codebook entry
app.post('/api/codebook/entry/:columnName', requireAuth('admin'), async (req, res) => {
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
  if (code === undefined || code === null || code === '') return res.status(400).json({ error: 'Code is required' });
  if (!value || !value.toString().trim()) return res.status(400).json({ error: 'Value is required' });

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
      if (existing.rows.length > 0) return res.status(409).json({ error: 'This code combination already exists in the codebook' });
      await pool.query(
        `INSERT INTO ${tableName} (${parentCol}, ${codeCol}, value) VALUES ($1, $2, $3)`,
        [parent_code, code, value.toString().trim()]
      );
    } else {
      const existing = await pool.query(`SELECT 1 FROM ${tableName} WHERE code = $1`, [code]);
      if (existing.rows.length > 0) return res.status(409).json({ error: 'This code already exists in the codebook' });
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

// ─── INCIDENTS ────────────────────────────────────────────────────────────────

app.get('/api/incidents', requireAuth(), async (req, res) => {
    try {
        const { search } = req.query;

        let queryText = `
            SELECT
                i."ID" AS incident_id, i.date AS incident_date, i.dayweek, i.summary, i.city, i.provstate, i.motive, i.polmov, i.doubter,
                i.nkill, i.nkillter, i.nwound, i.nwoundter, i.terage, i.socmed_link,
                i.cite1, i.cite2, i.cite3, i.helper, i.query,
                i."Intern Name" AS intern_name, i."Review by" AS reviewer_name, i.soctype1, i.soctype2, i.soctype3,

                a.value AS attack_type, a2.value AS attacktype2,
                m.value AS marital_status, ims.value AS immigration_status, ts.value AS terrorist_sex,
                c.value AS country_name, cr.value AS countryres_name, r.value AS region_name,
                tt.value AS target_type, tt2.value AS targtype2,
                tst.value AS target_subtype, tst2.value AS targsubtype2,
                wt.value AS weapon_type, wt2.value AS weaptype2,
                wst.value AS weapon_subtype, wst2.value AS weapsubtype2,
                n.value AS nationality_name, n2.value AS nationality_name2,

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
    } catch (err) {
        console.error("DEBUG ERROR:", err);
        res.status(500).json({ error: err.message });
    }
});

// Admin: direct insert. Authenticated user: goes to pending queue.
app.post('/api/incidents', requireAuth(), async (req, res) => {
    const data = req.body;

    if (req.user.role === 'authenticated') {
        try {
            const result = await pool.query(
                'INSERT INTO pending_incidents (submitted_by, incident_data) VALUES ($1, $2) RETURNING id, submitted_at',
                [req.user.id, JSON.stringify(data)]
            );
            return res.status(201).json({
                pending: true,
                id: result.rows[0].id,
                message: 'Entry submitted for admin approval',
                submitted_at: result.rows[0].submitted_at
            });
        } catch (err) {
            console.error('Pending insert failed:', err);
            return res.status(500).json({ error: 'Failed to submit entry' });
        }
    }

    // Admin: direct insert
    try {
        const result = await insertIncidentData(data);
        res.status(201).json({ id: result.rows[0].ID });
    } catch (err) {
        console.error("INSERT failed:", err);
        res.status(500).json({ error: 'Failed to save record' });
    }
});

app.put('/api/incidents/:id', requireAuth('admin'), async (req, res) => {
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
        RETURNING "ID";
    `;

    const urlOrNull = (v) => { const s = v && String(v).trim(); return s && /^https?:\/\//i.test(s) ? s : null; };
    const values = [
        validatedDate, data.provstate, data.city, data.summary, data.motive,
        urlOrNull(data.cite1), urlOrNull(data.cite2), data.intern_name, data.review_by,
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
        res.json({ id: result.rows[0].ID });
    } catch (err) {
        console.error("Update failed:", err);
        res.status(500).json({ error: 'Failed to update record' });
    }
});

// Admin only: delete
app.delete('/api/incidents/:id', requireAuth('admin'), async (req, res) => {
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

// ─── SUPERSET ─────────────────────────────────────────────────────────────────

app.get('/api/superset/guest-token', requireAuth(), async (req, res) => {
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
    const { access_token } = loginData;
    const guestRes = await fetch('http://superset_analytics:8088/api/v1/security/guest_token/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${access_token}` },
      body: JSON.stringify({
        user: { username: 'guest', first_name: 'Guest', last_name: 'User' },
        resources: [{ type: 'dashboard', id: dashboardId }],
        rls: []
      })
    });
    const guestData = await guestRes.json();
    res.json({ token: guestData.token });
  } catch (err) {
    console.error('Superset guest token error:', err);
    res.status(500).json({ error: 'Failed to get guest token' });
  }
});

// ─── DASHBOARD ────────────────────────────────────────────────────────────────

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

const VALID_MODULE_TYPES  = new Set(['kpi','bar','line','pie','donut','hbar','area','map','table']);
const VALID_GROUPBY       = new Set(['country','region','attacktype1','targtype1','weaptype1','year','month','dayweek','doubter','success','tersex','marstat','imstat']);
const VALID_METRICS       = new Set(['count','nkill','nkillter','nwoundter']);
const VALID_SIZES         = new Set(['small','medium','large','full']);
const VALID_THEMES        = new Set(['dark','light']);

function validateDashboardConfig(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return false;
  if (body.theme !== undefined && !VALID_THEMES.has(body.theme)) return false;
  if (body.dashboardTitle !== undefined && typeof body.dashboardTitle !== 'string') return false;
  if (body.modules !== undefined) {
    if (!Array.isArray(body.modules)) return false;
    for (const mod of body.modules) {
      if (!mod || typeof mod !== 'object') return false;
      if (mod.type    && !VALID_MODULE_TYPES.has(mod.type))  return false;
      if (mod.groupBy && !VALID_GROUPBY.has(mod.groupBy))    return false;
      if (mod.metric  && !VALID_METRICS.has(mod.metric))     return false;
      if (mod.size    && !VALID_SIZES.has(mod.size))         return false;
    }
  }
  return true;
}

// Admin only: save dashboard config
app.post('/api/dashboard/config', requireAuth('admin'), (req, res) => {
  if (!validateDashboardConfig(req.body))
    return res.status(400).json({ error: 'Invalid dashboard configuration' });
  try {
    fs.writeFileSync(DASHBOARD_CONFIG_PATH, JSON.stringify(req.body, null, 2));
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to save configuration' });
  }
});

app.get('/api/dashboard/kpi', requireAuth(), async (req, res) => {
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
    res.status(500).json({ error: 'Query failed' });
  }
});

app.get('/api/dashboard/aggregated', requireAuth(), async (req, res) => {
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
    res.status(500).json({ error: 'Query failed' });
  }
});

// ─── MFA BLUEPRINT (TOTP via otplib) ─────────────────────────────────────────
//
// To activate:
//   1. npm install otplib qrcode
//   2. Uncomment the require lines and all routes below.
//   3. Run the ALTER TABLE migration once so the columns exist.
//   4. On the frontend: after login, if res.mfaRequired === true, show a TOTP
//      input and POST it to /api/auth/mfa/validate with the session cookie still
//      present (the session exists but is flagged as not fully authenticated).
//
// const { authenticator } = require('otplib');
// const QRCode = require('qrcode');
//
// -- DB migration (run once) --
// ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_secret      TEXT;
// ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_enabled     BOOLEAN NOT NULL DEFAULT FALSE;
// ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_pending_secret TEXT;
//
// -- Step 1: generate a secret and return a QR code URI for the authenticator app --
// app.post('/api/auth/mfa/setup', requireAuth(), async (req, res) => {
//   const secret = authenticator.generateSecret();
//   await pool.query('UPDATE users SET mfa_pending_secret = $1 WHERE id = $2', [secret, req.user.id]);
//   const otpauth = authenticator.keyuri(req.user.email, 'IATED', secret);
//   const qrDataUrl = await QRCode.toDataURL(otpauth);
//   res.json({ qrDataUrl, secret }); // show both so users can also enter manually
// });
//
// -- Step 2: user scans QR and confirms with a live TOTP code; activates MFA --
// app.post('/api/auth/mfa/verify-setup', requireAuth(), async (req, res) => {
//   const { token } = req.body;
//   const row = await pool.query('SELECT mfa_pending_secret FROM users WHERE id = $1', [req.user.id]);
//   const pendingSecret = row.rows[0]?.mfa_pending_secret;
//   if (!pendingSecret) return res.status(400).json({ error: 'No pending MFA setup' });
//   if (!authenticator.check(token, pendingSecret))
//     return res.status(401).json({ error: 'Invalid code — try again' });
//   await pool.query(
//     'UPDATE users SET mfa_secret = $1, mfa_enabled = TRUE, mfa_pending_secret = NULL WHERE id = $2',
//     [pendingSecret, req.user.id]
//   );
//   res.json({ success: true });
// });
//
// -- Step 3: call this during login AFTER password check when mfa_enabled = true --
// app.post('/api/auth/mfa/validate', requireAuth(), async (req, res) => {
//   const { token } = req.body;
//   const row = await pool.query('SELECT mfa_secret, mfa_enabled FROM users WHERE id = $1', [req.user.id]);
//   const { mfa_secret, mfa_enabled } = row.rows[0] || {};
//   if (!mfa_enabled) return res.status(400).json({ error: 'MFA not enabled for this account' });
//   if (!authenticator.check(token, mfa_secret))
//     return res.status(401).json({ error: 'Invalid authenticator code' });
//   // Mark session as fully MFA-verified (add an mfa_verified BOOLEAN column to sessions)
//   await pool.query('UPDATE sessions SET mfa_verified = TRUE WHERE token = $1', [req.cookies.iated_session]);
//   res.json({ success: true });
// });
//
// -- Modify requireAuth to gate on mfa_verified when mfa_enabled = true --
// Add to the session lookup:
//   if (req.user.mfa_enabled && !sessionRow.mfa_verified)
//     return res.status(403).json({ error: 'MFA verification required', mfaRequired: true });
//
// ─────────────────────────────────────────────────────────────────────────────

app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Server online on http://0.0.0.0:${PORT}`);
});
