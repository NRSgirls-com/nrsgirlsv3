-- NRSgirls Platform Database Schema
-- Migration: 001_initial_schema
-- Date: 2025-11-30
-- Description: Complete database schema for NRSgirls streaming platform

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =====================================================
-- USERS TABLE (Base authentication)
-- =====================================================
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'viewer' CHECK (role IN ('viewer', 'performer', 'dj', 'admin')),
    username VARCHAR(100) UNIQUE,
    display_name VARCHAR(255),
    avatar_url TEXT,
    is_verified BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    stripe_customer_id VARCHAR(255),
    stripe_connect_account_id VARCHAR(255),
    email_verified_at TIMESTAMP,
    last_login_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_stripe_customer ON users(stripe_customer_id);

-- =====================================================
-- AGE VERIFICATION (18 U.S.C. § 2257 Compliance)
-- =====================================================
CREATE TABLE age_verification_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    verification_method VARCHAR(50) NOT NULL CHECK (verification_method IN ('government_id', 'credit_card', 'third_party_service')),
    document_type VARCHAR(100),
    document_number_hash VARCHAR(255),
    date_of_birth DATE NOT NULL,
    verified_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    verified_by VARCHAR(255), -- Admin or automated system
    expiry_date DATE,
    is_valid BOOLEAN DEFAULT TRUE,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_age_verification_user ON age_verification_records(user_id);
CREATE INDEX idx_age_verification_valid ON age_verification_records(is_valid);

-- =====================================================
-- PERFORMERS TABLE
-- =====================================================
CREATE TABLE performers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    stage_name VARCHAR(255) NOT NULL,
    bio TEXT,
    profile_image_url TEXT,
    banner_image_url TEXT,
    social_links JSONB DEFAULT '{}',
    genres TEXT[] DEFAULT '{}',
    is_anonymous BOOLEAN DEFAULT FALSE,
    anonymity_settings JSONB DEFAULT '{"hide_face": false, "use_pseudonym": true}',
    privacy_level VARCHAR(50) DEFAULT 'public' CHECK (privacy_level IN ('public', 'subscribers_only', 'private')),
    tip_minimum DECIMAL(10, 2) DEFAULT 1.00,
    is_streaming BOOLEAN DEFAULT FALSE,
    current_room_id UUID,
    stream_key VARCHAR(255) UNIQUE,
    total_earnings DECIMAL(15, 2) DEFAULT 0.00,
    total_tips_received INTEGER DEFAULT 0,
    follower_count INTEGER DEFAULT 0,
    subscriber_count INTEGER DEFAULT 0,
    rating DECIMAL(3, 2) DEFAULT 0.00,
    is_featured BOOLEAN DEFAULT FALSE,
    is_verified_performer BOOLEAN DEFAULT FALSE,
    payout_schedule VARCHAR(50) DEFAULT 'weekly' CHECK (payout_schedule IN ('daily', 'weekly', 'monthly')),
    minimum_payout DECIMAL(10, 2) DEFAULT 50.00,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_performers_user ON performers(user_id);
CREATE INDEX idx_performers_streaming ON performers(is_streaming);
CREATE INDEX idx_performers_genres ON performers USING GIN(genres);
CREATE INDEX idx_performers_featured ON performers(is_featured);

-- =====================================================
-- DJS TABLE
-- =====================================================
CREATE TABLE djs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    artist_name VARCHAR(255) NOT NULL,
    bio TEXT,
    profile_image_url TEXT,
    genres TEXT[] NOT NULL DEFAULT '{}',
    sample_mix_url TEXT,
    social_links JSONB DEFAULT '{}',
    equipment_list TEXT,
    years_experience INTEGER DEFAULT 0,
    is_approved BOOLEAN DEFAULT FALSE,
    approval_date TIMESTAMP,
    approved_by UUID REFERENCES users(id),
    rejection_reason TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    is_streaming BOOLEAN DEFAULT FALSE,
    current_room_id UUID,
    stream_key VARCHAR(255) UNIQUE,
    total_earnings DECIMAL(15, 2) DEFAULT 0.00,
    total_tips_received INTEGER DEFAULT 0,
    total_sessions INTEGER DEFAULT 0,
    rating DECIMAL(3, 2) DEFAULT 0.00,
    follower_count INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_djs_user ON djs(user_id);
