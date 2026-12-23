-- What a print type and a print size mean, for the customer: text and a sample photo.
-- Additive only: the sites work before and after it. Run it before saving these fields in the admin.

alter table public.print_types
  add column if not exists label_en       text not null default '' check (length(label_en) <= 60),
  add column if not exists description_en text not null default '',
  add column if not exists image_url      text check (image_url is null or image_url ~ '^https://');

alter table public.print_type_pricing
  add column if not exists description    text not null default '',
  add column if not exists description_en text not null default '',
  add column if not exists image_url      text check (image_url is null or image_url ~ '^https://');

-- First texts. A Ukrainian description changed by staff is kept.
update public.print_types t set
  label_en       = case when t.label_en = '' then v.label_en else t.label_en end,
  description    = case when t.description in ('', v.old_description) then v.description else t.description end,
  description_en = case when t.description_en = '' then v.description_en else t.description_en end
from (values
  ('dtf', 'DTF', 'Прямий друк',
    'Друк на плівці, перенесений на тканину пресом. Будь-які кольори, фото й дрібні деталі.',
    'Printed on film and heat-pressed onto the fabric. Any colours, photos and fine detail.'),
  ('embroidery', 'Embroidery', 'Машинна вишивка',
    'Малюнок вишитий нитками. Об''ємний і довговічний, найкраще для логотипів без дрібних деталей.',
    'Stitched with thread. Raised and long-lasting, best for logos without tiny details.'),
  ('screen', 'Screen print', 'Трафаретний друк',
    'Фарба наноситься через трафарет, окремо для кожного кольору. Вигідно для великих тиражів.',
    'Ink pushed through a stencil, one per colour. Good value for large runs.'),
  ('sublimation', 'Sublimation', 'Термоперенос',
    'Фарба стає частиною тканини, тому малюнок не відчувається на дотик. Для світлої синтетики.',
    'The dye becomes part of the fabric, so you cannot feel the print. For light synthetics.'),
  ('patch', 'Patch', 'Тканинна нашивка',
    'Окрема нашивка з вашим малюнком, закріплена на виробі.',
    'A separate patch with your design, attached to the garment.')
) as v(id, label_en, old_description, description, description_en)
where t.id = v.id;
