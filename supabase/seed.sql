insert into public.pods (id, name) values
  ('pod-north', 'North pod'),
  ('pod-south', 'South pod'),
  ('pod-east', 'East pod'),
  ('pod-west', 'West pod')
on conflict (id) do update set name = excluded.name;

insert into public.processes (id, name) values
  ('cs', 'CS'),
  ('acc', 'ACC'),
  ('retention', 'Retention'),
  ('ndr', 'NDR')
on conflict (id) do update set name = excluded.name;

insert into public.employees (id, pod_id, full_name, role, preferred_off, max_consecutive_days) values
  ('lead-north', 'pod-north', 'Morgan Lee', 'lead', 6, 6),
  ('floater-north', 'pod-north', 'Riley Chen', 'floater', 5, 6),
  ('agent-01', 'pod-north', 'Avery Brooks', 'agent', 1, 6),
  ('agent-02', 'pod-north', 'Jordan Kim', 'agent', 2, 6),
  ('agent-03', 'pod-north', 'Taylor Singh', 'agent', 3, 6),
  ('agent-04', 'pod-north', 'Casey Patel', 'agent', 4, 6),
  ('agent-05', 'pod-north', 'Jamie Nguyen', 'agent', 5, 6),
  ('agent-06', 'pod-north', 'Robin Diaz', 'agent', 6, 6),
  ('lead-south', 'pod-south', 'Drew Carter', 'lead', 6, 6),
  ('floater-south', 'pod-south', 'Quinn Rivera', 'floater', 5, 6),
  ('agent-07', 'pod-south', 'Skyler Adams', 'agent', 1, 6),
  ('agent-08', 'pod-south', 'Emerson Bell', 'agent', 2, 6),
  ('agent-09', 'pod-south', 'Harper Evans', 'agent', 3, 6),
  ('agent-10', 'pod-south', 'Reese Foster', 'agent', 4, 6),
  ('agent-11', 'pod-south', 'Kendall Gray', 'agent', 5, 6),
  ('agent-12', 'pod-south', 'Parker Hall', 'agent', 6, 6),
  ('agent-13', 'pod-south', 'Shiloh James', 'agent', 7, 6),
  ('lead-east', 'pod-east', 'Cameron Lane', 'lead', 6, 6),
  ('floater-east', 'pod-east', 'Alex Monroe', 'floater', 5, 6),
  ('agent-14', 'pod-east', 'Finley Morgan', 'agent', 1, 6),
  ('agent-15', 'pod-east', 'Dakota Parker', 'agent', 2, 6),
  ('agent-16', 'pod-east', 'Sage Reed', 'agent', 3, 6),
  ('agent-17', 'pod-east', 'Rowan Scott', 'agent', 4, 6),
  ('agent-18', 'pod-east', 'Elliot Turner', 'agent', 5, 6),
  ('agent-19', 'pod-east', 'Micah Wells', 'agent', 6, 6),
  ('lead-west', 'pod-west', 'Devon Young', 'lead', 6, 6),
  ('floater-west', 'pod-west', 'Kai Bennett', 'floater', 5, 6),
  ('agent-20', 'pod-west', 'Arden Cooper', 'agent', 1, 6),
  ('agent-21', 'pod-west', 'Blake Ellis', 'agent', 2, 6),
  ('agent-22', 'pod-west', 'Charlie Flores', 'agent', 3, 6),
  ('agent-23', 'pod-west', 'Frankie Green', 'agent', 4, 6),
  ('agent-24', 'pod-west', 'Lennon Hayes', 'agent', 5, 6),
  ('agent-25', 'pod-west', 'Marley Irving', 'agent', 6, 6),
  ('agent-26', 'pod-west', 'Noel Jones', 'agent', 7, 6)
on conflict (id) do update set
  pod_id = excluded.pod_id,
  full_name = excluded.full_name,
  role = excluded.role,
  preferred_off = excluded.preferred_off,
  max_consecutive_days = excluded.max_consecutive_days;

