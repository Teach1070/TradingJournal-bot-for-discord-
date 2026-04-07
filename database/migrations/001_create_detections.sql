-- Migration: Create detections table for SecurityWatch
-- Created: 2026-04-07

CREATE TABLE IF NOT EXISTS detections (
    id SERIAL PRIMARY KEY,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    user_id VARCHAR(255) NOT NULL,
    username VARCHAR(255) NOT NULL,
    channel_id VARCHAR(255),
    channel_name VARCHAR(255),
    guild_id VARCHAR(255),
    guild_name VARCHAR(255),
    detected_type VARCHAR(100) NOT NULL,
    matched_pattern VARCHAR(255),
    matched_value TEXT,
    risk_score INTEGER CHECK (risk_score >= 0 AND risk_score <= 100),
    context TEXT,
    message_content TEXT,
    message_id VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for better performance
CREATE INDEX IF NOT EXISTS idx_detections_timestamp ON detections(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_detections_user_id ON detections(user_id);
CREATE INDEX IF NOT EXISTS idx_detections_type ON detections(detected_type);
CREATE INDEX IF NOT EXISTS idx_detections_guild ON detections(guild_id);
CREATE INDEX IF NOT EXISTS idx_detections_risk_score ON detections(risk_score DESC);

-- View for statistics
CREATE OR REPLACE VIEW detection_stats AS
SELECT
    detected_type,
    COUNT(*) as count,
    AVG(risk_score) as avg_risk,
    MAX(risk_score) as max_risk,
    MIN(timestamp) as first_detection,
    MAX(timestamp) as last_detection
FROM detections
GROUP BY detected_type;
