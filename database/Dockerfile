# ============================================================
# Imagen de base de datos exclusiva de la variante multi-cuenta
# (rama feature/multiple-accounts).
#
# Motivo: esta rama aplica migraciones de aislamiento por cuenta
# (account_id en clients/providers/sales/payments/agency_info y
#  sale_providers en lugar de sales.provider_id/reservation_number).
# Usar la misma BD/volumen que `dev` corromperia los datos de dev,
# asi que la imagen, el nombre de contenedor, el volumen y el
# nombre de la BD son propios de esta rama.
# ============================================================
FROM postgres:16-alpine

LABEL org.opencontainers.image.title="agencia-viajes-db-multicuentas" \
      org.opencontainers.image.description="PostgreSQL 16 con inicializacion propia de la variante multi-cuenta de Agencia Viajes" \
      com.agenciaviajes.variant="multiple-accounts" \
      com.agenciaviajes.schema-series="multiaccount" \
      com.agenciaviajes.image-version="1.0.0"

ENV TZ=UTC

# Marca de identidad de la BD. El esquema real lo crean las migraciones
# de EF Core al arrancar la API (Program.cs -> Database.MigrateAsync).
COPY init/00-app-metadata.sql /docker-entrypoint-initdb.d/00-app-metadata.sql