CREATE INDEX idx_djs_approved ON djs(is_approved);
CREATE INDEX idx_djs_streaming ON djs(is_streaming);
CREATE INDEX idx_djs_genres ON djs USING GIN(genres);

-- =====================================================
-- DJ DEMO SUBMISSIONS
-- =====================================================
CREATE TABLE dj_demos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    dj_id UUID REFERENCES djs(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    audio_url TEXT NOT NULL,
    duration_seconds INTEGER,
    file_size_bytes BIGINT,
    genres TEXT[] DEFAULT '{}',
    bpm INTEGER,
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'under_review', 'approved', 'rejected')),
    reviewer_id UUID REFERENCES users(id),
    review_notes TEXT,
    reviewed_at TIMESTAMP,
    play_count INTEGER DEFAULT 0,
    fingerprint_hash VARCHAR(255),
    virus_scan_status VARCHAR(50) DEFAULT 'pending' CHECK (virus_scan_status IN ('pending', 'clean', 'infected', 'error')),
    virus_scanned_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_dj_demos_dj ON dj_demos(dj_id);
CREATE INDEX idx_dj_demos_user ON dj_demos(user_id);
CREATE INDEX idx_dj_demos_status ON dj_demos(status);

-- =====================================================
-- ROOMS (Streaming Rooms)
-- =====================================================
CREATE TABLE rooms (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    type VARCHAR(50) NOT NULL CHECK (type IN ('solo', 'group', 'dj_session', 'event')),
    performer_id UUID REFERENCES performers(id) ON DELETE SET NULL,
    dj_id UUID REFERENCES djs(id) ON DELETE SET NULL,
    is_live BOOLEAN DEFAULT FALSE,
    is_private BOOLEAN DEFAULT FALSE,
    password_hash VARCHAR(255),
    max_viewers INTEGER DEFAULT 1000,
    current_viewer_count INTEGER DEFAULT 0,
    thumbnail_url TEXT,
    stream_started_at TIMESTAMP,
    stream_ended_at TIMESTAMP,
    total_tips_received DECIMAL(15, 2) DEFAULT 0.00,
    total_unique_viewers INTEGER DEFAULT 0,
    audio_bus_channel VARCHAR(100),
    rtc_room_id VARCHAR(255),
    chat_enabled BOOLEAN DEFAULT TRUE,
    tip_goal DECIMAL(10, 2),
    tip_goal_description TEXT,
    current_tip_total DECIMAL(10, 2) DEFAULT 0.00,
    scheduled_start_time TIMESTAMP,
    tags TEXT[] DEFAULT '{}',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_rooms_performer ON rooms(performer_id);
CREATE INDEX idx_rooms_dj ON rooms(dj_id);
CREATE INDEX idx_rooms_live ON rooms(is_live);
CREATE INDEX idx_rooms_type ON rooms(type);

-- =====================================================
-- STREAM SESSIONS (History)
-- =====================================================
CREATE TABLE stream_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    performer_id UUID REFERENCES performers(id) ON DELETE SET NULL,
    dj_id UUID REFERENCES djs(id) ON DELETE SET NULL,
    started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ended_at TIMESTAMP,
    duration_seconds INTEGER,
    peak_viewers INTEGER DEFAULT 0,
    total_unique_viewers INTEGER DEFAULT 0,
    total_tips DECIMAL(15, 2) DEFAULT 0.00,
    total_messages INTEGER DEFAULT 0,
    recording_url TEXT,
    stream_quality VARCHAR(50),
    average_bitrate INTEGER,
    disconnection_count INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_stream_sessions_room ON stream_sessions(room_id);
CREATE INDEX idx_stream_sessions_performer ON stream_sessions(performer_id);
CREATE INDEX idx_stream_sessions_dj ON stream_sessions(dj_id);
CREATE INDEX idx_stream_sessions_date ON stream_sessions(started_at);

-- =====================================================
-- TRANSACTIONS
-- =====================================================
CREATE TABLE transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    type VARCHAR(50) NOT NULL CHECK (type IN ('tip', 'subscription', 'payout', 'refund', 'adjustment')),
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'refunded')),
    sender_id UUID REFERENCES users(id) ON DELETE SET NULL,
    recipient_id UUID REFERENCES users(id) ON DELETE SET NULL,
    performer_id UUID REFERENCES performers(id) ON DELETE SET NULL,
    dj_id UUID REFERENCES djs(id) ON DELETE SET NULL,
    room_id UUID REFERENCES rooms(id) ON DELETE SET NULL,
    gross_amount DECIMAL(15, 2) NOT NULL,
    platform_fee DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    performer_amount DECIMAL(15, 2) DEFAULT 0.00,
    dj_amount DECIMAL(15, 2) DEFAULT 0.00,
    net_amount DECIMAL(15, 2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'USD',
    stripe_payment_intent_id VARCHAR(255),
    stripe_transfer_id VARCHAR(255),
    stripe_charge_id VARCHAR(255),
    paypal_transaction_id VARCHAR(255),
    payment_method VARCHAR(50),
    description TEXT,
    metadata JSONB DEFAULT '{}',
    processed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_transactions_sender ON transactions(sender_id);
CREATE INDEX idx_transactions_recipient ON transactions(recipient_id);
CREATE INDEX idx_transactions_performer ON transactions(performer_id);
CREATE INDEX idx_transactions_dj ON transactions(dj_id);
CREATE INDEX idx_transactions_type ON transactions(type);
CREATE INDEX idx_transactions_status ON transactions(status);
CREATE INDEX idx_transactions_date ON transactions(created_at);
CREATE INDEX idx_transactions_stripe ON transactions(stripe_payment_intent_id);

-- =====================================================
-- SUBSCRIPTIONS
-- =====================================================
CREATE TABLE subscriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    subscriber_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    performer_id UUID REFERENCES performers(id) ON DELETE CASCADE,
    tier VARCHAR(50) DEFAULT 'basic' CHECK (tier IN ('basic', 'premium', 'vip')),
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'cancelled', 'expired', 'past_due')),
    price_monthly DECIMAL(10, 2) NOT NULL,
    stripe_subscription_id VARCHAR(255),
    stripe_price_id VARCHAR(255),
    current_period_start TIMESTAMP,
    current_period_end TIMESTAMP,
    cancel_at_period_end BOOLEAN DEFAULT FALSE,
    cancelled_at TIMESTAMP,
    cancellation_reason TEXT,
    trial_start TIMESTAMP,
    trial_end TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_subscriptions_subscriber ON subscriptions(subscriber_id);
