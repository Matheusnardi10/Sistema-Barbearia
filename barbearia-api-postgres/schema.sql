-- Schema do banco "barbearia" (PostgreSQL). Pode rodar quantas vezes quiser.
-- Necessário para a regra "sem horários sobrepostos" direto no banco.
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE IF NOT EXISTS services (
  id         SERIAL PRIMARY KEY,
  name       TEXT           NOT NULL,
  duration   INT            NOT NULL CHECK (duration >= 5),   -- minutos
  price      NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  active     BOOLEAN        NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ    NOT NULL DEFAULT now()
);

-- Linha única com as configurações gerais
CREATE TABLE IF NOT EXISTS settings (
  id                  INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  shop_name           TEXT NOT NULL DEFAULT 'Barbearia',
  whatsapp_number     TEXT NOT NULL DEFAULT '',          -- só dígitos com DDI: 5515999999999
  slot_step           INT  NOT NULL DEFAULT 30,          -- intervalo entre horários (min)
  min_advance_minutes INT  NOT NULL DEFAULT 60,          -- antecedência mínima
  max_days_ahead      INT  NOT NULL DEFAULT 30           -- até quantos dias à frente
);

-- Expediente por dia da semana (0 = domingo ... 6 = sábado)
CREATE TABLE IF NOT EXISTS working_hours (
  weekday     INT PRIMARY KEY CHECK (weekday BETWEEN 0 AND 6),
  open        BOOLEAN NOT NULL DEFAULT FALSE,
  start_time  TEXT    NOT NULL DEFAULT '09:00',
  end_time    TEXT    NOT NULL DEFAULT '19:00',
  break_start TEXT,                                       -- ex.: '12:00'
  break_end   TEXT
);

-- Folgas e compromissos. Dia inteiro: start_min 0 e end_min 1440.
CREATE TABLE IF NOT EXISTS blocks (
  id        SERIAL PRIMARY KEY,
  date      DATE NOT NULL,
  start_min INT  NOT NULL CHECK (start_min >= 0),
  end_min   INT  NOT NULL CHECK (end_min <= 1440 AND end_min > start_min),
  reason    TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS blocks_date_idx ON blocks (date);

CREATE TABLE IF NOT EXISTS appointments (
  id           SERIAL PRIMARY KEY,
  service_id   INT            NOT NULL REFERENCES services (id),
  service_name TEXT           NOT NULL,                   -- cópia para manter o histórico
  price        NUMERIC(10, 2) NOT NULL,
  date         DATE           NOT NULL,
  start_min    INT            NOT NULL CHECK (start_min >= 0),
  end_min      INT            NOT NULL CHECK (end_min <= 1440 AND end_min > start_min),
  client_name  TEXT           NOT NULL,
  client_phone TEXT           NOT NULL,                   -- só dígitos
  status       TEXT           NOT NULL DEFAULT 'confirmado'
               CHECK (status IN ('confirmado', 'cancelado', 'concluido')),
  created_at   TIMESTAMPTZ    NOT NULL DEFAULT now(),

  -- O próprio banco recusa dois agendamentos ativos que se sobrepõem no mesmo dia
  CONSTRAINT appointments_no_overlap EXCLUDE USING gist (
    date WITH =,
    int4range(start_min, end_min) WITH &&
  ) WHERE (status IN ('confirmado', 'concluido'))
);
CREATE INDEX IF NOT EXISTS appointments_date_idx ON appointments (date);
