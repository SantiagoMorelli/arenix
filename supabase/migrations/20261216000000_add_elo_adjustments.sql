-- Attendance adjustment stored when a tournament is closed:
-- { perAbsence, absent: [{ playerId, delta }], attendance: [{ playerId, delta }] }
-- Null for tournaments closed before this change (no recalculation).
ALTER TABLE public.tournaments
ADD COLUMN IF NOT EXISTS elo_adjustments JSONB;
