alter table public.products
  add constraint products_code_digits_only_check
    check (code ~ '^[0-9]+$') not valid,
  add constraint products_name_letters_only_check
    check (name ~ '^[[:alpha:]]+( [[:alpha:]]+)*$') not valid;

alter table public.categories
  add constraint categories_name_letters_only_check
    check (name ~ '^[[:alpha:]]+( [[:alpha:]]+)*$') not valid;
