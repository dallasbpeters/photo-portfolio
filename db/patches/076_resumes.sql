-- Resumes: a person's words and the design they are laid out in.
--
-- content is what it says (config/resumeContent.ts). design is how it looks:
-- a layout tree and a theme (config/resumeLayout.ts, config/resumeTheme.ts).
-- Each has its own address, /resume/<slug>, public once it is published.
--
-- Schema only. Idempotent like every patch.

CREATE TABLE IF NOT EXISTS resumes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published')),
  content JSONB NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(content) = 'object'),
  design JSONB NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(design) = 'object'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