insert into public.brands (id, pod_id, name) values
  ('brand-01', 'pod-north', 'Juniper & Coast'),
  ('brand-02', 'pod-north', 'Little Orbit'),
  ('brand-03', 'pod-north', 'Fieldwork Supply'),
  ('brand-04', 'pod-north', 'Sunday House'),
  ('brand-05', 'pod-south', 'Morrow Goods'),
  ('brand-06', 'pod-south', 'Goodside Pantry'),
  ('brand-07', 'pod-south', 'Copper Finch'),
  ('brand-08', 'pod-south', 'Northstar Kids'),
  ('brand-09', 'pod-east', 'Kindred Form'),
  ('brand-10', 'pod-east', 'Pine & Parcel'),
  ('brand-11', 'pod-east', 'Studio Current'),
  ('brand-12', 'pod-east', 'Mosslight'),
  ('brand-13', 'pod-west', 'Brightwell Pet'),
  ('brand-14', 'pod-west', 'Open Range Coffee'),
  ('brand-15', 'pod-west', 'Softline Home'),
  ('brand-16', 'pod-west', 'Daybreak Active'),
  ('brand-17', 'pod-north', 'Common Thread'),
  ('brand-18', 'pod-south', 'Loom & Lark'),
  ('brand-19', 'pod-east', 'Rookery Baby'),
  ('brand-20', 'pod-west', 'Evergreen Ritual')
on conflict (id) do update set
  pod_id = excluded.pod_id,
  name = excluded.name;

insert into public.brand_processes (id, brand_id, process_id, calendar_type, min_staff, weekday_overrides) values
  ('bp-brand-01-cs', 'brand-01', 'cs', 'ALL_365', 1, '{}'::jsonb),
  ('bp-brand-02-cs', 'brand-02', 'cs', 'ALL_365', 1, '{}'::jsonb),
  ('bp-brand-03-cs', 'brand-03', 'cs', 'ALL_365', 1, '{}'::jsonb),
  ('bp-brand-04-cs', 'brand-04', 'cs', 'ALL_365', 1, '{}'::jsonb),
  ('bp-brand-05-cs', 'brand-05', 'cs', 'ALL_365', 1, '{}'::jsonb),
  ('bp-brand-06-cs', 'brand-06', 'cs', 'HOLIDAYS_OFF', 1, '{}'::jsonb),
  ('bp-brand-07-cs', 'brand-07', 'cs', 'HOLIDAYS_OFF', 1, '{}'::jsonb),
  ('bp-brand-08-cs', 'brand-08', 'cs', 'HOLIDAYS_OFF', 1, '{}'::jsonb),
  ('bp-brand-09-cs', 'brand-09', 'cs', 'HOLIDAYS_OFF', 1, '{}'::jsonb),
  ('bp-brand-10-cs', 'brand-10', 'cs', 'HOLIDAYS_OFF', 1, '{}'::jsonb),
  ('bp-brand-11-cs', 'brand-11', 'cs', 'SUNDAY_HOLIDAYS_OFF', 1, '{}'::jsonb),
  ('bp-brand-12-cs', 'brand-12', 'cs', 'SUNDAY_HOLIDAYS_OFF', 1, '{}'::jsonb),
  ('bp-brand-13-cs', 'brand-13', 'cs', 'SUNDAY_HOLIDAYS_OFF', 1, '{}'::jsonb),
  ('bp-brand-14-cs', 'brand-14', 'cs', 'SUNDAY_HOLIDAYS_OFF', 1, '{}'::jsonb),
  ('bp-brand-15-cs', 'brand-15', 'cs', 'SUNDAY_HOLIDAYS_OFF', 1, '{}'::jsonb),
  ('bp-brand-16-cs', 'brand-16', 'cs', 'SUNDAY_HOLIDAYS_OFF', 1, '{}'::jsonb),
  ('bp-brand-17-cs', 'brand-17', 'cs', 'ALL_365', 1, '{"1": 2}'::jsonb),
  ('bp-brand-18-cs', 'brand-18', 'cs', 'HOLIDAYS_OFF', 1, '{}'::jsonb),
  ('bp-brand-19-cs', 'brand-19', 'cs', 'SUNDAY_HOLIDAYS_OFF', 1, '{}'::jsonb),
  ('bp-brand-20-cs', 'brand-20', 'cs', 'ALL_365', 1, '{}'::jsonb),
  ('bp-brand-01-ndr', 'brand-01', 'ndr', 'SUNDAY_HOLIDAYS_OFF', 1, '{}'::jsonb)
on conflict (id) do update set
  brand_id = excluded.brand_id,
  process_id = excluded.process_id,
  calendar_type = excluded.calendar_type,
  min_staff = excluded.min_staff,
  weekday_overrides = excluded.weekday_overrides;

