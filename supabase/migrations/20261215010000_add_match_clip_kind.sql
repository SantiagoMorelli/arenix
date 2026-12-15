-- ============================================================================
-- Post-match interviews: a match_clips row is either a clip or an interview.
-- Interviews are uploaded from the same match sheet and stored in the
-- tournament's "entrevistas" Drive folder; clips stay in "clips".
-- Existing rows become 'clip'. Safe to run more than once.
-- ============================================================================
ALTER TABLE public.match_clips
  ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'clip';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'match_clips_kind_check'
  ) THEN
    ALTER TABLE public.match_clips
      ADD CONSTRAINT match_clips_kind_check CHECK (kind IN ('clip', 'interview'));
  END IF;
END $$;
