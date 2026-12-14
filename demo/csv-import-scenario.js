// Excerpts from evidence/*.txt. Playback delays are independent of run time.
const importResult = 'Executed 1 query, 1 script, 100000 statements\nTotal working time: 2 minutes 8.4 seconds'

export const csvImportDemo = [
  {
    name: 'Prepare',
    screen: [
      '# A fresh PostgreSQL demo database',
      '$ psql < schema.sql',
      'CREATE TABLE',
      '$ psql -q < generate.sql > contacts.csv',
      ''
    ],
    command: 'head -n 3 contacts.csv',
    output: [
      { after: 320, text: 'id,name,email' },
      { after: 260, text: '1,Ada Lovelace,ada@example.com' },
      { after: 260, text: '2,"Rivera, Sam",sam@example.com' }
    ],
    hold: 3450
  },
  {
    name: 'Import',
    screen: [
      '# contacts.csv → public.csv_contacts',
      '# Scriptella reports statement counts and throughput.',
      ''
    ],
    command: 'scriptella.sh --progress=1s import.etl.xml',
    output: [
      { after: 600, text: '[00:01] 460 statements | 457/s', color: 'muted' },
      { after: 1100, text: '[00:05] 3,542 statements | 705/s', replace: true, color: 'muted' },
      { after: 1250, text: '[00:10] 7,607 statements | 757/s', replace: true, color: 'muted' },
      { after: 1400, text: '[00:20] 16,125 statements | 803/s', replace: true, color: 'muted' },
      { after: 1550, text: '[00:40] 32,831 statements | 817/s', replace: true, color: 'muted' },
      { after: 1600, text: '[02:07] 99,268 statements | 778/s', replace: true, color: 'muted' },
      { after: 880, text: importResult, color: 'success' }
    ],
    hold: 3350
  },
  {
    name: 'Verify',
    screen: [
      importResult,
      '',
      '# Check the row count and the two contacts from the CSV preview.',
      ''
    ],
    command: 'psql < verify.sql',
    output: [
      { after: 460, text: " imported_contacts\n-------------------\n            100000\n(1 row)" },
      { after: 650, text: "\n id |     name     |      email\n----+--------------+-----------------\n  1 | Ada Lovelace | ada@example.com\n  2 | Rivera, Sam  | sam@example.com\n(2 rows)" }
    ],
    hold: 4700
  }
]
