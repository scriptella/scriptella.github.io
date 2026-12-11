COPY (
    SELECT id, name, email
    FROM (
        VALUES (1, 'Ada Lovelace', 'ada@example.com'),
               (2, 'Rivera, Sam', 'sam@example.com')
        UNION ALL
        SELECT id, 'Contact ' || id, 'contact' || id || '@example.com'
        FROM generate_series(3, 100000) AS id
    ) AS contacts(id, name, email)
    ORDER BY id
) TO STDOUT WITH (FORMAT csv, HEADER true);
