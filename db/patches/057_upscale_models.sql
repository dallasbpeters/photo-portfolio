-- Image upscalers, for the canvas's Upscale tool.
--
-- Each takes a picture and nothing else, so `input` is 'image' like the
-- background removers: /api/ai/generate asks for no prompt, and the tool
-- sends the placed picture as image_url. Each returns one `image`, which
-- api/_lib/fal.ts already reads.
--
-- Data only, and idempotent: ON CONFLICT DO NOTHING, so a row an admin has
-- since edited or switched off is left as they left it.

INSERT INTO models (id, label, input, image_param, output, vector, enabled, sort_order)
VALUES
  ('fal-ai/esrgan', 'Upscale · ESRGAN (true to the picture)', 'image', 'image_url', 'image', FALSE, TRUE, 19),
  ('fal-ai/recraft/upscale/crisp', 'Upscale · Recraft Crisp', 'image', 'image_url', 'image', FALSE, TRUE, 20),
  ('fal-ai/aura-sr', 'Upscale · AuraSR 4x', 'image', 'image_url', 'image', FALSE, TRUE, 21),
  ('fal-ai/clarity-upscaler', 'Upscale · Clarity (adds detail)', 'image', 'image_url', 'image', FALSE, TRUE, 22)
ON CONFLICT (id) DO NOTHING;
