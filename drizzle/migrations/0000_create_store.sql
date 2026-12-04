create type public.app_role as enum ('admin', 'user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users can read their own roles" on public.user_roles
  for select to authenticated using (user_id = auth.uid());

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

-- The first account with a confirmed email becomes the admin.
create or replace function public.grant_first_admin()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.email_confirmed_at is not null then
    perform pg_advisory_xact_lock(770011);
    if not exists (select 1 from public.user_roles where role = 'admin') then
      insert into public.user_roles (user_id, role) values (new.id, 'admin')
      on conflict do nothing;
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.grant_first_admin() from public, anon, authenticated;
create trigger on_auth_user_confirmed_grant_admin
  after insert or update of email_confirmed_at on auth.users
  for each row execute function public.grant_first_admin();

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.wears (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category_id uuid references public.categories(id) on delete set null,
  price numeric(10,2) not null default 0,
  description text not null default '',
  image_url text not null,
  image_ratio numeric not null default 0.85,
  color text not null default '#888888',
  font_style text not null default 'auto',
  details jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index wears_category_id_idx on public.wears (category_id);
create index wears_sort_idx on public.wears (sort_order, created_at);

grant select on public.categories, public.wears to anon, authenticated;
grant insert, update, delete on public.categories, public.wears to authenticated;
grant all on public.categories, public.wears to service_role;

alter table public.categories enable row level security;
alter table public.wears enable row level security;

create policy "Anyone can read categories" on public.categories for select to anon, authenticated using (true);
create policy "Admins add categories" on public.categories for insert to authenticated with check (public.has_role(auth.uid(), 'admin'));
create policy "Admins update categories" on public.categories for update to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
create policy "Admins delete categories" on public.categories for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

create policy "Anyone can read wears" on public.wears for select to anon, authenticated using (true);
create policy "Admins add wears" on public.wears for insert to authenticated with check (public.has_role(auth.uid(), 'admin'));
create policy "Admins update wears" on public.wears for update to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
create policy "Admins delete wears" on public.wears for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

create policy "Admins read wear images" on storage.objects for select to authenticated
  using (bucket_id = 'wears' and public.has_role(auth.uid(), 'admin'));
create policy "Admins upload wear images" on storage.objects for insert to authenticated
  with check (bucket_id = 'wears' and public.has_role(auth.uid(), 'admin'));
create policy "Admins delete wear images" on storage.objects for delete to authenticated
  using (bucket_id = 'wears' and public.has_role(auth.uid(), 'admin'));

insert into public.categories (id, name, sort_order) values
  ('00000000-0000-0000-0000-0000000000a1', 'Hoodies', 1),
  ('00000000-0000-0000-0000-0000000000a2', 'Jackets', 2),
  ('00000000-0000-0000-0000-0000000000a3', 'Tees', 3),
  ('00000000-0000-0000-0000-0000000000a4', 'Pants', 4);

insert into public.wears (name, category_id, price, description, image_url, image_ratio, color, sort_order, details) values
  ('Ember Hoodie', '00000000-0000-0000-0000-0000000000a1', 2499, 'A heavyweight loopback hoodie, brushed inside and structured outside, with a double-layer hood built to frame the face.', '/__l5e/assets-v1/781c4c33-7536-4a4e-9c79-93733c5bab83/wear-hoodie.png', 0.841, '#b7461c', 1,
   '[{"x":50,"y":14,"label":"Double-layer hood","note":"Two layers of fleece so the hood holds its shape."},{"x":50,"y":68,"label":"Kangaroo pocket","note":"Deep, reinforced pocket with clean bar-tacked corners."},{"x":13,"y":90,"label":"Ribbed cuffs","note":"Dense 2x2 rib that keeps its stretch wash after wash."}]'),
  ('Cobalt Bomber', '00000000-0000-0000-0000-0000000000a2', 4299, 'A flight jacket in glossy nylon twill with a light padded lining, ribbed trims and a utility pocket on the sleeve.', '/__l5e/assets-v1/de59971a-9f73-47a2-8ead-1871e7f210a6/wear-jacket.png', 0.914, '#0f3996', 2,
   '[{"x":50,"y":8,"label":"Rib collar","note":"Soft knitted collar that sits close to the neck."},{"x":50,"y":50,"label":"Metal zip","note":"Smooth two-way zip in brushed nickel."},{"x":90,"y":42,"label":"Sleeve pocket","note":"Zipped utility pocket with pen slots."}]'),
  ('Sand Tee', '00000000-0000-0000-0000-0000000000a3', 999, 'A boxy heavyweight tee in 240gsm cotton with a thick ribbed collar and dropped shoulders.', '/__l5e/assets-v1/943adb03-7eaf-46f0-81e8-d24527549229/wear-tee.png', 0.983, '#cab59b', 3,
   '[{"x":50,"y":7,"label":"Ribbed collar","note":"A thick collar that will not stretch out."},{"x":50,"y":55,"label":"240gsm cotton","note":"Dense, dry-hand jersey with a matte finish."},{"x":50,"y":96,"label":"Twin-needle hem","note":"Double stitching for a clean, flat hem."}]'),
  ('Moss Cargo', '00000000-0000-0000-0000-0000000000a4', 2899, 'Wide-leg ripstop cargo trousers with roomy bellows pockets and a straight, full-length fall.', '/__l5e/assets-v1/c81f0b1f-8565-48c7-b48e-52e6b48c1218/wear-cargo.png', 0.465, '#58603b', 4,
   '[{"x":50,"y":5,"label":"Waistband","note":"Button fly with sturdy belt loops."},{"x":14,"y":37,"label":"Cargo pockets","note":"Bellows pockets with a snap-down flap."},{"x":50,"y":62,"label":"Ripstop weave","note":"Light grid weave that resists tearing."}]'),
  ('Lilac Crew', '00000000-0000-0000-0000-0000000000a1', 1999, 'An oversized fleece crewneck with a soft brushed interior, dropped shoulders and deep ribbed trims.', '/__l5e/assets-v1/e94530fe-d235-436c-98e8-559fb41d8025/wear-sweat.png', 0.954, '#b599d9', 5,
   '[{"x":50,"y":7,"label":"Crew collar","note":"Ribbed collar with a clean neck tape inside."},{"x":50,"y":50,"label":"Brushed fleece","note":"Soft inside, smooth and pill-resistant outside."},{"x":50,"y":92,"label":"Deep hem rib","note":"A wide ribbed hem for a relaxed, cropped fit."}]');