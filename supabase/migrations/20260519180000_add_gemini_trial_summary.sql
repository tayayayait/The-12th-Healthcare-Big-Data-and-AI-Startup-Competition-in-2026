-- Add AI summary and rationale columns to trial_candidates table
ALTER TABLE public.trial_candidates
ADD COLUMN summary_ko text,
ADD COLUMN recommendation_rationale text;
