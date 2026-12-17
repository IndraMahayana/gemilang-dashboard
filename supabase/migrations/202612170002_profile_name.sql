create function public.update_my_profile_name(p_full_name text)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Anda harus masuk untuk mengubah profil';
  end if;
  if p_full_name is null or length(trim(p_full_name)) not between 1 and 80 then
    raise exception 'Nama harus berisi 1 sampai 80 karakter';
  end if;

  update public.profiles
  set full_name = trim(p_full_name)
  where id = auth.uid()
  returning * into v_profile;

  if not found then
    raise exception 'Profil tidak ditemukan';
  end if;
  return v_profile;
end;
$$;

revoke all on function public.update_my_profile_name(text) from public;
grant execute on function public.update_my_profile_name(text) to authenticated;
