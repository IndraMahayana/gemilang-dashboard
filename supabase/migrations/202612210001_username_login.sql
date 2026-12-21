alter table public.profiles
add column username text;

with normalized_profiles as (
  select
    p.id,
    case
      when length(cleaned.base) between 3 and 23 then cleaned.base
      else 'user'
    end as base
  from public.profiles p
  join auth.users u on u.id = p.id
  cross join lateral (
    select left(
      regexp_replace(
        lower(split_part(coalesce(u.email, ''), '@', 1)),
        '^[^a-z0-9]+|[^a-z0-9._-]',
        '',
        'g'
      ),
      23
    ) as base
  ) cleaned
),
ranked_profiles as (
  select
    id,
    base,
    row_number() over (partition by base order by id) as duplicate_number
  from normalized_profiles
)
update public.profiles p
set username = case
  when r.duplicate_number = 1 then r.base
  else r.base || '_' || r.id::text
end
from ranked_profiles r
where p.id = r.id;

alter table public.profiles
alter column username set not null;

alter table public.profiles
add constraint profiles_username_format
check (username ~ '^[a-z0-9][a-z0-9._-]{2,63}$');

create unique index profiles_username_lower_idx
on public.profiles (lower(username));

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_username text;
begin
  v_username := lower(coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'username'), ''),
    'user_' || new.id::text
  ));

  insert into public.profiles (id, full_name, username)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    v_username
  );
  return new;
end;
$$;
