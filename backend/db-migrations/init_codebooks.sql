-- 1. Simple Dictionary Tables
CREATE TABLE IF NOT EXISTS attack_type_lookup (
    code INT PRIMARY KEY,
    value VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS im_stat_lookup (
    code INT PRIMARY KEY,
    value VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS mar_stat_lookup (
    code INT PRIMARY KEY,
    value VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS region_lookup (
    code INT PRIMARY KEY,
    value VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS targ_type_lookup (
    code INT PRIMARY KEY,
    value VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS ter_sex_lookup (
    code INT PRIMARY KEY,
    value VARCHAR(20)
);

CREATE TABLE IF NOT EXISTS weap_type_lookup (
    code INT PRIMARY KEY,
    value VARCHAR(100)
);

-- 2. Multi-column Dictionary Tables
CREATE TABLE IF NOT EXISTS country_lookup (
    code INT PRIMARY KEY,
    value VARCHAR(100),
    region_code INT
);

CREATE TABLE IF NOT EXISTS targ_subtype_lookup (
    target_type_code INT,
    subtype_code INT,
    value VARCHAR(150),
    PRIMARY KEY (target_type_code, subtype_code)
);

CREATE TABLE IF NOT EXISTS weap_subtype_lookup (
    weapon_type_code INT,
    subtype_code INT,
    value VARCHAR(150),
    PRIMARY KEY (weapon_type_code, subtype_code)
);