insert into public.assignments (id, brand_process_id, employee_id, assignment_type, load) values
  ('as-brand-01-agent-01', 'bp-brand-01-cs', 'agent-01', 'primary', 1.00),
  ('as-brand-02-agent-02', 'bp-brand-02-cs', 'agent-02', 'primary', 1.00),
  ('as-brand-03-agent-03', 'bp-brand-03-cs', 'agent-03', 'primary', 1.00),
  ('as-brand-04-agent-04', 'bp-brand-04-cs', 'agent-04', 'primary', 1.00),
  ('as-brand-05-agent-07', 'bp-brand-05-cs', 'agent-07', 'primary', 1.00),
  ('as-brand-06-agent-08', 'bp-brand-06-cs', 'agent-08', 'primary', 1.00),
  ('as-brand-07-agent-09', 'bp-brand-07-cs', 'agent-09', 'primary', 1.00),
  ('as-brand-08-agent-10', 'bp-brand-08-cs', 'agent-10', 'primary', 1.00),
  ('as-brand-09-agent-14', 'bp-brand-09-cs', 'agent-14', 'primary', 1.00),
  ('as-brand-10-agent-15', 'bp-brand-10-cs', 'agent-15', 'primary', 1.00),
  ('as-brand-11-agent-16', 'bp-brand-11-cs', 'agent-16', 'primary', 1.00),
  ('as-brand-12-agent-17', 'bp-brand-12-cs', 'agent-17', 'primary', 1.00),
  ('as-brand-13-agent-20', 'bp-brand-13-cs', 'agent-20', 'primary', 1.00),
  ('as-brand-14-agent-21', 'bp-brand-14-cs', 'agent-21', 'primary', 1.00),
  ('as-brand-15-agent-22', 'bp-brand-15-cs', 'agent-22', 'primary', 1.00),
  ('as-brand-16-agent-23', 'bp-brand-16-cs', 'agent-23', 'primary', 1.00),
  ('as-brand-17-agent-05', 'bp-brand-17-cs', 'agent-05', 'primary', 0.50),
  ('as-brand-17-agent-06', 'bp-brand-17-cs', 'agent-06', 'primary', 0.50),
  ('as-brand-18-agent-11', 'bp-brand-18-cs', 'agent-11', 'primary', 0.34),
  ('as-brand-18-agent-12', 'bp-brand-18-cs', 'agent-12', 'primary', 0.33),
  ('as-brand-18-agent-13', 'bp-brand-18-cs', 'agent-13', 'primary', 0.33),
  ('as-brand-19-agent-18', 'bp-brand-19-cs', 'agent-18', 'primary', 0.50),
  ('as-brand-19-agent-19', 'bp-brand-19-cs', 'agent-19', 'primary', 0.50),
  ('as-brand-20-agent-24', 'bp-brand-20-cs', 'agent-24', 'primary', 0.34),
  ('as-brand-20-agent-25', 'bp-brand-20-cs', 'agent-25', 'primary', 0.33),
  ('as-brand-20-agent-26', 'bp-brand-20-cs', 'agent-26', 'primary', 0.33),
  ('as-brand-01-agent-01-ndr', 'bp-brand-01-ndr', 'agent-01', 'primary', 1.00)
on conflict (brand_process_id, employee_id, assignment_type) do update set load = excluded.load;

insert into public.assignments (id, brand_process_id, employee_id, assignment_type, load)
select
  'as-' || bp.id || '-backup-' || e.id,
  bp.id,
  e.id,
  'backup',
  0.20
from public.brand_processes bp
join public.brands b on b.id = bp.brand_id
join public.employees e on e.pod_id = b.pod_id and e.role = 'floater'
where bp.process_id = 'cs' and b.id <> 'brand-16'
on conflict (brand_process_id, employee_id, assignment_type) do update set load = excluded.load;

insert into public.assignments (id, brand_process_id, employee_id, assignment_type, load) values
  ('as-brand-01-ndr-backup-floater-north', 'bp-brand-01-ndr', 'floater-north', 'backup', 0.20)
on conflict (brand_process_id, employee_id, assignment_type) do update set load = excluded.load;

insert into public.holidays (id, holiday_date, name) values
  ('holiday-2027-01-26', '2027-01-26', 'Republic Day')
on conflict (id) do update set holiday_date = excluded.holiday_date, name = excluded.name;
