SELECT count(*) AS imported_contacts FROM public.csv_contacts;

SELECT id, name, email
FROM public.csv_contacts
WHERE id IN (1, 2)
ORDER BY id;
