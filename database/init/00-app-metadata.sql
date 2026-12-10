-- Metadatos de la BD de la variante multi-cuenta.
-- Se ejecuta una sola vez, cuando el volumen esta vacio (initdb).
-- No toca el esquema de la aplicacion: eso lo hacen las migraciones de EF Core.
CREATE TABLE IF NOT EXISTS app_metadata (
    key   text PRIMARY KEY,
    value text NOT NULL
);

INSERT INTO app_metadata (key, value) VALUES
    ('variant', 'multiple-accounts'),
    ('schema_series', 'multiaccount'),
    ('image_version', '1.0.0')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