CREATE INDEX idx_subscriptions_performer ON subscriptions(performer_id);
CREATE INDEX idx_subscriptions_status ON subscriptions(status);
CREATE INDEX idx_subscriptions_stripe ON subscriptions(stripe_subscription_id);

-- =====================================================
-- TIPS (Quick tips during streams)
-- =====================================================
CREATE TABLE tips (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    transaction_id UUID REFERENCES transactions(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    recipient_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    performer_id UUID REFERENCES performers(id) ON DELETE SET NULL,
    dj_id UUID REFERENCES djs(id) ON DELETE SET NULL,
    room_id UUID REFERENCES rooms(id) ON DELETE SET NULL,
    amount DECIMAL(10, 2) NOT NULL,
    message TEXT,
    is_anonymous BOOLEAN DEFAULT FALSE,
    is_highlighted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_tips_sender ON tips(sender_id);
CREATE INDEX idx_tips_recipient ON tips(recipient_id);
CREATE INDEX idx_tips_room ON tips(room_id);
CREATE INDEX idx_tips_date ON tips(created_at);

-- =====================================================
-- AUDIO BUS CONNECTIONS
-- =====================================================
CREATE TABLE audio_bus_connections (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    participant_type VARCHAR(50) NOT NULL CHECK (participant_type IN ('performer', 'dj', 'viewer')),
    participant_id UUID NOT NULL,
    connection_id VARCHAR(255) NOT NULL UNIQUE,
    peer_id VARCHAR(255),
    status VARCHAR(50) DEFAULT 'connecting' CHECK (status IN ('connecting', 'connected', 'disconnected', 'failed')),
    audio_track_id VARCHAR(255),
    is_muted BOOLEAN DEFAULT FALSE,
    is_broadcasting BOOLEAN DEFAULT FALSE,
    quality_level VARCHAR(50) DEFAULT 'high',
    connected_at TIMESTAMP,
    disconnected_at TIMESTAMP,
    last_heartbeat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_audio_bus_room ON audio_bus_connections(room_id);
CREATE INDEX idx_audio_bus_participant ON audio_bus_connections(participant_id);
CREATE INDEX idx_audio_bus_status ON audio_bus_connections(status);

-- =====================================================
-- CHAT MESSAGES
-- =====================================================
CREATE TABLE chat_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    message TEXT NOT NULL,
    message_type VARCHAR(50) DEFAULT 'text' CHECK (message_type IN ('text', 'tip_notification', 'system', 'emote')),
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_by UUID REFERENCES users(id),
    deleted_at TIMESTAMP,
    reply_to_id UUID REFERENCES chat_messages(id),
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_chat_messages_room ON chat_messages(room_id);
CREATE INDEX idx_chat_messages_user ON chat_messages(user_id);
CREATE INDEX idx_chat_messages_date ON chat_messages(created_at);

-- =====================================================
-- FOLLOWS
-- =====================================================
CREATE TABLE follows (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    follower_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    performer_id UUID REFERENCES performers(id) ON DELETE CASCADE,
    dj_id UUID REFERENCES djs(id) ON DELETE CASCADE,
    notifications_enabled BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT follows_target_check CHECK (
        (performer_id IS NOT NULL AND dj_id IS NULL) OR
        (performer_id IS NULL AND dj_id IS NOT NULL)
    ),
    UNIQUE(follower_id, performer_id),
    UNIQUE(follower_id, dj_id)
);

CREATE INDEX idx_follows_follower ON follows(follower_id);
CREATE INDEX idx_follows_performer ON follows(performer_id);
CREATE INDEX idx_follows_dj ON follows(dj_id);

-- =====================================================
-- PAYOUTS
-- =====================================================
CREATE TABLE payouts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    amount DECIMAL(15, 2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'USD',
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'cancelled')),
    stripe_payout_id VARCHAR(255),
    stripe_transfer_id VARCHAR(255),
    payout_method VARCHAR(50) CHECK (payout_method IN ('stripe_connect', 'paypal', 'bank_transfer')),
    bank_account_last4 VARCHAR(4),
    period_start TIMESTAMP,
    period_end TIMESTAMP,
    transactions_count INTEGER DEFAULT 0,
    processing_fee DECIMAL(10, 2) DEFAULT 0.00,
    net_amount DECIMAL(15, 2),
    failure_reason TEXT,
    processed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_payouts_user ON payouts(user_id);
CREATE INDEX idx_payouts_status ON payouts(status);
CREATE INDEX idx_payouts_date ON payouts(created_at);

-- =====================================================
-- OBS STREAM STATS
-- =====================================================
CREATE TABLE stream_stats (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID NOT NULL REFERENCES stream_sessions(id) ON DELETE CASCADE,
    timestamp TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    viewer_count INTEGER DEFAULT 0,
    bitrate INTEGER,
    fps DECIMAL(5, 2),
    dropped_frames INTEGER DEFAULT 0,
    cpu_usage DECIMAL(5, 2),
    memory_usage DECIMAL(5, 2),
    output_bytes BIGINT DEFAULT 0,
    render_total_frames INTEGER,
    render_skipped_frames INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_stream_stats_session ON stream_stats(session_id);
CREATE INDEX idx_stream_stats_timestamp ON stream_stats(timestamp);

-- =====================================================
-- REFRESH TOKENS (for JWT)
-- =====================================================
CREATE TABLE refresh_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) NOT NULL UNIQUE,
    device_info TEXT,
    ip_address INET,
    expires_at TIMESTAMP NOT NULL,
    is_revoked BOOLEAN DEFAULT FALSE,
    revoked_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_refresh_tokens_user ON refresh_tokens(user_id);
CREATE INDEX idx_refresh_tokens_token ON refresh_tokens(token_hash);
CREATE INDEX idx_refresh_tokens_expires ON refresh_tokens(expires_at);

-- =====================================================
-- PLATFORM SETTINGS
-- =====================================================
CREATE TABLE platform_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    key VARCHAR(255) UNIQUE NOT NULL,
    value JSONB NOT NULL,
    description TEXT,
    updated_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert default platform settings
INSERT INTO platform_settings (key, value, description) VALUES
    ('revenue_split', '{"performer": 0.70, "dj": 0.10, "platform": 0.20}', 'Revenue split percentages: 70% performer, 10% DJ, 20% platform'),
    ('tip_minimum', '{"amount": 1.00, "currency": "USD"}', 'Minimum tip amount'),
    ('payout_minimum', '{"amount": 50.00, "currency": "USD"}', 'Minimum payout threshold'),
    ('max_room_viewers', '{"default": 1000, "premium": 5000}', 'Maximum viewers per room'),
    ('stream_quality_options', '{"low": 480, "medium": 720, "high": 1080}', 'Available stream quality options');

-- =====================================================
-- UPDATE TIMESTAMP FUNCTION
-- =====================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply update triggers
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_performers_updated_at BEFORE UPDATE ON performers FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_djs_updated_at BEFORE UPDATE ON djs FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_dj_demos_updated_at BEFORE UPDATE ON dj_demos FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_rooms_updated_at BEFORE UPDATE ON rooms FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_transactions_updated_at BEFORE UPDATE ON transactions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_subscriptions_updated_at BEFORE UPDATE ON subscriptions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_payouts_updated_at BEFORE UPDATE ON payouts FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_platform_settings_updated_at BEFORE UPDATE ON platform_settings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- VIEWS FOR COMMON QUERIES
-- =====================================================

-- Active performers view
CREATE VIEW v_active_performers AS
SELECT
    p.*,
    u.email,
    u.username,
    r.id as current_room_id,
    r.name as room_name,
    r.current_viewer_count
FROM performers p
JOIN users u ON p.user_id = u.id
LEFT JOIN rooms r ON r.performer_id = p.id AND r.is_live = TRUE
WHERE p.is_streaming = TRUE AND u.is_active = TRUE;

-- Active DJs view
CREATE VIEW v_active_djs AS
SELECT
    d.*,
    u.email,
    u.username,
    r.id as current_room_id,
    r.name as room_name,
    r.current_viewer_count
FROM djs d
JOIN users u ON d.user_id = u.id
LEFT JOIN rooms r ON r.dj_id = d.id AND r.is_live = TRUE
WHERE d.is_streaming = TRUE AND d.is_approved = TRUE AND u.is_active = TRUE;

-- Revenue summary view
CREATE VIEW v_revenue_summary AS
SELECT
    DATE_TRUNC('day', created_at) as date,
    type,
    COUNT(*) as transaction_count,
    SUM(gross_amount) as total_gross,
    SUM(platform_fee) as total_platform_fee,
    SUM(performer_amount) as total_performer_amount,
    SUM(dj_amount) as total_dj_amount
FROM transactions
WHERE status = 'completed'
GROUP BY DATE_TRUNC('day', created_at), type
ORDER BY date DESC;

COMMENT ON TABLE users IS 'Core user accounts for all platform participants';
COMMENT ON TABLE performers IS 'Performer profiles and streaming settings';
COMMENT ON TABLE djs IS 'DJ profiles and approval status';
COMMENT ON TABLE rooms IS 'Streaming rooms with live session management';
COMMENT ON TABLE transactions IS 'All financial transactions including tips, subscriptions, and payouts';
COMMENT ON TABLE age_verification_records IS '18 U.S.C. § 2257 compliance records';
