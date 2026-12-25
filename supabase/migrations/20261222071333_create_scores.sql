-- Partidas guardadas y rankings derivados.
-- `scores` es la única tabla que crece: las vistas calculan la mejor marca de
-- cada nombre para no repetir jugador en el ranking.

create table public.scores (
  id uuid primary key, -- id de partida generado en el navegador
  game_id text not null references public.games (id) on delete restrict,
  player_name text not null
    check (player_name ~ '^[A-Z0-9_]{3,10}$' and player_name <> 'INVITADO'),
  score integer not null check (score between 1 and 9999999),
  created_at timestamptz not null default now()
);

comment on table public.scores is
  'Partidas guardadas por los juegos con motor. El id lo genera el navegador para que reintentar sea seguro.';

create index scores_ranking_idx
  on public.scores (game_id, player_name, score desc, created_at);
create index scores_recent_idx on public.scores (created_at desc);

-- Una fila por nombre y juego, con su mejor partida.
-- Desempate: score desc, created_at asc, id asc.
create view public.leaderboard
with (security_invoker = true)
as
with best as (
  select distinct on (game_id, player_name)
    id,
    game_id,
    player_name,
    score,
    created_at
  from public.scores
  order by game_id, player_name, score desc, created_at asc, id asc
)
select
  game_id,
  player_name,
  score,
  created_at,
  row_number() over (
    partition by game_id
    order by score desc, created_at asc, id asc
  )::integer as rank
from best;

-- Puntuación máxima y número de partidas de cada juego.
-- Un juego sin partidas no aparece.
create view public.game_stats
with (security_invoker = true)
as
select
  game_id,
  max(score)::integer as best,
  count(*)::integer as plays
from public.scores
group by game_id;

-- La mejor partida de cada nombre en las últimas 24 horas, en cualquier juego.
create view public.top_players_24h
with (security_invoker = true)
as
select distinct on (player_name)
  player_name,
  game_id,
  score,
  created_at
from public.scores
where created_at >= now() - interval '24 hours'
order by player_name, score desc, created_at asc, id asc;

-- Lectura pública, escritura solo desde el servidor (service_role).
alter table public.scores enable row level security;

create policy "scores are readable by everyone"
  on public.scores
  for select
  to anon, authenticated
  using (true);

revoke all on table public.scores from anon, authenticated;
revoke all on table public.leaderboard from anon, authenticated;
revoke all on table public.game_stats from anon, authenticated;
revoke all on table public.top_players_24h from anon, authenticated;

grant select on table public.scores to anon, authenticated;
grant select on table public.leaderboard to anon, authenticated;
grant select on table public.game_stats to anon, authenticated;
grant select on table public.top_players_24h to anon, authenticated;

grant select, insert on table public.scores to service_role;
