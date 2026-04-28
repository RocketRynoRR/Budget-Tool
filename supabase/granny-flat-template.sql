-- Optional starter categories for a project budget after creating one.
-- Replace :budget_id with the UUID of the project budget.

insert into public.categories (budget_id, name, type, sort_order)
select
  ':budget_id'::uuid,
  name,
  'project',
  sort_order
from (
  values
    ('Design and planning', 1),
    ('Surveying', 2),
    ('Engineering', 3),
    ('Council approvals', 4),
    ('Building permits', 5),
    ('Site preparation', 6),
    ('Earthworks', 7),
    ('Concrete/slab', 8),
    ('Plumbing', 9),
    ('Electrical', 10),
    ('Framing', 11),
    ('Roofing', 12),
    ('Windows and doors', 13),
    ('Insulation', 14),
    ('Internal walls', 15),
    ('Flooring', 16),
    ('Kitchen', 17),
    ('Bathroom', 18),
    ('Laundry', 19),
    ('Painting', 20),
    ('Air conditioning', 21),
    ('Landscaping', 22),
    ('Driveway/pathways', 23),
    ('Fencing', 24),
    ('Utility connections', 25),
    ('Contingency', 26),
    ('Other', 27)
) as defaults(name, sort_order);
