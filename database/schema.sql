CREATE TABLE buildings (
    id SERIAL PRIMARY KEY,
    building_id VARCHAR(100) UNIQUE NOT NULL,
    building_type VARCHAR(100),
    floor_area FLOAT,
    eui FLOAT
);

CREATE TABLE meters (
    id SERIAL PRIMARY KEY,
    building_id INT REFERENCES buildings(id),
    meter_type VARCHAR(50) DEFAULT 'electricity',
    is_active BOOLEAN DEFAULT TRUE
);

CREATE TABLE energy_readings (
    id SERIAL PRIMARY KEY,
    meter_id INT REFERENCES meters(id),
    timestamp TIMESTAMP NOT NULL,
    consumption_kwh FLOAT NOT NULL,
    received_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (meter_id, timestamp)
);

SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;



SELECT * FROM buildings;

SELECT * FROM meters;

SELECT b.building_id, m.id AS meter_id
FROM buildings b
JOIN meters m ON b.id = m.building_id;